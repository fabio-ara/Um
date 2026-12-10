import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,createHash} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {naturalBank} from '../src/natural-bank.ts';
import {guidedBank,presentedQuestion} from '../src/guided-bank.ts';
import {courseFixture} from './course-fixture.ts';
const ctx=await localContext();after(ctx.close);
const empty={selected:[],fields:{},common:{}};
async function fixture(){
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Repertório legível sintético'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch),get=(referenceId:string)=>call('natural_reference_get',{profileId,referenceId});
 const inventory=async(label:string,collectionId='cozinha.comida')=>{const id=uuid();await call('natural_inventory_save',{profileId,operationId:uuid(),expectedEpoch:await epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId,rows:[{id,label,expectedRevision:0}]});return id;};
 const old=async(label:string)=>{const id=uuid(),itemId=uuid();await call('guided_answer_save',{operationId:uuid(),profileId,referenceId:id,itemId,expectedRevision:0,expectedEpoch:await epoch(),bankId:guidedBank.bank_id,bankVersion:1,questionId:'RGC-001',questionVersion:1,themeId:'cozinha',variantId:presentedQuestion('RGC-001','cozinha',[],id).variantId,state:'answered',value:label,privateOnly:true});return {id,itemId};};
 const link=async(source:any,target:any|null,prior=0)=>{const label=target?.items.find((i:any)=>i.provenance.questionId==='identity.label');return {profileId,operationId:uuid(),expectedEpoch:await epoch(),sourceItemId:source.id,sourceRevision:source.revision,targetReferenceId:target?.reference.id??null,targetLabelRevision:label?.revision??null,expectedRevision:prior,decision:target?'together':'separate'};};
 return {owner,profileId,call,epoch,get,inventory,old,link};
}
test('leitura: identidade persistida conserva os originais e não oscila com um novo homônimo',async()=>{
 const f=await fixture(),source=await f.old('Gosto de arroz de forno, que leva ervilhas.'),target=await f.inventory('Arroz de forno');
 await f.inventory('Arroz com ervilhas');await f.inventory('Sem classificação — não sei como chamar');
 const snapshot=async()=>createHash('sha256').update(JSON.stringify((await ctx.admin.query('select * from um.memory_items where profile_id=$1 order by id',[f.profileId])).rows)).digest('hex'),before=await snapshot();
 for(let i=0;i<3;i++){const list=await f.call('natural_reference_list',{profileId:f.profileId});assert.equal(list.total,3);assert.deepEqual(list.hiddenReferenceIds,[source.id]);const detail=await f.get(target);assert.equal(detail.storyFragments[0].id,source.itemId);assert.equal(detail.storyFragments[0].private_only,true);assert.equal(detail.storyFragments[0].value,'Gosto de arroz de forno, que leva ervilhas.');}
 // A persisted route from the older client still opens the now-hidden source.
 // Its narrative identity must remain readable without changing either record.
 const resumed=await f.get(source.id);assert.equal(resumed.reference.id,target);assert.ok(resumed.sourceReferences.some((r:any)=>r.id===source.id));assert.equal(resumed.storyFragments[0].id,source.itemId);assert.equal(resumed.storyFragments[0].value,'Gosto de arroz de forno, que leva ervilhas.');assert.equal(resumed.storyFragments[0].private_only,true);
 assert.equal(await snapshot(),before);assert.equal((await ctx.admin.query('select count(*)::int n from um.memory_grants where profile_id=$1',[f.profileId])).rows[0].n,0);
 await f.inventory('Arroz de forno');const ambiguous=await f.call('natural_reference_list',{profileId:f.profileId});assert.equal(ambiguous.total,4);assert.ok(ambiguous.hiddenReferenceIds.includes(source.id));assert.equal((await f.get(target)).storyFragments[0].id,source.itemId);
});
test('leitura: escolha manual, replay, separação, conflitos e isolamento por perfil',async()=>{
 const f=await fixture(),old=await f.old('Texto que não permite concluir a identidade'),source=(await f.get(old.id)).items[0],target=await f.get(await f.inventory('Nome escolhido pelo titular'));
 const args=await f.link(source,target),receipt=await f.call('natural_presentation_save',args);assert.ok(receipt.result.epoch>args.expectedEpoch);assert.deepEqual(await f.call('natural_presentation_save',args),receipt);
 assert.equal((await f.call('natural_reference_list',{profileId:f.profileId})).total,1);assert.equal((await f.get(target.reference.id)).storyFragments[0].id,source.id);
 const no=await f.call('natural_presentation_save',{...await f.link(source,target,1)});assert.equal(no.result.unchanged,true);
 await assert.rejects(f.call('natural_presentation_save',await f.link(source,null,0)),(e:any)=>e.code==='CONFLICT');
 const other=await fixture(),foreign=await other.get(await other.inventory('Outro perfil'));await assert.rejects(f.call('natural_presentation_save',await f.link(source,foreign,1)),(e:any)=>e.code==='CONFLICT');
 await assert.rejects(other.call('natural_earlier_list',{profileId:f.profileId}),(e:any)=>e.code==='FORBIDDEN');await assert.rejects(f.call('natural_earlier_list',{profileId:f.profileId},'mcp'),(e:any)=>e.code==='FORBIDDEN');
 await assert.rejects(ctx.admin.query('update um.repertoire_read_links set profile_id=$2 where source_item_id=$1',[source.id,other.profileId]),(e:any)=>e.code==='23514');
 await f.call('natural_presentation_save',await f.link(source,null,1));assert.equal((await f.call('natural_reference_list',{profileId:f.profileId})).total,1);assert.ok((await f.call('natural_earlier_list',{profileId:f.profileId})).items.some((i:any)=>i.id===source.id));assert.equal((await f.get(old.id)).items[0].revision,1);
});
test('leitura: respostas QFP, recusas e rascunhos continuam recuperáveis sem falsa resposta ou compartilhamento',async()=>{
 const f=await fixture();for(const [state,value] of [['refused',null],['skipped',null],['draft','Ainda incompleto'],['answered','Relato com acentos: São João, “A & B”']])await ctx.admin.query('insert into um.memory_items(profile_id,question_key,kind,semantic_state,value,provenance) values($1,$2,\'context\',$3,$4,$5)',[f.profileId,'synthetic:'+uuid(),state,value===null?null:JSON.stringify(value),{origin:'holder_app'}]);
 const list=await f.call('natural_earlier_list',{profileId:f.profileId});assert.equal(list.items.length,4);for(const item of list.items)assert.deepEqual((await f.call('natural_earlier_get',{profileId:f.profileId,itemId:item.id})).item,item);
 const source=list.items.find((i:any)=>i.semantic_state==='answered'),target=await f.get(await f.inventory('Relato associado'));await f.call('natural_presentation_save',await f.link(source,target));const shown=await f.get(target.reference.id);assert.ok(shown.originals.some((i:any)=>i.id===source.id));assert.equal(shown.storyFragments[0].value,source.value);assert.equal(shown.storyFragments[0].revision,1);
});
test('leitura: associação não amplia preparation_context; privacidade e revogação retiram derivados publicados',async()=>{
 const f=await fixture(),old=await f.old('Gosto de arroz de forno, que leva ervilhas.'),targetId=await f.inventory('Arroz de forno'),target=await f.get(targetId);
 await f.call('natural_details_save',{profileId:f.profileId,referenceId:targetId,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',details:{...empty,fields:{'comida.detail':'Uso uma lista ordenada de etapas; a ordem faz diferença.'}},privateFields:[]});
 const data=await f.get(targetId),allowed=data.items.find((i:any)=>i.provenance.fieldId==='comida.detail');
 const prep=(await f.call('preparation_create',{operationId:uuid(),profileId:f.profileId,title:'Ordenação para concurso',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Examinar dependências'})).result.preparationId;
 await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:1,authorAllowed:true,items:[{itemId:allowed.id,revision:allowed.revision}],recipient:'chatgpt',understandsDisclosure:true});
 const context=await f.call('preparation_context',{preparationId:prep},'mcp');assert.deepEqual(context.items.map((i:any)=>i.id),[allowed.id]);assert.doesNotMatch(JSON.stringify(context),/ervilhas/);
 const course=await courseFixture(f.owner,true,{profileId:f.profileId,preparationId:prep,contextIds:[allowed.id]});await course.publish();
 await f.call('natural_details_save',{profileId:f.profileId,referenceId:targetId,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:data.reference.reference_revision,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',details:data.details,privateFields:['identity.label']});
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);assert.equal((await ctx.admin.query('select withdrawn from um.course_publications where course_id=$1',[course.courseId])).rows[0].withdrawn,true);
 assert.equal((await f.get(old.id)).originals.find((i:any)=>i.id===old.itemId).private_only,true);assert.equal((await f.get(old.id)).originals.find((i:any)=>i.id===old.itemId).revision,1);
 const current=await f.get(targetId);const privacy=await f.call('natural_details_save',{profileId:f.profileId,referenceId:targetId,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:current.reference.reference_revision,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',details:current.details,privateFields:current.privateFields,legacyPrivacy:[{itemId:old.itemId,itemRevision:1,privateOnly:false}]});assert.equal(privacy.result.unchanged,false);assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);
});
