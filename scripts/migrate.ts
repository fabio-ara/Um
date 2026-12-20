import pg from 'pg';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {defaultCoursePrompts,coursePromptTemplateRevision,promptHash} from '../src/course-prompts.ts';

const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const ledger='um.schema_migrations';

async function profileInventory(db:pg.Client){
 const result=await db.query(`select p.id,p.holder_id,p.creator_id,
   (select count(*) from um.courses c where c.profile_id=p.id) courses,
   (select count(*) from um.course_editions e join um.courses c on c.id=e.course_id where c.profile_id=p.id) editions,
   (select count(*) from um.course_edition_progress g join um.courses c on c.id=g.course_id where c.profile_id=p.id) edition_progress,
   (select count(*) from um.course_attempts a join um.courses c on c.id=a.course_id where c.profile_id=p.id) attempts,
   (select count(*) from um.study_codes s where s.profile_id=p.id) rights,
   (select count(*) from um.files f where f.profile_id=p.id) files
   from um.profiles p order by p.id`);
 return result.rows;
}
async function upgrade(db:pg.Client){
 // Source bytes are in the original Git revision. No old SQL is executed.
 const records=(await db.query('select name,sha256 from '+ledger+' order by name collate "C"')).rows;
 const origin=sha(JSON.stringify(records.map(r=>[r.name,r.sha256])));
 if(origin!=='c1804e51a1557c1ced35ba4b25218ad5154e8e2bef2258f12cb91c599a3b5191')throw Error('Diário diferente da origem verificada. Interrompa o corte e confira as migrações.');
 await db.query('lock table um.profiles, um.courses, um.files, um.study_codes in access exclusive mode');
 const before=await profileInventory(db);
 const objects=(await db.query('select path,owner_id,profile_id,sha256,bytes,state from um.files order by path')).rows;
 for(const file of ['entries','capture-grants','cut-repertoire','cut-study','projections','retention']){
  await db.query(await readFile('scripts/'+file+'.sql','utf8'));
 }
 const after=await profileInventory(db);
 if(JSON.stringify(before)!==JSON.stringify(after))throw Error('O inventário por perfil divergiu. Corte cancelado.');
 if(JSON.stringify(objects)!==JSON.stringify((await db.query('select path,owner_id,profile_id,sha256,bytes,state from um.files order by path')).rows))throw Error('Titularidade ou conteúdo de arquivo alterado.');
 console.log('Integridade conferida em %d perfis e %d arquivos.',before.length,objects.length);
}

async function storage(db:pg.Client){
 const available=(await db.query("select to_regclass('storage.objects') as objects, to_regclass('storage.buckets') as buckets")).rows[0];
 if(!available.objects&&!available.buckets)return;
 if(!available.objects||!available.buckets)throw Error('Storage parcialmente inicializado.');
 const inventory=async()=>(await db.query("select name,id,owner_id,metadata->>'size' as bytes,version from storage.objects where bucket_id='um-private' order by name")).rows;
 const before=await inventory();
 await db.query(await readFile('supabase/storage/um-private.sql','utf8'));
 if(JSON.stringify(before)!==JSON.stringify(await inventory()))throw Error('Objetos do Um alterados durante o corte.');
 console.log('Storage conferido em %d objetos do Um.',before.length);
}

export async function migrate(db:pg.Client){
 const [name,...extra]=(await readdir('supabase/migrations')).filter(n=>n.endsWith('.sql'));
 if(!name||extra.length)throw Error('Esperada a base única do Um.');
 const sql=await readFile('supabase/migrations/'+name,'utf8');
 if(!sql.trim())throw Error('Base não gerada.');
 await db.query('begin');
 try{
  await db.query("select pg_advisory_xact_lock(hashtextextended('um:migration',0))");
  const exists=(await db.query("select to_regclass('um.schema_migrations') as ledger, to_regnamespace('um') as domain")).rows[0];
  if(exists.ledger){
   const applied=(await db.query('select sha256 from '+ledger+' where name=$1',[name])).rows[0];
   if(applied){
    if(applied.sha256!==sha(sql))throw Error('Base aplicada foi modificada.');
    await storage(db);await db.query('commit');return;
   }
   await upgrade(db);
  }else{
   if(exists.domain)throw Error('Esquema sem diário. Inventarie antes do corte.');
   await db.query(sql);
  }
  await storage(db);
  for(const [kind,body] of Object.entries(defaultCoursePrompts)){
   await db.query('insert into um.course_prompt_templates(kind,revision,body,sha256) values($1,$2,$3,$4)',[kind,coursePromptTemplateRevision,body,promptHash(body)]);
  }
  await db.query('insert into '+ledger+' values($1,$2)',[name,sha(sql)]);
  await db.query('commit');console.log('Aplicada '+name);
 }catch(e){await db.query('rollback');throw e;}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.env.APP_MODE!=='local')throw Error('O executor exige o ambiente local.');
 const url=new URL(process.env.MIGRATION_DATABASE_URL||'');
 if(url.hostname!=='127.0.0.1'||url.port!=='57432'||url.pathname!=='/um')throw Error('Alvo não é a instância local Um.');
 const db=new pg.Client({connectionString:url.href});
 await db.connect();
 try{await migrate(db);}finally{await db.end();}
}
