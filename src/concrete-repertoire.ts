import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {concreteBank,concreteCollection,normalizeConcreteDetails,normalizeConcreteInventory,type ConcreteDetails,type ConcreteCollection} from './concrete-bank.ts';

const scope={profileId:id,referenceId:id};
const version={bankId:z.literal(concreteBank.bank_id),bankVersion:z.literal(concreteBank.version)};
const revision=z.number().int().nonnegative();
const details=z.strictObject({selected:z.array(z.string().max(200)).max(50),fields:z.record(z.string().max(200),z.union([z.string().max(20000),z.array(z.string().max(20000)).max(200)])),common:z.record(z.string().max(200),z.string().max(20000))});
export const concreteSchemas={
 concrete_bank:z.strictObject({}),
 concrete_reference_list:z.strictObject({profileId:id,collectionId:z.string().max(100).optional(),search:z.string().max(500).default(''),offset:revision.default(0),limit:z.number().int().min(1).max(50).default(20)}),
 concrete_reference_get:z.strictObject(scope),
 concrete_inventory_save:z.strictObject({profileId:id,operationId:id,expectedEpoch:revision,...version,collectionId:z.string().max(100),rows:z.array(z.strictObject({id,label:z.string().max(500),expectedRevision:revision})).max(100)}),
 concrete_details_save:z.strictObject({...scope,operationId:id,expectedEpoch:revision,expectedRevision:revision,...version,collectionId:z.string().max(100),details,privateFields:z.array(z.string().max(200)).max(100)}),
};
export const concreteReadTasks=new Set(['concrete_bank','concrete_reference_list','concrete_reference_get']);
export const concreteAppOnly=['concrete_reference_list','concrete_reference_get','concrete_inventory_save','concrete_details_save'] as const;
const labelKey='identity.label';
const questionKey=(ref:string,key:string)=>`RC:${ref}:${key}:${concreteBank.version}`;
type Projection={key:string;value:unknown;prompt:string;options?:unknown;aspectId?:string;fieldId?:string;meaning:string;privateOnly:boolean};
function project(c:ConcreteCollection,value:ConcreteDetails,privateFields:string[]):Projection[]{
 const allowed=new Set([labelKey,...c.aspects.flatMap(a=>[a.id,...a.fields.map(f=>f.id)]),...concreteBank.common_optional.fields.map(f=>f.id)]);
 ensure(privateFields.every(k=>allowed.has(k)),'INVALID_ARGUMENT','Campo de privacidade não pertence a esta referência.');
 const result:Projection[]=[];
 for(const aspect of c.aspects)if(value.selected.includes(aspect.id)){
  const hasDetail=aspect.fields.some(f=>Object.hasOwn(value.fields,f.id));
  result.push({key:aspect.id,value:hasDetail?'selected':'selected_without_detail',prompt:aspect.label,aspectId:aspect.id,meaning:'learner_selection; details require separate authorization; not verified knowledge',privateOnly:privateFields.includes(aspect.id)});
  for(const field of aspect.fields)if(Object.hasOwn(value.fields,field.id))result.push({key:field.id,value:value.fields[field.id],prompt:field.prompt,options:field.options,aspectId:aspect.id,fieldId:field.id,meaning:'learner_statement; '+aspect.authoring_use,privateOnly:privateFields.includes(field.id)});
 }
 for(const field of concreteBank.common_optional.fields)if(Object.hasOwn(value.common,field.id))result.push({key:field.id,value:value.common[field.id],prompt:field.prompt,options:field.options,fieldId:field.id,meaning:'optional learner statement; preference is not authorization or mastery',privateOnly:privateFields.includes(field.id)});
 return result;
}
async function memoryItems(db:Transaction,ref:string){return (await db.query('select * from um.memory_items where guided_reference_id=$1 order by created_at,id',[ref])).rows;}
function stateFrom(items:any[]):ConcreteDetails{
 const value:ConcreteDetails={selected:[],fields:{},common:{}};
 for(const item of items.filter(i=>i.semantic_state==='answered'&&i.guided_active&&i.provenance?.naturalVersion!==1)){
  const p=item.provenance;
  if(p.aspectId&&!p.fieldId)value.selected.push(p.aspectId);
  else if(p.fieldId?.startsWith('common.'))value.common[p.fieldId]=item.value;
  else if(p.fieldId)value.fields[p.fieldId]=item.value;
 }
 return value;
}
async function writeItem(db:Transaction,identity:Identity,ref:any,c:ConcreteCollection,p:Projection,old:any){
 const same=old?.semantic_state==='answered'&&old.guided_active&&old.private_only===p.privateOnly&&contentHash(old.value)===contentHash(p.value);
 if(same)return false;
 if(old)await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
 // No expanded personal label in metadata: a field grant must never disclose
 // an ungranted name, another field, or text preserved only in a local draft.
 const provenance={origin:identity.study?'holder_code':'holder_app',referenceId:ref.id,themeId:c.theme_id,collectionId:c.id,entityKind:c.entity_kind,worldContext:c.world_context,bankId:concreteBank.bank_id,bankVersion:concreteBank.version,questionId:p.key,questionVersion:concreteBank.version,aspectId:p.aspectId??null,fieldId:p.fieldId??null,questionPrompt:p.prompt,questionOptions:p.options??[],meaning:p.meaning,recordedAt:new Date().toISOString()};
 await db.query(`insert into um.memory_items(id,profile_id,kind,question_key,bank_version,semantic_state,value,provenance,private_only,guided_reference_id,guided_active)
 values($1,$2,'repertoire',$3,$4,'answered',$5,$6,$7,$8,true)
 on conflict(id) do update set semantic_state='answered',value=excluded.value,provenance=excluded.provenance,private_only=excluded.private_only,guided_active=true,revision=um.memory_items.revision+1,updated_at=now()`,[old?.id??randomUUID(),ref.profile_id,questionKey(ref.id,p.key),String(concreteBank.version),JSON.stringify(p.value),JSON.stringify(provenance),p.privateOnly,ref.id]);
 return true;
}
async function withdrawUnavailable(db:Transaction,ref:string){
 for(const item of await memoryItems(db,ref))if(!(await db.query('select um.guided_memory_eligible($1) as ok',[item.id])).rows[0].ok&&(await db.query('select 1 from um.memory_grants where item_id=$1 and active',[item.id])).rowCount)await db.query('select um.withdraw_memory_derivatives($1)',[item.id]);
}
export async function concreteTask(identity:Identity,task:keyof typeof concreteSchemas,input:unknown):Promise<unknown>{
 const a=concreteSchemas[task].parse(input) as any;
 if(task==='concrete_bank')return concreteBank;
 return transaction(identity,async db=>{
  ensure((await db.query('select um.student_memory_access($1) as ok',[a.profileId])).rows[0].ok,'FORBIDDEN','Este controle pertence ao estudante no aplicativo.',403);
  if(task==='concrete_reference_list'){
   const result=await db.query(`with labels as materialized(select guided_reference_id,value from um.memory_items where profile_id=$1 and provenance->>'questionId'=$2 and semantic_state='answered')
    select r.*,m.value#>>'{}' as label from um.guided_references r join labels m on m.guided_reference_id=r.id where r.profile_id=$1 and r.bank_id=$3 and r.deleted_at is null and ($4::text is null or r.collection_id=$4) and ($5='' or strpos(lower(m.value#>>'{}'),lower($5))>0) order by r.created_at,r.id limit $6 offset $7`,[a.profileId,labelKey,concreteBank.bank_id,a.collectionId??null,a.search,a.limit,a.offset]);
   return {items:result.rows,offset:a.offset,limit:a.limit,deletedReferenceIds:(await db.query('select id from um.guided_references where profile_id=$1 and bank_id=$2 and deleted_at is not null',[a.profileId,concreteBank.bank_id])).rows.map(r=>r.id)};
  }
  if(task==='concrete_reference_get'){
   const ref=(await db.query('select * from um.guided_references where id=$1 and profile_id=$2 and bank_id=$3',[a.referenceId,a.profileId,concreteBank.bank_id])).rows[0];
   ensure(ref,'NOT_FOUND','Referência indisponível.',404);
   const items=await memoryItems(db,ref.id);
   return {reference:ref,label:items.find(i=>i.provenance.questionId===labelKey&&i.semantic_state==='answered')?.value??'',items,details:stateFrom(items),privateFields:items.filter(i=>i.private_only).map(i=>i.provenance.questionId),history:(await db.query('select h.* from um.guided_answer_history h join um.memory_items m on m.id=h.item_id where m.guided_reference_id=$1 order by h.recorded_at,h.item_id,h.revision',[ref.id])).rows,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  }
  return operation(db,identity,a.operationId,task,a,async()=>{
   const before=Number((await db.query('select um.memory_epoch($1,true) as epoch',[a.profileId])).rows[0].epoch);
   ensure(before===a.expectedEpoch,'MEMORY_EPOCH','As referências mudaram. Confira a versão atual e seu rascunho antes de confirmar.',409);
   let c:ConcreteCollection;
   try{c=concreteCollection(a.collectionId);}catch{ensure(false,'INVALID_ARGUMENT','Tipo de referência desconhecido.');}
   if(task==='concrete_inventory_save'){
    let rows:Array<{id:string;label:string}>;
    try{rows=normalizeConcreteInventory(a.rows);}catch(e){ensure(false,'INVALID_ARGUMENT',(e as Error).message);}
    const saved=[];
    for(const row of rows!){
     const ref=(await db.query('select * from um.guided_references where id=$1 and profile_id=$2 for update',[row.id,a.profileId])).rows[0];
     const expected=a.rows.find((r:any)=>r.id.toLowerCase()===row.id).expectedRevision;
     ensure(!ref||!ref.deleted_at,'GONE','Esta referência foi excluída.',409);
     ensure(!ref||ref.bank_id===concreteBank.bank_id&&ref.bank_version===concreteBank.version&&ref.collection_id===c!.id,'CONFLICT','A referência pertence a outro contexto.',409);
     ensure(Number(ref?.reference_revision??0)===expected,'CONFLICT','A referência mudou. Compare sua edição com a versão atual.',409);
     if(!ref){
      const inserted=await db.query('insert into um.guided_references(id,profile_id,theme_id,bank_id,bank_version,collection_id,reference_revision,created_at) values($1,$2,$3,$4,$5,$6,0,clock_timestamp()) on conflict(id) do nothing returning id',[row.id,a.profileId,c!.theme_id,concreteBank.bank_id,concreteBank.version,c!.id]);
      ensure(inserted.rowCount,'CONFLICT','Identificador indisponível.',409);
     }
     const current=await memoryItems(db,row.id),old=current.find(i=>i.provenance.questionId===labelKey);
     const changed=await writeItem(db,identity,{id:row.id,profile_id:a.profileId},c!,{key:labelKey,value:row.label,prompt:c!.item_label,meaning:'learner identification; name, nickname or description, not resolved identity',privateOnly:old?.private_only??false},old);
     if(changed){
      if(old)for(const i of current.filter(i=>i.id!==old.id))await db.query('select um.withdraw_memory_derivatives($1)',[i.id]);
      await db.query('update um.guided_references set reference_revision=reference_revision+1 where id=$1',[row.id]);
     }
     saved.push({referenceId:row.id,revision:expected+(changed?1:0),unchanged:!changed});
    }
    await db.query('select um.reconcile_repertoire_entries($1)',[a.profileId]);
    return {profileId:a.profileId,references:saved,unchanged:saved.every(r=>r.unchanged),epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
   }
   const ref=(await db.query('select * from um.guided_references where id=$1 and profile_id=$2 for update',[a.referenceId,a.profileId])).rows[0];
   ensure(ref&&!ref.deleted_at,'NOT_FOUND','Referência indisponível.',404);
   ensure(ref.bank_id===concreteBank.bank_id&&ref.bank_version===concreteBank.version&&ref.collection_id===c!.id,'CONFLICT','A referência pertence a outro contexto.',409);
   ensure(ref.reference_revision===a.expectedRevision,'CONFLICT','A referência mudou. Compare seu rascunho com a versão atual.',409);
   let projection:Projection[];
   try{projection=project(c!,normalizeConcreteDetails(c!.id,a.details),a.privateFields);}catch(e){ensure(false,'INVALID_ARGUMENT',(e as Error).message);}
   const current=await memoryItems(db,ref.id);let changed=false;
   for(const p of projection!){const old=current.find(i=>i.provenance.questionId===p.key);if(await writeItem(db,identity,ref,c!,p,old))changed=true;}
   // Unchecking everything is a removal of the active projection, whereas a
   // first empty form has nothing to remove. Neither creates an empty answer.
   for(const old of current.filter(i=>i.provenance.naturalVersion!==1&&i.provenance.questionId!==labelKey&&i.guided_active&&!projection!.some(p=>p.key===i.provenance.questionId))){
    await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
    await db.query('update um.memory_items set guided_active=false,revision=revision+1,updated_at=now() where id=$1',[old.id]);changed=true;
   }
   const label=current.find(i=>i.provenance.questionId===labelKey);
   if(label&&label.private_only!==a.privateFields.includes(labelKey))changed=await writeItem(db,identity,ref,c!,{key:labelKey,value:label.value,prompt:c!.item_label,meaning:label.provenance.meaning,privateOnly:a.privateFields.includes(labelKey)},label)||changed;
   if(changed){await db.query('update um.guided_references set reference_revision=reference_revision+1 where id=$1',[ref.id]);await withdrawUnavailable(db,ref.id);}
   return {profileId:a.profileId,referenceId:ref.id,revision:ref.reference_revision+(changed?1:0),unchanged:!changed,epoch:Number((await db.query('select um.memory_epoch($1) as epoch',[a.profileId])).rows[0].epoch)};
  });
 });
}
