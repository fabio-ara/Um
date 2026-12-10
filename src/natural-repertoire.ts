import {guidedBank,guidedQuestion,normalizeGuidedValue} from './guided-bank.ts';
import {refreshEligibility} from './guided-repertoire.ts';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {naturalBank,naturalCollection,naturalCollections,naturalRoute,naturalFields,normalizeNaturalDetails,normalizeNaturalInventory,type NaturalDetails,type NaturalField} from './natural-bank.ts';
import {concreteBank,concreteCollection,normalizeConcreteDetails} from './concrete-bank.ts';
import {readRepertoire,readingReference,readingPreview} from './repertoire-reading.ts';
import {arrangeRepertoire,isIdentity,isStory} from './repertoire-presentation.ts';

const rev=z.number().int().nonnegative(),scope={profileId:id,referenceId:id};
const row=z.record(z.string().max(200),z.string().max(20000));
const details=z.strictObject({selected:z.array(z.string()).max(0),fields:z.record(z.string().max(200),z.union([z.string().max(20000),z.array(z.string().max(20000)).max(200),z.array(row).max(200)])),common:z.record(z.string(),z.string()).refine(v=>Object.keys(v).length===0)});
const bank={bankId:z.literal(naturalBank.bank_id),bankVersion:z.literal(1)};
export const naturalSchemas={
 natural_bank:z.strictObject({}),
 natural_reference_list:z.strictObject({profileId:id,collectionId:z.string().max(100).optional(),themeId:z.string().max(100).optional(),search:z.string().max(500).default(''),offset:rev.default(0),limit:z.number().int().min(1).max(50).default(20)}),
 natural_reference_get:z.strictObject(scope),
 natural_earlier_list:z.strictObject({profileId:id,offset:rev.default(0),limit:z.number().int().min(1).max(50).default(20)}),
 natural_earlier_get:z.strictObject({profileId:id,itemId:id}),
 natural_presentation_save:z.strictObject({profileId:id,operationId:id,expectedEpoch:rev,sourceItemId:id,sourceRevision:rev,targetReferenceId:id.nullable(),targetLabelRevision:rev.nullable(),expectedRevision:rev,decision:z.enum(['together','separate'])}),
 natural_inventory_save:z.strictObject({profileId:id,operationId:id,expectedEpoch:rev,...bank,collectionId:z.string().max(100),rows:z.array(z.strictObject({id,label:z.string().max(20000),expectedRevision:rev,details:details.optional(),privateFields:z.array(z.string().max(200)).max(200).optional()})).max(100)}),
 natural_details_save:z.strictObject({...scope,operationId:id,expectedEpoch:rev,expectedRevision:rev,...bank,collectionId:z.string().max(100),details,privateFields:z.array(z.string().max(200)).max(200),legacyPrivacy:z.array(z.strictObject({itemId:id,itemRevision:rev,privateOnly:z.boolean()})).max(200).default([])}),
 natural_legacy_save:z.strictObject({...scope,operationId:id,itemId:id,expectedEpoch:rev,expectedRevision:rev,itemRevision:rev,value:z.union([z.string().max(20000),z.array(z.string().max(20000)).max(200),z.strictObject({choices:z.array(z.string()).max(200),custom:z.string().max(2000)})]),privateOnly:z.boolean()}),
};
export const naturalReadTasks=new Set(['natural_bank','natural_reference_list','natural_reference_get','natural_earlier_list','natural_earlier_get']);
export const naturalAppOnly=(Object.keys(naturalSchemas) as (keyof typeof naturalSchemas)[]).filter(k=>k!=='natural_bank');
const labelOf=(i:any)=>['identity.label','RGC-001'].includes(i.provenance.questionId);
const labelKey='identity.label';
const active=(i:any)=>i.guided_active&&i.semantic_state==='answered';
const isNatural=(i:any)=>i.provenance?.naturalVersion===1;
const refsSql='select * from um.guided_references where id=$1 and profile_id=$2';
const items=async(db:Transaction,ref:string)=>(await db.query('select * from um.memory_items where guided_reference_id=$1 order by created_at,id',[ref])).rows;
const presentation=readingReference;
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
    const label=all.find(i=>labelOf(i));if(label&&label.private_only!==a.privateFields.includes(labelKey)){
     for(const dependent of all.filter(i=>i.id!==label.id))await db.query('select um.withdraw_memory_derivatives($1)',[dependent.id]);
     changed=await writeItem(db,identity,r,{key:labelKey,value:label.value,privateOnly:a.privateFields.includes(labelKey)},label)||changed;
    }
 return changed;
}
export async function naturalTask(identity:Identity,task:keyof typeof naturalSchemas,input:unknown):Promise<unknown>{
 const a=naturalSchemas[task].parse(input) as any;if(task==='natural_bank')return {...naturalBank,collections:naturalCollections};
 return transaction(identity,async db=>{
  ensure((await db.query('select um.student_memory_access($1) as ok',[a.profileId])).rows[0].ok,'FORBIDDEN','Este controle pertence ao estudante no aplicativo.',403);
  if(task==='natural_reference_list'){
   if(a.collectionId)naturalCollection(a.collectionId);
   const reading=await readRepertoire(db,a.profileId),query=a.search.toLocaleLowerCase('pt-BR');
   const selected=reading.groups.filter(g=>(!a.collectionId||g.reference.collection_id===a.collectionId)&&(!a.themeId||g.reference.theme_id===a.themeId)&&(!query||g.reference.label.toLocaleLowerCase('pt-BR').includes(query)||g.fragments.some(i=>typeof i.value==='string'&&i.value.toLocaleLowerCase('pt-BR').includes(query))));
   return {items:selected.slice(a.offset,a.offset+a.limit).map(g=>{const r=g.reference,fields=stateFrom(reading.items.filter(i=>i.guided_reference_id===r.id)).fields,keys=new Set(naturalCollection(r.collection_id).facets.map(f=>f.id));return {...r,preview:readingPreview(g.fragments),hasSavedStory:g.fragments.length>0,sourceReferenceIds:g.sourceIds,ambiguous:g.ambiguousTargetIds.length>0,contextFields:Object.fromEntries(Object.entries(fields).filter(([key])=>keys.has(key)))};}),offset:a.offset,limit:a.limit,total:selected.length,nextOffset:a.offset+a.limit<selected.length?a.offset+a.limit:null,hiddenReferenceIds:[...reading.attached.keys()],deletedReferenceIds:(await db.query('select id from um.guided_references where profile_id=$1 and deleted_at is not null',[a.profileId])).rows.map(r=>r.id)};
  }
  if(task==='natural_earlier_list'){
   const result=await db.query("select * from um.memory_items where profile_id=$1 and guided_reference_id is null and semantic_state<>'deleted' order by created_at,id limit $2 offset $3",[a.profileId,a.limit+1,a.offset]);
   return {items:result.rows.slice(0,a.limit),offset:a.offset,nextOffset:result.rows.length>a.limit?a.offset+a.limit:null,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
  }
  if(task==='natural_earlier_get'){
   const item=(await db.query("select * from um.memory_items where profile_id=$1 and id=$2 and guided_reference_id is null and semantic_state<>'deleted'",[a.profileId,a.itemId])).rows[0];ensure(item,'NOT_FOUND','Relato indisponível.',404);
   return {item,readingLink:(await db.query('select * from um.repertoire_read_links where profile_id=$1 and source_item_id=$2',[a.profileId,a.itemId])).rows[0]??null,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
  }
  if(task==='natural_reference_get'){
   const r=await reference(db,a),all=await items(db,r.id);
   const reading=await readRepertoire(db,a.profileId),group=reading.groups.find(g=>g.reference.id===r.id)??arrangeRepertoire(reading.references.filter(ref=>ref.id===r.id),all).groups[0]??{sourceIds:[r.id],fragments:all.filter(isStory),ambiguousTargetIds:[]},sourceIds=group?.sourceIds??[r.id];
   const incomingRelations=(await db.query(`select m.id as "itemId",m.guided_reference_id as "referenceId",label.value#>>'{}' as label,m.provenance->>'relationKind' as "relationKind",m.value->>'role' as role,m.value from um.memory_items m join um.guided_references r on r.id=m.guided_reference_id join um.memory_items label on label.guided_reference_id=r.id and label.provenance->>'questionId' in ('identity.label','RGC-001') and label.guided_active where m.profile_id=$1 and m.guided_active and m.semantic_state='answered' and m.value->>'referenceId'=$2 and r.deleted_at is null order by m.created_at,m.id`,[a.profileId,a.referenceId])).rows;
   return {incomingRelations,reference:presentation(r),label:all.find(i=>active(i)&&labelOf(i))?.value??'',items:all,details:stateFrom(all),legacy:all.filter(i=>active(i)&&!isNatural(i)&&!labelOf(i)&&(i.provenance.fieldId||!i.provenance.aspectId)),storyFragments:(group?.fragments??[]).map(i=>({...i,sourceReferenceRevision:reading.references.find(ref=>ref.id===i.guided_reference_id)?.reference_revision})),originals:reading.items.filter(i=>sourceIds.includes(i.guided_reference_id??'')||group.fragments.some(f=>f.id===i.id)),sourceReferences:reading.references.filter(ref=>sourceIds.includes(ref.id)),readingLinks:reading.links.filter(l=>sourceIds.some(source=>reading.labels.get(source)?.id===l.source_item_id)),ambiguousTargetIds:group?.ambiguousTargetIds??[],privateFields:all.filter(i=>active(i)&&i.private_only).map(i=>labelOf(i)?labelKey:i.provenance.questionId),history:(await db.query('select h.* from um.guided_answer_history h join um.memory_items m on m.id=h.item_id where m.guided_reference_id=any($1::uuid[]) order by h.recorded_at,h.item_id,h.revision',[sourceIds])).rows,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
  }
  return operation(db,identity,a.operationId,task,a,async()=>{
   const before=Number((await db.query('select um.memory_epoch($1,true) epoch',[a.profileId])).rows[0].epoch);ensure(before===a.expectedEpoch,'MEMORY_EPOCH','As referências mudaram. Confira a versão atual e seu rascunho.',409);
   if(task==='natural_presentation_save'){
    const reading=await readRepertoire(db,a.profileId),source=reading.items.find(i=>i.id===a.sourceItemId),prior=reading.links.find(l=>l.source_item_id===a.sourceItemId);
    ensure(source&&source.semantic_state==='answered'&&source.revision===a.sourceRevision&&(!source.guided_reference_id||isIdentity(source)),'CONFLICT','Este relato mudou. Abra-o novamente antes de organizar.',409);
    ensure((prior?.revision??0)===a.expectedRevision,'CONFLICT','A organização mudou em outro aparelho.',409);
    let targetLabel:any=null;
    if(a.decision==='together'){
     const target=reading.references.find(r=>r.id===a.targetReferenceId);targetLabel=reading.labels.get(a.targetReferenceId);
     ensure(target&&target.id!==source.guided_reference_id&&targetLabel&&targetLabel.revision===a.targetLabelRevision,'CONFLICT','O item escolhido mudou. Abra a lista novamente.',409);
     ensure(!reading.attached.has(target.id)&&!reading.groups.find(g=>g.reference.id===source.guided_reference_id)?.sourceIds.some(id=>id!==source.guided_reference_id),'CONFLICT','Separe primeiro os relatos já reunidos antes de mudar esta organização.',409);
    }else ensure(a.targetReferenceId===null&&a.targetLabelRevision===null,'INVALID_ARGUMENT','Escolha separar ou um item de destino.');
    const unchanged=prior&&prior.decision===a.decision&&prior.target_reference_id===a.targetReferenceId&&prior.target_label_id===(targetLabel?.id??null)&&prior.source_revision===a.sourceRevision&&prior.target_label_revision===a.targetLabelRevision;
    if(!unchanged)await db.query(`insert into um.repertoire_read_links(profile_id,source_item_id,source_revision,target_reference_id,target_label_id,target_label_revision,decision) values($1,$2,$3,$4,$5,$6,$7) on conflict(source_item_id) do update set source_revision=excluded.source_revision,target_reference_id=excluded.target_reference_id,target_label_id=excluded.target_label_id,target_label_revision=excluded.target_label_revision,decision=excluded.decision,revision=um.repertoire_read_links.revision+1,updated_at=now()`,[a.profileId,a.sourceItemId,a.sourceRevision,a.targetReferenceId,targetLabel?.id??null,a.targetLabelRevision,a.decision]);
    return {profileId:a.profileId,revision:(prior?.revision??0)+(unchanged?0:1),unchanged:Boolean(unchanged),epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
   }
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
    if(changed&&labelOf(old))for(const item of all.filter(i=>i.id!==old.id))await db.query('select um.withdraw_memory_derivatives($1)',[item.id]);
   }else{
    ensure(presentation(r).collection_id===a.collectionId,'CONFLICT','A referência pertence a outro contexto.',409);
    if(a.legacyPrivacy.length){
     const reading=await readRepertoire(db,a.profileId),group=reading.groups.find(g=>g.reference.id===r.id),allowed=new Set((group?.fragments??[]).map(i=>i.id)),otherReferences=new Set<string>();
     for(const privacy of a.legacyPrivacy){
      const old=reading.items.find(i=>i.id===privacy.itemId);ensure(old&&allowed.has(old.id)&&!isNatural(old)&&old.revision===privacy.itemRevision,'CONFLICT','Um relato mudou. Confira a privacidade novamente.',409);
      if(old.private_only!==privacy.privateOnly){await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);if(isIdentity(old))for(const dependent of reading.items.filter(i=>i.guided_reference_id===old.guided_reference_id&&i.id!==old.id))await db.query('select um.withdraw_memory_derivatives($1)',[dependent.id]);await db.query('update um.memory_items set private_only=$2,revision=revision+1,updated_at=now() where id=$1',[old.id,privacy.privateOnly]);if(old.guided_reference_id&&old.guided_reference_id!==r.id)otherReferences.add(old.guided_reference_id);changed=true;}
     }
     for(const ref of otherReferences)await db.query('update um.guided_references set reference_revision=reference_revision+1 where id=$1',[ref]);
    }
    changed=await writeDetails(db,identity,r,a,all)||changed;
   }
   if(changed){await db.query('update um.guided_references set reference_revision=reference_revision+1 where id=$1',[r.id]);if(r.bank_id===guidedBank.bank_id)await refreshEligibility(db,r);}
   return {profileId:a.profileId,referenceId:r.id,revision:r.reference_revision+(changed?1:0),unchanged:!changed,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
  });
 });
}
