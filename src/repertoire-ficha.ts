import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure,AppError} from './errors.ts';
import {repertoireType,questionsFor,questionFor,type QuestionDefinition} from './repertoire-question-bank.ts';
import {storyReferences,saveStoryReference} from './repertoire-stories.ts';
import {naturalFields,naturalRoute,normalizeNaturalDetails} from './natural-bank.ts';
import {selectCanonicalIdentity} from './repertoire-presentation.ts';
import {presentRepertoireValue,repertoireSubjectLabel} from './repertoire-display.ts';
import {readRepertoire} from './repertoire-reading.ts';
import {reconcileAnchor,concisePreview} from './repertoire-text.ts';
import {fichaReadTasks as readNames,type Ficha,type FichaAnswer,type FichaQuestion} from './repertoire-ficha-types.ts';

const rev=z.number().int().nonnegative(),scope={profileId:id},write={...scope,operationId:id,expectedEpoch:rev};
export const fichaTimeSchema=z.strictObject({expression:z.string().max(2000).default(''),kind:z.enum(['expression','unknown','date','interval','age','relative','duration','frequency']).optional(),start:z.string().max(100).optional(),end:z.string().max(100).optional(),ageStart:z.number().min(0).max(200).optional(),ageEnd:z.number().min(0).max(200).optional(),approximate:z.boolean().optional(),certainty:z.string().max(500).optional(),frequency:z.string().max(500).optional(),duration:z.string().max(500).optional(),relation:z.enum(['before','after','during']).optional(),milestoneId:id.optional(),milestoneKind:z.enum(['occasion','phase']).optional()});
const reference=z.strictObject({id,label:z.string().trim().min(1).max(20000),kind:z.string().max(100).default('referencia'),collectionId:z.string().max(100).default('common.livre'),aliases:z.array(z.string().max(500)).max(100).default([]),description:z.string().max(20000).default(''),expectedRevision:rev.default(0)});
const anchor=z.strictObject({start:rev,end:rev,quote:z.string().max(2000000),prefix:z.string().max(200).optional(),suffix:z.string().max(200).optional(),state:z.enum(['linked','uncertain'])});
const link=z.strictObject({id,referenceId:id,expectedRevision:rev.default(0),role:z.string().max(500).default(''),direction:z.enum(['to','from','with']).default('with'),expression:z.string().max(20000).default(''),time:fichaTimeSchema.default({expression:''}),anchor:anchor.nullable().default(null)});
const occasion=z.strictObject({id,expectedRevision:rev.default(0),label:z.string().max(500).default(''),kind:z.enum(['event','habit','phase','change']).default('event'),time:fichaTimeSchema.default({expression:''}),parentId:id.nullable().default(null)});
const subject={fichaId:id,origin:z.enum(['reference','story','memory','self']).default('reference'),typeId:z.string().max(100).optional(),variant:z.string().max(100).nullable().optional()};
const option=z.strictObject({id:z.string().min(1).max(100),label:z.string().min(1).max(500)});
export const fichaSchemas={
 ficha_title_save:z.strictObject({...write,...subject,expectedRevision:rev,title:z.string().trim().min(1).max(500)}),
 ficha_time_marks:z.strictObject({...scope}),
 ficha_get:z.strictObject({...scope,...subject}),
 ficha_questions:z.strictObject({...scope,...subject,occasionId:id.nullable().default(null),includeArchived:z.boolean().default(false)}),
 ficha_answer_save:z.strictObject({...write,...subject,answerId:id,expectedRevision:rev,questionId:z.string().min(1).max(200),questionVersion:rev,value:z.unknown(),state:z.enum(['answered','unknown','skipped','unanswered']).default('answered'),nature:z.enum(['memory','hypothesis','reported','interpretation','unspecified','study']).default('memory'),certainty:z.string().max(500).default(''),time:fichaTimeSchema.default({expression:''}),occasion:occasion.optional(),occasionId:id.nullable().default(null),parentId:id.nullable().default(null),predecessorId:id.nullable().default(null),newSubject:reference.optional(),references:z.array(reference).max(50).default([]),links:z.strictObject({upsert:z.array(link).max(100).default([]),remove:z.array(z.strictObject({id,expectedRevision:rev})).max(100).default([])}).default({upsert:[],remove:[]}),legacy:z.strictObject({kind:z.enum(['story','memory']),id}).optional()}),
 ficha_question_save:z.strictObject({...write,...subject,questionId:id,expectedRevision:rev,prompt:z.string().trim().min(1).max(2000),type:z.enum(['text','time','reference','choices','rows','ordered']).default('text'),options:z.array(option).max(100).default([]),referenceKind:z.string().max(100).optional(),scope:z.enum(['focus','ficha','type','profile']).default('focus'),occasion:occasion.optional(),occasionId:id.nullable().default(null),archived:z.boolean().default(false)}),
 ficha_occasion_save:z.strictObject({...write,...subject,occasion}),
 ficha_impact:z.strictObject({...scope,origin:subject.origin.optional(),typeId:subject.typeId,kind:z.enum(['answer','occasion','question','ficha']),recordId:id}),
 ficha_remove:z.strictObject({...write,origin:subject.origin.optional(),typeId:subject.typeId,kind:z.enum(['answer','occasion','question','ficha']),recordId:id,expectedRevision:rev,impactHash:z.string().length(64),confirmed:z.literal(true),restore:z.boolean().default(false),detachMilestones:z.boolean().default(false)}),
 ficha_sources:z.strictObject({...scope,...subject,occasionId:id.optional()}),
 ficha_export:z.strictObject({...scope}),
 ficha_excerpt_save:z.strictObject({...write,preparationId:id,itemId:id,expectedRevision:rev,text:z.string().trim().min(1).max(20000),sources:z.array(z.strictObject({kind:z.enum(['answer','occasion','question','reference','story','memory']),id,revision:rev})).min(1).max(100)}),
};
export const fichaReadTasks=new Set<string>(readNames);
export const fichaAppOnly=Object.keys(fichaSchemas) as (keyof typeof fichaSchemas)[];
const epoch=async(db:Transaction,p:string,lock=false)=>Number((await db.query('select um.memory_epoch($1,$2) epoch',[p,lock])).rows[0].epoch);
const plain=(v:any):string=>typeof v==='string'?v:Array.isArray(v)?v.map(plain).join(' · '):v&&typeof v==='object'?Object.values(v).map(plain).join(' · '):'';
const questionDto=(q:any):FichaQuestion=>({id:q.id,version:q.revision,prompt:q.prompt,type:q.answer_type,options:q.options,referenceKind:q.reference_kind,scope:q.scope,occasionId:q.occasion_id,private:true,archived:q.archived});
const occasionDto=(o:any)=>({id:o.id,fichaId:o.ficha_id,label:o.label,kind:o.kind,time:o.time,parentId:o.parent_id,revision:o.revision});
const linkDto=(l:any,refs:any[])=>({id:l.id,referenceId:l.reference_id,role:l.role,direction:l.direction,expression:l.expression,time:l.time,anchor:l.anchor,revision:l.revision,label:refs.find(r=>r.id===l.reference_id)?.label??'Referência indisponível'});
async function privateQuestions(db:Transaction,p:string,f:any,occasionId:string|null,all=false){return (await db.query(`select * from um.repertoire_questions where profile_id=$1 and ($5 or not archived) and
 (scope='profile' or scope='type' and type_id=$2 or scope='ficha' and ficha_id=$3 or scope='focus' and ficha_id=$3 and occasion_id is not distinct from $4::uuid) order by created_at,id`,[p,f.typeId??f.type_id,f.id,occasionId,all])).rows.map(questionDto);}
function canonicalType(value:string){try{return repertoireType(value);}catch{throw new AppError('VALIDATION','Escolha um tipo de registro disponível.');}}
async function resolveFicha(db:Transaction,p:string,a:any,allowNew=false){
 const row=(await db.query('select * from um.repertoire_fichas where profile_id=$1 and id=$2',[p,a.fichaId])).rows[0];
 ensure(!row?.deleted_at,'NOT_FOUND','Registro retirado da coleção.',404);
 const origin=row?.origin??a.origin,sourceId=row?.source_id??a.fichaId;
 let source:any,label='',typeId=row?.type_id??a.typeId??'common.livre',reference:any;
 if(origin==='reference'){
  reference=(await storyReferences(db,p)).find(r=>r.id===sourceId);
  if(!reference){ensure(allowNew&&a.newSubject?.id===sourceId,'NOT_FOUND','Referência indisponível.',404);reference=a.newSubject;label=reference.label;}
  else{label=reference.label;if(!row&&!a.typeId){typeId=naturalRoute(reference.collection_id,reference.theme_id).collectionId;if(reference.collection_id==='common.livre'&&reference.kind)try{typeId=repertoireType(reference.kind).id;}catch{}}}
  source=reference;
 }else if(origin==='story'){
  source=(await db.query('select * from um.repertoire_stories where profile_id=$1 and id=$2 and deleted_at is null',[p,sourceId])).rows[0];ensure(source,'NOT_FOUND','Lembrança indisponível.',404);label=source.title||'Lembrança sem título';
 }else if(origin==='memory'){
  source=(await db.query("select * from um.memory_items where profile_id=$1 and id=$2 and semantic_state<>'deleted'",[p,sourceId])).rows[0];ensure(source&&!['chosen_excerpt','explanation_preferences'].includes(source.provenance?.purpose),'NOT_FOUND','Resposta indisponível.',404);label=typeof source.provenance?.collectionTitle==='string'?source.provenance.collectionTitle:'Resposta guardada';
 }else{ensure(sourceId===p,'FORBIDDEN','Este registro pertence ao perfil em uso.',403);source=(await db.query('select fields from um.profiles where id=$1',[p])).rows[0];label='Sobre mim';}
 const type=canonicalType(typeId);if(a.variant)questionsFor(typeId,a.variant);
 return {id:a.fichaId,origin,sourceId,typeId,variant:row?.variant??a.variant??null,label,revision:row?.revision??0,reference,source,row,type};
}
async function ensureFicha(db:Transaction,p:string,a:any){
 const f=await resolveFicha(db,p,a,true);
 if(!f.row){
  if(f.origin==='reference'&&a.newSubject)await saveStoryReference(db,p,{...a.newSubject,labelItemId:a.questionId==='identity.label'?a.answerId:undefined});
  await db.query('insert into um.repertoire_fichas(id,profile_id,origin,source_id,type_id,variant) values($1,$2,$3,$4,$5,$6)',[f.id,p,f.origin,f.sourceId,f.typeId,f.variant]);
 }
 return f;
}
/** Early versions projected RGC-001 as identity.label even when an explicit
 * identification existed. Interpret that projection by its stored provenance;
 * only an explicit edit repairs its question snapshot, preserving value/history. */
async function complementaryQuestion(db:Transaction,p:string,row:any):Promise<FichaQuestion|null>{
 if(row.question_id!=='identity.label'||!row.legacy_memory_id)return null;
 const source=(await db.query("select m.provenance from um.memory_items m where m.profile_id=$1 and m.id=$2 and m.provenance->>'questionId'='RGC-001' and exists(select 1 from um.memory_items i where i.profile_id=m.profile_id and i.guided_reference_id=m.guided_reference_id and i.id<>m.id and i.provenance->>'questionId'='identity.label' and i.semantic_state='answered' and i.guided_active)",[p,row.legacy_memory_id])).rows[0];
 return source?{...row.question_snapshot,id:'RGC-001',version:row.question_version,prompt:source.provenance.questionPrompt??source.provenance.prompt??'O que você lembra desta referência?',type:'text',provenance:source.provenance} as FichaQuestion:null;
}
function legacyMemory(m:any,f:any,canonicalId?:string):FichaAnswer{
 const identity=canonicalId?m.id===canonicalId:m.provenance?.questionId==='identity.label',questionId=identity?'identity.label':m.provenance?.fieldId??m.provenance?.questionId??m.question_key;
 let q:QuestionDefinition|undefined;try{q=questionFor(f.typeId,questionId,f.variant??undefined);}catch{}
 return {id:m.id,fichaId:f.id,questionId,questionVersion:1,prompt:q?.prompt??m.provenance?.questionPrompt??m.provenance?.prompt??'O que você lembra?',type:q?.type??(typeof m.value==='string'?'text':Array.isArray(m.value)?'rows':'text'),value:m.value,original:m.value,state:m.semantic_state==='answered'?'answered':m.semantic_state==='skipped'?'skipped':['dont_know','dont_remember'].includes(m.semantic_state)?'unknown':'unanswered',occasionId:null,parentId:null,predecessorId:null,nature:m.provenance?.origin==='holder_app'?'memory':'unspecified',certainty:'',time:{expression:''},revision:m.revision,links:[],provenance:m.provenance,question:q,legacy:{kind:'memory',id:m.id}};
}
export async function readFicha(db:Transaction,p:string,a:any):Promise<Ficha>{
 const f=await resolveFicha(db,p,a),refs=await storyReferences(db,p);
 const occasions=(await db.query('select * from um.repertoire_occasions where profile_id=$1 and ficha_id=$2 and deleted_at is null order by created_at,id',[p,f.id])).rows.map(occasionDto);
 const links=(await db.query('select l.* from um.repertoire_participations l join um.repertoire_answers a on a.id=l.answer_id where l.profile_id=$1 and a.ficha_id=$2 and l.deleted_at is null and a.deleted_at is null',[p,f.id])).rows;
 const storedAnswers=(await db.query('select * from um.repertoire_answers where profile_id=$1 and ficha_id=$2 and deleted_at is null order by created_at,id',[p,f.id])).rows;
 for(const r of storedAnswers){const q=await complementaryQuestion(db,p,r);if(q){r.question_id=q.id;r.question_snapshot=q;}}
 const answers:FichaAnswer[]=storedAnswers.map(r=>({id:r.id,fichaId:r.ficha_id,questionId:r.question_id,questionVersion:r.question_version,question:r.question_snapshot,provenance:r.question_snapshot.provenance,prompt:r.question_snapshot.prompt,type:r.question_snapshot.type,value:r.value,original:r.original,state:r.state,occasionId:r.occasion_id,parentId:r.parent_id,predecessorId:r.predecessor_id,nature:r.nature,certainty:r.certainty,time:r.time,revision:r.revision,links:links.filter(l=>l.answer_id===r.id).map(l=>linkDto(l,refs))}));
 if(f.origin==='reference'){
  const reading=await readRepertoire(db,p),group=reading.groups.find(g=>g.reference.id===f.id||g.sourceIds.includes(f.id)),ids=group?.sourceIds??[f.id];
  const projected=new Set((await db.query('select legacy_memory_id from um.repertoire_answers where profile_id=$1 and ficha_id=$2 and legacy_memory_id is not null',[p,f.id])).rows.map(r=>r.legacy_memory_id));
  const legacy=reading.items.filter(m=>ids.includes(m.guided_reference_id??'')&&m.guided_active!==false&&m.semantic_state!=='deleted'&&!['chosen_excerpt','explanation_preferences'].includes(m.provenance?.purpose));
  const canonical=selectCanonicalIdentity(legacy);
  answers.unshift(...legacy.filter(m=>!projected.has(m.id)&&!(m.id===canonical?.id&&answers.some(a=>a.questionId==='identity.label'))).map(m=>legacyMemory(m,f,canonical?.id)));
 }else if(f.origin==='story'){
  const s=f.source,links=(await db.query('select * from um.repertoire_story_links where profile_id=$1 and story_id=$2',[p,s.id])).rows;
  answers.unshift({id:s.id,fichaId:f.id,questionId:'occasion.what',questionVersion:1,prompt:'O que aconteceu?',type:'text',value:s.body,original:s.original,state:'answered',occasionId:null,parentId:null,predecessorId:null,nature:s.nature,certainty:s.metadata?.certainty??'',time:s.metadata?.fichaTime??{expression:s.time_expression},revision:s.revision,links:links.map(l=>linkDto({...l,direction:l.direction??'with',time:l.time??{expression:''},revision:s.revision},refs)),legacy:{kind:'story',id:s.id},history:(await db.query('select revision,snapshot,recorded_at from um.repertoire_story_history where story_id=$1 order by revision',[s.id])).rows});
 }else if(f.origin==='memory'&&!(await db.query('select 1 from um.repertoire_answers where profile_id=$1 and legacy_memory_id=$2',[p,f.sourceId])).rowCount)answers.unshift(legacyMemory(f.source,f));
 for(const answer of answers){
  const history=(await db.query('select revision,snapshot,recorded_at from um.repertoire_ficha_history where profile_id=$1 and record_id=$2 and kind=$3 order by revision',[p,answer.id,answer.legacy?.kind??'answer'])).rows;
  if(answer.legacy?.kind==='memory'){const prior=(await db.query('select revision,value,recorded_at from um.guided_answer_history where profile_id=$1 and item_id=$2 order by revision',[p,answer.id])).rows;const all=[...prior.map(h=>({...h,snapshot:{value:h.value}})),...history].sort((a,b)=>a.revision-b.revision);answer.history=all;answer.original=all[0]?.snapshot.value??answer.original;}else if(!answer.legacy)answer.history=history;
 }
 const incoming=(await db.query(`select l.id,l.role,l.answer_id,a.ficha_id,f.origin from um.repertoire_participations l join um.repertoire_answers a on a.id=l.answer_id join um.repertoire_fichas f on f.id=a.ficha_id where l.profile_id=$1 and l.reference_id=$2 and l.deleted_at is null and a.deleted_at is null and f.deleted_at is null order by a.created_at,l.id`,[p,f.sourceId])).rows;
 if(f.origin==='reference'){const oldLinks=(await db.query('select l.id,l.role,s.id story_id,s.title,s.body from um.repertoire_story_links l join um.repertoire_stories s on s.id=l.story_id where l.profile_id=$1 and l.reference_id=$2 and s.deleted_at is null',[p,f.sourceId])).rows;for(const l of oldLinks)incoming.push({id:l.id,role:l.role,answer_id:l.story_id,ficha_id:l.story_id,origin:'story',title:l.title||'Lembrança sem título'});}
 const result={id:f.id,origin:f.origin,sourceId:f.sourceId,typeId:f.typeId,variant:f.variant,label:f.label,sourceRevision:f.source?.revision,revision:f.revision,reference:f.reference,answers,occasions,questions:[...questionsFor(f.typeId,f.variant??undefined),...await privateQuestions(db,p,f,null)],incoming:incoming.map(i=>({origin:i.origin,fichaId:i.ficha_id,answerId:i.answer_id,role:i.role,linkId:i.id,label:i.title??(()=>{const r=refs.find(r=>r.id===i.ficha_id);return r?repertoireSubjectLabel(r.label,r.kind,r.metadata?.chosenTitle):'Lembrança ligada';})()})),epoch:await epoch(db,p)};
 for(const a of result.answers){const d=presentRepertoireValue(a.value,{question:a.question??{id:a.questionId,prompt:a.prompt,type:a.type},provenance:a.provenance,collectionId:f.reference?.collection_id,referenceLabel:f.label});a.prompt=d.prompt;}
 return result;
}

async function validateTime(db:Transaction,p:string,t:any){
 ensure(t.ageEnd===undefined||t.ageStart===undefined||t.ageEnd>=t.ageStart,'TIME','Confira o intervalo de idades.');
 if(t.milestoneId){const sql=t.milestoneKind==='phase'?"select 1 from um.repertoire_fichas f join um.guided_references r on r.id=f.source_id and r.profile_id=f.profile_id where f.profile_id=$1 and f.id=$2 and f.type_id='fase' and f.deleted_at is null and r.deleted_at is null":'select 1 from um.repertoire_occasions o where profile_id=$1 and id=$2 and deleted_at is null and not exists(select 1 from um.repertoire_fichas f where f.id=o.ficha_id and f.deleted_at is not null)';ensure((await db.query(sql,[p,t.milestoneId])).rowCount,'NOT_FOUND','O marco escolhido não está disponível neste perfil.',404);}
 ensure(!t.relation||t.milestoneId,'TIME','Escolha o marco para essa relação temporal.');
}
async function checkCycles(db:Transaction,p:string){
 // Parent and strict temporal edges have independent meanings. Social cycles are valid.
 for(const mode of ['parent','time','answer-parent','answer-change']){
  const edges=mode==='parent'?`select id child,parent_id parent from um.repertoire_occasions where profile_id=$1 and deleted_at is null and parent_id is not null`:mode==='time'?`select case when t->>'relation'='before' then source else coalesce(t->>'milestoneKind','occasion')||':'||(t->>'milestoneId') end child,case when t->>'relation'='before' then coalesce(t->>'milestoneKind','occasion')||':'||(t->>'milestoneId') else source end parent from (select 'occasion:'||id::text source,time t from um.repertoire_occasions where profile_id=$1 and deleted_at is null union all select 'phase:'||f.id::text source,a.time t from um.repertoire_answers a join um.repertoire_fichas f on f.id=a.ficha_id and f.profile_id=a.profile_id where a.profile_id=$1 and a.deleted_at is null and f.deleted_at is null and f.type_id='fase') e where t->>'relation' in ('before','after') and t ? 'milestoneId'`:`select id child,${mode==='answer-parent'?'parent_id':'predecessor_id'} parent from um.repertoire_answers where profile_id=$1 and deleted_at is null and ${mode==='answer-parent'?'parent_id':'predecessor_id'} is not null`;
  const cycle=await db.query(`with recursive edges as (${edges}),walk as(select child,parent,array[child] path,false cycle from edges union all select w.child,e.parent,w.path||w.parent,w.parent=any(w.path) from walk w join edges e on e.child=w.parent where not w.cycle) select 1 from walk where cycle or child=parent limit 1`,[p]);
  ensure(!cycle.rowCount,'CYCLE','Essa ligação criaria uma sequência circular. Preserve a expressão e escolha outro marco.');
 }
}
async function saveOccasion(db:Transaction,p:string,fichaId:string,o:any){
 ensure(!(await db.query('select 1 from um.repertoire_occasions where id=$1 and profile_id<>$2',[o.id,p])).rowCount,'CONFLICT','A ocasião pertence a outro perfil.',409);
 const old=(await db.query('select * from um.repertoire_occasions where profile_id=$1 and id=$2 for update',[p,o.id])).rows[0];
 ensure(!old?.deleted_at&&Number(old?.revision??0)===o.expectedRevision&&(!old||old.ficha_id===fichaId),'CONFLICT','A ocasião mudou. Seu rascunho foi preservado.',409);
 await validateTime(db,p,o.time);
 if(o.parentId)ensure((await db.query('select 1 from um.repertoire_occasions o where profile_id=$1 and id=$2 and deleted_at is null and not exists(select 1 from um.repertoire_fichas f where f.id=o.ficha_id and f.deleted_at is not null)',[p,o.parentId])).rowCount,'NOT_FOUND','Ocasião superior indisponível.',404);
 await db.query(`insert into um.repertoire_occasions(id,profile_id,ficha_id,label,kind,time,parent_id) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do update set label=excluded.label,kind=excluded.kind,time=excluded.time,parent_id=excluded.parent_id,revision=um.repertoire_occasions.revision+1,updated_at=now()`,[o.id,p,fichaId,o.label,o.kind,JSON.stringify(o.time),o.parentId]);
 await checkCycles(db,p);return o.expectedRevision+1;
}
function validateValue(q:FichaQuestion,value:any,state:string,hasLinks:boolean){
 ensure(JSON.stringify(value??null).length<=2100000,'VALUE','Resposta maior que o limite.');
 if(state!=='answered')return;
 if(q.type==='text'||q.type==='time')ensure(typeof value==='string'&&value.length<=2000000&&(value.trim()||hasLinks),'VALUE','Escreva uma resposta ou escolha uma referência.');
 else if(q.type==='choices')ensure(Array.isArray(value)&&value.length<=100&&value.every(v=>typeof v==='string'&&q.options?.some(o=>o.id===v)),'VALUE','Escolha as opções desta versão da pergunta.');
 else if(q.type==='ordered')ensure(Array.isArray(value)&&value.length<=200&&value.every(v=>typeof v==='string'&&v.length<=20000),'VALUE','Confira os itens e sua ordem.');
 else if(q.type==='rows'){
  ensure(Array.isArray(value)&&value.length<=200,'VALUE','Confira as linhas da resposta.');
  const keys=new Set(['id',...(q.columns??[]).map(c=>c.key)]),ids=new Set();
  for(const row of value){ensure(row&&typeof row==='object'&&typeof row.id==='string'&&!ids.has(row.id),'VALUE','Cada linha precisa de identidade própria.');ids.add(row.id);ensure(Object.entries(row).every(([k,v])=>keys.has(k)&&typeof v==='string'&&v.length<=20000),'VALUE','Campo não pertence a esta pergunta.');}
 }else ensure(typeof value==='string'||Array.isArray(value),'VALUE','Escreva uma pista ou escolha referências.');
}
async function writeLinks(db:Transaction,p:string,answerId:string,a:any,oldValue:any){
 ensure(new Set([...a.links.upsert.map((l:any)=>l.id),...a.links.remove.map((l:any)=>l.id)]).size===a.links.upsert.length+a.links.remove.length,'VALIDATION','Cada vínculo só pode mudar uma vez.');
 const existing=(await db.query('select * from um.repertoire_participations where profile_id=$1 and answer_id=$2 for update',[p,answerId])).rows;
 for(const remove of a.links.remove){const old=existing.find(l=>l.id===remove.id);ensure(old&&!old.deleted_at&&old.revision===remove.expectedRevision,'CONFLICT','O vínculo mudou.',409);await db.query('update um.repertoire_participations set deleted_at=now(),revision=revision+1 where id=$1',[old.id]);}
 for(const l of a.links.upsert){
  ensure(!(await db.query('select 1 from um.repertoire_participations where id=$1 and (profile_id<>$2 or answer_id<>$3)',[l.id,p,answerId])).rowCount,'CONFLICT','Esse vínculo pertence a outra resposta.',409);
  const old=existing.find(x=>x.id===l.id);ensure(!old?.deleted_at&&Number(old?.revision??0)===l.expectedRevision,'CONFLICT','O papel ou o período deste vínculo mudou.',409);
  ensure((await db.query('select 1 from um.guided_references where profile_id=$1 and id=$2 and deleted_at is null',[p,l.referenceId])).rowCount,'NOT_FOUND','Referência indisponível neste perfil.',404);await validateTime(db,p,l.time);
  let bound=l.anchor;if(old?.anchor&&contentHash(old.anchor)===contentHash(bound)&&typeof oldValue==='string'&&typeof a.value==='string')bound=reconcileAnchor(oldValue,a.value,bound);
  if(bound?.state==='linked')ensure(typeof a.value==='string'&&Array.from(a.value).slice(bound.start,bound.end).join('')===bound.quote,'ANCHOR','O trecho mudou. Confira a marcação.');
  await db.query(`insert into um.repertoire_participations(id,profile_id,answer_id,reference_id,role,direction,expression,time,anchor) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do update set reference_id=excluded.reference_id,role=excluded.role,direction=excluded.direction,expression=excluded.expression,time=excluded.time,anchor=excluded.anchor,revision=um.repertoire_participations.revision+1`,[l.id,p,answerId,l.referenceId,l.role,l.direction,l.expression,JSON.stringify(l.time),bound]);
 }
 // Omission preserves a link; only anchors follow a corrected text automatically.
 if(typeof oldValue==='string'&&typeof a.value==='string'&&oldValue!==a.value)for(const l of existing.filter(l=>!l.deleted_at&&l.anchor&&!a.links.upsert.some((x:any)=>x.id===l.id)&&!a.links.remove.some((x:any)=>x.id===l.id))){await db.query('update um.repertoire_participations set anchor=$2,revision=revision+1 where id=$1',[l.id,reconcileAnchor(oldValue,a.value,l.anchor)]);}
}
async function saveLegacy(db:Transaction,p:string,f:any,a:any){
 const current=await readFicha(db,p,{fichaId:f.id,origin:f.origin,typeId:f.typeId});const legacy=current.answers.find(x=>x.id===a.legacy.id&&x.legacy?.kind===a.legacy.kind);
 ensure(legacy&&legacy.revision===a.expectedRevision,'CONFLICT','A resposta anterior mudou. Compare seu rascunho.',409);
 ensure(a.answerId===legacy.id&&!a.occasion&&!a.occasionId&&!a.parentId&&!a.predecessorId,'VALIDATION','Uma resposta anterior conserva sua origem. Use Outra ocasião para acrescentar.');
 if(a.legacy.kind==='story'){
  ensure(typeof a.value==='string'&&a.value.trim(),'VALUE','A lembrança precisa de uma resposta.');
  const old=(await db.query('select * from um.repertoire_stories where id=$1 and profile_id=$2 for update',[legacy.id,p])).rows[0];
  const annotations=(old.metadata?.annotations??[]).map((x:any)=>({...x,anchor:reconcileAnchor(old.body,a.value,x.anchor)}));
  await db.query('update um.repertoire_stories set body=$3,nature=$4,time_expression=$5,metadata=$6,revision=revision+1,updated_at=now() where profile_id=$1 and id=$2',[p,legacy.id,a.value,a.nature,a.time.expression,JSON.stringify({...old.metadata,annotations,fichaTime:a.time,certainty:a.certainty})]);
  const existing=(await db.query('select * from um.repertoire_story_links where profile_id=$1 and story_id=$2',[p,legacy.id])).rows;
  for(const l of a.links.remove){ensure(existing.some(x=>x.id===l.id)&&l.expectedRevision===a.expectedRevision,'CONFLICT','O vínculo mudou.',409);await db.query('delete from um.repertoire_story_links where profile_id=$1 and story_id=$2 and id=$3',[p,legacy.id,l.id]);}
  for(const l of a.links.upsert){
   ensure(!(await db.query('select 1 from um.repertoire_story_links where id=$1 and (profile_id<>$2 or story_id<>$3)',[l.id,p,legacy.id])).rowCount,'CONFLICT','Esse vínculo pertence a outra lembrança.',409);
   ensure((await db.query('select 1 from um.guided_references where profile_id=$1 and id=$2 and deleted_at is null',[p,l.referenceId])).rowCount,'NOT_FOUND','Referência indisponível.',404);
   const prior=existing.find(x=>x.id===l.id);ensure(prior?l.expectedRevision===a.expectedRevision:l.expectedRevision===0,'CONFLICT','O vínculo mudou.',409);await validateTime(db,p,l.time);
   let bound=l.anchor;if(prior?.anchor&&contentHash(prior.anchor)===contentHash(bound))bound=reconcileAnchor(old.body,a.value,bound);
   if(bound?.state==='linked')ensure(Array.from(a.value).slice(bound.start,bound.end).join('')===bound.quote,'ANCHOR','O trecho mudou. Confira a marcação.');
   await db.query(`insert into um.repertoire_story_links(id,profile_id,story_id,reference_id,role,expression,anchor,direction,time) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do update set reference_id=excluded.reference_id,role=excluded.role,expression=excluded.expression,anchor=excluded.anchor,direction=excluded.direction,time=excluded.time`,[l.id,p,legacy.id,l.referenceId,l.role,l.expression,bound,l.direction,JSON.stringify(l.time)]);
  }
  for(const l of existing.filter(x=>x.anchor&&!a.links.upsert.some((v:any)=>v.id===x.id)&&!a.links.remove.some((v:any)=>v.id===x.id)))await db.query('update um.repertoire_story_links set anchor=$2 where id=$1',[l.id,reconcileAnchor(old.body,a.value,l.anchor)]);
 }else{
  const m=(await db.query('select * from um.memory_items where id=$1 and profile_id=$2 for update',[legacy.id,p])).rows[0];
  const known=m.provenance?.fieldId;let field;try{field=naturalFields(f.reference?.collection_id??'common.livre').find(v=>v.id===known);}catch{}
  if(field)normalizeNaturalDetails(f.reference.collection_id,{selected:[],common:{},fields:{[field.id]:a.value}});
  if(legacy.questionId==='identity.label'){
   ensure(typeof a.value==='string'&&a.value.trim(),'VALUE','Informe um nome ou pista.');const ref=f.reference;
   await saveStoryReference(db,p,{id:ref.id,label:a.value,kind:ref.kind??f.type.kind,collectionId:ref.collection_id,aliases:ref.aliases??[],description:ref.description??'',expectedRevision:ref.reference_revision});
  }else{await db.query('select um.withdraw_memory_derivatives($1)',[m.id]);await db.query('update um.memory_items set value=$3,semantic_state=$4,revision=revision+1,updated_at=now() where profile_id=$1 and id=$2',[p,m.id,JSON.stringify(['answered','unanswered'].includes(a.state)?a.value:null),({answered:'answered',unknown:'dont_remember',skipped:'skipped',unanswered:'draft'} as any)[a.state]]);}
  const q={...(current.questions.find(q=>q.id===legacy.questionId)??{id:legacy.questionId,version:legacy.questionVersion,prompt:legacy.prompt,type:legacy.type}),provenance:m.provenance};
  await validateTime(db,p,a.time);
  await db.query('insert into um.repertoire_answers(id,profile_id,ficha_id,question_id,question_version,question_snapshot,value,original,state,nature,certainty,time,revision,legacy_memory_id) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$1)',[m.id,p,f.id,legacy.questionId,legacy.questionVersion,JSON.stringify(q),JSON.stringify(a.value),JSON.stringify(legacy.original),a.state,a.nature,a.certainty,JSON.stringify(a.time),a.expectedRevision+1]);
  await writeLinks(db,p,m.id,a,m.value);
 }
 return {answerId:legacy.id,revision:a.expectedRevision+1};
}

async function impact(db:Transaction,p:string,a:any){
 const tables={answer:'repertoire_answers',occasion:'repertoire_occasions',question:'repertoire_questions',ficha:'repertoire_fichas'};
 const table=tables[a.kind as keyof typeof tables];let row=(await db.query(`select * from um.${table} where profile_id=$1 and id=$2`,[p,a.recordId])).rows[0];
 let virtual:Ficha|undefined;
 if(!row&&a.kind==='answer'){const m=(await db.query('select * from um.memory_items where profile_id=$1 and id=$2 and semantic_state<>\'deleted\'',[p,a.recordId])).rows[0];if(m?.guided_reference_id){const f=await readFicha(db,p,{fichaId:m.guided_reference_id,origin:'reference'});const answer=f.answers.find(v=>v.id===m.id);if(answer)row={...answer,question_id:answer.questionId,ficha_id:f.id,virtual:true};}}
 if(!row&&a.kind==='ficha'){virtual=await readFicha(db,p,{fichaId:a.recordId,origin:a.origin??'reference',typeId:a.typeId});row={id:virtual.id,revision:0};}
 ensure(row,'NOT_FOUND','Registro indisponível.',404);
 if(a.kind==='answer'){const q=await complementaryQuestion(db,p,row);if(q)row={...row,question_id:q.id,question_snapshot:q};}
 if(a.kind==='ficha'&&!row.deleted_at&&!virtual)virtual=await readFicha(db,p,{fichaId:row.id,origin:row.origin,typeId:row.type_id});
 const answers=virtual?virtual.answers:a.kind==='answer'?[row]:(await db.query(`select * from um.repertoire_answers where profile_id=$1 and ${a.kind==='occasion'?'occasion_id=$2':a.kind==='question'?'question_id=$2::text':'ficha_id=$2'} and deleted_at is null order by id`,[p,a.recordId])).rows;
 const occasions=a.kind==='ficha'?(await db.query('select id,revision from um.repertoire_occasions where profile_id=$1 and ficha_id=$2 and deleted_at is null order by id',[p,a.recordId])).rows:[];
 const targets=a.kind==='ficha'?occasions.map(o=>o.id):a.kind==='occasion'?[a.recordId]:[];
 const phaseTargets=a.kind==='ficha'&&(virtual?.typeId??row.type_id)==='fase'?[a.recordId]:[];
 const matchTime="((coalesce(time->>'milestoneKind','occasion')='occasion' and time->>'milestoneId'=any($2::text[])) or (time->>'milestoneKind'='phase' and time->>'milestoneId'=any($3::text[])))";
 const deps:any[]=[];
 if(targets.length||phaseTargets.length){
  const queries=[['occasion','repertoire_occasions',`(${matchTime} or parent_id=any($2::uuid[]))`],['answer','repertoire_answers',matchTime],['link','repertoire_participations',matchTime]];
  for(const [kind,t,where]of queries)for(const d of (await db.query(`select id,revision,time from um.${t} where profile_id=$1 and deleted_at is null and (${where})`,[p,targets,phaseTargets])).rows){if(kind==='occasion'&&targets.includes(d.id)||kind==='answer'&&answers.some((v:any)=>v.id===d.id))continue;deps.push({...d,kind});}
 }
 if(targets.length||phaseTargets.length)for(const d of (await db.query("select l.id,s.revision,l.time from um.repertoire_story_links l join um.repertoire_stories s on s.id=l.story_id where l.profile_id=$1 and s.deleted_at is null and ((coalesce(l.time->>'milestoneKind','occasion')='occasion' and l.time->>'milestoneId'=any($2::text[])) or (l.time->>'milestoneKind'='phase' and l.time->>'milestoneId'=any($3::text[])))",[p,targets,phaseTargets])).rows)deps.push({...d,kind:'story-link'});
 const answerDependents=a.kind==='answer'?(await db.query('select id,revision from um.repertoire_answers where profile_id=$1 and deleted_at is null and (parent_id=$2 or predecessor_id=$2)',[p,a.recordId])).rows:[];
 const summary={kind:a.kind,id:row.id,revision:row.revision,removed:Boolean(row.deleted_at??row.archived),subjectLabel:virtual?.label??row.prompt??row.question_snapshot?.prompt??'',canonical:row.question_id==='identity.label',virtual:Boolean(row.virtual),fichaId:row.ficha_id,answers:a.kind==='question'?0:answers.length,keptAnswers:a.kind==='question'?answers.length:0,occasions:occasions.length,dependencies:deps.map(d=>({kind:d.kind,id:d.id,revision:d.revision,expression:d.time.expression})),answerDependents};
 return {...summary,impactHash:contentHash({summary,answers:answers.map((r:any)=>({id:r.id,revision:r.revision,questionId:r.questionId??r.question_id,legacy:r.legacy})),occasions,deps})};
}
async function sourceRow(db:Transaction,p:string,s:any){
 const tables={answer:'repertoire_answers',occasion:'repertoire_occasions',question:'repertoire_questions',reference:'guided_references',story:'repertoire_stories',memory:'memory_items'};
 const row=(await db.query(`select * from um.${tables[s.kind as keyof typeof tables]} where profile_id=$1 and id=$2`,[p,s.id])).rows[0];
 ensure(row&&!row.deleted_at&&!row.archived&&row.semantic_state!=='deleted'&&Number(row.revision??row.reference_revision)===s.revision,'CONFLICT','Uma origem mudou. Confira novamente o trecho para este curso.',409);
 if(['answer','occasion'].includes(s.kind))ensure(!(await db.query('select 1 from um.repertoire_fichas where profile_id=$1 and id=$2 and deleted_at is not null',[p,row.ficha_id])).rowCount,'CONFLICT','A ficha de origem foi retirada.',409);
 else if(['reference','story','memory'].includes(s.kind))ensure(!(await db.query('select 1 from um.repertoire_fichas where profile_id=$1 and source_id=$2 and origin=$3 and deleted_at is not null',[p,s.id,s.kind])).rowCount,'CONFLICT','A ficha de origem foi retirada.',409);
 ensure(!['chosen_excerpt','explanation_preferences'].includes(row.provenance?.purpose),'SOURCE','Escolha a resposta original, sem encadear versões de cursos.');return row;
}
export async function fichaTask(identity:Identity,task:keyof typeof fichaSchemas,input:unknown):Promise<unknown>{
 const a=fichaSchemas[task].parse(input) as any;
 ensure(!identity.study&&!identity.clientId&&identity.channel==='app','FORBIDDEN','A ficha privada pertence ao titular no aplicativo.',403);
 return transaction(identity,async db=>{
  ensure((await db.query('select um.private_repertoire_access($1) ok',[a.profileId])).rows[0].ok,'FORBIDDEN','Abra o perfil de titular nesta conta.',403);
  const p=a.profileId;
  if(task==='ficha_time_marks'){const refs=await storyReferences(db,p);const phases=(await db.query("select id,source_id from um.repertoire_fichas where profile_id=$1 and type_id='fase' and deleted_at is null order by created_at,id",[p])).rows;const moments=(await db.query("select o.id,o.label,o.time from um.repertoire_occasions o join um.repertoire_fichas f on f.id=o.ficha_id where o.profile_id=$1 and o.deleted_at is null and f.deleted_at is null order by o.created_at,o.id",[p])).rows;return {items:[...phases.filter(f=>refs.some(r=>r.id===f.source_id)).map(f=>({id:f.id,kind:'phase',label:refs.find(r=>r.id===f.source_id)?.label??'Fase da vida'})),...moments.map((m,i)=>({id:m.id,kind:'occasion',label:m.label||m.time.expression||`Momento ${i+1}`}))],epoch:await epoch(db,p)};}
  if(task==='ficha_get')return readFicha(db,p,a);
  if(task==='ficha_questions'){const f=await resolveFicha(db,p,a);return {items:[...questionsFor(f.typeId,f.variant??undefined),...await privateQuestions(db,p,f,a.occasionId,a.includeArchived)],epoch:await epoch(db,p)};}
  if(task==='ficha_impact')return impact(db,p,a);
  if(task==='ficha_sources'){const f=await readFicha(db,p,a);return {fichaId:f.id,label:f.label,epoch:f.epoch,items:f.answers.filter(v=>!a.occasionId||v.occasionId===a.occasionId).map(v=>({kind:v.legacy?.kind??'answer',id:v.id,revision:v.revision,prompt:v.prompt,value:v.value,displayText:presentRepertoireValue(v.value,{question:v.question??{id:v.questionId,prompt:v.prompt,type:v.type},provenance:v.provenance,referenceLabel:f.label}).text,time:v.time,links:v.links,occasionId:v.occasionId})),occasions:f.occasions};}
  if(task==='ficha_export'){const result:any={format:'um-ficha/1'};for(const name of ['repertoire_fichas','repertoire_questions','repertoire_occasions','repertoire_answers','repertoire_participations','repertoire_ficha_history','repertoire_ficha_excerpt_sources'])result[name]=(await db.query(`select * from um.${name} where profile_id=$1`,[p])).rows;return result;}
  return operation(db,identity,a.operationId,task,a,async()=>{
   ensure(await epoch(db,p,true)===a.expectedEpoch,'MEMORY_EPOCH','O repertório mudou. Compare seu rascunho com a versão salva.',409);
   let result:any;
   if(task==='ficha_title_save'){
    const f=await ensureFicha(db,p,a);ensure(['story','memory'].includes(f.origin),'TITLE','Edite a identificação desta referência.');
    ensure(f.source.revision===a.expectedRevision,'CONFLICT','O registro mudou. Confira antes de renomear.',409);
    if(f.origin==='story')await db.query('update um.repertoire_stories set title=$3,revision=revision+1,updated_at=now() where profile_id=$1 and id=$2',[p,f.sourceId,a.title]);
    else await db.query("update um.memory_items set provenance=jsonb_set(provenance,'{collectionTitle}',to_jsonb($3::text)),revision=revision+1,updated_at=now() where profile_id=$1 and id=$2",[p,f.sourceId,a.title]);
    result={fichaId:f.id,revision:a.expectedRevision+1};
   }
   if(task==='ficha_answer_save'){
    ensure(!(await db.query('select 1 from um.repertoire_answers where id=$1 and profile_id<>$2',[a.answerId,p])).rowCount,'CONFLICT','A resposta pertence a outro perfil.',409);
    const f=await ensureFicha(db,p,a);for(const ref of a.references)await saveStoryReference(db,p,ref);
    if(a.questionId==='identity.label'){
     ensure(!(a.occasionId||a.occasion||a.parentId||a.predecessorId),'IDENTITY','A identificação é única. Corrija a mesma resposta, sem criar outra ocasião.');
     const canonical=(await readFicha(db,p,{fichaId:f.id,origin:f.origin,typeId:f.typeId})).answers.find(v=>v.questionId==='identity.label');
     ensure(!canonical||canonical.id===a.answerId,'IDENTITY','Já existe uma identificação. Corrija a mesma resposta.');
    }
    if(a.legacy)result=await saveLegacy(db,p,f,a);
    else{
     const old=(await db.query('select * from um.repertoire_answers where profile_id=$1 and id=$2 for update',[p,a.answerId])).rows[0];
     if(old&&(old.deleted_at||old.revision!==a.expectedRevision||old.ficha_id!==f.id))throw new AppError('CONFLICT','A resposta mudou. Seu texto e seus vínculos continuam no rascunho.',409,{current:old});
     ensure(old||a.expectedRevision===0,'CONFLICT','A resposta mudou.',409);
     if(old){const repaired=await complementaryQuestion(db,p,old);if(repaired){old.question_id=repaired.id;old.question_snapshot=repaired;}}
     let q:FichaQuestion;if(old){ensure(a.questionId===old.question_id&&a.questionVersion===old.question_version,'QUESTION','A resposta conserva a versão da sua pergunta.');q=old.question_snapshot;}
     else{const privateQ=(await privateQuestions(db,p,f,a.occasionId??a.occasion?.id??null)).find(q=>q.id===a.questionId);try{q=privateQ??questionFor(f.typeId,a.questionId,f.variant??undefined);}catch{throw new AppError('QUESTION','Pergunta indisponível neste contexto.');}ensure(q.version===a.questionVersion,'CONFLICT','A pergunta mudou. Confira o enunciado.',409);}
     if(!old?.legacy_memory_id)validateValue(q,a.value,a.state,a.links.upsert.length>0||(await db.query('select 1 from um.repertoire_participations where answer_id=$1 and deleted_at is null limit 1',[a.answerId])).rowCount!>0);else if(old.question_id!=='identity.label'&&f.reference){const field=naturalFields(f.reference.collection_id).find(v=>v.id===old.question_id);if(field)normalizeNaturalDetails(f.reference.collection_id,{selected:[],common:{},fields:{[field.id]:a.value}});}await validateTime(db,p,a.time);
     if(a.occasion)await saveOccasion(db,p,f.id,a.occasion);const occasionId=a.occasionId??a.occasion?.id??null;
     if(occasionId)ensure((await db.query('select 1 from um.repertoire_occasions where profile_id=$1 and id=$2 and ficha_id=$3 and deleted_at is null',[p,occasionId,f.id])).rowCount,'NOT_FOUND','Ocasião fora desta ficha.',404);
     for(const target of [a.parentId,a.predecessorId].filter(Boolean))ensure(target===a.answerId||(await db.query('select 1 from um.repertoire_answers where profile_id=$1 and id=$2 and ficha_id=$3 and deleted_at is null',[p,target,f.id])).rowCount,'NOT_FOUND','Resposta relacionada indisponível nesta ficha.',404);
     if(a.questionId==='identity.label'){
      ensure(f.origin==='reference'&&typeof a.value==='string'&&a.value.trim(),'VALUE','Informe um nome ou pista.');
      const ref=(await storyReferences(db,p)).find(r=>r.id===f.sourceId)!;
      const label=a.value.length>20000?concisePreview(a.value):a.value;if(ref.label!==label)await saveStoryReference(db,p,{id:ref.id,label,kind:ref.kind??f.type.kind,collectionId:ref.collection_id,aliases:ref.aliases??[],description:ref.description??'',expectedRevision:ref.reference_revision});
     }
     await db.query(`insert into um.repertoire_answers(id,profile_id,ficha_id,question_id,question_version,question_snapshot,value,original,state,occasion_id,parent_id,predecessor_id,nature,certainty,time) values($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,$10,$11,$12,$13,$14) on conflict(id) do update set question_id=excluded.question_id,question_snapshot=excluded.question_snapshot,value=excluded.value,state=excluded.state,occasion_id=excluded.occasion_id,parent_id=excluded.parent_id,predecessor_id=excluded.predecessor_id,nature=excluded.nature,certainty=excluded.certainty,time=excluded.time,revision=$15,updated_at=now()`,[a.answerId,p,f.id,a.questionId,a.questionVersion,JSON.stringify(q),JSON.stringify(a.value??null),a.state,occasionId,a.parentId,a.predecessorId,a.nature,a.certainty,JSON.stringify(a.time),a.expectedRevision+1]);
     if(old?.legacy_memory_id)await db.query('update um.memory_items set value=$3,semantic_state=$4,revision=$5,updated_at=now() where profile_id=$1 and id=$2',[p,old.legacy_memory_id,JSON.stringify(['answered','unanswered'].includes(a.state)?a.value:null),({answered:'answered',unknown:'dont_remember',skipped:'skipped',unanswered:'draft'} as any)[a.state],a.expectedRevision+1]);
     await writeLinks(db,p,a.answerId,a,old?.value);await checkCycles(db,p);result={answerId:a.answerId,revision:a.expectedRevision+1,occasionId};
    }
    await db.query('update um.repertoire_fichas set updated_at=now() where profile_id=$1 and id=$2',[p,f.id]);result={...result,fichaId:f.id};
   }
   if(task==='ficha_question_save'){
    ensure(!(await db.query('select 1 from um.repertoire_questions where id=$1 and profile_id<>$2',[a.questionId,p])).rowCount,'CONFLICT','A pergunta pertence a outro perfil.',409);
    const f=await ensureFicha(db,p,a);if(a.occasion)await saveOccasion(db,p,f.id,a.occasion);const occasionId=a.occasionId??a.occasion?.id??null;
    if(occasionId)ensure((await db.query('select 1 from um.repertoire_occasions where profile_id=$1 and id=$2 and ficha_id=$3 and deleted_at is null',[p,occasionId,f.id])).rowCount,'NOT_FOUND','Ocasião indisponível.',404);
    const old=(await db.query('select * from um.repertoire_questions where profile_id=$1 and id=$2 for update',[p,a.questionId])).rows[0];ensure(Number(old?.revision??0)===a.expectedRevision,'CONFLICT','A pergunta mudou.',409);ensure(new Set(a.options.map((o:any)=>o.id)).size===a.options.length,'OPTIONS','Cada opção precisa de identidade própria.');
    await db.query(`insert into um.repertoire_questions(id,profile_id,ficha_id,occasion_id,type_id,scope,prompt,answer_type,options,reference_kind,archived) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(id) do update set ficha_id=excluded.ficha_id,occasion_id=excluded.occasion_id,type_id=excluded.type_id,scope=excluded.scope,prompt=excluded.prompt,answer_type=excluded.answer_type,options=excluded.options,reference_kind=excluded.reference_kind,archived=excluded.archived,revision=um.repertoire_questions.revision+1,updated_at=now()`,[a.questionId,p,['focus','ficha'].includes(a.scope)?f.id:null,a.scope==='focus'?occasionId:null,a.scope==='type'?f.typeId:null,a.scope,a.prompt,a.type,JSON.stringify(a.options),a.referenceKind??null,a.archived]);result={fichaId:f.id,questionId:a.questionId,revision:a.expectedRevision+1};
   }
   if(task==='ficha_occasion_save'){const f=await ensureFicha(db,p,a);result={fichaId:f.id,occasionId:a.occasion.id,revision:await saveOccasion(db,p,f.id,a.occasion)};}
   if(task==='ficha_remove'){
    const before=await impact(db,p,a);ensure(before.revision===a.expectedRevision&&before.impactHash===a.impactHash,'CONFLICT','O alcance mudou. Confira novamente antes de retirar.',409);
    ensure(!before.dependencies.length||a.detachMilestones,'DEPENDENCIES','Há lembranças ligadas a esse marco. Escolha preservar a expressão sem o vínculo.');ensure(!before.answerDependents.length,'DEPENDENCIES','Há respostas ligadas a esta. Retire essas ligações primeiro.');
    if(a.kind==='ficha'&&!before.revision)await ensureFicha(db,p,{fichaId:a.recordId,origin:a.origin??'reference',typeId:a.typeId});
    if(a.kind==='answer'){
     ensure(!before.canonical,'IDENTITY','Retire a ficha para retirar sua identificação.');
     if(before.virtual){const f=await ensureFicha(db,p,{fichaId:before.fichaId,origin:'reference'});const legacy=(await readFicha(db,p,{fichaId:f.id,origin:f.origin,typeId:f.typeId})).answers.find(v=>v.id===a.recordId)!;await saveLegacy(db,p,f,{...legacy,answerId:legacy.id,expectedRevision:legacy.revision,occasionId:null,parentId:null,predecessorId:null,links:{upsert:[],remove:[]}});}
    }
    for(const d of before.dependencies){if(d.kind==='story-link'){const story=(await db.query("update um.repertoire_story_links set time=time-'milestoneId'-'milestoneKind'-'relation' where profile_id=$1 and id=$2 returning story_id",[p,d.id])).rows[0];await db.query('update um.repertoire_stories set revision=revision+1,updated_at=now() where profile_id=$1 and id=$2',[p,story.story_id]);continue;}const t=({occasion:'repertoire_occasions',answer:'repertoire_answers',link:'repertoire_participations'} as any)[d.kind];await db.query(`update um.${t} set time=time-'milestoneId'-'milestoneKind'-'relation'${d.kind==='occasion'?',parent_id=null':''},revision=revision+1 where profile_id=$1 and id=$2`,[p,d.id]);}

    if(a.restore&&a.kind!=='question'){
     // Legacy and ficha revisions have different histories. Compare the time
     // of the later withdrawal, not counters from two independent contracts.
     const changed=await db.query(`select 1 from um.repertoire_answers r join um.memory_items m on m.id=r.legacy_memory_id and m.profile_id=r.profile_id where r.profile_id=$1 and ${a.kind==='answer'?'r.id=$2':'r.removed_with=$2'} and r.deleted_at is not null and m.semantic_state='deleted' and m.updated_at>r.deleted_at limit 1`,[p,a.recordId]);
     ensure(!changed.rowCount,'CONFLICT','Uma resposta anterior mudou depois da retirada. Confira seu histórico antes de restaurar.',409);
    }
    const table=({answer:'repertoire_answers',occasion:'repertoire_occasions',question:'repertoire_questions',ficha:'repertoire_fichas'} as any)[a.kind];
    await db.query(`update um.${table} set ${a.kind==='question'?'archived=$3':'deleted_at=case when $3 then null else now() end'+(a.kind==='answer'?',removed_with=null':'')},revision=$4,updated_at=now() where profile_id=$1 and id=$2`,[p,a.recordId,a.kind==='question'?!a.restore:a.restore,a.expectedRevision+1]);
    if(['occasion','ficha'].includes(a.kind))await db.query(`update um.repertoire_answers set deleted_at=case when $3 then null else now() end,removed_with=case when $3 then null else $2::uuid end,revision=revision+1,updated_at=now() where profile_id=$1 and ${a.kind==='occasion'?'occasion_id':'ficha_id'}=$2 and ${a.restore?'deleted_at is not null and removed_with=$2':'deleted_at is null'}`,[p,a.recordId,a.restore]);
    if(a.kind==='ficha')await db.query(`update um.repertoire_occasions set deleted_at=case when $3 then null else now() end,removed_with=case when $3 then null else $2::uuid end,revision=revision+1,updated_at=now() where profile_id=$1 and ficha_id=$2 and ${a.restore?'deleted_at is not null and removed_with=$2':'deleted_at is null'}`,[p,a.recordId,a.restore]);
    // Project removals/restores to the previous answer contract without rewriting the original.
    if(a.kind!=='question')await db.query(`update um.memory_items m set value=case when a.deleted_at is not null or a.state not in ('answered','unanswered') then null else a.value end,semantic_state=case when a.deleted_at is not null then 'deleted' else case a.state when 'answered' then 'answered' when 'skipped' then 'skipped' when 'unknown' then 'dont_remember' else 'draft' end end,revision=m.revision+1,updated_at=now() from um.repertoire_answers a where a.profile_id=$1 and a.legacy_memory_id=m.id and ${a.kind==='answer'?'a.id=$2':a.kind==='occasion'?'a.occasion_id=$2':'a.ficha_id=$2'} and (a.deleted_at is not null and m.semantic_state<>'deleted' or a.deleted_at is null and m.semantic_state='deleted')`,[p,a.recordId]);
    result={recordId:a.recordId,revision:a.expectedRevision+1,removed:!a.restore};
   }
   if(task==='ficha_excerpt_save'){
    ensure(new Set(a.sources.map((s:any)=>s.kind+':'+s.id)).size===a.sources.length,'SOURCE','Uma origem foi escolhida duas vezes.');for(const s of a.sources)await sourceRow(db,p,s);
    const expanded=new Map(a.sources.map((s:any)=>[s.kind+':'+s.id,s]));for(const source of a.sources.filter((s:any)=>s.kind==='occasion'))for(const row of (await db.query('select id,revision from um.repertoire_answers where profile_id=$1 and occasion_id=$2 and deleted_at is null',[p,source.id])).rows)if(!expanded.has('answer:'+row.id))expanded.set('answer:'+row.id,{kind:'answer',...row});for(const source of [...expanded.values()] as any[]){
     const refs=source.kind==='answer'?(await db.query('select r.id,r.reference_revision revision from um.repertoire_participations l join um.guided_references r on r.id=l.reference_id where l.profile_id=$1 and l.answer_id=$2 and l.deleted_at is null and r.deleted_at is null',[p,source.id])).rows:source.kind==='story'?(await db.query('select r.id,r.reference_revision revision from um.repertoire_story_links l join um.guided_references r on r.id=l.reference_id where l.profile_id=$1 and l.story_id=$2 and r.deleted_at is null',[p,source.id])).rows:[];
     for(const ref of refs)expanded.set('reference:'+ref.id,{kind:'reference',...ref});
    }const sources=[...expanded.values()] as any[];ensure(sources.length<=10000,'SOURCE','Escolha menos respostas para esta versão.');
    const prep=(await db.query('select id from um.preparations where id=$1 and profile_id=$2',[a.preparationId,p])).rows[0];ensure(prep,'NOT_FOUND','Preparação indisponível.',404);
    const old=(await db.query('select * from um.memory_items where profile_id=$1 and id=$2 for update',[p,a.itemId])).rows[0];ensure(Number(old?.revision??0)===a.expectedRevision&&(!old||old.question_key===`excerpt:${a.itemId}`),'CONFLICT','O trecho escolhido mudou.',409);
    if(old)await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
    await db.query(`insert into um.memory_items(id,profile_id,question_key,kind,semantic_state,value,provenance,private_only) values($1,$2,$3,'repertoire','answered',$4,$5,false) on conflict(id) do update set value=excluded.value,private_only=false,provenance=excluded.provenance,revision=um.memory_items.revision+1,updated_at=now()`,[a.itemId,p,`excerpt:${a.itemId}`,JSON.stringify(a.text),JSON.stringify({origin:'holder_selected_version',purpose:'chosen_excerpt',preparationId:a.preparationId,meaning:'A version explicitly chosen by the holder; not the original answers'})]);
    await db.query('delete from um.repertoire_ficha_excerpt_sources where item_id=$1',[a.itemId]);
    for(const s of sources)await db.query('insert into um.repertoire_ficha_excerpt_sources(profile_id,item_id,source_kind,source_id,source_revision,preparation_id) values($1,$2,$3,$4,$5,$6)',[p,a.itemId,s.kind,s.id,s.revision,a.preparationId]);result={itemId:a.itemId,revision:a.expectedRevision+1};
   }
   ensure(result,'NOT_FOUND','Operação indisponível.');return {...result,profileId:p,epoch:await epoch(db,p)};
  });
 });
}
