import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {profileBank} from './profile-bank.ts';
const text=z.string().trim().min(1).max(12000),title=text.max(500);
const page={offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(50).default(20)};
const objective=z.discriminatedUnion('purpose',[
 z.strictObject({purpose:z.literal('contest'),contest:title,role:title,discipline:title,notice:title,noticeVersion:title,sourceUrls:z.array(z.url().max(2000)).max(30)}),
 z.strictObject({purpose:z.literal('personal_integration'),goal:text}),
]);
const reference=z.strictObject({name:z.string().trim().min(1).max(500),description:z.string().max(4000).default('')});
const value=z.union([z.string().max(20000),z.array(z.string().max(2000)).max(100),z.array(reference).max(100),z.strictObject({referenceId:id,referenceIndex:z.number().int().min(0).max(99).optional(),level:z.enum(['apenas_nome','alguns_detalhes','consigo_explicar','nao_lembro'])})]);
export const preparationSchemas={
 preparation_request:z.strictObject({operationId:id,profileId:id,title,objective:z.discriminatedUnion('purpose',[z.strictObject({purpose:z.literal('contest'),contest:z.string().max(500),role:z.string().max(500),discipline:z.string().max(500),noticeUrl:z.url().max(2000).or(z.literal('')),goal:z.string().max(12000)}),z.strictObject({purpose:z.literal('personal_integration'),goal:text})])}),
 preparation_define:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,objective,nextStep:text}),
 preparation_create:z.strictObject({operationId:id,profileId:id,title,objective,nextStep:text}),
 preparation_list:z.strictObject({profileId:id,...page}),
 preparation_get:z.strictObject({preparationId:id}),
 preparation_update:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,status:z.enum(['questions','ready','writing','reviewing','published','paused']),nextStep:text}),
 preparation_authorize:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,authorAllowed:z.boolean(),discourseAllowed:z.boolean().default(false),studyEvidenceAllowed:z.boolean().default(false),items:z.array(z.strictObject({itemId:id,revision})).max(100),recipient:z.literal('chatgpt'),understandsDisclosure:z.literal(true)}),
 preparation_context:z.strictObject({preparationId:id}),
 repertoire_bank:z.strictObject({}),
 memory_list:z.strictObject({profileId:id,...page}),
 memory_save:z.strictObject({operationId:id,profileId:id,itemId:id,expectedRevision:z.number().int().nonnegative(),expectedEpoch:z.number().int().nonnegative(),questionKey:z.string().min(1).max(200),kind:z.enum(['context','repertoire','declared_knowledge','diagnostic']),state:z.enum(['draft','answered','skipped','dont_know','dont_remember','refused','deleted']),value:value.nullable(),privateOnly:z.boolean().default(false)}),
 memory_epoch_get:z.strictObject({profileId:id}),
};
export const preparationReadTasks=new Set(['preparation_list','preparation_get','preparation_context','repertoire_bank','memory_list','memory_epoch_get']);
export const preparationAppOnly=['preparation_request','preparation_authorize','memory_list','memory_save','memory_epoch_get'] as const;
async function student(db:Transaction,profileId:string){ensure((await db.query('select um.student_memory_access($1) as allowed',[profileId])).rows[0].allowed,'FORBIDDEN','Este controle pertence ao estudante no aplicativo.',403);}
async function preparation(db:Transaction,id:string){const row=(await db.query('select * from um.preparations where id=$1',[id])).rows[0];ensure(row,'NOT_FOUND','Preparação indisponível.',404);return row;}
export async function selectedMemoryContext(db:Transaction,preparationId:string,ids?:string[]){
 const items=(await db.query('select um.author_memory_context($1) as items',[preparationId])).rows[0].items as any[];
 const selected=ids?items.filter(item=>ids.includes(item.id)):items;
 ensure(!ids||new Set(ids).size===ids.length&&selected.length===ids.length,'CONTEXT_REVOKED','Uma referência selecionada não está autorizada para esta preparação.',409);
 return selected;
}
function validateBankAnswer(key:string,state:string,v:unknown){
 const question=profileBank.questions.find(q=>q.id===(key.startsWith('QFP-14:')?'QFP-14':key)) as any;
 ensure(question,'QUESTION','Pergunta de repertório inexistente.');
 ensure(key!=='QFP-15','PRIVACY_CONTROL','Controle o uso nas autorizações; a lista de referências privadas não é resposta exportável.');
 if(!['answered','draft'].includes(state)){ensure(v===null,'STATE','Uma não resposta não pode conter resposta substantiva.');return;}
 ensure(v!==null,'STATE','Escolha um estado de ausência ou informe sua resposta.');
 if(state==='answered')ensure(typeof v==='string'?v.trim().length>0:Array.isArray(v)?v.length>0:true,'STATE','Uma resposta vazia não é uma resposta confirmada. Você pode pular ou salvar rascunho.');
 if(question.type==='text')ensure(typeof v==='string','ANSWER','Esta pergunta recebe texto livre.');
 if(question.type==='multiple')ensure(Array.isArray(v)&&v.every(x=>typeof x==='string'&&question.options.some((o:any)=>o.id===x))&&new Set(v).size===v.length,'ANSWER','Escolhas de tema inválidas.');
 if(question.type==='reference_list')ensure(Array.isArray(v)&&v.every(x=>reference.safeParse(x).success),'ANSWER','Informe cada interesse com nome e, se quiser, descrição.');
 if(question.type==='single')ensure(typeof v==='object'&&!Array.isArray(v)&&v!==null&&'referenceId' in v&&'level' in v,'ANSWER','Escolha uma referência e um único nível de lembrança.');
}
export async function preparationTask(identity:Identity,task:keyof typeof preparationSchemas,input:unknown):Promise<unknown>{
 const a=preparationSchemas[task].parse(input) as any;
 if(task==='repertoire_bank')return profileBank;
 return transaction(identity,async db=>{
  if(task==='memory_epoch_get')return {profileId:a.profileId,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  if(task==='memory_list'){
   await student(db,a.profileId);await db.query('select um.recover_prior_memory($1)',[a.profileId]);return {items:(await db.query('select * from um.memory_items where profile_id=$1 order by question_key,id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch),offset:a.offset,limit:a.limit};
  }
  if(task==='preparation_list')return {items:(await db.query('select * from um.preparations where profile_id=$1 order by updated_at desc,id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit};
  const p=a.preparationId?await preparation(db,a.preparationId):null;
  if(task==='preparation_get')return {preparation:p,questionnaires:(await db.query('select id,revision,published from um.questionnaires where preparation_id=$1',[p.id])).rows,grants:(await db.query('select item_id,item_revision,active,recipient from um.memory_grants where preparation_id=$1',[p.id])).rows};
  if(task==='preparation_context')return {preparationId:p.id,purpose:p.purpose,authorId:p.author_id,recipient:'chatgpt',items:await selectedMemoryContext(db,p.id),disclosure:'Somente referências autorizadas nesta finalidade. O operador desta conversa pode ver este contexto. Não inferir domínio nem completar lacunas biográficas.'};
  if(task==='memory_save')await student(db,a.profileId);
  return operation(db,identity,a.operationId,task,a,async()=>{
   if(task==='preparation_request')return (await db.query('select um.request_preparation($1,$2,$3) as result',[a.profileId,a.title,JSON.stringify(a.objective)])).rows[0].result;
   if(task==='preparation_define'){ensure(a.objective.purpose===p.purpose,'SCOPE','A finalidade original deve ser preservada.');const row=(await db.query('update um.preparations set objective=$3,next_step=$4,revision=revision+1,updated_at=now() where id=$1 and revision=$2 returning revision',[p.id,a.expectedRevision,JSON.stringify(a.objective),a.nextStep])).rows[0];ensure(row,'CONFLICT','A preparação mudou.',409);return {preparationId:p.id,profileId:p.profile_id,revision:row.revision};}
   if(task==='preparation_create'){
    ensure((await db.query('select um.profile_admin($1) as allowed',[a.profileId])).rows[0].allowed,'FORBIDDEN','Perfil indisponível.',403);
    const row=(await db.query('select um.new_preparation($1,$2,$3,$4) as id',[a.profileId,a.title,JSON.stringify(a.objective),a.nextStep])).rows[0];
    return {preparationId:row.id,profileId:a.profileId,revision:1};
   }
   if(task==='preparation_update'){
    ensure(p.author_id===identity.id||identity.channel==='app','FORBIDDEN','Autor indisponível.',403);
    const r=await db.query('update um.preparations set status=$3,next_step=$4,revision=revision+1,updated_at=now() where id=$1 and revision=$2 returning revision',[p.id,a.expectedRevision,a.status,a.nextStep]);ensure(r.rowCount,'CONFLICT','A preparação mudou.',409);return {preparationId:p.id,profileId:p.profile_id,revision:r.rows[0].revision};
   }
   if(task==='preparation_authorize'){
    ensure(a.authorAllowed||!a.discourseAllowed&&!a.studyEvidenceAllowed,'CONSENT','O uso de respostas e registros exige a autorização deste autor.');
    await student(db,p.profile_id);await db.query('select um.memory_epoch($1,true)',[p.profile_id]);
    const r=await db.query('update um.preparations set author_allowed=$3,discourse_allowed=$4,study_evidence_allowed=$5,revision=revision+1,updated_at=now() where id=$1 and revision=$2 returning revision',[p.id,a.expectedRevision,a.authorAllowed,a.discourseAllowed,a.studyEvidenceAllowed]);ensure(r.rowCount,'CONFLICT','A preparação mudou.',409);
    ensure(a.authorAllowed||a.items.length===0,'CONSENT','Uma autorização de autoria revogada não pode incluir referências.');
    const previous=(await db.query('select item_id from um.memory_grants where preparation_id=$1 and active',[p.id])).rows;
    for(const old of previous)if(!a.items.some((x:any)=>x.itemId===old.item_id))await db.query('select um.withdraw_memory_derivatives($1,$2)',[old.item_id,p.id]);
    await db.query('update um.memory_grants set active=false where preparation_id=$1',[p.id]);
    for(const selected of a.items){
     const item=(await db.query('select * from um.memory_items where id=$1 and profile_id=$2 for share',[selected.itemId,p.profile_id])).rows[0];ensure(item&&item.revision===selected.revision&&item.semantic_state==='answered'&&!item.private_only&&item.question_key!=='QFP-15','CONSENT','Referência indisponível ou alterada. Confira sua seleção.',409);
     ensure(!item.question_key.startsWith('QFP-14:')||a.items.some((x:any)=>x.itemId===item.value?.referenceId),'CONSENT','A declaração de familiaridade exige a autorização da referência correspondente.');
     await db.query("insert into um.memory_grants(preparation_id,item_id,item_revision,profile_id,author_id,purpose,recipient,active) values($1,$2,$3,$4,$5,$6,'chatgpt',true) on conflict(preparation_id,item_id) do update set item_revision=excluded.item_revision,active=true,granted_at=now()",[p.id,item.id,item.revision,p.profile_id,p.author_id,p.purpose]);
    }
    if(a.authorAllowed&&a.discourseAllowed&&!p.discourse_allowed){
     const {syncDiscourseMemory}=await import('./discourse.ts');
     for(const response of (await db.query("select r.* from um.discourse_responses r join um.courses c on c.id=r.course_id where c.preparation_id=$1 and r.state='submitted' and r.status<>'withdrawn' and r.activity->>'kind'='evaluation'",[p.id])).rows)await syncDiscourseMemory(db,response);
    }
    return {preparationId:p.id,profileId:p.profile_id,revision:r.rows[0].revision,authorized:a.authorAllowed};
   }
   ensure(task==='memory_save','TASK','Tarefa inválida.');
   const epoch=Number((await db.query('select um.memory_epoch($1,true) as epoch',[a.profileId])).rows[0].epoch);ensure(epoch===a.expectedEpoch,'MEMORY_EPOCH','As referências ou autorizações mudaram. Reabra antes de reenviar alterações antigas.',409);

   const old=(await db.query('select * from um.memory_items where id=$1 or (profile_id=$2 and question_key=$3) for update',[a.itemId,a.profileId,a.questionKey])).rows[0];
   ensure(old?old.id===a.itemId&&old.profile_id===a.profileId&&old.question_key===a.questionKey&&old.revision===a.expectedRevision:a.expectedRevision===0,'CONFLICT','A referência mudou. Reabra sua resposta.',409);
   const derived=['questionnaire:','discourse:','profile_field:','legacy_form:'].some(prefix=>a.questionKey.startsWith(prefix));
   if(derived){ensure(old&&old.kind===a.kind&&(a.state==='deleted'&&a.value===null||a.state===old.semantic_state&&contentHash(a.value)===contentHash(old.value)),'ANSWER','Edite a resposta no questionário ou na atividade de origem. Aqui você pode restringir seu uso ou excluí-la.');}
   else validateBankAnswer(a.questionKey,a.state,a.value);
   if((a.questionKey==='QFP-14'||a.questionKey.startsWith('QFP-14:'))&&a.value){
    const index=a.value.referenceIndex;
    ensure(a.questionKey===`QFP-14:${a.value.referenceId}${index===undefined?'':':'+index}`,'REFERENCE','A familiaridade deve ser registrada separadamente para cada referência.');
    const reference=(await db.query("select id,revision,question_key,value from um.memory_items where id=$1 and profile_id=$2 and semantic_state='answered' and kind='repertoire' and question_key not like 'QFP-14%' and question_key not in ('QFP-00','QFP-15')",[a.value.referenceId,a.profileId])).rows[0];ensure(reference,'REFERENCE','Escolha uma referência própria de repertório já registrada.');
    const list=Array.isArray(reference.value)&&reference.value.every((x:any)=>x&&typeof x==='object'&&typeof x.name==='string');
    ensure(list?index!==undefined&&index<reference.value.length||old&&contentHash(old.value)===contentHash(a.value):index===undefined,'REFERENCE','Selecione separadamente o interesse desta lista. Uma resposta sobre o conjunto não descreve cada referência.');
   }
   if(old)await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
   if(derived&&a.state==='deleted'){
    // Write the tombstone first: an origin trigger must not resurrect or revise it.
    const row=(await db.query("update um.memory_items set semantic_state='deleted',value=null,revision=revision+1,updated_at=now() where id=$1 returning revision",[old.id])).rows[0];
    await db.query('select um.erase_memory_origin($1)',[old.id]);
    return {profileId:a.profileId,itemId:old.id,revision:row.revision,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
   }
   const provenance=derived?old.provenance:{origin:identity.study?'holder_code':'holder_app',bankVersion:profileBank.version,questionId:a.questionKey,recordedAt:new Date().toISOString(),meaning:'declared_not_mastery'};
   const row=(await db.query('insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance,private_only) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do update set semantic_state=excluded.semantic_state,value=excluded.value,provenance=excluded.provenance,private_only=excluded.private_only,revision=um.memory_items.revision+1,updated_at=now() returning revision',[a.itemId,a.profileId,a.questionKey,old?.bank_version??profileBank.version,a.kind,a.state,a.value===null?null:JSON.stringify(a.value),JSON.stringify(provenance),a.privateOnly])).rows[0];
   return {profileId:a.profileId,itemId:a.itemId,revision:row.revision,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  });
 });
}
