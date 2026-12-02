import {randomUUID} from 'node:crypto';
import {selectedMemoryContext} from './preparations.ts';
import {z} from 'zod';
import {id,revision,type Identity,type FormDefinition} from './contracts.ts';
import {operation,transaction} from './db.ts';
import {ensure} from './errors.ts';
import {validateForm,validateSubmission,effectiveAnswers} from './forms.ts';
import {fieldEvidenceInput,revisedFieldEvidence} from './profiles.ts';
import {profilePreparationGuide} from './course-authoring-guide.ts';
const text=z.string().trim().min(1).max(4000);
const condition=z.strictObject({questionId:text,operator:z.enum(['equals','in','present']),values:z.array(text).max(30).optional()});
const question=z.strictObject({id:text,type:z.enum(['text','single_choice','multiple_choice']),prompt:text,required:z.boolean(),options:z.array(z.strictObject({id:text,label:text})).max(30).optional(),showWhen:condition.optional()});
const answers=z.record(z.string().max(200),z.union([z.string().max(20000),z.array(z.string().max(2000)).max(100)]));
const page={offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(100).default(30)};
export const questionnaireSchemas={
 questionnaire_list:z.strictObject({profileId:id,...page}),
 questionnaire_get:z.strictObject({questionnaireId:id}),
 questionnaire_save:z.strictObject({operationId:id,questionnaireId:id,profileId:id,courseId:id.nullable(),preparationId:id.optional(),contextIds:z.array(id).max(100).default([]),expectedRevision:z.number().int().nonnegative(),questions:z.array(question).min(1).max(32),purposeByQuestion:z.record(z.string(),text),planningReference:text,maxQuestions:z.number().int().min(1).max(32).optional()}),
 questionnaire_publish:z.strictObject({operationId:id,questionnaireId:id,expectedRevision:revision}),
 questionnaire_draft:z.strictObject({operationId:id,questionnaireId:id,formRevision:revision,expectedEpoch:z.number().int().nonnegative().default(0),expectedRevision:z.number().int().nonnegative(),answers}),
 questionnaire_submit:z.strictObject({operationId:id,questionnaireId:id,formRevision:revision,expectedEpoch:z.number().int().nonnegative().default(0),answers,origin:z.enum(['account_app','study_session'])}),
 questionnaire_answers:z.strictObject({profileId:id,questionnaireId:id.optional(),preparationId:id.optional(),...page}),
 profile_context:z.strictObject({profileId:id,preparationId:id.optional(),...page}),
 profile_edit:z.strictObject({operationId:id,profileId:id,expectedRevision:revision,fields:z.record(z.string().min(1).max(80),z.string().max(4000)).default({}),fieldEvidence:fieldEvidenceInput.default({}),removeFields:z.array(z.string().min(1).max(80)).max(40).default([]),derivedData:z.enum(['retain','delete_courses_and_answers']).default('retain')}),
};
export const questionnaireReadTasks=new Set(['questionnaire_list','questionnaire_get','questionnaire_answers','profile_context']);
export async function questionnaireTask(identity:Identity,task:keyof typeof questionnaireSchemas,input:unknown){
 const a=questionnaireSchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  if(task==='questionnaire_list')return {items:(await db.query('select id,profile_id,course_id,preparation_id,revision,published from um.questionnaires where profile_id=$1 order by id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,...a};
  if(task==='profile_context'||task==='questionnaire_answers'){
   if(identity.channel==='mcp'){
    ensure(a.preparationId,'PURPOSE_REQUIRED','Use preparationId para recuperar somente o contexto autorizado desta finalidade.',403);
    const prep=(await db.query('select profile_id from um.preparations where id=$1',[a.preparationId])).rows[0];ensure(prep?.profile_id===a.profileId,'FORBIDDEN','Preparação indisponível.',403);
    return {items:await selectedMemoryContext(db,a.preparationId),preparationId:a.preparationId,interpretation:'Repertório declarado e evidências de tarefas permanecem distintos; não inferir domínio.'};
   }
   ensure((await db.query('select um.profile_admin($1) as allowed',[a.profileId])).rows[0].allowed,'FORBIDDEN','Contexto indisponível.',403);
   const submissions=(await db.query('select * from um.questionnaire_answers where profile_id=$1 and ($2::uuid is null or questionnaire_id=$2) order by created_at,id limit $3 offset $4',[a.profileId,a.questionnaireId??null,a.limit,a.offset])).rows;
   if(task==='questionnaire_answers')return {items:submissions,offset:a.offset,limit:a.limit};
   return {preparationGuide:profilePreparationGuide,profile:(await db.query('select id,fields,field_evidence,revision from um.profiles where id=$1',[a.profileId])).rows[0],submissions,courses:(await db.query('select c.id,c.title,c.metadata,c.active_revision,p.data as progress from um.courses c left join um.course_progress p on p.course_id=c.id where c.profile_id=$1 order by c.id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,attempts:(await db.query('select course_id,screen_id,knowledge_id,correct,review,created_at from um.course_attempts where profile_id=$1 order by created_at,id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit,interpretation:'A procedência dos campos distingue contexto, conhecimento declarado, relato do administrador, inferência e legado sem origem conhecida. Diagnósticos e tentativas são evidências próprias; telas percorridas não demonstram domínio.',derivedData:'Cursos e respostas podem repetir informações pessoais. profile_edit permite remover explicitamente cursos e respostas derivados; fontes independentes exigem tratamento próprio.'};
  }
  const form=a.questionnaireId?(await db.query('select * from um.questionnaires where id=$1',[a.questionnaireId])).rows[0]:null;
  if(task!=='questionnaire_save'&&a.questionnaireId)ensure(form,'NOT_FOUND','Questionário indisponível.',404);
  if(task==='questionnaire_get'){
   if(form.definition.withdrawn)return {definition:null,published:false,withdrawn:true,draft:null,submission:null};
   const draft=(await db.query('select revision,form_revision,answers from um.questionnaire_drafts where questionnaire_id=$1',[form.id])).rows[0];
   const submission=(await db.query("select id,form_revision,answers from um.questionnaire_answers where questionnaire_id=$1 and origin<>'administrator_report' order by created_at desc,id desc limit 1",[form.id])).rows[0];
   return {definition:form.definition,published:form.published,draft:draft&&draft.form_revision===form.revision?draft:null,submission:submission?{...submission,formRevision:submission.form_revision}:null};
  }
  return operation(db,identity,a.operationId,task,a,async()=>{
   // All questionnaire writers take the profile lock before form/draft rows.
   // This also serializes deletion of a stale draft with a concurrent answer.
   // The database trigger rechecks respondent and exact published revision.
   if(task!=='profile_edit')await db.query('select id from um.profiles where id=$1 for update',[task==='questionnaire_save'?a.profileId:form.profile_id]);
   if(task==='profile_edit'){
    ensure((await db.query('select um.profile_admin($1) as allowed',[a.profileId])).rows[0].allowed,'FORBIDDEN','Perfil indisponível.',403);
    const p=(await db.query('select * from um.profiles where id=$1 for update',[a.profileId])).rows[0];ensure(p.revision===a.expectedRevision,'CONFLICT','Perfil mudou.',409);
    const fields={...p.fields,...a.fields},evidence=revisedFieldEvidence(identity,p.holder_id,a.fields,a.fieldEvidence,p.field_evidence);for(const key of a.removeFields){delete fields[key];delete evidence[key];}ensure(Object.keys(fields).length<=40,'LIMIT','Perfil excede 40 campos.');
    await db.query('update um.profiles set fields=$2,field_evidence=$3,revision=revision+1 where id=$1',[a.profileId,JSON.stringify(fields),JSON.stringify(evidence)]);
    if(a.derivedData==='delete_courses_and_answers'){await db.query('delete from um.courses where profile_id=$1',[a.profileId]);await db.query('delete from um.questionnaires where profile_id=$1',[a.profileId]);}
    return {profileId:a.profileId,revision:p.revision+1,derivedData:a.derivedData,remainingCopies:a.derivedData==='retain'?'Verifique cursos, respostas e fontes antes de afirmar eliminação integral.':'Fontes independentes e exportações externas não foram apagadas.'};
   }
   if(task==='questionnaire_save'){
    ensure((await db.query('select um.profile_admin($1) as allowed',[a.profileId])).rows[0].allowed,'FORBIDDEN','Perfil indisponível.',403);
    if(a.preparationId){const prep=(await db.query('select profile_id from um.preparations where id=$1',[a.preparationId])).rows[0];ensure(prep?.profile_id===a.profileId,'SCOPE','Preparação fora do perfil.');}
    if(a.courseId)ensure((await db.query('select id from um.courses where id=$1 and profile_id=$2',[a.courseId,a.profileId])).rowCount,'SCOPE','Curso indisponível neste perfil.',403);
    const definition:FormDefinition={id:a.questionnaireId,profileId:a.profileId,projectId:a.courseId??a.profileId,revision:a.expectedRevision+1,questions:a.questions,purposeByQuestion:a.purposeByQuestion,planningReference:a.planningReference,maxQuestions:a.maxQuestions??a.questions.length};validateForm(definition);
    if(!form){ensure(a.expectedRevision===0,'CONFLICT','Questionário indisponível.',409);await db.query('insert into um.questionnaires(id,profile_id,course_id,revision,definition,preparation_id) values($1,$2,$3,$4,$5,$6)',[definition.id,a.profileId,a.courseId,definition.revision,JSON.stringify(definition),a.preparationId??null]);}
    else {ensure(form.profile_id===a.profileId&&form.course_id===a.courseId&&form.preparation_id===(a.preparationId??null),'SCOPE','Não altere o alcance do questionário.');const r=await db.query('update um.questionnaires set revision=revision+1,definition=$2,published=false where id=$1 and revision=$3 returning id',[form.id,JSON.stringify(definition),a.expectedRevision]);ensure(r.rowCount,'CONFLICT','Questionário mudou.',409);}
    if(a.preparationId){for(const item of await selectedMemoryContext(db,a.preparationId,a.contextIds))await db.query('insert into um.questionnaire_memory_derivations values($1,$2,$3,$4)',[item.id,item.revision,definition.id,definition.revision]);}
    else ensure(a.contextIds.length===0,'SCOPE','Referências pessoais exigem preparação identificada.');
    await db.query('insert into um.questionnaire_versions values($1,$2,$3)',[definition.id,definition.revision,JSON.stringify(definition)]);await db.query('delete from um.questionnaire_drafts where questionnaire_id=$1',[definition.id]);return {questionnaireId:definition.id,profileId:a.profileId,revision:definition.revision};
   }
   if(task==='questionnaire_publish'){
    ensure((await db.query('select um.profile_admin($1) as allowed',[form.profile_id])).rows[0].allowed,'FORBIDDEN','Perfil indisponível.',403);
    const r=await db.query('update um.questionnaires set published=true where id=$1 and revision=$2 returning id',[form.id,a.expectedRevision]);ensure(r.rowCount,'CONFLICT','Questionário mudou.',409);return {questionnaireId:form.id,profileId:form.profile_id,revision:form.revision};
   }
   ensure(form.published&&form.revision===a.formRevision,'CONFLICT','Questionário mudou. Reabra para conferir.',409);
   if(['questionnaire_draft','questionnaire_submit'].includes(task)){
    const epoch=Number((await db.query('select um.memory_epoch($1,true) as epoch',[form.profile_id])).rows[0].epoch);
    ensure(epoch===a.expectedEpoch,'MEMORY_EPOCH','Uma referência mudou. Reabra o questionário antes de enviar uma cópia antiga.',409);
   }
   if(task==='questionnaire_draft'){
    const normalized=effectiveAnswers(form.definition,a.answers);
    const r=a.expectedRevision===0
     ?await db.query('insert into um.questionnaire_drafts(questionnaire_id,profile_id,form_revision,answers) values($1,$2,$3,$4) on conflict(questionnaire_id) do nothing returning revision',[form.id,form.profile_id,form.revision,JSON.stringify(normalized)])
     :await db.query('update um.questionnaire_drafts set answers=$4,revision=revision+1 where questionnaire_id=$1 and profile_id=$2 and form_revision=$3 and revision=$5 returning revision',[form.id,form.profile_id,form.revision,JSON.stringify(normalized),a.expectedRevision]);
    ensure(r.rowCount,'CONFLICT','Rascunho mudou.',409);return {questionnaireId:form.id,profileId:form.profile_id,draftRevision:r.rows[0].revision};
   }
   const holder=(await db.query('select um.profile_holder($1) as allowed',[form.profile_id])).rows[0].allowed;
   ensure(identity.study?a.origin==='study_session':holder&&a.origin==='account_app','RESPONDENT','Identifique corretamente a origem das respostas.',403);
   const normalized=validateSubmission(form.definition,a.answers);
   const r=(await db.query('insert into um.questionnaire_answers(questionnaire_id,profile_id,form_revision,origin,respondent_id,answers) values($1,$2,$3,$4,$5,$6) returning id',[form.id,form.profile_id,form.revision,a.origin,identity.id,JSON.stringify(normalized)])).rows[0];
   if((await db.query('select um.student_memory_access($1) as allowed',[form.profile_id])).rows[0].allowed){
    for(const question of form.definition.questions){const key=`questionnaire:${form.id}:${question.id}`,answer=normalized[question.id],old=(await db.query('select id from um.memory_items where profile_id=$1 and question_key=$2',[form.profile_id,key])).rows[0];
     if(old)await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
     const provenance={origin:identity.study?'holder_code':'holder_app',questionnaireId:form.id,formRevision:form.revision,submissionId:r.id,questionId:question.id,questionPrompt:question.prompt,questionOptions:'options' in question?question.options:undefined,meaning:'response_not_mastery'};
     await db.query("insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance) values($1,$2,$3,$4,'diagnostic',$5,$6,$7) on conflict(id) do update set value=excluded.value,semantic_state=excluded.semantic_state,provenance=excluded.provenance,revision=um.memory_items.revision+1",[old?.id??randomUUID(),form.profile_id,key,'questionnaire/'+form.revision,answer===undefined?'skipped':'answered',answer===undefined?null:JSON.stringify(answer),JSON.stringify(provenance)]);
    }
   }
   await db.query('delete from um.questionnaire_drafts where questionnaire_id=$1',[form.id]);return {questionnaireId:form.id,profileId:form.profile_id,submissionId:r.id};
  });
 });
}
