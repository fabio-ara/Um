import pg from 'pg';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {defaultCoursePrompts,coursePromptTemplateRevision,promptHash} from '../src/course-prompts.ts';

const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const ledger='um.schema_migrations';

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
 const names=(await readdir('supabase/migrations')).filter(n=>n.endsWith('.sql')).sort();
 if(!names.length)throw Error('Não há migrações do Um.');
 await db.query('begin');
 try{
  await db.query("select pg_advisory_xact_lock(hashtextextended('um:migration',0))");
  const exists=(await db.query("select to_regclass('um.schema_migrations') as ledger, to_regnamespace('um') as domain")).rows[0];
  if(exists.domain&&!exists.ledger)throw Error('Esquema sem diário. Confira a instalação antes de continuar.');
  // O arquivo da base consolidada inicia a sequência verificável. O histórico
  // anterior ao marco permanece no diário e não é executado novamente.
  const applied=exists.ledger?(await db.query('select name,sha256 from '+ledger+' where name collate "C">=$1 order by name collate "C"',[names[0]])).rows:[];
  if(exists.ledger&&(!applied.length||applied.some((r,i)=>r.name!==names[i])))throw Error('Diário incompatível com o esquema atual do Um.');
  for(const [i,name] of names.entries()){
   const sql=await readFile('supabase/migrations/'+name,'utf8');
   if(!sql.trim())throw Error('Migração vazia: '+name);
   const digest=sha(sql);
   if(i<applied.length){
    if(applied[i].sha256!==digest)throw Error('Migração aplicada foi modificada: '+name);
    continue;
   }
   await db.query(sql);
   if(i===0)for(const [kind,body] of Object.entries(defaultCoursePrompts)){
    await db.query('insert into um.course_prompt_templates(kind,revision,body,sha256) values($1,$2,$3,$4)',[kind,coursePromptTemplateRevision,body,promptHash(body)]);
   }
   await db.query('insert into '+ledger+' values($1,$2)',[name,digest]);
  }
  await storage(db);
  await db.query('commit');console.log('Migrações aplicadas: %d.',names.length-applied.length);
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
