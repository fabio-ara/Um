import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {selectedMemoryContext} from './preparations.ts';
import {memoryPlanSchemas as contract,findCueConflicts,validateTargetChange,type MemoryPlan} from './memory-plan-contract.ts';
import type {Kind} from './entries.ts';
const page={preparationId:id,expectedRevision:z.number().int().positive(),offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(100).default(50)};
export const memoryPlanSchemas={memory_plan_save:contract.memoryPlanSave,memory_plan_get:contract.memoryPlanGet,memory_plan_matrix:z.strictObject(page),memory_plan_records:contract.memoryPlanRecords,memory_plan_record_get:contract.memoryPlanRecordGet,memory_plan_record_uses:z.strictObject({...page,recordId:id,kind:z.enum(['target','association']),recordRevision:z.number().int().positive().optional()}),memory_plan_batch_save:contract.memoryPlanBatchSave};
export const memoryPlanReadTasks=new Set(['memory_plan_get','memory_plan_matrix','memory_plan_records','memory_plan_record_get','memory_plan_record_uses']);
const approvedKinds=new Set<Kind>(['relato','evento','ficha','marca','ligacao','nota']);
type ContextRef={itemId:string;revision:number};
export type ApprovedProjection={id:string;revision:number;kind?:Kind;[key:string]:any};
function normaliseContext(manifest:readonly ContextRef[]=[]){
 const result=new Map<string,number>();
 for(const ref of manifest){const old=result.get(ref.itemId);ensure(old===undefined||old===ref.revision,'CONTEXT_REVOKED','Dependências usam revisões diferentes.',409);result.set(ref.itemId,ref.revision);}
 return [...result].map(([itemId,revision])=>({itemId,revision})).sort((a,b)=>a.itemId.localeCompare(b.itemId));
}
/** Reads only entries currently approved for this preparation; drafts never enter an authored derivative. */
export async function selectedApprovedEntries(db:Transaction,prep:string,ids?:string[]):Promise<ApprovedProjection[]>{
 if(ids&&!ids.length)return [];
 ensure(!ids||new Set(ids).size===ids.length,'DUPLICATE','Entrada repetida na seleção de contexto.');
 const selected=await selectedMemoryContext(db,prep,ids) as ApprovedProjection[];
 ensure(Array.isArray(selected)&&selected.every(item=>item&&typeof item.id==='string'&&Number.isInteger(item.revision)&&item.revision>0),'CONTEXT_REVOKED','Projeção de repertório inválida para esta preparação.',409);
 ensure(!ids||ids.every(id=>selected.some(entry=>entry.id===id)),'CONTEXT_REVOKED','Contexto não aprovado ou retirado desta preparação.',409);
 ensure(selected.every(entry=>entry.kind===undefined||approvedKinds.has(entry.kind)),'CONTEXT_REVOKED','Rascunho ou entrada não aprovada não integra a projeção desta preparação.',409);
 return selected;
}
export async function approvedContextEntries(db:Transaction,prep:string,manifest:readonly ContextRef[]=[]):Promise<ApprovedProjection[]>{
 const refs=normaliseContext(manifest);if(!refs.length)return [];
 const entries=await selectedApprovedEntries(db,prep,refs.map(ref=>ref.itemId));
 return refs.map(ref=>{
  const entry=entries.find(candidate=>candidate.id===ref.itemId);
  ensure(entry&&entry.revision===ref.revision,'CONTEXT_REVOKED','Contexto não autorizado ou revisado.',409);
  return entry;
 });
}
async function authorizeContext(db:Transaction,prep:string,manifest:readonly ContextRef[]=[]){await approvedContextEntries(db,prep,manifest);}
async function contextAllowed(db:Transaction,prep:string,manifest:readonly ContextRef[]=[]){
 try{await authorizeContext(db,prep,manifest);return true;}
 catch(error){if((error as {code?:string})?.code==='CONTEXT_REVOKED')return false;throw error;}
}
async function head(db:Transaction,prep:string,lock=false){return (await db.query('select * from um.memory_plans where preparation_id=$1'+(lock?' for update':''),[prep])).rows[0];}
const recordSql='select * from um.memory_plan_records where preparation_id=$1 and kind=$2 and id=$3';
function mergeContext(...groups:any[][]){
 const result=new Map<string,any>();
 for(const entry of groups.flat()){const old=result.get(entry.itemId);ensure(!old||old.revision===entry.revision,'CONTEXT_REVOKED','Dependências usam revisões diferentes.',409);result.set(entry.itemId,{itemId:entry.itemId,revision:entry.revision});}
 return [...result.values()].sort((a,b)=>a.itemId.localeCompare(b.itemId));
}
const sourceSnapshot=(plan:MemoryPlan,ids:string[])=>Object.fromEntries(ids.slice().sort().map(id=>{const s=plan.sources.find(s=>s.id===id);return [id,s?contentHash(s):null];}));
async function history(db:Transaction,h:any){await db.query('insert into um.memory_plan_history(preparation_id,profile_id,revision,body,context) values($1,$2,$3,$4,$5) on conflict do nothing',[h.preparation_id,h.profile_id,h.revision,h.body,JSON.stringify(h.context)]);}
async function bump(db:Transaction,h:any,nextStep:string,body=h.body){await history(db,h);await db.query('update um.memory_plans set revision=revision+1,body=$2,updated_at=now() where preparation_id=$1',[h.preparation_id,{...body,nextStep}]);}
export async function memoryPlanSummary(db:Transaction,preparationId:string){
 const h=await head(db,preparationId);if(!h||h.body.withdrawn)return null;
 const counts=(await db.query("select kind,body->>'status' as status,count(*)::int as count from um.memory_plan_records where preparation_id=$1 and not body ? 'withdrawn' group by kind,body->>'status'",[preparationId])).rows;
 return {revision:h.revision,strategy:h.body.strategy,scope:h.body.scope,nextStep:h.body.nextStep,counts,matrixCount:h.body.matrix.length,matrixTask:'memory_plan_matrix',recordsTask:'memory_plan_records',disclosure:'Contagens e registros limitados ao contexto atualmente autorizado; ausência de acesso não é lacuna pessoal.'};
}
export async function memoryPlanTask(identity:Identity,task:keyof typeof memoryPlanSchemas,input:unknown):Promise<unknown>{
 const a=memoryPlanSchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  ensure((await db.query('select um.preparation_author($1) ok',[a.preparationId])).rows[0].ok,'FORBIDDEN','Autoria não autorizada para esta preparação.',403);
  const p=(await db.query('select * from um.preparations where id=$1',[a.preparationId])).rows[0];
  if(memoryPlanReadTasks.has(task)){
   const h=await head(db,p.id);ensure(h&&!h.body.withdrawn,'NOT_FOUND','Plano indisponível.',404);
   if(a.expectedRevision!==undefined)ensure(h.revision===a.expectedRevision,'CONFLICT','O plano mudou. Retome pela revisão atual.',409);
    ensure(await contextAllowed(db,p.id,h.context??[]),'NOT_FOUND','Plano indisponível: uma entrada aprovada mudou ou foi retirada.',404);
   if(task==='memory_plan_get'){const {matrix,...body}=h.body;return {preparationId:p.id,revision:h.revision,plan:body,summary:await memoryPlanSummary(db,p.id),matrix:{total:matrix.length,nextOffset:0,task:'memory_plan_matrix'},complete:false};}
   if(task==='memory_plan_matrix'){const all=h.body.matrix;return {revision:h.revision,items:all.slice(a.offset,a.offset+a.limit),total:all.length,offset:a.offset,nextOffset:a.offset+a.limit<all.length?a.offset+a.limit:null};}
   if(task==='memory_plan_record_uses'){
    const match={id:a.recordId,kind:a.kind,...(a.recordRevision?{revision:a.recordRevision}:{})};
    const rows=(await db.query(`select pub.course_id,pub.revision,pub.edition_id,pub.package from um.course_publications pub join um.courses c on c.id=pub.course_id where c.preparation_id=$1 and not pub.withdrawn and pub.package->'memoryPlan'->'records' @> $2::jsonb order by pub.course_id,pub.revision limit $3 offset $4`,[p.id,JSON.stringify([match]),a.limit+1,a.offset])).rows;
    return {revision:h.revision,items:rows.slice(0,a.limit).map(row=>{const record=row.package.memoryPlan.records.find((r:any)=>r.id===a.recordId&&r.kind===a.kind);return {courseId:row.course_id,publicationRevision:row.revision,editionId:row.edition_id,record,courseTask:'course_get'};}),offset:a.offset,nextOffset:rows.length>a.limit?a.offset+a.limit:null,feedback:'A publicação exata conserva telas, atividades e feedback por alternativa; use course_get. Tentativas pessoais exigem autorização separada de evidências de estudo.'};
   }
   if(task==='memory_plan_record_get'){
    const sql=a.revision?'select * from um.memory_plan_record_history where preparation_id=$1 and kind=$2 and id=$3 and revision=$4':recordSql;
    const row=(await db.query(sql,a.revision?[p.id,a.kind,a.recordId,a.revision]:[p.id,a.kind,a.recordId])).rows[0]??(a.revision?(await db.query(recordSql+' and revision=$4',[p.id,a.kind,a.recordId,a.revision])).rows[0]:null);
    ensure(row&&!row.body.withdrawn&&await contextAllowed(db,p.id,row.context??[]),'NOT_FOUND','Registro indisponível.',404);return {planRevision:h.revision,record:row,usesTask:'memory_plan_record_uses'};
   }
   const all=(await db.query('select count(*)::int n from um.memory_plan_records where preparation_id=$1 and kind=$2',[p.id,a.kind])).rows[0].n;
   const raw=(await db.query('select * from um.memory_plan_records where preparation_id=$1 and kind=$2 order by id limit $3 offset $4',[p.id,a.kind,a.limit,a.offset])).rows;
   const result=[];for(const row of raw){if(!row.body?.withdrawn&&await contextAllowed(db,p.id,row.context??[]))result.push(row);}
   return {revision:h.revision,items:result,total:all,offset:a.offset,nextOffset:a.offset+a.limit<all?a.offset+a.limit:null,authorization:'current_scope_only'};
  }
  return operation(db,identity,a.operationId,task,a,async()=>{
   await db.query('select um.lock_authoring_memory($1)',[p.id]);
   await db.query('select id from um.preparations where id=$1 for update',[p.id]);
   const h=await head(db,p.id,true);ensure(Number(h?.revision??0)===a.expectedRevision,'CONFLICT','O plano mudou; preserve seu lote e compare a revisão.',409);
   if(task==='memory_plan_save'){
    const plan=a.plan as MemoryPlan;ensure(plan.purpose===p.purpose,'SCOPE','A finalidade deve ser a da preparação.');
    ensure(new Set(plan.matrix.map(m=>m.id)).size===plan.matrix.length&&new Set(plan.sources.map(s=>s.id)).size===plan.sources.length,'DUPLICATE','Itens e fontes precisam de identidades distintas.');
    ensure(plan.matrix.every(m=>m.sourceIds.every(id=>plan.sources.some(s=>s.id===id))),'SOURCE','Fonte da matriz não resolvida.');
    await authorizeContext(db,p.id,plan.context);
    if(h){await history(db,h);await db.query('update um.memory_plans set revision=revision+1,body=$2,context=$3,updated_at=now() where preparation_id=$1',[p.id,plan,JSON.stringify(plan.context)]);}
    else await db.query('insert into um.memory_plans(preparation_id,profile_id,body,context) values($1,$2,$3,$4)',[p.id,p.profile_id,plan,JSON.stringify(plan.context)]);
    return {preparationId:p.id,profileId:p.profile_id,revision:a.expectedRevision+1};
   }
   ensure(h,'PLAN_REQUIRED','Persista a matriz e o plano antes de detalhar alvos.',409);
   const plan=h.body as MemoryPlan,changedTargets:string[]=[];
   for(const [kind,batch] of [['target',a.targets],['association',a.associations]] as const){
    ensure(new Set(batch.map((v:any)=>v.id)).size===batch.length,'DUPLICATE','Registro repetido no mesmo lote.');
    for(const value of batch){
     const old=(await db.query(recordSql+' for update',[p.id,kind,value.id])).rows[0];ensure(Number(old?.revision??0)===value.expectedRevision,'CONFLICT','Um registro mudou ou está indisponível.',409);
     value.context=mergeContext(plan.context,value.context);
     ensure(value.sourceIds.every((id:string)=>plan.sources.some(s=>s.id===id)),'SOURCE','Fonte não registrada no plano.');
     const sources=sourceSnapshot(plan,value.sourceIds);
     if(kind==='target'){
      const matrix=plan.matrix.find(m=>m.id===value.programItemId);ensure(old&&value.status==='superseded'||matrix&&matrix.blockId===value.blockId,'COVERAGE','Alvo fora da matriz global.');
      if(old){const validation=validateTargetChange(old.body,value);ensure(validation.valid,'FACTUAL_REVISION',validation.issues.join(' '));ensure(!old.body.sourceSnapshot||contentHash(old.body.sourceSnapshot)===contentHash(sources)||value.changeKind==='factual','FACTUAL_REVISION','A fonte mudou: registre uma revisão factual.');if(value.changeKind==='factual')changedTargets.push(value.id);}
     }else{
      ensure(!old?.body.sourceSnapshot||contentHash(old.body.sourceSnapshot)===contentHash(sources)||value.changeKind==='factual','FACTUAL_REVISION','A fonte da associação mudou: registre uma revisão factual.');
      ensure(new Set(value.targetIds).size===value.targetIds.length,'DUPLICATE','Alvo repetido.');
      for(const targetId of value.targetIds){const target=(await db.query(recordSql,[p.id,'target',targetId])).rows[0];ensure(target&&!target.body.withdrawn&&value.targetRevisions[targetId]===target.revision,'TARGET_REVISION','Alvo indisponível ou alterado; confira o vínculo exato.',409);value.context=mergeContext(value.context,target.context);}
     }
     await authorizeContext(db,p.id,value.context);value.sourceSnapshot=sources;
     if(old)await db.query('insert into um.memory_plan_record_history(preparation_id,profile_id,kind,id,revision,plan_revision,body,context) values($1,$2,$3,$4,$5,$6,$7,$8)',[p.id,p.profile_id,kind,old.id,old.revision,old.plan_revision,old.body,JSON.stringify(old.context)]);
     await db.query(`insert into um.memory_plan_records(preparation_id,profile_id,kind,id,revision,plan_revision,body,context) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(preparation_id,kind,id) do update set revision=excluded.revision,plan_revision=excluded.plan_revision,body=excluded.body,context=excluded.context,updated_at=now()`,[p.id,p.profile_id,kind,value.id,value.expectedRevision+1,h.revision+1,value,JSON.stringify(value.context)]);
    }
   }
   const associations=(await db.query("select body from um.memory_plan_records where preparation_id=$1 and kind='association' and body->>'status'<>'superseded'",[p.id])).rows.map(r=>r.body);
   ensure(findCueConflicts(associations).every(c=>c.associationIds.every(id=>associations.find(a=>a.id===id)?.conflictResolution?.trim())),'CUE_CONFLICT','Pistas concorrentes no mesmo contexto precisam de distinção ou decisão explícita.');
   await bump(db,h,a.nextStep);
   return {preparationId:p.id,profileId:p.profile_id,revision:h.revision+1,targetRevisions:a.targets.map((t:any)=>({id:t.id,revision:t.expectedRevision+1})),associationRevisions:a.associations.map((t:any)=>({id:t.id,revision:t.expectedRevision+1})),changedTargets,affectedAssociations:associations.filter(v=>v.targetIds.some((id:string)=>changedTargets.includes(id))).map(v=>({id:v.id,screenIds:v.screenIds,targetIds:v.targetIds})),affectedActivities:a.targets.filter((v:any)=>changedTargets.includes(v.id)).flatMap((v:any)=>v.activityIds)};
  });
 });
}

/** New preparations require a persisted plan before screen production. Old editions keep their contract. */
export async function memoryPlanSnapshot(db:Transaction,preparationId:string){
 const h=await head(db,preparationId);if(!h||h.body.withdrawn)return undefined;
 const records=(await db.query("select id,kind,revision,body,context from um.memory_plan_records where preparation_id=$1 and not body ? 'withdrawn' and body->>'status'<>'superseded' order by kind,id",[preparationId])).rows;
 const context=mergeContext(h.context,...records.map(r=>r.context));
 await authorizeContext(db,preparationId,context);
 return {revision:h.revision,hash:contentHash(h.body),context,records:records.map(r=>({id:r.id,kind:r.kind,revision:r.revision,hash:contentHash(r.body)}))};
}
export async function requireMemoryPlan(db:Transaction,c:any,screens:any[],complete=false){
 if(!c.preparation_id)return;
 const p=(await db.query('select memory_planning_required,purpose from um.preparations where id=$1',[c.preparation_id])).rows[0];if(!p?.memory_planning_required||p.purpose!=='contest')return;
 const h=await head(db,c.preparation_id);ensure(h&&!h.body.withdrawn,'PLAN_REQUIRED','Salve a matriz e o plano global antes das telas.',409);
 const targets=(await db.query("select id,revision,body,context from um.memory_plan_records where preparation_id=$1 and kind='target' and not body ? 'withdrawn' and body->>'status'<>'superseded'",[c.preparation_id])).rows;
 // plan_revision records when a row was written, not the latest batch revision.
 // Readiness is determined by its current matrix membership and source hashes.
 ensure(h.body.sources.length>0&&h.body.sources.every((s:any)=>s.state==='verified')&&h.body.matrix.every((m:any)=>m.gaps.length===0&&m.sourceIds.length>0),'COVERAGE','Há fontes ou lacunas curriculares pendentes.',409);
 ensure(h.body.matrix.every((m:any)=>targets.some(t=>t.body.programItemId===m.id&&t.body.blockId===m.blockId))&&targets.every(t=>h.body.matrix.some((m:any)=>m.id===t.body.programItemId&&m.blockId===t.body.blockId)),'COVERAGE','Detalhe a matriz inteira e retire explicitamente os alvos fora do escopo antes das telas.',409);
 ensure(targets.every(t=>t.body.sourceIds.length>0&&contentHash(t.body.sourceSnapshot)===contentHash(sourceSnapshot(h.body,t.body.sourceIds))),'SOURCE_REVISION','Fontes do plano mudaram. Confira e revisione os alvos afetados.',409);
 const associations=(await db.query("select body,context from um.memory_plan_records where preparation_id=$1 and kind='association' and body->>'status'<>'superseded'",[c.preparation_id])).rows;
 await authorizeContext(db,c.preparation_id,[...(h.context??[]),...targets.flatMap((t:any)=>t.context??[]),...associations.flatMap((a:any)=>a.context??[])]);
 const bodies=associations.map((a:any)=>a.body);
 ensure(bodies.every((a:any)=>contentHash(a.sourceSnapshot)===contentHash(sourceSnapshot(h.body,a.sourceIds))),'SOURCE_REVISION','Fontes das associações mudaram. Confira os apoios afetados.',409);
 ensure(bodies.every((a:any)=>a.targetIds.every((id:string)=>targets.some((t:any)=>t.id===id&&a.targetRevisions[id]===t.revision))),'TARGET_REVISION','Reveja os apoios afetados por nova versão factual.',409);
 for(const s of screens){ensure(s.knowledgeIds.every((id:string)=>targets.some(t=>t.id===id)),'TARGET_REQUIRED','Vincule os conhecimentos da tela aos alvos persistidos antes da redação.',409);}
 if(complete){
  ensure(h.body.sources.every((s:any)=>s.state==='verified')&&h.body.matrix.every((m:any)=>m.gaps.length===0),'COVERAGE','Há fontes ou lacunas curriculares pendentes.',409);
  ensure(h.body.matrix.every((m:any)=>targets.some(t=>t.body.programItemId===m.id))&&targets.every(t=>screens.some(s=>s.knowledgeIds.includes(t.id))),'COVERAGE','O lote não cobre todos os alvos da matriz.',409);
  ensure(targets.every(t=>contentHash(t.body.sourceSnapshot)===contentHash(sourceSnapshot(h.body,t.body.sourceIds))),'SOURCE_REVISION','Fontes do plano mudaram. Confira e revisione os alvos afetados.',409);
  const activities=screens.flatMap(s=>[s.activity,s.reviewActivity,...(s.retrievalVariants??[])]).filter(Boolean);
  ensure(targets.every(t=>t.body.activityIds.every((id:string)=>activities.some(a=>a.id===id&&a.knowledgeId===t.id))),'ACTIVITY_LINK','Uma atividade indicada no alvo não está presente ou pertence a outro conhecimento.',409);
  ensure(bodies.every((a:any)=>a.targetIds.every((id:string)=>targets.some((t:any)=>t.id===id&&a.targetRevisions[id]===t.revision))),'TARGET_REVISION','Reveja os apoios afetados por nova versão factual.',409);
  ensure(bodies.every((a:any)=>a.screenIds.every((id:string)=>screens.some(s=>s.id===id&&a.targetIds.some((t:string)=>s.knowledgeIds.includes(t))))),'ASSOCIATION_LINK','Um apoio indica tela ausente ou sem o alvo correspondente.',409);
  ensure(bodies.every((a:any)=>a.status!=='presented'||a.screenIds.length>0),'ASSOCIATION_LINK','Uma pista marcada como apresentada precisa indicar a tela em que aparece.',409);
 }
 return {revision:h.revision,hash:contentHash(h.body)};
}
