/** PR13. Actual pg_dump/pg_restore, synthetic loopback only, no API on restored DB. */
import assert from 'node:assert/strict';
import {randomUUID as uuid,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {localContext} from '../tests/local-context.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
import {courseFixture} from '../tests/course-fixture.ts';
import {putFile,getFile} from '../src/files.ts';
import {fileRow} from '../src/sources.ts';
const ctx=await localContext(),suffix=uuid().replaceAll('-',''),database='um_erasure_restore_'+suffix;
assert.match(database,/^um_erasure_restore_[a-f0-9]{32}$/);
const path='.local/proofs/consolidation-erasure';await mkdir(path,{recursive:true});
const docker=(args:string[],input?:Buffer)=>execFileSync('docker',['exec','-i','um-db-1',...args],{input,maxBuffer:200*1024*1024});
const url=new URL(process.env.MIGRATION_DATABASE_URL!);url.pathname='/'+database;
const restored=new pg.Client({connectionString:url.href});let created=false,connected=false;
try{
 const owner=await ctx.account(),call=(name:any,args:any)=>execute(name,args,owner,'app') as Promise<any>;
 const retained=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'PR13 sintético',contexto:'Referência sintética a retirar'}})).result.profileId;
 const removed=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil sintético a excluir'}})).result.profileId;
 const unaffected=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil sintético preservado'}})).result.profileId;
 const memory=(await call('memory_list',{profileId:retained})).items.find((i:any)=>i.question_key==='profile_field:contexto');assert.ok(memory);
 const prep=(await call('preparation_create',{operationId:uuid(),profileId:retained,title:'Restauração sintética',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Autorizar contexto sintético.'})).result;
 await call('preparation_authorize',{operationId:uuid(),preparationId:prep.preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId:memory.id,revision:memory.revision}],recipient:'chatgpt',understandsDisclosure:true});
 const fixture=await courseFixture(owner,true,{profileId:retained,preparationId:prep.preparationId,contextIds:[memory.id]});await fixture.publish();
 const personalSource=(await call('source_import',{operationId:uuid(),preparationId:prep.preparationId,format:'text',text:'Nota sintética derivada da referência a retirar; nenhuma pessoa real.',metadata:{title:'Derivado sintético PR13',language:'pt',nature:'commentary',extent:'fragment',authors:[],rights:{status:'permission',statement:'Autoria sintética.',evidence:'Fixture isolada.',offlineAllowed:true},provenance:'Prova de restauração de fonte pessoal.'}})).result.sourceId;
 const personalPaths=(await ctx.admin.query('select path from um.files where source_id=$1',[personalSource])).rows.map(r=>r.path);
 const file=await putFile(owner,Buffer.from('Arquivo sintético a retirar'),'text/plain');
 await transaction(owner,db=>fileRow(db,owner,file,{profileId:removed},true));
 assert.equal((await getFile(owner,file.path)).toString(),'Arquivo sintético a retirar');
 const before=(await ctx.admin.query('select to_jsonb(p) as p from um.profiles p where id=$1',[unaffected])).rows[0].p;
 // Current ordinary application sessions cannot invoke replay or read its log.
 await transaction({...owner,channel:'app'},async db=>assert.rejects(db.query('select um.replay_erasure_journal($1)',['[]']),/permission denied/));
 await transaction({...owner,channel:'app'},async db=>assert.rejects(db.query('select * from um.erasure_journal'),/permission denied/));
 const snapshot=docker(['pg_dump','-U','postgres','-d','um','-Fc']);await writeFile(path+'/before.dump',snapshot);
 const epoch=(await call('memory_epoch_get',{profileId:retained})).epoch;
 await call('memory_save',{operationId:uuid(),profileId:retained,itemId:memory.id,questionKey:memory.question_key,kind:memory.kind,expectedRevision:memory.revision,expectedEpoch:epoch,state:'deleted',value:null});
 await call('profile_control',{operationId:uuid(),profileId:removed,action:'delete'});
 await call('data_cleanup',{operationId:uuid()});await assert.rejects(getFile(owner,file.path));
 const state=(await call('preparation_get',{preparationId:prep.preparationId})).preparation;
 await call('preparation_authorize',{operationId:uuid(),preparationId:prep.preparationId,expectedRevision:state.revision,authorAllowed:false,items:[],recipient:'chatgpt',understandsDisclosure:true});
 const entries=(await ctx.admin.query('select * from um.erasure_journal where profile_id=any($1::uuid[]) order by recorded_at,id',[[retained,removed]])).rows;
 assert.ok(entries.some(e=>e.scope==='memory')&&entries.some(e=>e.scope==='profile')&&entries.some(e=>e.scope==='preparation'));
 assert.ok(!JSON.stringify(entries).includes('Referência sintética a retirar'),'journal excludes the removed answer');
 await writeFile(path+'/erasure-journal.private.json',JSON.stringify({exportedAt:new Date().toISOString(),entries},null,2));
 docker(['createdb','-U','postgres','-T','template0',database]);created=true;
 docker(['pg_restore','-U','postgres','-d',database,'--exit-on-error'],snapshot);
 await restored.connect();connected=true;
 assert.equal((await restored.query('select count(*)::int n from um.profiles where id=$1',[removed])).rows[0].n,1);
 assert.equal((await restored.query('select value from um.memory_items where id=$1',[memory.id])).rows[0].value,'Referência sintética a retirar');
 await restored.query('begin');await restored.query('select um.replay_erasure_journal($1)',[JSON.stringify(entries)]);await restored.query('commit');
 const verify=async()=>{
  assert.equal((await restored.query('select count(*)::int n from um.profiles where id=$1',[removed])).rows[0].n,0);
  const m=(await restored.query('select value,semantic_state from um.memory_items where id=$1',[memory.id])).rows[0];assert.equal(m.value,null);assert.equal(m.semantic_state,'deleted');
  assert.equal((await restored.query("select fields ? 'contexto' present from um.profiles where id=$1",[retained])).rows[0].present,false);
  assert.equal((await restored.query('select withdrawn from um.course_publications where course_id=$1',[fixture.courseId])).rows[0].withdrawn,true);
  assert.equal((await restored.query('select withdrawn from um.sources where id=$1',[personalSource])).rows[0].withdrawn,true);
  assert.equal((await restored.query('select count(*)::int n from um.files where source_id=$1',[personalSource])).rows[0].n,0);
  assert.equal((await restored.query('select count(*)::int n from um.file_deletions where path=any($1::text[]) and completed_at is null',[personalPaths])).rows[0].n,personalPaths.length);
  assert.equal((await restored.query('select author_allowed from um.preparations where id=$1',[prep.preparationId])).rows[0].author_allowed,false);
  assert.equal((await restored.query('select count(*)::int n from um.files where path=$1',[file.path])).rows[0].n,0);
  assert.equal((await restored.query('select count(*)::int n from um.file_deletions where path=$1 and completed_at is null',[file.path])).rows[0].n,1);
  assert.deepEqual((await restored.query('select to_jsonb(p) as p from um.profiles p where id=$1',[unaffected])).rows[0].p,before);
  assert.equal((await restored.query('select count(*)::int n from auth.users where id=$1',[owner.id])).rows[0].n,1);
 };
 await verify();await restored.query('select um.replay_erasure_journal($1)',[JSON.stringify(entries)]);await verify();
 // An old journal cannot erase a deliberately newer answer after restoration.
 await restored.query("update um.memory_items set value='\"Nova resposta sintética posterior\"',semantic_state='answered',revision=revision+1 where id=$1",[memory.id]);
 await restored.query('select um.replay_erasure_journal($1)',[JSON.stringify(entries)]);
 assert.equal((await restored.query('select value from um.memory_items where id=$1',[memory.id])).rows[0].value,'Nova resposta sintética posterior');
 const proof={at:new Date().toISOString(),result:'pass',localOnly:true,syntheticOnly:true,restoredDatabase:database,restoredApiExposed:false,restoredFromActualDump:true,journalEntries:entries.length,journalContainsAnswers:false,repeatSafe:true,checks:['profile absent','memory and source field removed','dependent publication withdrawn','personal source and all controlled file metadata withdrawn with physical deletion tickets','author authorization revoked','file metadata removed and physical deletion ticket retained','original local file bytes removed through product cleanup','unrelated profile byte-equal','shared Auth retained','client cannot replay or read journal','newer synthetic answer survives old replay'],dumpSha256:createHash('sha256').update(snapshot).digest('hex')};
 await writeFile(path+'/proof.json',JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
}finally{
 if(connected)await restored.end();
 // Only the randomly named database created by this invocation is disposable.
 if(created)docker(['dropdb','-U','postgres',database]);
 await ctx.close();
}

