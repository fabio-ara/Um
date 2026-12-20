import {requireMemoryPlan,memoryPlanSnapshot,selectedApprovedEntries} from './memory-plan.ts';
import {incorporateRepertoire} from './course-prompt-responsibilities.ts';
import {validateActivityAnswerKey} from './activity-answer.ts';
import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {transaction,operation,priorOperation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {courseMetadataSchema,coursePlanSchema,courseScreenSchema,type CourseScreen,type CoursePlan,type CoursePackage} from './course-contracts.ts';
import {coursePromptTemplateRevision,promptHash} from './course-prompts.ts';
import {sourceView} from './sources.ts';
import {validateAnchor} from './anchors.ts';
import {config} from './config.ts';
import {courseInspectionSchema,validateCourseInspection,inspectionFindings} from './course-inspection.ts';
import {profilePreparationGuide,courseReviewGuide,courseProductionGuide} from './course-authoring-guide.ts';
import {editionRow,validateEditorialRevision} from './course-editions.ts';
import {validateCurriculum} from './curriculum.ts';
const title=z.string().trim().min(1).max(500),text=z.string().trim().min(1).max(12000);
const page={offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(50).default(20)};
const promptPageInput={textOffset:z.number().int().nonnegative().default(0),textLimit:z.number().int().min(256).max(12000).default(6000),expectedHash:z.string().regex(/^[a-f0-9]{64}$/).optional()};
const draftInput={operationId:id,draftId:id,expectedRevision:revision};
export const courseSchemas={
 course_list:z.strictObject({profileId:id,query:z.string().max(200).default(''),...page}),
 course_context_get:z.strictObject({courseId:id,publicationRevision:revision}),
 course_get:z.strictObject({courseId:id,editionId:id.optional(),publicationRevision:revision.optional()}),
 course_create:z.strictObject({operationId:id,profileId:id,title,metadata:courseMetadataSchema,preparationId:id.optional()}),
 course_update:z.strictObject({operationId:id,courseId:id,expectedRevision:revision,title,metadata:courseMetadataSchema}),
 course_delete:z.strictObject({operationId:id,courseId:id,expectedRevision:revision}),
 course_prompt_get:z.strictObject({kind:z.enum(['pedagogical','editorial']).optional(),view:z.enum(['all','current']).default('all'),...page,...promptPageInput}),
 course_prompt_save:z.strictObject({operationId:id,kind:z.enum(['pedagogical','editorial']),expectedRevision:z.number().int().nonnegative(),text:z.string().trim().min(1).max(40000).optional(),restoreDefault:z.boolean().default(false)}),
 course_draft_create:z.strictObject({operationId:id,courseId:id,expectedPublishedRevision:z.number().int().nonnegative(),useCurrentPrompts:z.boolean().default(false),nextStep:text,editionId:id.optional(),changeKind:z.enum(['new_edition','editorial','conceptual']).default('conceptual'),changeReason:text.default('Continuidade da preparação.'),editionTitle:title.optional(),editionScope:z.enum(['complete','focused']).default('complete'),scopeDescription:z.string().max(12000).default(''),contextIds:z.array(id).max(100).default([])}),
 course_draft_get:z.strictObject({draftId:id,view:z.enum(['full','prompts']).default('full'),kind:z.enum(['pedagogical','editorial']).optional(),...promptPageInput}),
 course_items:z.strictObject({draftId:id,expectedRevision:revision,...page}),
 course_draft_save:z.strictObject({...draftInput,plan:coursePlanSchema.optional(),screens:z.array(courseScreenSchema).max(20).default([]),remove:z.array(id).max(20).default([]),refreshInputs:z.boolean().default(false),contextIds:z.array(id).max(100).optional(),nextStep:text}),
 course_production_complete:z.strictObject({...draftInput}),
 course_review_read:z.strictObject({...draftInput,...page}),
 course_inspect:z.strictObject({...draftInput,report:courseInspectionSchema}),
 course_publish:z.strictObject({...draftInput}),
 course_abandon:z.strictObject({...draftInput}),
 course_source_get:z.strictObject({courseId:id,publicationRevision:revision,sourceId:id,...page}),
};
export const courseReadTasks=new Set(['course_list','course_context_get','course_get','course_prompt_get','course_draft_get','course_items','course_source_get']);
export async function courseRow(db:Transaction,courseId:string,admin=false){
 const row=(await db.query('select * from um.courses where id=$1',[courseId])).rows[0];ensure(row,'NOT_FOUND','Curso indisponível.',404);
 if(admin)ensure((await db.query('select um.course_admin($1) as allowed',[courseId])).rows[0].allowed,'FORBIDDEN','Administração do curso indisponível.',403);return row;
}
export async function coursePackage(db:Transaction,courseId:string,version?:number){
 const c=await courseRow(db,courseId);const row=(await db.query('select p.package,p.withdrawn,p.edition_id,e.ordinal,e.title as edition_title,e.scope from um.course_publications p join um.course_editions e on e.id=p.edition_id where p.course_id=$1 and p.revision=$2',[c.id,version??c.active_revision])).rows[0];ensure(row,'NOT_FOUND','Curso ainda não publicado.',404);ensure(!row.withdrawn,'CONTEXT_REVOKED','Esta edição foi retirada porque uma referência pessoal deixou de estar autorizada.',403);
 const allowed=(await db.query('select * from um.course_source_permissions($1)',[c.id])).rows;
 const pkg=row.package;ensure(Object.keys(pkg.sourceRevisions).every(id=>allowed.some(s=>s.id===id)),'RIGHTS','Uma fonte deste curso deixou de estar autorizada.',403);
 const manifest=pkg.contextManifest??[];
 ensure(Array.isArray(manifest)&&manifest.every((ref:any)=>typeof ref.id==='string'&&Number.isInteger(ref.revision)&&ref.revision>0)&&new Set(manifest.map((ref:any)=>ref.id)).size===manifest.length,'CONTEXT_REVOKED','O manifesto de referências desta publicação está inválido.',403);
 ensure(!manifest.length||c.preparation_id,'CONTEXT_REVOKED','Esta publicação não conserva a preparação que autorizou suas referências.',403);
 return {...pkg,editionId:row.edition_id,editionOrdinal:row.ordinal,editionTitle:row.edition_title,editionScope:row.scope,offlineAllowed:pkg.offlineAllowed&&allowed.every(s=>s.offline_allowed)} as CoursePackage&{sourceDocuments:any[]};
}
async function validateRecipientSources(db:Transaction,c:any){
 // Seeing a private source as its author does not authorize delivery to the
 // profile's student. Personal preparation sources use the separate consent
 // and immutable-excerpt path; do not widen source_access here.
 const blocked=(await db.query(`select s.id from um.sources s cross join um.profiles p
  where p.id=$1 and s.id=any($2::uuid[]) and s.preparation_id is null
  and s.metadata->'rights'->>'status'='private-use'
  and (s.owner_id is distinct from p.holder_id or exists(
   select 1 from um.study_codes code where code.profile_id=p.id
    and $3=any(code.course_ids) and not code.revoked and code.expires_at>now()))`,[c.profile_id,c.metadata.sourceIds,c.id])).rows;
 ensure(!blocked.length,'RIGHTS','Uma fonte de uso privado não pode ser entregue ao destinatário deste curso. Confira os direitos ou substitua a fonte antes de publicar.',403);
}
async function currentPrompts(db:Transaction,accountId:string){
 const result:any={};for(const kind of ['pedagogical','editorial'] as const){
  const row=(await db.query('select revision,body from um.course_prompts where account_id=$1 and kind=$2 order by revision desc limit 1',[accountId,kind])).rows[0];
  const template=(await db.query('select revision,body,sha256 from um.course_prompt_templates where kind=$1 and revision=$2',[kind,coursePromptTemplateRevision])).rows[0];
  ensure(template,'CONFIGURATION','Padrões de autoria ainda não migrados.',503);
  ensure(template.sha256===promptHash(template.body),'CONFIGURATION','Identidade do padrão de autoria inconsistente.',503);
  result[kind]=row?{revision:row.revision,text:row.body,hash:promptHash(row.body)}:{revision:0,templateRevision:template.revision,text:template.body,hash:template.sha256};
 }return result;
}
function promptPage(prompt:any,a:{textOffset:number;textLimit:number;expectedHash?:string}){
 ensure(a.textOffset===0||a.expectedHash,'VALIDATION','Informe o hash da primeira página para continuar.');
 ensure(!a.expectedHash||a.expectedHash===prompt.hash,'CONFLICT','O prompt mudou. Reinicie a leitura.',409);
 const characters=Array.from(prompt.text as string),end=Math.min(a.textOffset+a.textLimit,characters.length);
 return {...prompt,text:characters.slice(a.textOffset,end).join(''),textOffset:a.textOffset,totalCharacters:characters.length,nextTextOffset:end<characters.length?end:null,hashScope:'complete_text',textComplete:a.textOffset===0&&end===characters.length};
}
type CourseInputs={memoryPlan?:Awaited<ReturnType<typeof memoryPlanSnapshot>>;courseRevision:number;sourceRevisions:Record<string,number>;preparationId?:string;memory?:{id:string;revision:number}[];studyEvidence?:boolean;profileRevision?:number;submissions?:any[]};
async function inputs(db:Transaction,c:any,contextIds?:string[]):Promise<CourseInputs>{
 const p=(await db.query('select revision from um.profiles where id=$1',[c.profile_id])).rows[0];
 const sources=(await db.query('select s.id,s.revision,s.memory_context from um.sources s join um.course_sources cs on cs.source_id=s.id where cs.course_id=$1 and s.id=any($2::uuid[]) order by s.id',[c.id,c.metadata.sourceIds])).rows;
 ensure(sources.length===c.metadata.sourceIds.length,'SOURCE_REQUIRED','Fontes indisponíveis.',409);
 if(c.preparation_id){
  const memoryPlan=await memoryPlanSnapshot(db,c.preparation_id),studyEvidence=(await db.query('select study_evidence_allowed from um.preparations where id=$1',[c.preparation_id])).rows[0].study_evidence_allowed;
  const ids=[...new Set([...(contextIds??[]),...(memoryPlan?.context.map(m=>m.itemId)??[]),...sources.flatMap(s=>(s.memory_context??[]).map((m:any)=>m.id as string))])];
  const memory=await selectedApprovedEntries(db,c.preparation_id,ids);
  for(const ref of memoryPlan?.context??[])ensure(memory.some(entry=>entry.id===ref.itemId&&entry.revision===ref.revision),'CONTEXT_REVOKED','O plano depende de uma entrada não aprovada na revisão exata.',409);
  return {preparationId:c.preparation_id,...(memoryPlan?{memoryPlan}:{}),...(studyEvidence?{studyEvidence:true}:{}),courseRevision:c.revision,sourceRevisions:Object.fromEntries(sources.map(s=>[s.id,s.revision])),memory:memory.map(({id,revision})=>({id,revision})).sort((a,b)=>a.id.localeCompare(b.id)||a.revision-b.revision)};
 }
 return {profileRevision:p.revision,courseRevision:c.revision,sourceRevisions:Object.fromEntries(sources.map(s=>[s.id,s.revision])),submissions:(await db.query('select id,form_revision from um.questionnaire_answers where profile_id=$1 order by created_at,id',[c.profile_id])).rows};
}
async function trackMemory(db:Transaction,draftId:string,entries:{id:string;revision:number}[]=[]){
 await db.query('delete from um.memory_derivations where draft_id=$1',[draftId]);
 for(const entry of entries)await db.query('insert into um.memory_derivations(item_id,item_revision,draft_id) values($1,$2,$3)',[entry.id,entry.revision,draftId]);
}
async function draftRow(db:Transaction,draftId:string){const d=(await db.query('select * from um.course_drafts where id=$1 for update',[draftId])).rows[0];ensure(d,'NOT_FOUND','Preparação indisponível.',404);return d;}
async function items(db:Transaction,draftId:string){return (await db.query('select id,body,hash from um.course_items where draft_id=$1 order by id',[draftId])).rows as {id:string;body:CourseScreen;hash:string}[];}
const learningContent=(s:CourseScreen)=>({blocks:s.blocks,knowledgeIds:s.knowledgeIds,activity:s.activity,discourse:s.discourse,reviewActivity:s.reviewActivity,retrievalVariants:s.retrievalVariants,learningRevision:s.learningRevision??1});
export function learningHashes(screens:CourseScreen[],previous?:CoursePackage){
 return Object.fromEntries(screens.map(s=>{
  const old=previous?.screens?.find(x=>x.id===s.id),prior=old&&previous?.screenHashes?.[s.id],hash=contentHash(learningContent(s));
  // Keep valid historical credit for identical learning content, including 0.2
  // packages. Changing an explanation/question invalidates credit automatically.
  return [s.id,old&&prior&&contentHash(learningContent(old))===hash?prior:contentHash({id:s.id,content:hash})];
 }));
}
export function validateCourse(plan:CoursePlan,screens:CourseScreen[]){
 const screenMap=new Map(screens.map(s=>[s.id,s]));ensure(screenMap.size===screens.length,'DUPLICATE','Tela repetida.');
 const topicIds=new Set<string>(),ordered:string[]=[];
 for(const t of plan.topics){ensure(!topicIds.has(t.id),'DUPLICATE','Assunto repetido.');topicIds.add(t.id);for(const screenId of t.screenIds){ensure(screenMap.get(screenId)?.topicId===t.id,'COVERAGE','Tela ausente ou em outro assunto.');ordered.push(screenId);}}
 ensure(new Set(ordered).size===ordered.length&&ordered.length===screens.length,'COVERAGE','Cada tela deve aparecer uma vez no índice.');
 if(plan.learningBlocks){
  const covered:string[]=[],priorBlocks=new Set<string>();
  for(const b of plan.learningBlocks){ensure(!priorBlocks.has(b.id)&&b.prerequisiteBlockIds.every(p=>priorBlocks.has(p)),'PREREQUISITE','Blocos repetidos ou pré-requisitos fora da ordem.');priorBlocks.add(b.id);
   ensure(b.screenIds.every(id=>screenMap.get(id)?.topicId===b.topicId&&screenMap.get(id)!.knowledgeIds.every(k=>b.knowledgeIds.includes(k))),'CURRICULUM','Tela fora do assunto ou dos conhecimentos de seu bloco.');covered.push(...b.screenIds);
  }
  ensure(contentHash(covered)===contentHash(ordered),'CURRICULUM','Cada tela precisa integrar exatamente um bloco, na ordem do índice.');
 }
 ensure(new Set(plan.requirements.map(r=>r.id)).size===plan.requirements.length,'DUPLICATE','Item de edital repetido.');
 for(const r of plan.requirements)ensure(r.screenIds.length&&r.screenIds.every(s=>screenMap.has(s)),'COVERAGE','Item do edital sem desenvolvimento.');
 const activityIds=new Set<string>();
 for(const s of screens){
  ensure(s.blocks.length||s.activity||s.discourse,'CONTENT','Tela sem conteúdo.');
  ensure(s.references.length,'SOURCE_REQUIRED','Cada tela deve indicar ao menos uma passagem de sustentação.');
  for(const b of s.blocks){if(b.type==='image'||b.type==='diagram'){const u=new URL(b.url);ensure(u.protocol==='https:'&&!u.username&&!u.password,'UNSAFE_URL','Imagem exige HTTPS sem credenciais.');}if(b.type==='table')ensure(b.rows.every(r=>r.length===b.headers.length),'TABLE','Tabela com colunas inconsistentes.');}
  for(const q of [s.activity,s.reviewActivity,...s.retrievalVariants??[]].filter(Boolean)){
   ensure(!activityIds.has(q!.id),'DUPLICATE','Atividade repetida.');activityIds.add(q!.id);
   ensure(s.knowledgeIds.includes(q!.knowledgeId),'SCOPE','Atividade fora dos conhecimentos da tela.');
   validateActivityAnswerKey(q!);
  }
  ensure(!s.reviewActivity||s.activity&&s.reviewActivity.knowledgeId===s.activity.knowledgeId,'SCOPE','Revisão deve trabalhar o mesmo conhecimento.');
  if(s.discourse){ensure(!activityIds.has(s.discourse.id),'DUPLICATE','Atividade repetida.');activityIds.add(s.discourse.id);ensure(new Set(s.discourse.knowledgeIds).size===s.discourse.knowledgeIds.length&&s.discourse.knowledgeIds.every(k=>s.knowledgeIds.includes(k)),'SCOPE','Discursiva fora dos conhecimentos da tela.');}
  for(const variant of s.retrievalVariants??[])ensure(variant.prerequisiteScreenIds.every(id=>screenMap.has(id)),'PREREQUISITE','Variante depende de tela inexistente.');
  ensure(!s.retrievalVariants?.length||plan.retrievalPolicy,'RETRIEVAL_POLICY','Variantes exigem política de retomada versionada.');
 }
 return ordered;
}
export async function courseTask(identity:Identity,task:keyof typeof courseSchemas,input:unknown):Promise<unknown>{
 const a=courseSchemas[task].parse(input) as any;
 // Read immutable source bytes before acquiring the publication locks. This
 // avoids holding every connection while nested Storage reads wait for the pool.
 let publicationPreparationId:string|undefined;
 const preparedSources=new Map<string,Awaited<ReturnType<typeof sourceView>>>();
 if(task==='course_publish'){
  const preflight=await transaction(identity,async db=>{const draft=await draftRow(db,a.draftId),course=await courseRow(db,draft.course_id,true);const replay=await priorOperation(db,identity,a.operationId,task,a);return {course,replay};});
  if(preflight.replay)return preflight.replay;
  publicationPreparationId=preflight.course.preparation_id;
  for(const sourceId of preflight.course.metadata.sourceIds)preparedSources.set(sourceId,await sourceView(identity,sourceId));
 }
 return transaction(identity,async db=>{
  if(task==='course_publish'&&publicationPreparationId)await db.query('select um.lock_authoring_memory($1)',[publicationPreparationId]);
  if(task==='course_prompt_get'){
   const current=await currentPrompts(db,identity.id);
   if(a.view==='current'){ensure(a.kind,'VALIDATION','Escolha o prompt pedagógico ou editorial.');return {productionGuide:courseProductionGuide,current:{[a.kind]:promptPage(current[a.kind],a)}};}
   return {productionGuide:courseProductionGuide,preparationGuide:profilePreparationGuide,reviewGuide:courseReviewGuide,current,history:(await db.query('select kind,revision,body from um.course_prompts where account_id=$1 and ($2::text is null or kind=$2) order by kind,revision desc limit $3 offset $4',[identity.id,a.kind??null,a.limit,a.offset])).rows,templateHistory:(await db.query('select kind,revision,body,sha256 from um.course_prompt_templates where ($1::text is null or kind=$1) order by kind,revision desc limit $2 offset $3',[a.kind??null,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit};
  }
  if(task==='course_list'){
   const rows=(await db.query('select c.* from um.courses c where c.profile_id=$1 and c.title ilike $2 order by c.title,c.id limit $3 offset $4',[a.profileId,`%${a.query}%`,a.limit,a.offset])).rows.filter(c=>!identity.study||c.active_revision);
   for(const c of rows)c.editions=(await db.query('select e.*,p.data as progress from um.course_editions e left join um.course_edition_progress p on p.edition_id=e.id where e.course_id=$1 order by e.ordinal',[c.id])).rows;
   return {items:rows,offset:a.offset,limit:a.limit};
  }
  if(task==='course_context_get'){
   ensure((await db.query('select um.course_student($1) as allowed',[a.courseId])).rows[0].allowed,'FORBIDDEN','Este contexto é consultado pelo estudante no Um.',403);
   const c=await courseRow(db,a.courseId),pkg=await coursePackage(db,a.courseId,a.publicationRevision),publication=(await db.query('select prompts from um.course_publications where course_id=$1 and revision=$2',[a.courseId,a.publicationRevision])).rows[0];
   const manifest=pkg.contextManifest??[];
   ensure(!manifest.length||c.preparation_id,'CONTEXT_REVOKED','Esta publicação não conserva a preparação que autorizou suas referências.',403);
   const projected=manifest.length?await selectedApprovedEntries(db,c.preparation_id,manifest.map(ref=>ref.id)):[];
   const items=manifest.map(ref=>projected.find(item=>item.id===ref.id&&item.revision===ref.revision)).filter(Boolean);
   return {courseId:a.courseId,editionId:pkg.editionId,publicationRevision:pkg.revision,prompts:publication.prompts,context:items,contextItems:manifest.length,limitedContext:items.length<manifest.length,notice:'Textos e referências aplicados a esta publicação. Eles não são uma certificação de qualidade. Cópias já recebidas fora do Um não podem ser apagadas pelo aplicativo.'};
  }
  if(task==='course_get'){
   const c=await courseRow(db,a.courseId),edition=await editionRow(db,c.id,a.editionId),selectedRevision=a.publicationRevision??edition.latest_revision,pkg=selectedRevision?await coursePackage(db,c.id,selectedRevision):null;
   ensure(!a.editionId||!pkg||pkg.editionId===a.editionId,'SCOPE','A publicação não pertence à edição solicitada.');
   const drafts=identity.study?[]:(await db.query("select id,revision,status,next_step from um.course_drafts where course_id=$1 and status in ('writing','reviewing')",[c.id])).rows;
   return {course:c,edition,package:pkg?{...pkg,sourceDocuments:undefined}:null,drafts};
  }
  if(task==='course_source_get'){const pkg=await coursePackage(db,a.courseId,a.publicationRevision),source=pkg.sourceDocuments.find(s=>s.id===a.sourceId);ensure(source,'NOT_FOUND','Fonte não vinculada à revisão.',404);return {...source,rights:{...source.rights,offlineAllowed:pkg.offlineAllowed&&source.rights.offlineAllowed},blocks:source.blocks.slice(a.offset,a.offset+a.limit),total:source.blocks.length,offset:a.offset,limit:a.limit};}
  if(task==='course_create'){
   ensure(identity.channel!=='mcp'||a.preparationId,'PREPARATION_REQUIRED','Retome ou crie a preparação e confira a autorização do estudante antes de produzir o curso.',403);
   const allowed=a.preparationId?(await db.query('select um.preparation_author($1) as allowed',[a.preparationId])).rows[0].allowed:(await db.query('select um.profile_admin($1) as allowed',[a.profileId])).rows[0].allowed;
   ensure(allowed,'FORBIDDEN','Perfil ou preparação sem autorização de autoria.',403);
   if(a.preparationId){const prep=(await db.query('select objective from um.preparations where id=$1',[a.preparationId])).rows[0];ensure(prep&&prep.objective.purpose===a.metadata.purpose,'SCOPE','Finalidade da preparação incompatível.');if(a.metadata.purpose==='contest')for(const field of ['contest','role','discipline','notice','noticeVersion'])ensure(prep.objective[field]===a.metadata[field],'SCOPE','Confirme o escopo desta preparação antes de criar o curso.');}
  }
  if(task==='course_delete'){const prior=await priorOperation<any>(db,identity,a.operationId,task,a);if(prior){ensure((await db.query('select um.profile_admin($1) as allowed',[prior.result.profileId])).rows[0].allowed,'FORBIDDEN','Perfil sem autorização vigente.',403);return prior;}}
  const d=a.draftId?await draftRow(db,a.draftId):null;
  const c=a.courseId||d?await courseRow(db,a.courseId??d.course_id,true):null;
  if(task==='course_draft_get'){
   if(a.view==='prompts'){ensure(a.kind,'VALIDATION','Escolha o prompt pedagógico ou editorial.');return {productionGuide:courseProductionGuide,draft:{id:d.id,revision:d.revision,status:d.status,prompts:{[a.kind]:promptPage(d.prompts[a.kind],a)}}};}
   return {productionGuide:courseProductionGuide,reviewGuide:courseReviewGuide,draft:d,count:(await db.query('select count(*)::int as total from um.course_items where draft_id=$1',[d.id])).rows[0].total,inspections:(await db.query('select id,revision,report,created_at from um.course_inspections where draft_id=$1 order by created_at desc,id desc limit 10',[d.id])).rows.map(x=>({...x,report:{...x.report,findings:inspectionFindings(x)}}))};
  }
  if(task==='course_items'){ensure(d.revision===a.expectedRevision,'CONFLICT','Preparação mudou.',409);const rows=(await items(db,d.id)).slice(a.offset,a.offset+a.limit);return {revision:d.revision,items:rows,offset:a.offset,limit:a.limit,total:(await items(db,d.id)).length};}
  let readItems:any[]|undefined;
  const receipt=await operation(db,identity,a.operationId,task,a,async()=>{
   if(task==='course_prompt_save'){
    await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`${identity.id}:prompt:${a.kind}`]);const current=(await currentPrompts(db,identity.id))[a.kind];ensure(current.revision===a.expectedRevision,'CONFLICT','Orientação mudou.',409);ensure(a.restoreDefault||a.text,'VALIDATION','Informe o texto ou restaure o padrão.');
    const template=a.restoreDefault?(await db.query('select body from um.course_prompt_templates where kind=$1 and revision=$2',[a.kind,coursePromptTemplateRevision])).rows[0]:null;
    await db.query('insert into um.course_prompts values($1,$2,$3,$4)',[identity.id,a.kind,current.revision+1,template?.body??incorporateRepertoire(a.kind,a.text)]);return {kind:a.kind,revision:current.revision+1};
   }
   if(task==='course_create'||task==='course_update'){
    if(c)ensure(c.revision===a.expectedRevision,'CONFLICT','Curso mudou.',409);
    for(const sourceId of a.metadata.sourceIds)ensure((await db.query('select id from um.sources where id=$1',[sourceId])).rowCount,'SOURCE_REQUIRED','Fonte não autorizada.',403);
    const row=task==='course_create'?(await db.query('insert into um.courses(profile_id,author_id,title,metadata,preparation_id) values($1,$2,$3,$4,$5) returning *',[a.profileId,identity.id,a.title,JSON.stringify(a.metadata),a.preparationId??null])).rows[0]:(await db.query('update um.courses set title=$2,metadata=$3,revision=revision+1 where id=$1 and revision=$4 returning *',[c.id,a.title,JSON.stringify(a.metadata),a.expectedRevision])).rows[0];ensure(row,'CONFLICT','Curso mudou.',409);
    for(const sourceId of a.metadata.sourceIds)await db.query('insert into um.course_sources values($1,$2) on conflict do nothing',[row.id,sourceId]);
    if(row.preparation_id)await db.query('update um.preparations set course_id=$2,revision=revision+1,updated_at=now() where id=$1',[row.preparation_id,row.id]);
    return {courseId:row.id,profileId:row.profile_id,revision:row.revision};
   }
   if(task==='course_delete'){ensure(c.revision===a.expectedRevision,'CONFLICT','Curso mudou.',409);await db.query('delete from um.courses where id=$1',[c.id]);return {courseId:c.id,profileId:c.profile_id,deleted:true};}
   if(task==='course_draft_create'){
    await db.query('select id from um.courses where id=$1 for update',[c.id]);ensure((c.active_revision??0)===a.expectedPublishedRevision,'CONFLICT','Publicação mudou.',409);
    let edition=await editionRow(db,c.id,a.editionId);
    const prev=edition.latest_revision?(await db.query('select package,prompts from um.course_publications where course_id=$1 and revision=$2 and not withdrawn',[c.id,edition.latest_revision])).rows[0]:null;
    if(a.changeKind==='new_edition'){
     ensure(prev,'EDITION','Publique a primeira edição antes de criar outra.');
     ensure(a.editionScope!=='focused'||a.scopeDescription.trim().length>0,'SCOPE','Informe o recorte da revisão focal.');
     edition=(await db.query("insert into um.course_editions(course_id,ordinal,title,scope,scope_description) select $1,coalesce(max(ordinal),0)+1,$2,$3,$4 from um.course_editions where course_id=$1 returning *",[c.id,a.editionTitle??`Edição ${(await db.query('select max(ordinal)::int as n from um.course_editions where course_id=$1',[c.id])).rows[0].n+1}`,a.editionScope,a.scopeDescription])).rows[0];
    }else if(!prev){
     ensure(a.editionScope!=='focused'||a.scopeDescription.trim().length>0,'SCOPE','Informe o recorte da revisão focal.');
     edition=(await db.query('update um.course_editions set title=$2,scope=$3,scope_description=$4 where id=$1 returning *',[edition.id,a.editionTitle??edition.title,a.editionScope,a.scopeDescription])).rows[0];
    }
    ensure(a.changeKind!=='editorial'||prev&&a.changeReason.length>=30,'EDITORIAL_REASON','Descreva a correção editorial de uma edição publicada.');
    const draftInputs=await inputs(db,c,a.contextIds);
    const canCopyPrevious=!prev||!c.preparation_id||(prev.package.contextManifest??[]).every((m:any)=>draftInputs.memory?.some((selected:any)=>selected.id===m.id&&selected.revision===m.revision));
    const r=(await db.query('insert into um.course_drafts(course_id,base_revision,plan,prompts,inputs,next_step,edition_id,change_kind,change_reason) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id',[c.id,c.active_revision??0,prev&&canCopyPrevious?JSON.stringify(prev.package.plan):null,JSON.stringify(prev&&!a.useCurrentPrompts?prev.prompts:await currentPrompts(db,identity.id)),JSON.stringify(draftInputs),a.nextStep,edition.id,a.changeKind,a.changeReason])).rows[0];
    await trackMemory(db,r.id,draftInputs.memory);
    for(const s of canCopyPrevious?prev?.package.screens??[]:[])await db.query('insert into um.course_items values($1,$2,$3,$4)',[r.id,s.id,JSON.stringify(s),contentHash(s)]);
    return {draftId:r.id,courseId:c.id,profileId:c.profile_id,editionId:edition.id,revision:1};
   }
   ensure(d&&d.revision===a.expectedRevision,'CONFLICT','Preparação mudou.',409);ensure(['writing','reviewing'].includes(d.status),'IMMUTABLE','Preparação encerrada.',409);
   if(task==='course_abandon'){await db.query("update um.course_drafts set status='abandoned',revision=revision+1 where id=$1",[d.id]);return {draftId:d.id,courseId:c.id,profileId:c.profile_id,abandoned:true};}
   if(task==='course_draft_save'){
    if(a.screens.length)await requireMemoryPlan(db,c,a.screens);
    ensure(!a.contextIds||a.refreshInputs,'CONTEXT','Atualize as entradas ao mudar o contexto selecionado.');
    const refreshed=a.refreshInputs?await inputs(db,c,a.contextIds??d.inputs.memory?.map((m:any)=>m.id)):d.inputs;
    if(a.refreshInputs)await trackMemory(db,d.id,refreshed.memory);
    for(const screenId of a.remove)await db.query('delete from um.course_items where draft_id=$1 and id=$2',[d.id,screenId]);
    for(const s of a.screens)await db.query('insert into um.course_items values($1,$2,$3,$4) on conflict(draft_id,id) do update set body=excluded.body,hash=excluded.hash',[d.id,s.id,JSON.stringify(s),contentHash(s)]);
    ensure((await items(db,d.id)).length<=1000,'LIMIT','Curso excede 1.000 telas.');
    await db.query("update um.course_drafts set plan=coalesce($2,plan),inputs=$3,next_step=$4,revision=revision+1,status='writing',completed_revision=null where id=$1",[d.id,a.plan?JSON.stringify(a.plan):null,JSON.stringify(refreshed),a.nextStep]);return {draftId:d.id,courseId:c.id,profileId:c.profile_id,revision:d.revision+1};
   }
   const rows=await items(db,d.id),screens=rows.map(r=>r.body),plan=coursePlanSchema.parse(d.plan);validateCourse(plan,screens);await requireMemoryPlan(db,c,screens,true);await validateCurriculum(db,plan,c.metadata,(await editionRow(db,c.id,d.edition_id)).scope);
   for(const prompt of Object.values(d.prompts) as any[])if(prompt.hash!==undefined)ensure(prompt.hash===promptHash(prompt.text),'PROMPT_IDENTITY','Identidade dos padrões inconsistente. Crie nova preparação com useCurrentPrompts.',409);
   const fingerprint=contentHash({plan,items:rows.map(r=>({id:r.id,hash:r.hash})),inputs:d.inputs,prompts:d.prompts});
   if(task==='course_production_complete'){
    ensure(contentHash(await inputs(db,c,d.inputs.memory?.map((m:any)=>m.id)))===contentHash(d.inputs),'STALE_INPUTS','Perfil, respostas, curso ou fontes mudaram. Atualize as entradas e confira o conteúdo.',409);
    await validateRecipientSources(db,c);
    await db.query("update um.course_drafts set status='reviewing',completed_revision=revision, next_step='Reler todos os itens salvos e registrar parecer.' where id=$1",[d.id]);return {draftId:d.id,courseId:c.id,profileId:c.profile_id,revision:d.revision,total:rows.length};
   }
   ensure(d.status==='reviewing'&&d.completed_revision===d.revision,'REVIEW_REQUIRED','Conclua a produção antes de reler e inspecionar.',409);
   if(task==='course_review_read'){
    readItems=rows.slice(a.offset,a.offset+a.limit);
    for(const row of readItems)await db.query('insert into um.course_reads(draft_id,item_id,hash,reader_id,revision) values($1,$2,$3,$4,$5) on conflict do nothing',[d.id,row.id,row.hash,identity.id,d.revision]);
    return {draftId:d.id,courseId:c.id,profileId:c.profile_id,revision:d.revision,offset:a.offset,limit:a.limit,total:rows.length,nextOffset:a.offset+a.limit<rows.length?a.offset+a.limit:null};
   }
   if(task==='course_inspect'){
    const read=(await db.query('select item_id,hash from um.course_reads where draft_id=$1 and reader_id=$2 and revision=$3',[d.id,identity.id,d.revision])).rows;ensure(rows.every(r=>read.some(x=>x.item_id===r.id&&x.hash===r.hash)),'READ_REQUIRED','Releia integralmente os itens atuais antes do parecer.',409);
    ensure(contentHash(await inputs(db,c,d.inputs.memory?.map((m:any)=>m.id)))===contentHash(d.inputs),'STALE_INPUTS','As entradas aprovadas ou fontes mudaram. Atualize o currículo, releia e reinspecione.',409);
    await validateCourseInspection(db,d,rows,plan,fingerprint,a.report);
    const r=(await db.query('insert into um.course_inspections(draft_id,revision,content_hash,report) values($1,$2,$3,$4) returning id',[d.id,d.revision,fingerprint,JSON.stringify(a.report)])).rows[0];
    const blocked=a.report.findings.some((f:any)=>f.blocking);
    await db.query('update um.course_drafts set next_step=$2 where id=$1',[d.id,blocked?'Corrigir achados impeditivos, concluir a produção e reler a nova revisão.':'Parecer registrado sem impedimentos. Publicar integralmente após conferir as entradas.']);
    return {draftId:d.id,courseId:c.id,profileId:c.profile_id,inspectionId:r.id,blocked};
   }
   ensure(task==='course_publish','TASK','Tarefa inválida.');
   await db.query('select id from um.profiles where id=$1 for share',[c.profile_id]);await db.query('select id from um.sources where id=any($1::uuid[]) for share',[c.metadata.sourceIds]);await db.query('select id from um.courses where id=$1 for update',[c.id]);
   const lockedCourse=await courseRow(db,c.id,true);
   ensure(lockedCourse.revision===c.revision&&contentHash(lockedCourse.metadata)===contentHash(c.metadata),'STALE_INPUTS','Curso mudou durante a publicação. Atualize e reinspecione.',409);
   await validateRecipientSources(db,c);
   ensure(contentHash(await inputs(db,c,d.inputs.memory?.map((m:any)=>m.id)))===contentHash(d.inputs),'STALE_INPUTS','Entradas mudaram. Atualize e reinspecione.',409);
   const inspection=(await db.query('select * from um.course_inspections where draft_id=$1 order by created_at desc,id desc limit 1',[d.id])).rows[0];ensure(inspection&&inspection.revision===d.revision&&inspection.content_hash===fingerprint&&!inspection.report.findings.some((f:any)=>f.blocking),'REVIEW_REQUIRED','Inspeção vigente sem pendências impeditivas é obrigatória.',409);
   ensure(courseInspectionSchema.safeParse(inspection.report).success,'REVIEW_REQUIRED','Reabra o conteúdo e complete o parecer por tela, item do edital e fonte.',409);
   await validateCourseInspection(db,d,rows,plan,fingerprint,inspection.report);
   const current=(await db.query('select active_revision from um.courses where id=$1',[c.id])).rows[0].active_revision??0;ensure(current===d.base_revision,'CONFLICT','Publicação mudou.',409);
   const sources=preparedSources;
   ensure(c.metadata.sourceIds.every((id:string)=>sources.get(id)?.revision===d.inputs.sourceRevisions[id]),'STALE_INPUTS','Fontes mudaram durante a preparação da publicação.',409);
   for(const s of screens)for(const anchor of s.references){const source=sources.get(anchor.sourceId);ensure(source,'SOURCE_REQUIRED','Fonte fora do curso.');validateAnchor(anchor,source);}
   const edition=await editionRow(db,c.id,d.edition_id);
   const previous=edition.latest_revision?(await db.query('select package from um.course_publications where course_id=$1 and revision=$2',[c.id,edition.latest_revision])).rows[0].package as CoursePackage:undefined;
   if(d.change_kind==='editorial')validateEditorialRevision(previous,plan,screens,d.change_reason);
   const pkg:CoursePackage&{sourceDocuments:any[]}={format:'um-course/2',courseId:c.id,profileId:c.profile_id,revision:current+1,editionId:edition.id,editionOrdinal:edition.ordinal,editionTitle:edition.title,editionScope:edition.scope,contextManifest:d.inputs.memory,memoryPlan:d.inputs.memoryPlan,title:c.title,metadata:c.metadata,plan,screens,screenHashes:d.change_kind==='editorial'?previous!.screenHashes:learningHashes(screens,previous),sourceRevisions:d.inputs.sourceRevisions,offlineAllowed:[...sources.values()].every(s=>s.offlineAllowed),sourceDocuments:[...sources.values()].map(s=>({id:s.id,revision:s.revision,title:s.metadata.title,rights:s.metadata.rights,blocks:s.blocks.filter(b=>screens.some(screen=>screen.references.some(a=>a.sourceId===s.id&&a.elementId===b.id)))}))};
   await db.query('insert into um.course_publications(course_id,revision,package,prompts,inspection_id,edition_id,change_kind) values($1,$2,$3,$4,$5,$6,$7)',[c.id,current+1,JSON.stringify(pkg),JSON.stringify(d.prompts),inspection.id,edition.id,d.change_kind]);
   await db.query('update um.course_editions set latest_revision=$2 where id=$1',[edition.id,current+1]);
   await db.query('update um.courses set active_revision=$2 where id=$1',[c.id,current+1]);await db.query("update um.course_drafts set status='published',next_step='Publicado integralmente.' where id=$1",[d.id]);
   const courseUrl=new URL(config.origin);courseUrl.hash=new URLSearchParams({course:c.id,profile:c.profile_id,edition:edition.id}).toString();
   return {draftId:d.id,courseId:c.id,profileId:c.profile_id,editionId:edition.id,revision:current+1,published:true,courseUrl:courseUrl.href};
  });
  if(task==='course_review_read'&&!readItems){ensure(d.revision===a.expectedRevision,'CONFLICT','Preparação mudou. Releia a página atual.',409);readItems=(await items(db,d.id)).slice(a.offset,a.offset+a.limit);}
  if(task==='course_draft_create'){
   // Authorization and replay checks above also apply here. Deliver the saved
   // snapshot, never today's defaults, outside the immutable operation receipt.
   const saved=await draftRow(db,(receipt.result as {draftId:string}).draftId);
   return {...receipt,productionGuide:courseProductionGuide,appliedPrompts:saved.prompts};
  }
  return readItems?{...receipt,items:readItems,reviewGuide:courseReviewGuide}:receipt;
 });
}
