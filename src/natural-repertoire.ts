import {guidedBank,guidedQuestion,normalizeGuidedValue} from './guided-bank.ts';
import {refreshEligibility} from './guided-repertoire.ts';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {naturalBank,naturalCollection,naturalCollections,naturalRoute,naturalFields,normalizeNaturalDetails,normalizeNaturalInventory,type NaturalDetails,type NaturalField} from './natural-bank.ts';
import {concreteBank,concreteCollection,normalizeConcreteDetails} from './concrete-bank.ts';

const rev=z.number().int().nonnegative(),scope={profileId:id,referenceId:id};
const row=z.record(z.string().max(200),z.string().max(20000));
const details=z.strictObject({selected:z.array(z.string()).max(0),fields:z.record(z.string().max(200),z.union([z.string().max(20000),z.array(z.string().max(20000)).max(200),z.array(row).max(200)])),common:z.record(z.string(),z.string()).refine(v=>Object.keys(v).length===0)});
const bank={bankId:z.literal(naturalBank.bank_id),bankVersion:z.literal(1)};
export const naturalSchemas={
 natural_bank:z.strictObject({}),
 natural_reference_list:z.strictObject({profileId:id,collectionId:z.string().max(100).optional(),search:z.string().max(500).default(''),offset:rev.default(0),limit:z.number().int().min(1).max(50).default(20)}),
 natural_reference_get:z.strictObject(scope),
 natural_inventory_save:z.strictObject({profileId:id,operationId:id,expectedEpoch:rev,...bank,collectionId:z.string().max(100),rows:z.array(z.strictObject({id,label:z.string().max(20000),expectedRevision:rev,details:details.optional(),privateFields:z.array(z.string().max(200)).max(200).optional()})).max(100)}),
 natural_details_save:z.strictObject({...scope,operationId:id,expectedEpoch:rev,expectedRevision:rev,...bank,collectionId:z.string().max(100),details,privateFields:z.array(z.string().max(200)).max(200)}),
 natural_legacy_save:z.strictObject({...scope,operationId:id,itemId:id,expectedEpoch:rev,expectedRevision:rev,itemRevision:rev,value:z.union([z.string().max(20000),z.array(z.string().max(20000)).max(200),z.strictObject({choices:z.array(z.string()).max(200),custom:z.string().max(2000)})]),privateOnly:z.boolean()}),
};
export const naturalReadTasks=new Set(['natural_bank','natural_reference_list','natural_reference_get']);
export const naturalAppOnly=(Object.keys(naturalSchemas) as (keyof typeof naturalSchemas)[]).filter(k=>k!=='natural_bank');
const labelOf=(i:any)=>['identity.label','RGC-001'].includes(i.provenance.questionId);
const labelKey='identity.label';
const active=(i:any)=>i.guided_active&&i.semantic_state==='answered';
const isNatural=(i:any)=>i.provenance?.naturalVersion===1;
const refsSql='select * from um.guided_references where id=$1 and profile_id=$2';
const items=async(db:Transaction,ref:string)=>(await db.query('select * from um.memory_items where guided_reference_id=$1 order by created_at,id',[ref])).rows;
const presentation=(r:any)=>({...r,origin_collection_id:r.collection_id,...naturalRoute(r.collection_id,r.theme_id),collection_id:r.bank_id===guidedBank.bank_id?((naturalBank.themes.find(t=>t.id===r.theme_id)?r.theme_id+'.'+naturalBank.themes.find(t=>t.id===r.theme_id)!.primary_recipe_id:'common.livre')):naturalRoute(r.collection_id,r.theme_id).collectionId});
async function reference(db:Transaction,a:any,lock=false){const r=(await db.query(refsSql+(lock?' for update':''),[a.referenceId,a.profileId])).rows[0];ensure(r&&[naturalBank.bank_id,concreteBank.bank_id,guidedBank.bank_id].includes(r.bank_id),'NOT_FOUND','Referência indisponível.',404);return r;}
function stateFrom(all:any[]):NaturalDetails{
 const fields:NaturalDetails['fields']={};
 for(const i of all.filter(i=>active(i)&&isNatural(i)&&i.provenance.fieldId).sort((a,b)=>(a.provenance.position??0)-(b.provenance.position??0))){
  if(i.provenance.rowId){const prior=fields[i.provenance.fieldId];(fields[i.provenance.fieldId]??=[]) as any; (fields[i.provenance.fieldId] as any[]).push(i.value);}
  else fields[i.provenance.fieldId]=i.value;
 }
 return {selected:[],fields,common:{}};
}
type Piece={key:string;value:any;field?:NaturalField;rowId?:string;position?:number;dependencies?:{itemId:string;revision:number}[];relationship?:{kind:string;fromReferenceId:string;toReferenceId:string};privateOnly:boolean};
async function writeItem(db:Transaction,identity:Identity,r:any,p:Piece,old:any){
 if(old&&active(old)&&old.private_only===p.privateOnly&&contentHash(old.value)===contentHash(p.value)&&contentHash(old.provenance.contextDependencies??[])===contentHash(p.dependencies??[])){if(p.position!==undefined&&old.provenance.position!==p.position){await db.query("update um.memory_items set provenance=jsonb_set(provenance,'{position}',$2::jsonb) where id=$1",[old.id,JSON.stringify(p.position)]);return true;}return false;}
 if(old)await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
 const provenance=old&&!isNatural(old)?old.provenance:{origin:identity.study?'holder_code':'holder_app',referenceId:r.id,themeId:r.theme_id,collectionId:r.collection_id,bankId:naturalBank.bank_id,bankVersion:1,naturalVersion:1,questionId:p.key,fieldId:p.field?.id??null,rowId:p.rowId??null,position:p.position??0,contextDependencies:p.dependencies??[],relationship:p.relationship??null,questionPrompt:p.field?.prompt??'Nome ou descrição',questionOptions:p.field?.options??[],relationKind:p.field?.relation_kind??null,meaning:'learner_statement; unknown roles remain unknown; interpretation is not verified fact; no inherited authorization'};
 await db.query(`insert into um.memory_items(id,profile_id,kind,question_key,bank_version,semantic_state,value,provenance,private_only,guided_reference_id,guided_active)
 values($1,$2,'repertoire',$3,$4,'answered',$5,$6,$7,$8,true) on conflict(id) do update set value=excluded.value,provenance=excluded.provenance,private_only=excluded.private_only,semantic_state='answered',guided_active=true,revision=um.memory_items.revision+1,updated_at=now()`,[old?.id??randomUUID(),r.profile_id,old?.question_key??`RN:${r.id}:${p.key}:1`,old?.bank_version??'1',JSON.stringify(p.value),JSON.stringify(provenance),p.privateOnly,r.id]);
 return true;
}
async function writeDetails(db:Transaction,identity:Identity,r:any,a:any,all:any[]){
 let changed=false;
    let normalized:NaturalDetails;try{normalized=normalizeNaturalDetails(a.collectionId,a.details);}catch(e){ensure(false,'INVALID_ARGUMENT',(e as Error).message);}const pieces:Piece[]=[];
    for(const [key,value]of Object.entries(normalized.fields)){
     const field=naturalFields(a.collectionId).find(f=>f.id===key)!;
     if(['relation_list','row_list'].includes(field.type))for(const [position,valueRow] of (value as any[]).entries()){
      const dependencies:{itemId:string;revision:number}[]=[];let relationship:Piece['relationship'];
      if(valueRow.referenceId){const target=(await db.query(refsSql,[valueRow.referenceId,a.profileId])).rows[0];ensure(target&&!target.deleted_at,'NOT_FOUND','A referência ligada não está disponível neste perfil.',404);const label=(await items(db,target.id)).find(i=>active(i)&&labelOf(i));ensure(label,'NOT_FOUND','Identificação ligada indisponível.',404);dependencies.push({itemId:label.id,revision:label.revision});
       const kind=field.variant_relation_kinds?.[presentation(r).variant??'']??field.relation_kind;
       const definition=(naturalBank.relation_kinds as any)[kind??''];let canonical=definition?.canonical_inverse_of;
       if(kind==='creator_credit_inverse')canonical=definition.canonical_by_explicit_target_recipe[naturalCollection(presentation(target).collection_id).recipeId];
       if(kind)relationship={kind:canonical??kind,fromReferenceId:canonical?target.id:r.id,toReferenceId:canonical?r.id:target.id};}
      const pieceKey=key+':'+valueRow.id;pieces.push({key:pieceKey,value:valueRow,field,rowId:valueRow.id,position,dependencies,relationship,privateOnly:a.privateFields.includes(pieceKey)||a.privateFields.includes(key)});
     }else pieces.push({key,value,field,privateOnly:a.privateFields.includes(key)});
    }
    const allowed=new Set([labelKey,...naturalFields(a.collectionId).map(f=>f.id),...pieces.map(p=>p.key),...all.filter(isNatural).map(i=>i.provenance.questionId)]);ensure(a.privateFields.every((k:string)=>allowed.has(k)||all.some(i=>i.provenance.questionId===k)),'INVALID_ARGUMENT','Campo de privacidade desconhecido.');
    for(const p of pieces)if(await writeItem(db,identity,r,p,all.find(i=>i.provenance.questionId===p.key)))changed=true;
    for(const old of all.filter(i=>active(i)&&isNatural(i)&&i.provenance.fieldId&&!pieces.some(p=>p.key===i.provenance.questionId))){await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);await db.query('update um.memory_items set guided_active=false,revision=revision+1,updated_at=now() where id=$1',[old.id]);changed=true;}
    const label=all.find(i=>labelOf(i));if(label&&label.private_only!==a.privateFields.includes(labelKey))changed=await writeItem(db,identity,r,{key:labelKey,value:label.value,privateOnly:a.privateFields.includes(labelKey)},label)||changed;
 return changed;
}
export async function naturalTask(identity:Identity,task:keyof typeof naturalSchemas,input:unknown):Promise<unknown>{
 const a=naturalSchemas[task].parse(input) as any;if(task==='natural_bank')return {...naturalBank,collections:naturalCollections};
 return transaction(identity,async db=>{
  ensure((await db.query('select um.student_memory_access($1) as ok',[a.profileId])).rows[0].ok,'FORBIDDEN','Este controle pertence ao estudante no aplicativo.',403);
  if(task==='natural_reference_list'){
   const c=a.collectionId?naturalCollection(a.collectionId):null;
   const oldIds=c?naturalBank.legacy_collection_routes.filter(r=>r.recipe_id===c.recipeId).map(r=>r.source_collection_id):[];
   const result=await db.query(`select r.*,m.value#>>'{}' label from um.guided_references r join um.memory_items m on m.guided_reference_id=r.id and m.provenance->>'questionId'=any($2::text[]) and m.semantic_state='answered'
    where r.profile_id=$1 and r.bank_id=any($3::text[]) and r.deleted_at is null and ($4::text is null or r.theme_id=$5 and (r.collection_id=$4 or r.collection_id=any($6::text[]) or r.collection_id is null and $10)) and ($7='' or strpos(lower(m.value#>>'{}'),lower($7))>0) order by r.created_at,r.id limit $8 offset $9`,[a.profileId,[labelKey,'RGC-001'],[naturalBank.bank_id,concreteBank.bank_id,guidedBank.bank_id],a.collectionId??null,c?.theme_id??null,oldIds,a.search,a.limit,a.offset,!c||naturalBank.themes.find(t=>t.id===c.theme_id)?.primary_recipe_id===c.recipeId]);
   const contextItems=result.rows.length?(await db.query('select * from um.memory_items where guided_reference_id=any($1::uuid[]) and profile_id=$2 and guided_active and semantic_state=\'answered\'',[result.rows.map(r=>r.id),a.profileId])).rows:[];
   return {items:result.rows.map(r=>{const shown=presentation(r),fields=stateFrom(contextItems.filter(i=>i.guided_reference_id===r.id)).fields,keys=new Set(naturalCollection(shown.collection_id).facets.map(f=>f.id));return {...shown,contextFields:Object.fromEntries(Object.entries(fields).filter(([key])=>keys.has(key)))};}),offset:a.offset,limit:a.limit,deletedReferenceIds:(await db.query('select id from um.guided_references where profile_id=$1 and deleted_at is not null',[a.profileId])).rows.map(r=>r.id)};
  }
  if(task==='natural_reference_get'){
   const r=await reference(db,a),all=await items(db,r.id);
   const incomingRelations=(await db.query(`select m.id as "itemId",m.guided_reference_id as "referenceId",label.value#>>'{}' as label,m.provenance->>'relationKind' as "relationKind",m.value->>'role' as role,m.value from um.memory_items m join um.guided_references r on r.id=m.guided_reference_id join um.memory_items label on label.guided_reference_id=r.id and label.provenance->>'questionId' in ('identity.label','RGC-001') and label.guided_active where m.profile_id=$1 and m.guided_active and m.semantic_state='answered' and m.value->>'referenceId'=$2 and r.deleted_at is null order by m.created_at,m.id`,[a.profileId,a.referenceId])).rows;
   return {incomingRelations,reference:presentation(r),label:all.find(i=>active(i)&&labelOf(i))?.value??'',items:all,details:stateFrom(all),legacy:all.filter(i=>active(i)&&!isNatural(i)&&!labelOf(i)&&(i.provenance.fieldId||!i.provenance.aspectId)),privateFields:all.filter(i=>active(i)&&i.private_only).map(i=>labelOf(i)?labelKey:i.provenance.questionId),history:(await db.query('select h.* from um.guided_answer_history h join um.memory_items m on m.id=h.item_id where m.guided_reference_id=$1 order by h.recorded_at,h.item_id,h.revision',[r.id])).rows,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
  }
  return operation(db,identity,a.operationId,task,a,async()=>{
   const before=Number((await db.query('select um.memory_epoch($1,true) epoch',[a.profileId])).rows[0].epoch);ensure(before===a.expectedEpoch,'MEMORY_EPOCH','As referências mudaram. Confira a versão atual e seu rascunho.',409);
   if(task==='natural_inventory_save'){
    let c:ReturnType<typeof naturalCollection>,rows:ReturnType<typeof normalizeNaturalInventory>;try{c=naturalCollection(a.collectionId);rows=normalizeNaturalInventory(a.rows);}catch(e){ensure(false,'INVALID_ARGUMENT',(e as Error).message);}const saved=[];
    for(const row of rows){
     let r=(await db.query(refsSql+' for update',[row.id,a.profileId])).rows[0];const expected=a.rows.find((v:any)=>v.id===row.id).expectedRevision;
     ensure(!r||!r.deleted_at,'GONE','Esta referência foi excluída.',409);
     ensure(!r||[naturalBank.bank_id,concreteBank.bank_id,guidedBank.bank_id].includes(r.bank_id)&&presentation(r).collection_id===c.id,'CONFLICT','A referência pertence a outro contexto.',409);
     ensure(Number(r?.reference_revision??0)===expected,'CONFLICT','A referência mudou. Compare sua edição com a versão atual.',409);
     if(!r){const created=await db.query('insert into um.guided_references(id,profile_id,theme_id,bank_id,bank_version,collection_id,reference_revision,created_at) values($1,$2,$3,$4,1,$5,0,clock_timestamp()) on conflict(id) do nothing returning *',[row.id,a.profileId,c.theme_id,naturalBank.bank_id,c.id]);ensure(created.rowCount,'CONFLICT','Identificador indisponível.',409);r=created.rows[0];}
     const all=await items(db,r.id),old=all.find(i=>labelOf(i));
     let changed=await writeItem(db,identity,r,{key:labelKey,value:row.label,privateOnly:old?.private_only??false},old);
     const input=a.rows.find((v:any)=>v.id===row.id);
     if(input.details!==undefined)changed=await writeDetails(db,identity,r,{collectionId:c.id,details:input.details,privateFields:input.privateFields??all.filter(i=>active(i)&&i.private_only).map(i=>labelOf(i)?labelKey:i.provenance.questionId)},await items(db,r.id))||changed;
     if(changed){if(old&&contentHash(old.value)!==contentHash(row.label))for(const i of all.filter(i=>i.id!==old.id))await db.query('select um.withdraw_memory_derivatives($1)',[i.id]);await db.query('update um.guided_references set reference_revision=reference_revision+1 where id=$1',[r.id]);}
     saved.push({referenceId:r.id,revision:expected+(changed?1:0),unchanged:!changed});
    }
    return {profileId:a.profileId,references:saved,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
   }
   const r=await reference(db,a,true);ensure(!r.deleted_at,'NOT_FOUND','Referência excluída.',404);ensure(r.reference_revision===a.expectedRevision,'CONFLICT','A referência mudou. Seu rascunho foi conservado.',409);
   const all=await items(db,r.id);let changed=false;
   if(task==='natural_legacy_save'){
    const old=all.find(i=>i.id===a.itemId);ensure(old&&active(old)&&!isNatural(old)&&(old.provenance.fieldId||r.bank_id===guidedBank.bank_id)&&old.revision===a.itemRevision,'CONFLICT','O relato de origem mudou.',409);
    let normalized:any;
    if(r.bank_id===guidedBank.bank_id){const q=guidedQuestion(old.provenance.questionId);ensure(q,'QUESTION','Pergunta de origem indisponível.');try{normalized=normalizeGuidedValue(q,a.value);}catch(e){ensure(false,'ANSWER',(e as Error).message);}}else{
    const c=concreteCollection(r.collection_id),fieldId=old.provenance.fieldId;
    const value=normalizeConcreteDetails(c.id,{selected:old.provenance.aspectId?[old.provenance.aspectId]:[],fields:fieldId.startsWith('common.')?{}:{[fieldId]:a.value},common:fieldId.startsWith('common.')?{[fieldId]:a.value}:{}});
    normalized=fieldId.startsWith('common.')?value.common[fieldId]:value.fields[fieldId];}
    if(normalized===undefined){await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);await db.query('update um.memory_items set guided_active=false,revision=revision+1,updated_at=now() where id=$1',[old.id]);changed=true;}
    else changed=await writeItem(db,identity,r,{key:old.provenance.questionId,value:normalized,privateOnly:a.privateOnly},old);
   }else{
    ensure(presentation(r).collection_id===a.collectionId,'CONFLICT','A referência pertence a outro contexto.',409);
    changed=await writeDetails(db,identity,r,a,all);
   }
   if(changed){await db.query('update um.guided_references set reference_revision=reference_revision+1 where id=$1',[r.id]);if(r.bank_id===guidedBank.bank_id)await refreshEligibility(db,r);}
   return {profileId:a.profileId,referenceId:r.id,revision:r.reference_revision+(changed?1:0),unchanged:!changed,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
  });
 });
}
