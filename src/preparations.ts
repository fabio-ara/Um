import {memoryPlanSummary} from './memory-plan.ts';
import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {contentHash,operation,transaction,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {approvedEntryKinds,entryLabel,entryPreview,isApprovedEntryKind,type ProjectedEntry} from './projection-entries.ts';

const text=z.string().trim().min(1).max(12000),title=text.max(500);
const page={offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(50).default(20)};
const objective=z.discriminatedUnion('purpose',[
 z.strictObject({purpose:z.literal('contest'),contest:title,role:title,discipline:title,notice:title,noticeVersion:title,sourceUrls:z.array(z.url().max(2000)).max(30)}),
 z.strictObject({purpose:z.literal('personal_integration'),goal:text}),
]);
const selection=z.array(z.strictObject({itemId:id,revision})).max(100);
export const preparationSchemas={
 preparation_request:z.strictObject({operationId:id,profileId:id,title:title.optional(),objective:z.discriminatedUnion('purpose',[z.strictObject({purpose:z.literal('contest'),contest:z.string().trim().max(500),role:z.string().trim().max(500),discipline:z.string().trim().max(500),noticeUrl:z.url().max(2000).or(z.literal('')),goal:z.string().trim().max(12000)}),z.strictObject({purpose:z.literal('personal_integration'),goal:text})])}),
 preparation_define:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,objective,nextStep:text}),
 preparation_create:z.strictObject({operationId:id,profileId:id,title,objective,nextStep:text}),
 preparation_list:z.strictObject({profileId:id,...page}),
 preparation_candidates:z.strictObject({preparationId:id,...page,search:z.string().max(500).default(''),epoch:z.number().int().nonnegative().optional(),candidateId:id.optional()}),
 preparation_get:z.strictObject({preparationId:id}),
 preparation_update:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,status:z.enum(['questions','ready','writing','reviewing','published','paused']),nextStep:text}),
 preparation_authorize:z.strictObject({operationId:id,preparationId:id,expectedRevision:revision,authorAllowed:z.boolean(),discourseAllowed:z.boolean().default(false),studyEvidenceAllowed:z.boolean().default(false),items:selection,previewHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),recipient:z.literal('chatgpt'),understandsDisclosure:z.literal(true)}),
 preparation_preview:z.strictObject({preparationId:id,expectedRevision:revision,authorAllowed:z.boolean(),items:selection}),
 preparation_context:z.strictObject({preparationId:id}),
 memory_epoch_get:z.strictObject({profileId:id}),
};
export const preparationReadTasks=new Set(['preparation_candidates','preparation_preview','preparation_list','preparation_get','preparation_context','memory_epoch_get']);
export const preparationAppOnly=['preparation_candidates','preparation_preview','preparation_request','preparation_authorize','memory_epoch_get'] as const;

type SelectionItem={itemId:string;revision:number};
type Projected={items:ProjectedEntry[];omitted:string[]};

async function student(db:Transaction,profileId:string){
 const allowed=(await db.query('select um.entries_allowed($1,false) as allowed',[profileId])).rows[0]?.allowed;
 ensure(allowed,'FORBIDDEN','Este controle pertence ao estudante no aplicativo.',403);
}
async function preparation(db:Transaction,preparationId:string){
 const row=(await db.query('select * from um.preparations where id=$1',[preparationId])).rows[0];
 ensure(row,'NOT_FOUND','Preparação indisponível.',404);
 return row;
}
function normaliseSelection(items:SelectionItem[]){
 ensure(new Set(items.map(item=>item.itemId)).size===items.length,'CONSENT','Selecione cada entrada uma única vez.');
 return items.slice().sort((left,right)=>left.itemId.localeCompare(right.itemId)||left.revision-right.revision);
}
async function projectSelection(db:Transaction,p:any,items:SelectionItem[]):Promise<Projected>{
 const result=(await db.query('select um.preparation_selection_preview($1,$2) as result',[p.id,JSON.stringify(items)])).rows[0]?.result as Projected|undefined;
 return {items:(result?.items??[]) as ProjectedEntry[],omitted:result?.omitted??[]};
}
function projectionHash(p:any,authorAllowed:boolean,items:SelectionItem[],projected:ProjectedEntry[]){
 return contentHash({preparationId:p.id,revision:p.revision,authorId:p.author_id,purpose:p.purpose,authorAllowed,selection:items.map(item=>({itemId:item.itemId,revision:item.revision})),items:projected});
}
function authorIdentity(value:any){
 if(!value||typeof value!=='object')return null;
 const label=typeof value.label==='string'&&value.label.trim()?value.label.trim():typeof value.email==='string'&&value.email.trim()?value.email.trim():'Autor da preparação';
 return {label};
}

/**
 * Contrato de memória usado por memory-plan, courses, sources e questionários.
 * Devolve apenas entradas aprovadas, na revisão exata, para a preparação pedida.
 */
export async function selectedMemoryContext(db:Transaction,preparationId:string,ids?:string[]){
 const items=((await db.query('select um.author_memory_context($1) as items',[preparationId])).rows[0]?.items??[]) as ProjectedEntry[];
 const allowed=items.filter(item=>isApprovedEntryKind(item.kind));
 const selected=ids?allowed.filter(item=>ids.includes(item.id)):allowed;
 ensure(!ids||new Set(ids).size===ids.length&&selected.length===ids.length,'CONTEXT_REVOKED','Uma entrada selecionada não está autorizada para esta preparação.',409);
 return selected;
}

export async function preparationTask(identity:Identity,task:keyof typeof preparationSchemas,input:unknown):Promise<unknown>{
 const a=preparationSchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  if(task==='memory_epoch_get')return {profileId:a.profileId,epoch:Number((await db.query('select um.memory_epoch($1,false) as epoch',[a.profileId])).rows[0].epoch)};
  if(task==='preparation_list')return {items:(await db.query('select * from um.preparations where profile_id=$1 order by updated_at desc,id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit};
  const p=a.preparationId?await preparation(db,a.preparationId):null;
  if(task==='preparation_candidates'){
   await student(db,p.profile_id);
   const epoch=Number((await db.query('select um.memory_epoch($1,false) as epoch',[p.profile_id])).rows[0].epoch);
   ensure(a.offset===0||a.epoch!==undefined,'COLLECTION_CHANGED','Atualize a busca antes de continuar.',409);
   ensure(a.epoch===undefined||a.epoch===epoch,'COLLECTION_CHANGED','O repertório mudou. Atualize a busca.',409);
   if(a.candidateId){
    const row=(await db.query("select id,kind,revision,body,um.entry_projection_text(kind,body) as projection from um.entries where profile_id=$1 and id=$2 and kind<>'rascunho'",[p.profile_id,a.candidateId])).rows[0];
    ensure(row,'NOT_FOUND','Esta entrada não está disponível para este curso.',404);
    return {item:{id:row.id,kind:row.kind,revision:row.revision,label:entryLabel(row.kind,row.body),preview:entryPreview(row.kind,row.body),text:row.projection},epoch};
   }
   const search=a.search.trim(),kinds=[...approvedEntryKinds];
   const where="where profile_id=$1 and kind=any($2::text[]) and ($3='' or strpos(lower(body::text),lower($3))>0)";
   const total=Number((await db.query(`select count(*)::int as n from um.entries ${where}`,[p.profile_id,kinds,search])).rows[0].n);
   const rows=(await db.query(`select id,kind,revision,body from um.entries ${where} order by id limit $4 offset $5`,[p.profile_id,kinds,search,a.limit,a.offset])).rows;
   return {items:rows.map(row=>({id:row.id,kind:row.kind,revision:row.revision,label:entryLabel(row.kind,row.body),preview:entryPreview(row.kind,row.body)})),epoch,total,nextOffset:a.offset+a.limit<total?a.offset+a.limit:null};
  }
  if(task==='preparation_get'){
   const rawIdentity=identity.channel==='app'?(await db.query('select um.preparation_author_identity($1) as identity',[p.id])).rows[0]?.identity:null;
   const grants=(await db.query(`select g.item_id,g.item_revision,g.active,g.recipient,g.profile_id,g.granted_at,g.revoked_at,e.kind
     from um.preparation_grants g left join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
     where g.preparation_id=$1 order by g.item_id`,[p.id])).rows;
   return {preparation:p,authorIdentity:authorIdentity(rawIdentity),questionnaires:(await db.query('select id,revision,published from um.questionnaires where preparation_id=$1',[p.id])).rows,grants};
  }
  if(task==='preparation_preview'){
   await student(db,p.profile_id);
   ensure(p.revision===a.expectedRevision,'CONFLICT','A preparação mudou. Reabra a autorização.',409);
   const items=normaliseSelection(a.items);
   const projected=a.authorAllowed?await projectSelection(db,p,items):{items:[],omitted:[]};
   return {preparationId:p.id,revision:p.revision,authorAllowed:a.authorAllowed,...projected,previewHash:projectionHash(p,a.authorAllowed,items,projected.items)};
  }
  if(task==='preparation_context'){
   const items=await selectedMemoryContext(db,p.id);
   return {preparationId:p.id,purpose:p.purpose,authorId:p.author_id,recipient:'chatgpt',memoryPlan:await memoryPlanSummary(db,p.id),items,disclosure:'Somente entradas aprovadas nesta preparação e finalidade. O operador desta conversa pode ver o contexto recebido. Rascunhos nunca são aprovados; não inferir domínio nem completar lacunas biográficas.'};
  }
  if(task==='preparation_authorize')return authorizeSelection(identity,db,p,a);
  return operation(db,identity,a.operationId,task,a,async()=>{
   if(task==='preparation_request'){
    const requestTitle=a.title??(a.objective.purpose==='contest'?(a.objective.discipline||'Disciplina a definir'):'Integração pessoal');
    return (await db.query('select um.request_preparation($1,$2,$3) as result',[a.profileId,requestTitle,JSON.stringify(a.objective)])).rows[0].result;
   }
   if(task==='preparation_define'){
    ensure(a.objective.purpose===p.purpose,'SCOPE','A finalidade original deve ser preservada.');
    const row=(await db.query('update um.preparations set objective=$3,next_step=$4,revision=revision+1,updated_at=now() where id=$1 and revision=$2 returning revision',[p.id,a.expectedRevision,JSON.stringify(a.objective),a.nextStep])).rows[0];
    ensure(row,'CONFLICT','A preparação mudou.',409);
    return {preparationId:p.id,profileId:p.profile_id,revision:row.revision};
   }
   if(task==='preparation_create'){
    ensure((await db.query('select um.profile_admin($1) as allowed',[a.profileId])).rows[0].allowed,'FORBIDDEN','Perfil indisponível.',403);
    const row=(await db.query('select um.new_preparation($1,$2,$3,$4) as id',[a.profileId,a.title,JSON.stringify(a.objective),a.nextStep])).rows[0];
    return {preparationId:row.id,profileId:a.profileId,revision:1};
   }
   if(task==='preparation_update'){
    ensure(p.author_id===identity.id||identity.channel==='app','FORBIDDEN','Autor indisponível.',403);
    const r=await db.query('update um.preparations set status=$3,next_step=$4,revision=revision+1,updated_at=now() where id=$1 and revision=$2 returning revision',[p.id,a.expectedRevision,a.status,a.nextStep]);
    ensure(r.rowCount,'CONFLICT','A preparação mudou.',409);
    return {preparationId:p.id,profileId:p.profile_id,revision:r.rows[0].revision};
   }
   ensure(false,'TASK','Tarefa inválida.');
  });
 });
}

async function authorizeSelection(identity:Identity,db:Transaction,p:any,a:any){
 await student(db,p.profile_id);
 return operation(db,identity,a.operationId,'preparation_authorize',a,async()=>{
  // Same advisory lock used by repertoire_apply so consent never races an entry edit.
  await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['entries:'+p.profile_id]);
  const current=(await db.query('select * from um.preparations where id=$1 for update',[p.id])).rows[0];
  ensure(current,'NOT_FOUND','Preparação indisponível.',404);
  ensure(current.revision===a.expectedRevision,'CONFLICT','A preparação mudou. Reabra a autorização.',409);
  ensure(a.authorAllowed||!a.discourseAllowed&&!a.studyEvidenceAllowed,'CONSENT','O uso de respostas e registros exige a autorização deste autor.');
  ensure(a.authorAllowed||a.items.length===0,'CONSENT','Uma autorização de autoria revogada não pode incluir entradas.');
  const items=normaliseSelection(a.items);
  const projected=a.authorAllowed?await projectSelection(db,current,items):{items:[],omitted:[]};
  ensure(!projected.omitted.length&&projected.items.length===items.length,'CONSENT','Entrada indisponível, em rascunho ou alterada. Confira a prévia atualizada.',409);
  const hash=projectionHash(current,a.authorAllowed,items,projected.items);
  if(a.previewHash)ensure(a.previewHash===hash,'PREVIEW_CHANGED','A prévia mudou. Confira o texto novamente antes de autorizar.',409);
  const previous=(await db.query('select item_id,item_revision,excerpt from um.preparation_grants where preparation_id=$1 and active order by item_id',[current.id])).rows;
  const excerpts=new Map(projected.items.map(item=>[item.id,item.value]));
  const sameGrants=previous.length===items.length&&previous.every((old:any)=>items.some(item=>item.itemId===old.item_id&&item.revision===old.item_revision&&excerpts.get(item.itemId)===old.excerpt));
  if(current.author_allowed===a.authorAllowed&&current.discourse_allowed===a.discourseAllowed&&current.study_evidence_allowed===a.studyEvidenceAllowed&&sameGrants)
   return {preparationId:current.id,profileId:current.profile_id,revision:current.revision,authorized:a.authorAllowed,unchanged:true};
  for(const old of previous){
   if(!items.some(item=>item.itemId===old.item_id&&item.revision===old.item_revision))await db.query('select um.withdraw_memory_derivatives($1,$2)',[old.item_id,current.id]);
  }
  for(const item of items){
   await db.query(`insert into um.preparation_grants(preparation_id,item_id,item_revision,profile_id,author_id,purpose,recipient,active,granted_at,excerpt)
    values($1,$2,$3,$4,$5,$6,'chatgpt',true,now(),$7)
    on conflict(preparation_id,item_id) do update set item_revision=excluded.item_revision,active=true,revoked_at=null,profile_id=excluded.profile_id,author_id=excluded.author_id,purpose=excluded.purpose,recipient=excluded.recipient,granted_at=now(),excerpt=excluded.excerpt`,
    [current.id,item.itemId,item.revision,current.profile_id,current.author_id,current.purpose,excerpts.get(item.itemId)??'']);
  }
  // Revision was already checked under the preparation lock. Withdrawing a
  // grant may run the course lifecycle trigger and increment the revision,
  // so the final update keys by preparation id instead of repeating CAS.
  const updated=(await db.query('update um.preparations set author_allowed=$2,discourse_allowed=$3,study_evidence_allowed=$4,revision=revision+1,updated_at=now() where id=$1 returning revision',[current.id,a.authorAllowed,a.discourseAllowed,a.studyEvidenceAllowed])).rows[0];
  ensure(updated,'NOT_FOUND','Preparação indisponível.',404);
  const epoch=Number((await db.query('select um.advance_entry_epoch($1) as memory_epoch',[current.profile_id])).rows[0].memory_epoch);
  return {preparationId:current.id,profileId:current.profile_id,revision:updated.revision,authorized:a.authorAllowed,epoch};
 });
}
