import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {naturalCollections,naturalFields} from '../src/natural-bank.ts';
import {repertoireType,questionsFor,type QuestionDefinition} from '../src/repertoire-question-bank.ts';
const ctx=await localContext();after(ctx.close);
const valueFor=(q:QuestionDefinition,suffix='inicial')=>q.type==='rows'?[{id:uuid(),...Object.fromEntries((q.columns??[]).map(c=>[c.key,`${c.label} fictício ${suffix}`]))}]:q.type==='choices'?(q.options??[]).slice(0,1).map(o=>o.id):q.type==='ordered'?['Passo fictício '+suffix,'Passo fictício '+suffix]:'Resposta fictícia '+suffix;

test('catálogo completo: cada rota nasce vazia, grava campos/variantes, reencontra, corrige e retira sem destruir originais',async()=>{
 const fields=new Set<string>(),variants=new Set<string>();
 for(const route of naturalCollections){
  const owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio fictício '+route.id}})).result.profileId;
  const epoch=async()=>(await call('memory_epoch_get',{profileId})).epoch;
  const op=async(task:any,args:any)=>call(task,{profileId,operationId:uuid(),expectedEpoch:await epoch(),...args});
  assert.equal((await call('repertoire_collection_list',{profileId,offset:0,limit:20})).total,0);
  const t=repertoireType(route.id),fichaId=uuid(),initialId=uuid(),label='Ficha sintética '+route.id;
  await op('ficha_answer_save',{fichaId,typeId:route.id,answerId:initialId,expectedRevision:0,questionId:t.initial.id,questionVersion:1,value:label,newSubject:{id:fichaId,label,kind:t.kind,collectionId:route.id}});
  for(const q of questionsFor(route.id).filter(q=>q.id!==t.initial.id)){
   const answerId=uuid(),value=valueFor(q);await op('ficha_answer_save',{fichaId,answerId,expectedRevision:0,questionId:q.id,questionVersion:q.version,value});
   const before=await call('ficha_get',{profileId,fichaId});const a=before.answers.find((a:any)=>a.id===answerId);assert.deepEqual(a.value,value);
   const changed=valueFor(q,'corrigida');await op('ficha_answer_save',{fichaId,answerId,expectedRevision:a.revision,questionId:q.id,questionVersion:q.version,value:changed});
   const after=await call('ficha_get',{profileId,fichaId});assert.deepEqual(after.answers.find((a:any)=>a.id===answerId).original,value);
   if(q.sourceFieldId)fields.add(q.sourceFieldId);
  }
  for(const variant of t.variants??[]){variants.add(t.id+':'+variant.id);const id=uuid(),q=questionsFor(route.id,variant.id)[0]!;
   await op('ficha_answer_save',{fichaId:id,typeId:route.id,variant:variant.id,answerId:uuid(),expectedRevision:0,questionId:q.id,questionVersion:q.version,value:'Variante sintética '+variant.id,newSubject:{id,label:'Variante sintética '+variant.id,kind:t.kind,collectionId:route.id}});
   assert.equal((await call('ficha_get',{profileId,fichaId:id})).variant,variant.id);
  }
  const found=await call('repertoire_collection_list',{profileId,search:label,offset:0,limit:20});assert.equal(found.items.filter((i:any)=>i.referenceId===fichaId).length,1);
  const impact=await call('ficha_impact',{profileId,kind:'ficha',recordId:fichaId});await op('ficha_remove',{kind:'ficha',recordId:fichaId,expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true});
  assert.equal((await call('repertoire_collection_list',{profileId,search:label,offset:0,limit:20})).items.filter((i:any)=>i.referenceId===fichaId).length,0);
 }
 assert.equal(naturalCollections.length,33);assert.equal(variants.size,19);
 for(const route of naturalCollections)for(const f of naturalFields(route.id))assert.ok(fields.has(f.id),`Campo preservado: ${route.id}/${f.id}`);
});
