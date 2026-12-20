import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {courseRow,coursePackage} from './courses.ts';
import {discourseEvaluationSchema,validateDiscourseEvaluation} from './discourse-policy.ts';
export const discourseSchemas={
 discourse_settings_get:z.strictObject({courseId:id}),
 discourse_settings_save:z.strictObject({operationId:id,courseId:id,expectedRevision:z.number().int().nonnegative(),reflectionEnabled:z.boolean(),evaluationEnabled:z.boolean()}),
 discourse_responses:z.strictObject({courseId:id,editionId:id}),
 discourse_save:z.strictObject({operationId:id,responseId:id,courseId:id,publicationRevision:revision,screenId:id,activityId:id,expectedRevision:z.number().int().nonnegative(),expectedEpoch:z.number().int().nonnegative(),body:z.string().max(20000),state:z.enum(['draft','submitted'])}),
 discourse_withdraw:z.strictObject({operationId:id,responseId:id,expectedRevision:revision}),
 discourse_review:z.strictObject({operationId:id,responseId:id,expectedRevision:revision,reason:z.string().max(4000)}),
 discourse_batch:z.strictObject({preparationId:id,offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(20).default(10)}),
 discourse_evaluate:z.strictObject({operationId:id,evaluations:z.array(discourseEvaluationSchema).min(1).max(20)}),
};
export const discourseReadTasks=new Set(['discourse_settings_get','discourse_responses','discourse_batch']);
export const discourseAppOnly=['discourse_settings_get','discourse_settings_save','discourse_responses','discourse_save','discourse_withdraw','discourse_review'] as const;
async function student(db:Transaction,courseId:string){ensure((await db.query('select um.course_student($1) as allowed',[courseId])).rows[0].allowed,'FORBIDDEN','Este controle pertence ao estudante no Um.',403);}
export async function discourseTask(identity:Identity,task:keyof typeof discourseSchemas,input:unknown):Promise<any>{
 const a=discourseSchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  const c=a.courseId?await courseRow(db,a.courseId):null;
  if(c)await student(db,c.id);
  if(task==='discourse_settings_get')return (await db.query('select * from um.course_discourse_settings where course_id=$1',[c.id])).rows[0]??{course_id:c.id,revision:0,reflection_enabled:false,evaluation_enabled:false};
  if(task==='discourse_responses')return {items:(await db.query('select r.*,coalesce((select jsonb_agg(e order by e.created_at) from um.discourse_evaluations e where e.response_id=r.id),\'[]\'::jsonb) as evaluations from um.discourse_responses r where r.course_id=$1 and r.edition_id=$2 order by r.updated_at',[c.id,a.editionId])).rows};
  if(task==='discourse_batch')return {items:(await db.query("select r.* from um.discourse_responses r join um.courses c on c.id=r.course_id where c.preparation_id=$1 and um.discourse_author(r.id) and r.status in('pending','review_requested') order by r.updated_at,r.id limit $2 offset $3",[a.preparationId,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit,instructions:'Avalie resposta e rubrica exatas; cite evidência literal. Ausência de evidência não é resposta errada. Estilo formal ou informal não decide correção. Declare limites; não invente revisão humana.'};
  return operation(db,identity,a.operationId,task,a,async()=>{
   if(task==='discourse_settings_save'){
    const result=a.expectedRevision===0?await db.query('insert into um.course_discourse_settings(course_id,reflection_enabled,evaluation_enabled) values($1,$2,$3) on conflict do nothing returning revision',[c.id,a.reflectionEnabled,a.evaluationEnabled]):await db.query('update um.course_discourse_settings set reflection_enabled=$2,evaluation_enabled=$3,revision=revision+1 where course_id=$1 and revision=$4 returning revision',[c.id,a.reflectionEnabled,a.evaluationEnabled,a.expectedRevision]);
    ensure(result.rowCount,'CONFLICT','A configuração mudou. Reabra para conferir.',409);return {courseId:c.id,profileId:c.profile_id,revision:result.rows[0].revision};
   }
   if(task==='discourse_evaluate'){
    const results=[];for(const evaluation of a.evaluations){
     const response=(await db.query('select * from um.discourse_responses where id=$1',[evaluation.responseId])).rows[0];ensure(response&&response.revision===evaluation.responseRevision&&response.rubric_hash===evaluation.rubricHash,'CONFLICT','Resposta ou rubrica indisponível nesta revisão.',409);
     ensure((await db.query('select um.discourse_author($1) as allowed',[response.id])).rows[0].allowed,'FORBIDDEN','Avaliação não autorizada para este autor.',403);
     let report;try{report=validateDiscourseEvaluation(response.activity,response.body,evaluation);}catch(error){ensure(false,'EVALUATION_EVIDENCE',(error as Error).message,422);}
     const row=(await db.query('select um.record_discourse_evaluation($1,$2,$3) as id',[response.id,response.revision,JSON.stringify({...report,evaluatorIdentity:'declared_not_certified',rubricHash:response.rubric_hash})])).rows[0];results.push({responseId:response.id,evaluationId:row.id,profileId:response.profile_id});
    }return {evaluations:results};
   }
   if(task==='discourse_withdraw'){
    const row=(await db.query('select * from um.withdraw_discourse($1,$2)',[a.responseId,a.expectedRevision])).rows[0];
    ensure(row?.profile_id,'CONFLICT','A resposta mudou ou já foi excluída.',409);
    return {responseId:a.responseId,profileId:row.profile_id};
   }
   if(task==='discourse_review'){
    const response=(await db.query('select * from um.discourse_responses where id=$1',[a.responseId])).rows[0];ensure(response,'NOT_FOUND','Resposta indisponível.',404);await student(db,response.course_id);
    const row=await db.query("update um.discourse_responses set status='review_requested',review_reason=$3,updated_at=now() where id=$1 and revision=$2 and status='evaluated' returning id",[a.responseId,a.expectedRevision,a.reason]);ensure(row.rowCount,'CONFLICT','A avaliação mudou ou ainda não foi concluída.',409);return {responseId:response.id,profileId:response.profile_id};
   }
   const epoch=Number((await db.query('select um.memory_epoch($1,true) as epoch',[c.profile_id])).rows[0].epoch);ensure(epoch===a.expectedEpoch,'MEMORY_EPOCH','As referências mudaram. Reabra antes de reenviar a resposta antiga.',409);
   const pkg=await coursePackage(db,c.id,a.publicationRevision),screen=pkg.screens.find(s=>s.id===a.screenId),activity=screen?.discourse;ensure(activity&&activity.id===a.activityId,'SCOPE','Atividade discursiva indisponível.');
   const settings=(await db.query('select * from um.course_discourse_settings where course_id=$1',[c.id])).rows[0];ensure(settings?.[activity.kind==='reflection'?'reflection_enabled':'evaluation_enabled'],'DISCOURSE_DISABLED','Ative esta modalidade no Um antes de responder.');
   ensure(a.state==='draft'||a.body.trim().length>0,'RESPONSE_EMPTY','Escreva uma resposta ou continue sem enviar.');
   const old=(await db.query('select * from um.discourse_responses where edition_id=$1 and screen_id=$2 and activity_id=$3 for update',[pkg.editionId,screen.id,activity.id])).rows[0];ensure(old?old.id===a.responseId&&old.revision===a.expectedRevision:a.expectedRevision===0,'CONFLICT','A resposta mudou. Reabra antes de corrigir.',409);
   const row=(await db.query("insert into um.discourse_responses(id,course_id,edition_id,profile_id,publication_revision,screen_id,activity_id,activity,rubric_hash,body,state) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(id) do update set body=excluded.body,state=excluded.state,activity=excluded.activity,rubric_hash=excluded.rubric_hash,publication_revision=excluded.publication_revision,revision=um.discourse_responses.revision+1,status='pending',review_reason=null,updated_at=now() returning *",[a.responseId,c.id,pkg.editionId,c.profile_id,pkg.revision,screen.id,activity.id,JSON.stringify(activity),contentHash(activity),a.body,a.state])).rows[0];
   return {responseId:row.id,courseId:c.id,profileId:c.profile_id,revision:row.revision,state:row.state,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[c.profile_id])).rows[0].epoch)};
  });
 });
}
