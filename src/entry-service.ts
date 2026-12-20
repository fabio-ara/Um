import {randomUUID} from 'node:crypto';
import {contentHash,operation,transaction,type Transaction} from './db.ts';
import {type Identity} from './contracts.ts';
import {ensure} from './errors.ts';
import {entrySchemas,links,type Change} from './entries.ts';
import {findEntries,getEntry} from './entry-query.ts';
import {planEntries} from './entry-plan.ts';

const conflict='O conjunto mudou ou expirou. Confira a nova prévia.';
async function save(db:Transaction,p:string,op:string,changes:Change[]){
 const ids=changes.map(c=>c.id),saved=changes.filter(c=>c.body),removed=changes.filter(c=>!c.body);
 await db.query('delete from um.entry_links where profile_id=$1 and source_id=any($2::uuid[])',[p,ids]);
 if(removed.length){
  const erased=removed.map(c=>c.id);
  // Purge old citations as well, including versions now detached from their source.
  await db.query(`delete from um.entry_versions v where profile_id=$1 and kind='evento'
    and exists (select 1 from jsonb_array_elements(body->'fontes') s where (s->>'relato')::uuid=any($2::uuid[]))`,[p,erased]);
  await db.query('delete from um.entries where profile_id=$1 and id=any($2::uuid[])',[p,erased]);
 }
 if(saved.length){
  await db.query(`with changed as (
    insert into um.entries(profile_id,id,kind,revision,body)
    select $1,id,kind,"expectedRevision"+1,body from jsonb_to_recordset($2::jsonb) as r(id uuid,kind text,"expectedRevision" int,body jsonb)
    on conflict(profile_id,id) do update set revision=excluded.revision,body=excluded.body,updated_at=now()
    returning profile_id,id,kind,revision,body)
   insert into um.entry_versions(profile_id,id,kind,revision,body,operation_id)
    select profile_id,id,kind,revision,body,$3 from changed`,[p,JSON.stringify(saved),op]);
  const edges=saved.flatMap(c=>links(c).map(([role,target])=>({source:c.id,target,role})));
  if(edges.length)await db.query(`insert into um.entry_links(profile_id,source_id,target_id,role)
    select $1,source,target,role from jsonb_to_recordset($2::jsonb) as r(source uuid,target uuid,role text)`,[p,JSON.stringify(edges)]);
 }
 await db.query('delete from um.entry_previews where profile_id=$1',[p]);
 const epoch=Number((await db.query('select um.advance_entry_epoch($1) memory_epoch',[p])).rows[0].memory_epoch);
 return {profileId:p,epoch,ids,revisions:changes.map(c=>c.body?c.expectedRevision+1:null)};
}

async function reverse(db:Transaction,p:string,account:string,op:string){
 const result=(await db.query("select result from um.operations where account_id=$1 and id=$2 and task='repertoire_apply' and result->>'profileId'=$3",[account,op,p])).rows[0]?.result;
 ensure(result&&!result.revisions.includes(null),'CONFLICT','Exclusões definitivas não podem ser desfeitas.',409);
 const previous=await db.query(`select v.id,v.kind,v.revision as "expectedRevision",b.body
   from um.entry_versions v join um.entries e using(profile_id,id,revision)
   left join um.entry_versions b on b.profile_id=v.profile_id and b.id=v.id and b.revision=v.revision-1
   where v.profile_id=$1 and v.author_id=$2 and v.operation_id=$3`,[p,account,op]);
 ensure(previous.rowCount===result.ids.length&&previous.rows.every(r=>r.expectedRevision===1||r.body),'CONFLICT','Há edições posteriores ou versões removidas.',409);
 const plan=await planEntries(db,p,previous.rows);
 ensure(plan.status==='ok'&&plan.changes.length===previous.rowCount,'CONFLICT','Há vínculos posteriores. Revise cada alteração.',409);
 return plan.changes;
}

export async function entryTask(identity:Identity,name:keyof typeof entrySchemas,input:unknown){
 const a:any=entrySchemas[name].parse(input),p=a.profileId,account=identity.id,client=identity.clientId??null;
 return transaction(identity,async db=>{
  const write=!!a.operationId||name==='repertoire_preview';
  if(write)await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['entries:'+p]);
  const scope=(await db.query('select um.entries_allowed($1,$2) as ok',[p,write])).rows[0];
  if(!scope.ok&&name==='repertoire_read'&&client){
    const grant=await db.query('select 1 from um.entry_grants where profile_id=$1 and source_id=$2 and source_revision=$3 and expires_at>now()',[p,a.id,a.revision]);
    if(grant.rowCount)return getEntry(db,name,a,true);
  }
  ensure(scope.ok,'FORBIDDEN','Acesso ao repertório não autorizado.',403);
  if(name==='repertoire_list'||name==='repertoire_search')return findEntries(db,a);
  if(['repertoire_get','repertoire_read','repertoire_history'].includes(name))return getEntry(db,name,a);
  if(name==='repertoire_permissions'){
   const grants=(await db.query('select client_id,permission,source_id,expires_at from um.entry_grants where profile_id=$1 and expires_at>now()',[p])).rows;
   const previews=(await db.query('select seal,plan,client_id,expires_at from um.entry_previews where profile_id=$1 and account_id=$2 and expires_at>now() and not approved order by expires_at',[p,account])).rows;
   return {grants,previews};
  }
  const epoch=Number((await db.query('select um.memory_epoch($1,true) as epoch',[p])).rows[0].epoch);
  const generation=(await db.query('select um.data_epochs() g')).rows[0].g;
  ensure(identity.dataEpochs&&identity.dataEpochs.account===generation.account&&(identity.dataEpochs.profiles[p]??0)===(generation.profiles[p]??0),
    'DATA_EPOCH_CHANGED','Atualize os dados antes de iniciar uma alteração.',409);
  await db.query('delete from um.entry_previews where profile_id=$1 and expires_at<=now()',[p]);
  if(name==='repertoire_preview'){
   const plan=await planEntries(db,p,a.changes);
   if(plan.status!=='ok')return plan;
   const seal=contentHash({p,account,client,session:identity.sessionId,epoch,plan,nonce:randomUUID()});
   await db.query(`insert into um.entry_previews(profile_id,account_id,client_id,session_id,seal,plan,epoch,approved,expires_at)
    values($1,$2,$3,$4,$5,$6,$7,$8,now()+interval '30 minutes')`,[p,account,client,identity.sessionId,seal,plan,epoch,!client]);
   return {...plan,seal};
  }
  return operation(db,identity,a.operationId,name,{...a,dataEpochs:identity.dataEpochs,client},async()=>{
   if(name==='repertoire_grant'){
    await db.query('delete from um.entry_grants where profile_id=$1 and account_id=$2 and client_id=$3',[p,account,a.clientId]);
    await db.query('delete from um.entry_previews where profile_id=$1 and client_id=$2',[p,a.clientId]);
    if(a.permission!=='revoke'){
      ensure(!!a.sourceId===!!a.sourceRevision&&(!a.sourceId||a.permission==='read'),'VALIDATION','Acesso limitado à leitura da fonte.');
      if(a.sourceId)ensure((await db.query("select 1 from um.entries where profile_id=$1 and id=$2 and kind='relato' and revision=$3",[p,a.sourceId,a.sourceRevision])).rowCount,'NOT_FOUND','Relato indisponível.',404);
      const grant=await db.query(`insert into um.entry_grants(profile_id,account_id,client_id,permission,source_id,source_revision,expires_at)
       select $1,$2,$3,$4,$5,$6,now()+interval '1 day' from um.client_grants where account_id=$2 and client_id=$3 and (permission='write' or $4='read')`,[p,account,a.clientId,a.permission,a.sourceId,a.sourceRevision]);
      ensure(grant.rowCount,'FORBIDDEN','Permissão do cliente insuficiente.',403);
    }
    return {profileId:p};
   }
   if(name==='repertoire_cancel'||name==='repertoire_confirm'){
    const update=name==='repertoire_cancel'?'delete from um.entry_previews':'update um.entry_previews set approved=true';
    const result=await db.query(update+' where profile_id=$1 and account_id=$2 and seal=$3 and epoch=$4 and ($5::uuid is null or client_id=$5)',[p,account,a.seal,epoch,client]);
    ensure(result.rowCount,'CONFLICT',conflict,409);return {profileId:p};
   }
   if(name==='repertoire_undo')return save(db,p,a.operationId,await reverse(db,p,account,a.targetOperationId));
   const preview=a.seal?(await db.query(`select plan from um.entry_previews where seal=$1 and profile_id=$2 and account_id=$3 and session_id=$4
      and client_id is not distinct from $5 and epoch=$6 and approved`,[a.seal,p,account,identity.sessionId,client,epoch])).rows[0]:null;
   if(a.seal)ensure(preview,'CONFLICT',conflict,409);
   const plan=await planEntries(db,p,a.changes);
   ensure(plan.status==='ok','CONFLICT','Revise as ocorrências antes de salvar.',409);
   const first=plan.changes[0];
   if(!preview)ensure(plan.changes.length===1&&first.body&&(!first.body.fontes?.length||contentHash(first.body.fontes)===contentHash(plan.before[0]?.body.fontes)),'CONFLICT','Confira o impacto e confirme a prévia.',409);
   else ensure(contentHash(preview.plan)===contentHash(plan),'CONFLICT',conflict,409);
   return save(db,p,a.operationId,plan.changes);
  });
 });
}
