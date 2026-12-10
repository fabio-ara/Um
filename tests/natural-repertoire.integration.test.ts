import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {naturalBank,naturalCollections,naturalFields} from '../src/natural-bank.ts';
import {concreteBank} from '../src/concrete-bank.ts';
import {guidedBank,guidedQuestion,presentedQuestion} from '../src/guided-bank.ts';
import {courseFixture} from './course-fixture.ts';
const ctx=await localContext();after(ctx.close);
const empty=()=>({selected:[],fields:{},common:{}});

test('natural: lista confirma nome e contexto atomicamente, sem herdar grants ou substituir fonte independente',async()=>{
 const f=await fixture(),ids=[uuid(),uuid()],field='comida.facet.culinarias';
 const args={operationId:uuid(),profileId:f.profileId,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',expectedEpoch:await f.epoch(),rows:ids.map((id,i)=>({id,label:'Prato '+i,expectedRevision:0,details:{...empty(),fields:{[field]:[{id:uuid(),text:'Caseira'}]}},privateFields:[]}))};
 const receipt=await f.call('natural_inventory_save',args);assert.equal(receipt.result.references.length,2);assert.deepEqual(await f.call('natural_inventory_save',args),receipt);
 const first=await f.get(ids[0]);assert.equal(first.reference.reference_revision,1);assert.equal(first.details.fields[field][0].text,'Caseira');assert.equal((await f.call('natural_reference_list',{profileId:f.profileId})).items[0].contextFields[field][0].text,'Caseira');
 const noChange={...args,operationId:uuid(),expectedEpoch:await f.epoch(),rows:args.rows.map(r=>({...r,expectedRevision:1}))};const no=await f.call('natural_inventory_save',noChange);assert.ok(no.result.references.every((r:any)=>r.unchanged));
 const bad={...noChange,operationId:uuid(),rows:noChange.rows.map((r,i)=>({...r,label:'Não deve aplicar',expectedRevision:i?0:1}))};await assert.rejects(f.call('natural_inventory_save',bad),(e:any)=>e.code==='CONFLICT');assert.equal((await f.get(ids[0])).label,'Prato 0');
 const other=await fixture();await assert.rejects(other.call('natural_inventory_save',{...args,operationId:uuid(),profileId:other.profileId,expectedEpoch:await other.epoch()}),(e:any)=>e.code==='CONFLICT');
 assert.equal((await ctx.admin.query('select count(*)::int n from um.memory_grants where item_id=any($1::uuid[])',[first.items.map((i:any)=>i.id)])).rows[0].n,0);
});
async function fixture(){
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa sintética natural'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const inventory=async(labels:string[],collectionId='cozinha.comida')=>{const args={operationId:uuid(),profileId,bankId:naturalBank.bank_id,bankVersion:1,collectionId,expectedEpoch:await epoch(),rows:labels.map(label=>({id:uuid(),label,expectedRevision:0}))};return {args,receipt:await call('natural_inventory_save',args)};};
 const get=(referenceId:string)=>call('natural_reference_get',{profileId,referenceId});
 const details=async(referenceId:string,fields:any,privateFields:string[]=[])=>{const current=await get(referenceId);const args={operationId:uuid(),profileId,referenceId,bankId:naturalBank.bank_id,bankVersion:1,collectionId:current.reference.collection_id,expectedEpoch:await epoch(),expectedRevision:current.reference.reference_revision,details:{...empty(),fields},privateFields};return {args,receipt:await call('natural_details_save',args)};};
 return {owner,profileId,call,epoch,inventory,get,details};
}
test('natural: nomes, narrativas longas, homônimos, lista vazia e replay conservam intenção',async()=>{
 const f=await fixture(),{args,receipt}=await f.inventory(['Prato — com contexto, inteiro','Igual','Igual',' ', 'Texto longo: '+ 'a'.repeat(900)]);
 assert.equal(receipt.result.references.length,4);assert.deepEqual(await f.call('natural_inventory_save',args),receipt);
 const listed=await f.call('natural_reference_list',{profileId:f.profileId,collectionId:'cozinha.comida'});assert.equal(listed.items.length,4);assert.equal(listed.items[0].label,args.rows[0].label);
 await assert.rejects(f.call('natural_inventory_save',{...args,rows:[{...args.rows[0],label:'Mudou'}]}),(e:any)=>e.code==='CONFLICT');
 const blank=await f.details(args.rows[0].id,{});assert.equal(blank.receipt.result.unchanged,true);
 await assert.rejects(f.call('natural_inventory_save',args,'mcp'),(e:any)=>e.code==='FORBIDDEN');
});

test('natural: todos os 198 aspectos e 257 campos legados conservam valor, revisão e origem na projeção',async()=>{
 const f=await fixture();let aspects=0,fields=0;
 for(const collection of concreteBank.collections){
  const referenceId=uuid();await f.call('concrete_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:concreteBank.bank_id,bankVersion:2,collectionId:collection.id,rows:[{id:referenceId,label:'Descrição sintética, literal — '+collection.id,expectedRevision:0}]});
  const values=Object.fromEntries(collection.aspects.flatMap(a=>a.fields.map(field=>{fields++;const text='Relato literal, sem divisão — '+field.id;return [field.id,field.type==='single'?field.options![0].id:field.type==='multi'?[field.options![0].id]:field.type==='name_list'?[text]:text];})));aspects+=collection.aspects.length;
  await f.call('concrete_details_save',{operationId:uuid(),profileId:f.profileId,referenceId,expectedEpoch:await f.epoch(),expectedRevision:1,bankId:concreteBank.bank_id,bankVersion:2,collectionId:collection.id,details:{selected:collection.aspects.map(a=>a.id),fields:values,common:{}},privateFields:[Object.keys(values)[0]]});
  const before=await f.call('concrete_reference_get',{profileId:f.profileId,referenceId}),shown=await f.get(referenceId);assert.deepEqual(shown.items,before.items);assert.equal(shown.reference.reference_revision,before.reference.reference_revision);assert.equal(shown.legacy.length,Object.keys(values).length);assert.ok(shown.legacy.some((item:any)=>item.private_only));assert.equal(shown.label,before.label);
  await f.get(referenceId);assert.deepEqual((await f.call('concrete_reference_get',{profileId:f.profileId,referenceId})).items,before.items);
 }
 assert.equal(aspects,198);assert.equal(fields,257);
});
test('natural: projeção RC conserva fontes, revisões, grants e edição canônica',async()=>{
 const f=await fixture(),referenceId=uuid();await f.call('concrete_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:concreteBank.bank_id,bankVersion:2,collectionId:'mus_faixas',rows:[{id:referenceId,label:'Artista — música, relato ambíguo',expectedRevision:0}]});
 await f.call('concrete_details_save',{operationId:uuid(),profileId:f.profileId,referenceId,expectedEpoch:await f.epoch(),expectedRevision:1,bankId:concreteBank.bank_id,bankVersion:2,collectionId:'mus_faixas',details:{selected:['mus_faixas.versoes'],fields:{'mus_faixas.versoes.nomes':['Voz que reconheço, sem crédito declarado']},common:{}},privateFields:[]});
 const before=await f.call('concrete_reference_get',{profileId:f.profileId,referenceId});const shown=await f.get(referenceId);
 assert.equal(shown.reference.collection_id,'musica.musica');assert.deepEqual(shown.items,before.items);assert.deepEqual(shown.details,empty());assert.equal(shown.legacy.length,1);
 await f.details(referenceId,{'musica.detail':'Interpretação minha, não biografia.'});const after=await f.get(referenceId);
 assert.deepEqual(after.items.filter((i:any)=>!i.provenance.naturalVersion),before.items);
 const old=shown.legacy[0];await f.call('natural_legacy_save',{operationId:uuid(),profileId:f.profileId,referenceId,itemId:old.id,itemRevision:old.revision,expectedEpoch:await f.epoch(),expectedRevision:after.reference.reference_revision,value:['Outro relato conservado no campo de origem'],privateOnly:false});
 const original=await f.call('concrete_reference_get',{profileId:f.profileId,referenceId});assert.deepEqual(original.details.fields['mus_faixas.versoes.nomes'],['Outro relato conservado no campo de origem']);
 await f.call('concrete_details_save',{operationId:uuid(),profileId:f.profileId,referenceId,expectedEpoch:await f.epoch(),expectedRevision:original.reference.reference_revision,bankId:concreteBank.bank_id,bankVersion:2,collectionId:'mus_faixas',details:original.details,privateFields:[]});
 assert.equal((await f.get(referenceId)).details.fields['musica.detail'],'Interpretação minha, não biografia.');
});

test('natural: vínculo explícito tem inversa, ordem e dependências sem liberar rótulo privado',async()=>{
 const f=await fixture(),artist=(await f.inventory(['Nome ligado sintético'],'musica.criador')).args.rows[0].id,music=(await f.inventory(['Música sintética'],'musica.musica')).args.rows[0].id;
 const rows=[{id:uuid(),text:'Nome ligado sintético',referenceId:artist,role:'performer'},{id:uuid(),text:'Nome livre',role:'unspecified'}];await f.details(music,{'musica.facet.creditos':rows});
 const inverse=await f.get(artist);assert.equal(inverse.incomingRelations[0].referenceId,music);
 const data=await f.get(music),linked=data.items.find((i:any)=>i.value?.referenceId===artist),label=(await f.get(artist)).items.find((i:any)=>i.provenance.questionId==='identity.label');
 const prep=(await f.call('preparation_create',{operationId:uuid(),profileId:f.profileId,title:'Teste de ligação',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Teste de dependências'})).result.preparationId;
 await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:1,authorAllowed:true,items:[{itemId:linked.id,revision:linked.revision}],recipient:'chatgpt',understandsDisclosure:true});
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);
 const p=(await f.call('preparation_get',{preparationId:prep})).preparation;
 await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:p.revision,authorAllowed:true,items:[{itemId:linked.id,revision:linked.revision},{itemId:label.id,revision:label.revision}],recipient:'chatgpt',understandsDisclosure:true});
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,2);
 const course=await courseFixture(f.owner,true,{profileId:f.profileId,preparationId:prep,contextIds:[linked.id]});await course.publish();
 const head=await f.call('memory_plan_get',{preparationId:prep},'mcp');const uses=await f.call('memory_plan_record_uses',{preparationId:prep,expectedRevision:head.revision,kind:'target',recordId:course.knowledgeId},'mcp');assert.equal(uses.items[0].courseId,course.courseId);assert.equal(uses.items[0].record.revision,1);
 await f.details(music,{'musica.facet.creditos':[rows[1],rows[0]]});assert.deepEqual((await f.get(music)).details.fields['musica.facet.creditos'],[rows[1],rows[0]]);
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,2);
 const current=(await f.call('preparation_get',{preparationId:prep})).preparation;
 await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:current.revision,authorAllowed:true,items:[{itemId:linked.id,revision:linked.revision}],recipient:'chatgpt',understandsDisclosure:true});
 assert.equal((await ctx.admin.query('select active from um.memory_grants where preparation_id=$1 and item_id=$2',[prep,linked.id])).rows[0].active,false);
 assert.equal((await ctx.admin.query('select withdrawn from um.course_publications where course_id=$1',[course.courseId])).rows[0].withdrawn,true);
 await f.call('guided_reference_delete',{operationId:uuid(),profileId:f.profileId,referenceId:artist,expectedEpoch:await f.epoch()});
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);
});
test('natural: projeção RG preserva escolhas próprias, privacidade e identificadores',async()=>{
 const f=await fixture(),referenceId=uuid();
 async function save(questionId:string,value:any,privateOnly=false){const q=presentedQuestion(questionId,'cozinha',[],referenceId);return f.call('guided_answer_save',{operationId:uuid(),profileId:f.profileId,referenceId,itemId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:0,bankId:guidedBank.bank_id,bankVersion:1,questionId,questionVersion:1,themeId:'cozinha',variantId:q.variantId,state:'answered',value,privateOnly});}
 await save('RGC-001','Nome RG sintético',true);const q=guidedQuestion('RCO-001')!,choice=q.options!.find(o=>!o.exclusive)!.id;
 await save('RCO-001',{choices:[choice],custom:'Contato próprio sem classificação'});
 const before=await f.call('guided_reference_get',{profileId:f.profileId,referenceId}),shown=await f.get(referenceId);
 assert.equal(shown.reference.collection_id,'cozinha.comida');assert.deepEqual(shown.items,before.items);assert.ok(shown.privateFields.includes('identity.label'));
 await f.details(referenceId,{},shown.privateFields);const after=await f.get(referenceId);assert.deepEqual(after.items,before.items);
 const item=shown.legacy.find((i:any)=>i.provenance.questionId==='RCO-001');
 await f.call('natural_legacy_save',{operationId:uuid(),profileId:f.profileId,referenceId,itemId:item.id,itemRevision:item.revision,expectedEpoch:await f.epoch(),expectedRevision:after.reference.reference_revision,value:{choices:[choice],custom:'Texto próprio atualizado'},privateOnly:false});
 assert.deepEqual((await f.get(referenceId)).items.find((i:any)=>i.id===item.id).value,{choices:[choice],custom:'Texto próprio atualizado'});
});
test('natural: culinárias plurais, papéis musicais e pares conservados sem grants herdados',async()=>{
 const f=await fixture(),dish=(await f.inventory(['Prato sem classificação'])).args.rows[0].id;
 const rows=[{id:uuid(),text:'Caseira'},{id:uuid(),text:'Outra tradição'}];await f.details(dish,{'comida.detail':'Preparo e textura em um relato','comida.facet.culinarias':rows});
 const data=await f.get(dish);assert.deepEqual(data.details.fields['comida.facet.culinarias'],rows);assert.equal(data.items.filter((i:any)=>i.provenance.rowId).length,2);
 const prep=(await f.call('preparation_request',{operationId:uuid(),profileId:f.profileId,objective:{purpose:'contest',contest:'Sintético',role:'Teste',discipline:'Dados',noticeUrl:'',goal:''}})).result.preparationId;
 const allowed=data.items.find((i:any)=>i.provenance.fieldId==='comida.detail');await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:1,authorAllowed:true,items:[{itemId:allowed.id,revision:allowed.revision}],recipient:'chatgpt',understandsDisclosure:true});
 const context=await f.call('preparation_context',{preparationId:prep},'mcp');assert.equal(context.items.length,1);assert.doesNotMatch(JSON.stringify(context),/Caseira|Outra tradição/);
 const changed=await f.details(dish,{'comida.detail':'Preparo e textura em um relato','comida.facet.culinarias':rows});assert.equal(changed.receipt.result.unchanged,true);assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,1);
 const other=await fixture();await assert.rejects(other.call('natural_reference_get',{profileId:f.profileId,referenceId:dish}),(e:any)=>e.code==='FORBIDDEN');
 const music=(await f.inventory(['Faixa instrumental'],'musica.musica')).args.rows[0].id;await f.details(music,{'musica.facet.creditos':[{id:uuid(),text:'Pessoa sintética',role:'performer'}]});assert.equal((await f.get(music)).details.fields['musica.facet.creditos'][0].role,'performer');
});
test('natural: dez temas e todos os modelos aceitam relato opcional; concorrência preservada',async()=>{
 const f=await fixture();for(const c of naturalCollections){const ref=(await f.inventory(['Descrição sintética'],c.id)).args.rows[0].id;const field=naturalFields(c.id)[0],value=field.type==='ordered_name_list'?['Um ponto do caminho']: 'Um detalhe já basta.';await f.details(ref,{[field.id]:value});assert.deepEqual((await f.get(ref)).details.fields[field.id],value);}
 const ref=(await f.inventory(['Concorrência'])).args.rows[0].id,base=(await f.details(ref,{})).args;
 const result=await Promise.allSettled(['A','B'].map(v=>f.call('natural_details_save',{...base,operationId:uuid(),details:{...empty(),fields:{'comida.detail':v}}})));assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
});
