import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {guidedBank,guidedQuestion,guidedQuestionKey,guidedEligibility,normalizeGuidedValue,presentedQuestion,type GuidedAnswer} from './guided-bank.ts';

const scope={profileId:id,referenceId:id};
export const guidedSchemas={
 guided_bank:z.strictObject({}),
 guided_reference_list:z.strictObject({profileId:id,offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(50).default(20),search:z.string().max(500).default(''),themeId:z.string().nullable().optional()}),
 guided_reference_get:z.strictObject(scope),
 guided_answer_save:z.strictObject({...scope,operationId:id,itemId:id,expectedRevision:z.number().int().nonnegative(),expectedEpoch:z.number().int().nonnegative(),bankId:z.literal(guidedBank.bank_id),bankVersion:z.number().int().positive(),questionId:z.string(),questionVersion:z.number().int().positive(),themeId:z.string().nullable(),variantId:z.string().nullable(),state:z.enum(['answered','skipped','dont_know','dont_remember','refused','deleted']),value:z.union([z.string().max(20000),z.array(z.string()).max(100),z.strictObject({choices:z.array(z.string()).max(100),custom:z.string().max(2000)})]).nullable(),privateOnly:z.boolean().default(false)}),
 guided_reference_delete:z.strictObject({...scope,operationId:id,expectedEpoch:z.number().int().nonnegative()}),
 guided_reference_privacy:z.strictObject({...scope,operationId:id,expectedEpoch:z.number().int().nonnegative(),privateOnly:z.boolean()}),
};
export const guidedReadTasks=new Set(['guided_bank','guided_reference_list','guided_reference_get']);
export const guidedAppOnly=['guided_reference_list','guided_reference_get','guided_answer_save','guided_reference_delete','guided_reference_privacy'] as const;
const answerOf=(m:any):GuidedAnswer=>({referenceId:m.guided_reference_id,questionId:m.provenance.questionId,questionVersion:m.provenance.questionVersion,state:m.semantic_state,value:m.value,variantId:m.provenance.variantId,themeId:m.provenance.themeId});
async function themeAnswers(db:Transaction,profileId:string,themeId?:string|null){
 if(themeId===null)return [];
 const ids=guidedBank.questions.filter(q=>q.scope==='theme'&&(themeId===undefined||q.theme_id===themeId)).map(q=>q.id);
 return (await db.query(`with answers as materialized (select * from um.memory_items where profile_id=$1 and provenance->>'questionId'=any($3::text[])) select distinct on(m.provenance->>'questionId') m.* from answers m join um.guided_references r on r.id=m.guided_reference_id where r.profile_id=$1 and ($2::text is null or r.theme_id=$2) order by m.provenance->>'questionId',m.updated_at desc,m.id`,[profileId,themeId??null,ids])).rows;
}
async function items(db:Transaction,ref:string){return (await db.query('select * from um.memory_items where guided_reference_id=$1 order by created_at,id',[ref])).rows;}
async function student(db:Transaction,profileId:string){ensure((await db.query('select um.student_memory_access($1) as ok',[profileId])).rows[0].ok,'FORBIDDEN','Este controle pertence ao estudante no aplicativo.',403);}
export async function refreshEligibility(db:Transaction,ref:any){
 if(ref.bank_id&&ref.bank_id!=='UM-REPERTORIO-GUIADO-20261207')return;
 const all=await items(db,ref.id),shared=await themeAnswers(db,ref.profile_id,ref.theme_id),engine=guidedEligibility(ref.id,ref.theme_id,[...all,...shared].map(answerOf));
 for(const item of all){
  const qid=item.provenance.questionId;
  const active=item.semantic_state!=='deleted'&&engine.eligible(qid)&&(guidedQuestion(qid)?.scope!=='theme'||engine.effective(qid)?.referenceId===ref.id);
  if(item.guided_active!==active){if(!active)await db.query('select um.withdraw_memory_derivatives($1)',[item.id]);await db.query('update um.memory_items set guided_active=$2 where id=$1',[item.id,active]);}
 }
 // A name correction, a private label or a preference against reuse must also
 // remove grants to details; a bare UUID cannot disclose an unnamed person's story.
 for(const item of all)if(!(await db.query('select um.guided_memory_eligible($1) as ok',[item.id])).rows[0].ok&&(await db.query('select 1 from um.memory_grants where item_id=$1 and active',[item.id])).rowCount)await db.query('select um.withdraw_memory_derivatives($1)',[item.id]);
}
export async function guidedTask(identity:Identity,task:keyof typeof guidedSchemas,input:unknown):Promise<unknown>{
 const a=guidedSchemas[task].parse(input) as any;
 if(task==='guided_bank')return guidedBank;
 return transaction(identity,async db=>{
  await student(db,a.profileId);
  if(task==='guided_reference_list'){
   // Materialize authorized labels once. A join-filter plan otherwise repeats
   // the memory RLS check for every pair of references and labels (quadratic).
   const result=await db.query(`with labels as materialized (select guided_reference_id,value from um.memory_items where profile_id=$1 and provenance->>'questionId'='RGC-001' and semantic_state='answered')
    select r.*,coalesce(m.value#>>'{}','Referência sem identificação') as label,
    (select count(*)::int from um.memory_items i where i.guided_reference_id=r.id and i.semantic_state='answered' and i.guided_active) as answer_count
    from um.guided_references r left join labels m on m.guided_reference_id=r.id
    where r.profile_id=$1 and r.bank_id='UM-REPERTORIO-GUIADO-20261207' and r.deleted_at is null and ($2::text is null or r.theme_id=$2) and ($3='' or strpos(lower(coalesce(m.value#>>'{}','')),lower($3))>0)
    order by r.created_at,r.id limit $4 offset $5`,[a.profileId,a.themeId??null,a.search,a.limit,a.offset]);
   return {items:result.rows,offset:a.offset,limit:a.limit,themeAnswers:await themeAnswers(db,a.profileId),deletedReferenceIds:(await db.query('select id from um.guided_references where profile_id=$1 and deleted_at is not null',[a.profileId])).rows.map(r=>r.id)};
  }
  const ref=(await db.query('select * from um.guided_references where id=$1 and profile_id=$2',[a.referenceId,a.profileId])).rows[0];
  if(task==='guided_reference_get'){
   ensure(ref,'NOT_FOUND','Referência indisponível.',404);
   return {reference:ref,items:await items(db,ref.id),themeAnswers:await themeAnswers(db,a.profileId,ref.theme_id),history:(await db.query('select h.* from um.guided_answer_history h join um.memory_items m on m.id=h.item_id where m.guided_reference_id=$1 order by h.recorded_at,h.item_id,h.revision',[ref.id])).rows,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  }
  return operation(db,identity,a.operationId,task,a,async()=>{
   const epoch=Number((await db.query('select um.memory_epoch($1,true) as epoch',[a.profileId])).rows[0].epoch);
   ensure(epoch===a.expectedEpoch,'MEMORY_EPOCH','As referências mudaram. Confira a versão atual e seu rascunho antes de confirmar.',409);
   const currentRef=(await db.query('select * from um.guided_references where id=$1 and profile_id=$2 for update',[a.referenceId,a.profileId])).rows[0];
   if(task==='guided_reference_privacy'){
    ensure(currentRef&&!currentRef.deleted_at,'NOT_FOUND','Referência indisponível.',404);
    const unchanged=currentRef.private_only===a.privateOnly;
    if(!unchanged){for(const item of await items(db,a.referenceId))await db.query('select um.withdraw_memory_derivatives($1)',[item.id]);await db.query('update um.guided_references set private_only=$2 where id=$1',[a.referenceId,a.privateOnly]);}
    return {profileId:a.profileId,referenceId:a.referenceId,unchanged,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
   }
   if(task==='guided_reference_delete'){
    ensure(currentRef,'NOT_FOUND','Referência indisponível.',404);
    if(!currentRef.deleted_at){
     for(const item of await items(db,a.referenceId)){await db.query('select um.withdraw_memory_derivatives($1)',[item.id]);await db.query("update um.memory_items set value=null,semantic_state='deleted',guided_active=false,revision=revision+1,updated_at=now() where id=$1",[item.id]);}
     await db.query('update um.guided_references set deleted_at=now() where id=$1',[a.referenceId]);
     for(const other of (await db.query('select * from um.guided_references where profile_id=$1 and theme_id=$2 and deleted_at is null',[a.profileId,currentRef.theme_id])).rows)await refreshEligibility(db,other);
    }
    return {profileId:a.profileId,referenceId:a.referenceId,deleted:true,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
   }
   ensure(!currentRef?.deleted_at,'REFERENCE_DELETED','Esta referência foi excluída. Uma operação antiga não pode recriá-la.',409);
   ensure(a.bankVersion===guidedBank.version,'BANK_VERSION','Esta pergunta pertence a outra versão. Seu rascunho permanece disponível para conferência.',409);
   ensure(a.themeId===null||guidedBank.themes.some(t=>t.id===a.themeId),'THEME','Tema indisponível.');
   ensure(!currentRef||currentRef.theme_id===a.themeId&&currentRef.bank_version===a.bankVersion,'REFERENCE','A referência pertence a outro tema ou versão.',409);
   const q=guidedQuestion(a.questionId);ensure(q&&q.version===a.questionVersion,'QUESTION_VERSION','Confira a versão da pergunta antes de reenviar.',409);
   const all=currentRef?await items(db,a.referenceId):[],shared=await themeAnswers(db,a.profileId,a.themeId),answers=[...all,...shared].map(answerOf),old=all.find(m=>m.question_key===guidedQuestionKey(a.referenceId,a.questionId,a.questionVersion));
   ensure(old||!(await db.query('select 1 from um.memory_items where id=$1',[a.itemId])).rowCount,'CONFLICT','A identidade da resposta já está em uso.',409);
   ensure(old?old.id===a.itemId&&old.revision===a.expectedRevision:a.expectedRevision===0,'CONFLICT','A resposta mudou em outro dispositivo. Seu rascunho não foi confirmado.',409);
   ensure(!old||old.semantic_state!=='deleted'||a.state==='deleted','ANSWER_DELETED','A resposta excluída não pode ser restaurada por uma fila antiga.',409);
   let value=null;
   if(a.state==='answered'){try{value=normalizeGuidedValue(q,a.value);}catch(e){ensure(false,'ANSWER',(e as Error).message);}}
   else ensure(a.value===null,'STATE','Uma ausência não pode conter resposta.');
   // Deletion/withholding is allowed even when a formerly active branch closed.
   if(a.state==='answered')ensure(guidedEligibility(a.referenceId,a.themeId,answers.filter(x=>x.questionId!==q.id)).eligible(q.id),'BRANCH','Esta pergunta depende de uma resposta atual desta referência. Confira o ramo.',409);
   const presented=presentedQuestion(q.id,a.themeId,answers,a.referenceId);
   ensure(a.state==='deleted'||a.variantId===presented.variantId,'QUESTION_VARIANT','O enunciado mudou. Confira seu rascunho antes de confirmar.',409);
   if(old&&old.semantic_state===a.state&&old.private_only===a.privateOnly&&contentHash(old.value)===contentHash(value)&&old.provenance.variantId===a.variantId)return {profileId:a.profileId,itemId:old.id,referenceId:a.referenceId,revision:old.revision,epoch,unchanged:true};
   if(!currentRef){const created=await db.query('insert into um.guided_references(id,profile_id,theme_id,bank_id,bank_version) values($1,$2,$3,$4,$5) on conflict(id) do nothing returning id',[a.referenceId,a.profileId,a.themeId,a.bankId,a.bankVersion]);ensure(created.rowCount,'CONFLICT','A identidade da referência está indisponível. Reabra o repertório antes de confirmar.',409);}
   if(old){
    await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
    if(q.id==='RGC-001')for(const sibling of all.filter(m=>m.id!==old.id))await db.query('select um.withdraw_memory_derivatives($1)',[sibling.id]);
   }
   const provenance={origin:identity.study?'holder_code':'holder_app',referenceId:a.referenceId,themeId:a.themeId,bankId:a.bankId,bankVersion:a.bankVersion,questionId:q.id,questionVersion:q.version,questionPrompt:presented.prompt,questionOptions:q.options??[],questionSnapshot:presented,variantId:a.variantId,recordedAt:new Date().toISOString(),meaning:'self_report_not_verified_biography_or_mastery'};
   const saved=(await db.query(`insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance,private_only,guided_reference_id)
    values($1,$2,$3,$4,'repertoire',$5,$6,$7,$8,$9) on conflict(id) do update set semantic_state=excluded.semantic_state,value=excluded.value,provenance=excluded.provenance,private_only=excluded.private_only,revision=um.memory_items.revision+1,updated_at=now() returning revision`,[a.itemId,a.profileId,guidedQuestionKey(a.referenceId,q.id,q.version),String(a.bankVersion),a.state,value===null?null:JSON.stringify(value),JSON.stringify(provenance),a.privateOnly,a.referenceId])).rows[0];
   await refreshEligibility(db,currentRef??{id:a.referenceId,theme_id:a.themeId,profile_id:a.profileId});
   if(q.scope==='theme')for(const other of (await db.query('select * from um.guided_references where profile_id=$1 and theme_id=$2 and id<>$3 and deleted_at is null',[a.profileId,a.themeId,a.referenceId])).rows)await refreshEligibility(db,other);
   if(a.questionId==='RGC-001')await db.query('select um.reconcile_repertoire_entries($1)',[a.profileId]);
   return {profileId:a.profileId,itemId:a.itemId,referenceId:a.referenceId,revision:saved.revision,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  });
 });
}
