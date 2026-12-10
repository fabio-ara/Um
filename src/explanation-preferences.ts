import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash} from './db.ts';
import {ensure} from './errors.ts';
const scope={profileId:id,preparationId:id};
const revision=z.number().int().nonnegative();
export const explanationSchemas={
 explanation_preferences_get:z.strictObject(scope),
 explanation_preferences_save:z.strictObject({...scope,operationId:id,expectedEpoch:revision,expectedRevision:revision,preferences:z.string().max(12000),sample:z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('none')}),z.strictObject({kind:z.literal('new'),text:z.string().min(1).max(20000),ownText:z.literal(true)}),z.strictObject({kind:z.literal('existing'),itemId:id,itemRevision:z.number().int().positive(),ownText:z.literal(true)}),
 ]),confirmedPurpose:z.literal('explanation_preferences'),remove:z.boolean().default(false)}),
};
export const explanationAppOnly=Object.keys(explanationSchemas) as (keyof typeof explanationSchemas)[];
export async function explanationTask(identity:Identity,task:keyof typeof explanationSchemas,input:unknown){
 const a=explanationSchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  ensure((await db.query('select um.student_memory_access($1) ok',[a.profileId])).rows[0].ok,'FORBIDDEN','Esta escolha pertence ao estudante.',403);
  ensure((await db.query('select id from um.preparations where id=$1 and profile_id=$2',[a.preparationId,a.profileId])).rowCount,'NOT_FOUND','Preparação indisponível.',404);
  const key='explanation:'+a.preparationId;
  const old=(await db.query('select * from um.memory_items where profile_id=$1 and question_key=$2',[a.profileId,key])).rows[0];
  if(task==='explanation_preferences_get')return {item:old??null,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)};
  return operation(db,identity,a.operationId,task,a,async()=>{
   ensure(Number((await db.query('select um.memory_epoch($1,true) epoch',[a.profileId])).rows[0].epoch)===a.expectedEpoch,'MEMORY_EPOCH','As referências mudaram. Reabra sua preferência.',409);
   const current=(await db.query('select * from um.memory_items where profile_id=$1 and question_key=$2 for update',[a.profileId,key])).rows[0];
   ensure(Number(current?.revision??0)===a.expectedRevision,'CONFLICT','A preferência mudou. Seu texto foi conservado.',409);
   let sample='',sourceSelection:null|{itemId:string;revision:number}=null;
   if(!a.remove&&a.sample.kind==='existing'){
    const source=(await db.query('select * from um.memory_items where id=$1 and profile_id=$2',[a.sample.itemId,a.profileId])).rows[0];
    ensure(source&&source.semantic_state==='answered'&&source.revision===a.sample.itemRevision&&typeof source.value==='string'&&['holder_app','holder_code','holder_declaration','account_app','study_session','holder_legacy_form'].includes(source.provenance.origin),'SOURCE','Escolha um texto próprio confirmado, sem letras ou citações alheias.',409);
    sample=source.value;sourceSelection={itemId:source.id,revision:source.revision};
   }else if(!a.remove&&a.sample.kind==='new')sample=a.sample.text;
   const value=a.remove?null:{preferences:a.preferences,sample};
   ensure(a.remove||a.preferences.trim()||sample.trim(),'EMPTY','Você pode voltar sem informar preferências.');
   const state=a.remove?'deleted':'answered';
   const provenance={origin:identity.study?'holder_code':'holder_app',questionPrompt:'Preferências de explicação e trecho próprio (opcional)',purpose:'explanation_preferences',preparationId:a.preparationId,sourceSelection,ownText:a.sample.kind!=='none',meaning:'Explicit optional preference; sample selected only to adapt explanations, not biography, personality, diagnosis, intelligence or grading; declared preferences prevail. Requires separate grant for this preparation.'};
   const unchanged=current&&current.semantic_state===state&&contentHash(current.value)===contentHash(value)&&contentHash(current.provenance)===contentHash(provenance);
   if(!unchanged){
    if(current)await db.query('select um.withdraw_memory_derivatives($1)',[current.id]);
    await db.query(`insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance) values($1,$2,$3,'1','context',$4,$5,$6) on conflict(profile_id,question_key) do update set semantic_state=excluded.semantic_state,value=excluded.value,provenance=excluded.provenance,revision=um.memory_items.revision+1,updated_at=now()`,[current?.id??randomUUID(),a.profileId,key,state,JSON.stringify(value),provenance]);
   }
   return {profileId:a.profileId,preparationId:a.preparationId,revision:a.expectedRevision+(unchanged?0:1),unchanged:!!unchanged,epoch:Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch),authorizationRequired:true};
  });
 });
}
