import {memoryPlanSummary} from './memory-plan.ts';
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
const value=z.union([z.string().max(20000),z.array(z.string().max(2000)).max(100),z.array(reference).max(100),reference,z.strictObject({referenceId:id,referenceIndex:z.number().int().min(0).max(99).optional(),level:z.enum(['apenas_nome','alguns_detalhes','consigo_explicar','nao_lembro'])})]);
export const preparationSchemas={
 preparation_request:z.strictObject({operationId:id,profileId:id,title:title.optional(),objective:z.discriminatedUnion('purpose',[z.strictObject({purpose:z.literal('contest'),contest:z.string().trim().max(500),role:z.string().trim().max(500),discipline:z.string().trim().max(500),noticeUrl:z.url().max(2000).or(z.literal('')),goal:z.string().trim().max(12000)}),z.strictObject({purpose:z.literal('personal_integration'),goal:text})])}),
 preparation_define:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,objective,nextStep:text}),
 preparation_create:z.strictObject({operationId:id,profileId:id,title,objective,nextStep:text}),
 preparation_list:z.strictObject({profileId:id,...page}),
 preparation_candidates:z.strictObject({preparationId:id,...page,search:z.string().max(500).default(''),epoch:z.number().int().nonnegative().optional(),candidateId:id.optional()}),
 preparation_get:z.strictObject({preparationId:id}),
 preparation_update:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,status:z.enum(['questions','ready','writing','reviewing','published','paused']),nextStep:text}),
 preparation_authorize:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,authorAllowed:z.boolean(),discourseAllowed:z.boolean().default(false),studyEvidenceAllowed:z.boolean().default(false),items:z.array(z.strictObject({itemId:id,revision})).max(100),previewHash:z.string().length(64).optional(),recipient:z.literal('chatgpt'),understandsDisclosure:z.literal(true)}),
 preparation_preview:z.strictObject({preparationId:id,expectedRevision:revision,authorAllowed:z.boolean(),items:z.array(z.strictObject({itemId:id,revision})).max(100)}),
 preparation_context:z.strictObject({preparationId:id}),
 repertoire_bank:z.strictObject({}),
 memory_list:z.strictObject({profileId:id,...page}),
 memory_save:z.strictObject({operationId:id,profileId:id,itemId:id,expectedRevision:z.number().int().nonnegative(),expectedEpoch:z.number().int().nonnegative(),questionKey:z.string().min(1).max(200),kind:z.enum(['context','repertoire','declared_knowledge','diagnostic']),state:z.enum(['draft','answered','skipped','dont_know','dont_remember','refused','deleted']),value:value.nullable(),privateOnly:z.boolean().default(false)}),
 memory_epoch_get:z.strictObject({profileId:id}),
 memory_reference_confirm:z.strictObject({operationId:id,profileId:id,parentId:id,parentRevision:revision,expectedEpoch:z.number().int().nonnegative(),references:z.array(z.strictObject({itemId:id,name:reference.shape.name,description:reference.shape.description})).min(1).max(100),confirmed:z.literal(true)}),
};
export const preparationReadTasks=new Set(['preparation_candidates','preparation_preview','preparation_list','preparation_get','preparation_context','repertoire_bank','memory_list','memory_epoch_get']);
export const preparationAppOnly=['preparation_candidates','preparation_preview','preparation_request','preparation_authorize','memory_list','memory_save','memory_epoch_get','memory_reference_confirm'] as const;
async function student(db:Transaction,profileId:string){ensure((await db.query('select um.student_memory_access($1) as allowed',[profileId])).rows[0].allowed,'FORBIDDEN','Este controle pertence ao estudante no aplicativo.',403);}
async function preparation(db:Transaction,id:string){const row=(await db.query('select * from um.preparations where id=$1',[id])).rows[0];ensure(row,'NOT_FOUND','Preparação indisponível.',404);return row;}
async function previewSelection(db:Transaction,p:any,a:any){
 const items=a.authorAllowed?(await db.query('select um.preparation_memory_preview($1,$2) as items',[p.id,JSON.stringify(a.items)])).rows[0].items:[];
 return {items,previewHash:contentHash({preparationId:p.id,revision:p.revision,authorId:p.author_id,purpose:p.purpose,authorAllowed:a.authorAllowed,selection:[...a.items].sort((x:any,y:any)=>x.itemId.localeCompare(y.itemId)),items})};
}
export async function selectedMemoryContext(db:Transaction,preparationId:string,ids?:string[]){
 const items=(await db.query('select um.author_memory_context($1) as items',[preparationId])).rows[0].items as any[];
 const selected=ids?items.filter(item=>ids.includes(item.id)):items;
 ensure(!ids||new Set(ids).size===ids.length&&selected.length===ids.length,'CONTEXT_REVOKED','Uma referência selecionada não está autorizada para esta preparação.',409);
 return selected;
}
export function validateBankAnswer(key:string,state:string,v:unknown){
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
function sameMemoryValue(questionKey:string,left:unknown,right:unknown){
 // Multiple choices are a set; references and other lists preserve their order.
 const question=profileBank.questions.find(q=>q.id===questionKey);
 const canonical=(v:unknown)=>contentHash(question?.type==='multiple'&&Array.isArray(v)?[...v].sort():v);
 return canonical(left)===canonical(right);
}
export async function preparationTask(identity:Identity,task:keyof typeof preparationSchemas,input:unknown):Promise<unknown>{
 const a=preparationSchemas[task].parse(input) as any;
 if(task==='repertoire_bank')return profileBank;
 return transaction(identity,async db=>{
  if(task==='memory_epoch_get')return {profileId:a.profileId,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  if(task==='memory_list'){
   await student(db,a.profileId);await db.query('select um.recover_prior_memory($1)',[a.profileId]);return {items:(await db.query('select m.*,um.guided_memory_eligible(m.id) as authoring_eligible,exists(select 1 from um.memory_references r where r.parent_id=m.id) as has_individual_references,(select max(r.parent_revision) from um.memory_references r where r.parent_id=m.id) as separated_revision from um.memory_items m where profile_id=$1 order by question_key,id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch),offset:a.offset,limit:a.limit};
  }
  if(task==='preparation_list')return {items:(await db.query('select * from um.preparations where profile_id=$1 order by updated_at desc,id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit};
  const p=a.preparationId?await preparation(db,a.preparationId):null;
  if(task==='preparation_candidates'){
   await student(db,p.profile_id);await db.query('select um.recover_prior_memory($1)',[p.profile_id]);
   ensure(a.offset===0||a.epoch!==undefined,'COLLECTION_CHANGED','Atualize a busca antes de continuar.',409);
   const version=Number((await db.query('select um.memory_epoch($1) epoch',[p.profile_id])).rows[0].epoch);
   ensure(a.epoch===undefined||a.epoch===version,'COLLECTION_CHANGED','As referências mudaram. Atualize a busca.',409);
   const all=(await db.query(`select m.* from um.memory_items m where m.profile_id=$1 and m.semantic_state='answered' and not m.private_only and um.guided_memory_eligible(m.id) is distinct from false and not exists(select 1 from um.memory_references r where r.parent_id=m.id) order by m.question_key,m.id`,[p.profile_id])).rows.filter(m=>!['explanation_preferences','chosen_excerpt'].includes(m.provenance?.purpose)||m.provenance.preparationId===p.id);
   ensure(Number((await db.query('select um.memory_epoch($1) epoch',[p.profile_id])).rows[0].epoch)===version,'COLLECTION_CHANGED','As referências mudaram durante a busca.',409);
   if(a.candidateId){const item=all.find(m=>m.id===a.candidateId);ensure(item,'NOT_FOUND','Esta referência não está disponível para este curso.',404);return {item,epoch:version};}
   const fold=(v:string)=>v.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
   const candidateLabel=(m:any):string=>{
    if(m.provenance?.purpose==='chosen_excerpt')return 'Versão escolhida para este curso';
    if(m.question_key.startsWith('reference:')&&typeof m.value?.name==='string')return m.value.name;
    if(m.question_key.startsWith('QFP-14:')){const reference=all.find(v=>v.id===m.value?.referenceId);return reference?.question_key.startsWith('reference:')&&typeof reference.value?.name==='string'?'Familiaridade — '+reference.value.name:'Declaração de familiaridade';}
    return profileBank.questions.find(q=>q.id===m.question_key)?.prompt??'Referência para o curso';
   };
   const found=all.filter(m=>!a.search||fold(candidateLabel(m)+' '+JSON.stringify(m.value)).includes(fold(a.search)));
   return {items:found.slice(a.offset,a.offset+a.limit).map((m,i)=>({id:m.id,revision:m.revision,question_key:m.question_key,label:candidateLabel(m),sourceReferenceId:m.question_key.startsWith('QFP-14:')?m.value?.referenceId:undefined})),epoch:version,total:found.length,nextOffset:a.offset+a.limit<found.length?a.offset+a.limit:null};
  }
  if(task==='preparation_get')return {preparation:p,authorIdentity:identity.channel==='app'?(await db.query('select um.preparation_author_identity($1) as identity',[p.id])).rows[0].identity:null,questionnaires:(await db.query('select id,revision,published from um.questionnaires where preparation_id=$1',[p.id])).rows,grants:(await db.query('select item_id,item_revision,active,recipient from um.memory_grants where preparation_id=$1',[p.id])).rows};
  if(task==='preparation_preview'){
   await student(db,p.profile_id);ensure(p.revision===a.expectedRevision,'CONFLICT','A preparação mudou. Reabra a autorização.',409);
   const projection=await previewSelection(db,p,a);
   return {preparationId:p.id,revision:p.revision,authorAllowed:a.authorAllowed,...projection,omitted:a.items.filter((i:any)=>!projection.items.some((m:any)=>m.id===i.itemId)).map((i:any)=>i.itemId)};
  }
  if(task==='preparation_context')return {preparationId:p.id,purpose:p.purpose,authorId:p.author_id,recipient:'chatgpt',memoryPlan:await memoryPlanSummary(db,p.id),items:await selectedMemoryContext(db,p.id),disclosure:'Somente referências autorizadas nesta finalidade. O operador desta conversa pode ver este contexto. Não inferir domínio nem completar lacunas biográficas.'};
  if(task==='memory_save'||task==='memory_reference_confirm')await student(db,a.profileId);
  return operation(db,identity,a.operationId,task,a,async()=>{
   if(task==='memory_reference_confirm'){
    const epoch=Number((await db.query('select um.memory_epoch($1,true) as epoch',[a.profileId])).rows[0].epoch);
    ensure(epoch===a.expectedEpoch,'MEMORY_EPOCH','As referências mudaram. Reabra o relato antes de confirmar.',409);
    const parent=(await db.query('select * from um.memory_items where id=$1 and profile_id=$2 for update',[a.parentId,a.profileId])).rows[0];
    ensure(parent&&parent.revision===a.parentRevision,'CONFLICT','O relato mudou. Confira a versão atual antes de separar as referências.',409);
    ensure(parent.semantic_state==='answered'&&parent.kind==='repertoire'&&/^QFP-\d\d$/.test(parent.question_key)&&!['QFP-00','QFP-14','QFP-15'].includes(parent.question_key),'REFERENCE','Escolha um relato de repertório já confirmado.');
    ensure(!(await db.query('select 1 from um.memory_references where parent_id=$1 and parent_revision=$2',[parent.id,parent.revision])).rowCount,'REFERENCE_ALREADY_SPLIT','Este relato já foi separado. Consulte ou edite as referências existentes.',409);
    ensure(new Set(a.references.map((r:any)=>r.itemId)).size===a.references.length,'REFERENCE','Cada referência precisa de uma identidade própria.');
    for(const ref of a.references){
     const provenance={origin:identity.study?'holder_code':'holder_app',parentId:parent.id,parentRevision:parent.revision,confirmedByStudent:true,meaning:'declared_not_mastery'};
     await db.query("insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance,private_only) values($1,$2,$3,$4,'repertoire','answered',$5,$6,false)",[ref.itemId,a.profileId,'reference:'+ref.itemId,parent.bank_version,JSON.stringify({name:ref.name,description:ref.description}),JSON.stringify(provenance)]);
     await db.query('insert into um.memory_references(item_id,parent_id,profile_id,parent_revision) values($1,$2,$3,$4)',[ref.itemId,parent.id,a.profileId,parent.revision]);
    }
    return {profileId:a.profileId,parentId:parent.id,itemIds:a.references.map((r:any)=>r.itemId),epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
   }
   if(task==='preparation_request'){
    const requestTitle=a.title??(a.objective.purpose==='contest'?(a.objective.discipline||'Disciplina a definir'):'Integração pessoal');
    return (await db.query('select um.request_preparation($1,$2,$3) as result',[a.profileId,requestTitle,JSON.stringify(a.objective)])).rows[0].result;
   }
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
    // Lock in the same order as memory edits and reread after waiting for the lock.
    const current=(await db.query('select * from um.preparations where id=$1 for update',[p.id])).rows[0];
    ensure(current&&current.revision===a.expectedRevision,'CONFLICT','A preparação mudou.',409);
    if(a.previewHash)ensure(a.previewHash===(await previewSelection(db,current,a)).previewHash,'PREVIEW_CHANGED','O texto autorizado mudou. Confira a prévia novamente.',409);
    ensure(a.authorAllowed||a.items.length===0,'CONSENT','Uma autorização de autoria revogada não pode incluir referências.');
    ensure(new Set(a.items.map((i:any)=>i.itemId)).size===a.items.length,'CONSENT','Selecione cada referência uma única vez.');
    for(const selected of a.items){
     ensure(!(await db.query('select 1 from um.memory_references where parent_id=$1',[selected.itemId])).rowCount,'CONSENT','Este relato tem referências separadas. Autorize cada referência em vez do texto inteiro.');
     const item=(await db.query('select * from um.memory_items where id=$1 and profile_id=$2 for share',[selected.itemId,p.profile_id])).rows[0];ensure(item&&item.revision===selected.revision&&item.semantic_state==='answered'&&!item.private_only&&item.question_key!=='QFP-15','CONSENT','Referência indisponível ou alterada. Confira sua seleção.',409);
     ensure(!['explanation_preferences','chosen_excerpt'].includes(item.provenance.purpose)||item.provenance.preparationId===p.id,'CONSENT','Esta preferência foi selecionada para outra preparação.');
     ensure(item.provenance.purpose!=='chosen_excerpt'||a.previewHash,'PREVIEW_REQUIRED','Confira o texto escolhido antes de autorizar.',409);
     ensure((await db.query('select um.guided_memory_eligible($1) as ok',[item.id])).rows[0].ok,'CONSENT','Esta resposta não está disponível para autoria. Confira o ramo e a preferência de uso.',409);
     ensure(!item.question_key.startsWith('QFP-14:')||a.items.some((x:any)=>x.itemId===item.value?.referenceId),'CONSENT','A declaração de familiaridade exige a autorização da referência correspondente.');
    }
    const previous=(await db.query('select item_id,item_revision from um.memory_grants where preparation_id=$1 and active',[p.id])).rows;
    if(current.author_allowed===a.authorAllowed&&current.discourse_allowed===a.discourseAllowed&&current.study_evidence_allowed===a.studyEvidenceAllowed&&previous.length===a.items.length&&previous.every(old=>a.items.some((i:any)=>i.itemId===old.item_id&&i.revision===old.item_revision)))
     return {preparationId:p.id,profileId:p.profile_id,revision:current.revision,authorized:a.authorAllowed,unchanged:true};
    const r=await db.query('update um.preparations set author_allowed=$3,discourse_allowed=$4,study_evidence_allowed=$5,revision=revision+1,updated_at=now() where id=$1 and revision=$2 returning revision',[p.id,a.expectedRevision,a.authorAllowed,a.discourseAllowed,a.studyEvidenceAllowed]);ensure(r.rowCount,'CONFLICT','A preparação mudou.',409);
    for(const old of previous)if(!a.items.some((x:any)=>x.itemId===old.item_id))await db.query('select um.withdraw_memory_derivatives($1,$2)',[old.item_id,p.id]);
    await db.query('update um.memory_grants set active=false where preparation_id=$1',[p.id]);
    for(const selected of a.items){
     await db.query("insert into um.memory_grants(preparation_id,item_id,item_revision,profile_id,author_id,purpose,recipient,active) values($1,$2,$3,$4,$5,$6,'chatgpt',true) on conflict(preparation_id,item_id) do update set item_revision=excluded.item_revision,active=true,granted_at=now()",[p.id,selected.itemId,selected.revision,p.profile_id,current.author_id,current.purpose]);
    }
    if(a.authorAllowed&&a.discourseAllowed&&!current.discourse_allowed){
     const {syncDiscourseMemory}=await import('./discourse.ts');
     for(const response of (await db.query("select r.* from um.discourse_responses r join um.courses c on c.id=r.course_id where c.preparation_id=$1 and r.state='submitted' and r.status<>'withdrawn' and r.activity->>'kind'='evaluation'",[p.id])).rows)await syncDiscourseMemory(db,response);
    }
    return {preparationId:p.id,profileId:p.profile_id,revision:r.rows[0].revision,authorized:a.authorAllowed};
   }
   ensure(task==='memory_save','TASK','Tarefa inválida.');
   const epoch=Number((await db.query('select um.memory_epoch($1,true) as epoch',[a.profileId])).rows[0].epoch);ensure(epoch===a.expectedEpoch,'MEMORY_EPOCH','As referências ou autorizações mudaram. Reabra antes de reenviar alterações antigas.',409);

   const old=(await db.query('select * from um.memory_items where id=$1 or (profile_id=$2 and question_key=$3) for update',[a.itemId,a.profileId,a.questionKey])).rows[0];
   ensure(!a.questionKey.startsWith('RG:')&&!old?.guided_reference_id,'GUIDED_ANSWER','Edite esta resposta pelo repertório guiado.');
   ensure(old?old.id===a.itemId&&old.profile_id===a.profileId&&old.question_key===a.questionKey&&old.revision===a.expectedRevision:a.expectedRevision===0,'CONFLICT','A referência mudou. Reabra sua resposta.',409);
   const derived=['questionnaire:','discourse:','profile_field:','legacy_form:'].some(prefix=>a.questionKey.startsWith(prefix));
   if(derived){ensure(old&&old.kind===a.kind&&(a.state==='deleted'&&a.value===null||a.state===old.semantic_state&&contentHash(a.value)===contentHash(old.value)),'ANSWER','Edite a resposta no questionário ou na atividade de origem. Aqui você pode restringir seu uso ou excluí-la.');}
   else if(a.questionKey.startsWith('reference:')){
    ensure(old&&old.question_key==='reference:'+old.id&&(await db.query('select 1 from um.memory_references where item_id=$1',[old.id])).rowCount,'REFERENCE','Confirme a separação a partir do relato original.');
    ensure(['answered','draft'].includes(a.state)?reference.safeParse(a.value).success:a.value===null,'ANSWER','Informe o nome e a descrição desta referência, ou um estado sem resposta.');
   }else validateBankAnswer(a.questionKey,a.state,a.value);
   if((a.questionKey==='QFP-14'||a.questionKey.startsWith('QFP-14:'))&&a.value){
    const index=a.value.referenceIndex;
    ensure(a.questionKey===`QFP-14:${a.value.referenceId}${index===undefined?'':':'+index}`,'REFERENCE','A familiaridade deve ser registrada separadamente para cada referência.');
    const reference=(await db.query("select id,revision,question_key,value from um.memory_items where id=$1 and profile_id=$2 and semantic_state='answered' and kind='repertoire' and question_key not like 'QFP-14%' and question_key not in ('QFP-00','QFP-15')",[a.value.referenceId,a.profileId])).rows[0];ensure(reference,'REFERENCE','Escolha uma referência própria de repertório já registrada.');
    const list=Array.isArray(reference.value)&&reference.value.every((x:any)=>x&&typeof x==='object'&&typeof x.name==='string');
    ensure(list?index!==undefined&&index<reference.value.length||old&&contentHash(old.value)===contentHash(a.value):index===undefined,'REFERENCE','Selecione separadamente o interesse desta lista. Uma resposta sobre o conjunto não descreve cada referência.');
   }
   // Authorize and validate first: a coincident value cannot make stale input valid.
   if(old&&old.kind===a.kind&&old.semantic_state===a.state&&old.private_only===a.privateOnly&&sameMemoryValue(a.questionKey,a.value,old.value))
    return {profileId:a.profileId,itemId:old.id,revision:old.revision,epoch,unchanged:true};
   if(old)await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
   if(derived&&a.state==='deleted'){
    // Write the tombstone first: an origin trigger must not resurrect or revise it.
    const row=(await db.query("update um.memory_items set semantic_state='deleted',value=null,revision=revision+1,updated_at=now() where id=$1 returning revision",[old.id])).rows[0];
    await db.query('select um.erase_memory_origin($1)',[old.id]);
    return {profileId:a.profileId,itemId:old.id,revision:row.revision,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
   }
   const provenance=derived||a.questionKey.startsWith('reference:')?old.provenance:{origin:identity.study?'holder_code':'holder_app',bankVersion:profileBank.version,questionId:a.questionKey,recordedAt:new Date().toISOString(),meaning:'declared_not_mastery'};
   const row=(await db.query('insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance,private_only) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do update set semantic_state=excluded.semantic_state,value=excluded.value,provenance=excluded.provenance,private_only=excluded.private_only,revision=um.memory_items.revision+1,updated_at=now() returning revision',[a.itemId,a.profileId,a.questionKey,old?.bank_version??profileBank.version,a.kind,a.state,a.value===null?null:JSON.stringify(a.value),JSON.stringify(provenance),a.privateOnly])).rows[0];
   return {profileId:a.profileId,itemId:a.itemId,revision:row.revision,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  });
 });
}
