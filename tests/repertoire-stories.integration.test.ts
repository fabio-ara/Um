import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,createHash} from 'node:crypto';
import {captureAnchor} from '../src/repertoire-text.ts';
import {readFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
const ctx=await localContext();after(ctx.close);
const doc=JSON.parse(await readFile(new URL('./fixtures/private-repertoire-input.json',import.meta.url),'utf8'));
async function fixture(){const owner=await ctx.account(),other=await ctx.account();const call=(task:any,a:any,channel:'app'|'mcp'='app')=>execute(task,a,owner,channel) as Promise<any>;const p=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Titular inventado'}})).result.profileId;const epoch=async()=>Number((await call('memory_epoch_get',{profileId:p})).epoch);return {owner,other,call,p,epoch};}
test('frase sem título, vínculo atômico, histórico literal, conflito e isolamento',async()=>{
 const f=await fixture(),storyId=uuid(),ref=uuid();const a={profileId:f.p,operationId:uuid(),expectedEpoch:await f.epoch(),storyId,expectedRevision:0,body:'Cheiro de tinta. 🎨',links:[],references:[]};
 const first=await f.call('story_save',a);assert.equal(first.result.revision,1);assert.equal((await f.call('story_get',{profileId:f.p,storyId})).story.title,'');assert.deepEqual(await f.call('story_save',a),first);
 const save={...a,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,body:'Antes, cheiro de tinta. 🎨',references:[{id:ref,label:'A oficina da curva',collectionId:'lugares.lugar',kind:'lugar'}],links:[{id:uuid(),referenceId:ref,role:'perto de'}]};await f.call('story_save',save);
 const r=await f.call('story_get',{profileId:f.p,storyId});assert.equal(r.story.original,a.body);assert.equal(r.history.length,1);assert.equal(r.links.length,1);assert.equal((await f.call('story_list',{profileId:f.p,referenceId:ref})).items[0].id,storyId);
 await assert.rejects(execute('story_get',{profileId:f.p,storyId},f.other,'app'),{code:'FORBIDDEN'});await assert.rejects(f.call('story_get',{profileId:f.p,storyId},'mcp'),{code:'FORBIDDEN'});
 await assert.rejects(f.call('story_save',{...save,operationId:uuid(),expectedEpoch:await f.epoch()}),{code:'CONFLICT'});
 const badRef=uuid();await assert.rejects(f.call('story_save',{...save,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:2,body:'Não deve salvar',references:[{id:badRef,label:'Nova referência'}],links:[{id:uuid(),referenceId:uuid()}]}));
 assert.equal((await f.call('story_get',{profileId:f.p,storyId})).story.body,save.body);assert.ok(!(await f.call('story_reference_list',{profileId:f.p})).items.some((x:any)=>x.id===badRef));
});
test('lote privado: validação independente, confirmação, repetição, reenvio e desfazer preservando edição posterior',async()=>{
 const f=await fixture(),input={profileId:f.p,document:doc,matches:{},exclude:[]};const preview=await f.call('story_import_preview',input);assert.equal(preview.createdStories,2);assert.equal(preview.context,1);
 const request={...input,operationId:uuid(),expectedEpoch:preview.epoch,previewHash:preview.previewHash,confirmed:true};const committed=await f.call('story_import_commit',request);assert.equal(committed.result.created,2);assert.equal(committed.result.createdReferences,2);assert.deepEqual(await f.call('story_import_commit',request),committed);
 const again=await f.call('story_import_preview',input);const repeated=await f.call('story_import_commit',{...request,operationId:uuid(),expectedEpoch:again.epoch,previewHash:again.previewHash});assert.equal(repeated.result.repeated,true);assert.equal((await f.call('story_list',{profileId:f.p})).total,2);
 const batch=(await f.call('story_import_get',{profileId:f.p,batchId:committed.result.batchId})).batch;const s=batch.manifest.stories[0];const loaded=await f.call('story_get',{profileId:f.p,storyId:s.id});await f.call('story_save',{profileId:f.p,storyId:s.id,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,body:loaded.story.body+' Acréscimo posterior.',links:[]});
 const undo=await f.call('story_import_undo',{profileId:f.p,batchId:batch.id,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,confirmed:true});assert.equal(undo.result.removed,1);assert.equal(undo.result.preserved,1);assert.equal((await f.call('story_list',{profileId:f.p})).total,1);
 const corrupt=structuredClone(doc);corrupt.fontes[0].texto+='alteração';await assert.rejects(f.call('story_import_preview',{...input,document:corrupt}),{code:'PRIVATE_INPUT'});
 await assert.rejects(f.call('story_import_commit',request,'mcp'),{code:'FORBIDDEN'});
});
test('homônimo exige escolha; a falta de vínculo não bloqueia registros privados',async()=>{
 const f=await fixture();await f.call('story_reference_save',{profileId:f.p,operationId:uuid(),expectedEpoch:await f.epoch(),reference:{id:uuid(),label:'Pipa',kind:'animal'}});
 const input={profileId:f.p,document:doc},p=await f.call('story_import_preview',input);assert.equal(p.ambiguous.length,1);assert.equal(p.createdReferences,1);
 const r=await f.call('story_import_commit',{...input,operationId:uuid(),expectedEpoch:p.epoch,previewHash:p.previewHash,confirmed:true});assert.equal(r.result.ambiguous,1);assert.equal(r.result.created,2);assert.equal(r.result.linked,1);
});

test('agrupamento explícito conserva fontes, procedências, período e relações sem duplicar histórias',async()=>{
 const f=await fixture(),input=structuredClone(doc);input.registros[0].historia='uma-cena';input.registros[1].historia='uma-cena';input.registros[0].natureza='memory';input.registros[1].natureza='hypothesis';
 input.fases=[{id:'infancia',expressao:'Quando eu era pequena, sem ano certo',origem:['x1','x2']}];input.registros[0].fase='infancia';input.registros[1].fase='infancia';
 input.referencias[0].descricao='Reconhecida pelos arredores.';input.referencias[0].distincao='Não confundir com oficina homônima.';input.relacoes=[{de:'b',para:'a',relacao:'visto perto de',qualificador:'lembrança aproximada',origem:['x2']}];
 const preview=await f.call('story_import_preview',{profileId:f.p,document:input});assert.equal(preview.createdStories,1);assert.equal(preview.segments,2);
 const result=await f.call('story_import_commit',{profileId:f.p,document:input,operationId:uuid(),expectedEpoch:preview.epoch,previewHash:preview.previewHash,confirmed:true});assert.equal(result.result.created,1);assert.equal(result.result.relations,1);
 const listed=await f.call('story_list',{profileId:f.p}),story=await f.call('story_get',{profileId:f.p,storyId:listed.items[0].id});assert.equal(story.sources.length,2);assert.equal(story.story.nature,'unspecified');assert.equal(story.story.time_expression,input.fases[0].expressao);
 assert.equal(story.sources[0].original+story.sources[1].original,Array.from(doc.fontes[0].texto).slice(0,113).join(''));
 const exported=await f.call('story_export',{profileId:f.p});assert.equal(exported.repertoire_reference_relations[0].qualifier,'lembrança aproximada');assert.ok(exported.repertoire_reference_details.some((r:any)=>r.metadata.declaration.distincao));
 for(const link of story.links)assert.equal((await f.call('story_list',{profileId:f.p,referenceId:link.reference_id})).items[0].id,story.story.id);
});

test('texto longo, procedências por trecho, ordem de leitura e cliente antigo preservam original e marcações',async()=>{
 const f=await fixture(),storyId=uuid(),body='🎨 Talvez fosse domingo. '+('Cena sem data. '.repeat(1700))+' Foi o que me contaram.';
 const first={profileId:f.p,storyId,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:0,body,links:[],annotations:[{id:uuid(),anchor:captureAnchor(body,3,23),nature:'hypothesis',reading:'Não sei o dia.'},{id:uuid(),anchor:captureAnchor(body,body.length-22,body.length),nature:'reported',reading:'Relato de terceiros.'}]};
 await f.call('story_save',first);const reordered=[first.annotations[1],first.annotations[0]];
 await f.call('story_save',{...first,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,annotations:reordered});
 // An older client omits annotations; an unrelated edit cannot erase them.
 await f.call('story_save',{profileId:f.p,storyId,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:2,body:'Antes: '+body,links:[]});
 const saved=await f.call('story_get',{profileId:f.p,storyId});assert.equal(saved.story.original,body);assert.ok(saved.story.body.length>20000);assert.deepEqual(saved.story.metadata.annotations.map((a:any)=>a.id),reordered.map(a=>a.id));assert.equal(saved.story.metadata.annotations[1].anchor.start,first.annotations[0].anchor.start+7);assert.equal(saved.history.length,2);
});

test('outro lote com fonte já incorporada é barrado antes de criar referências',async()=>{
 const f=await fixture(),p=await f.call('story_import_preview',{profileId:f.p,document:doc});await f.call('story_import_commit',{profileId:f.p,document:doc,operationId:uuid(),expectedEpoch:p.epoch,previewHash:p.previewHash,confirmed:true});
 const expanded=structuredClone(doc),text='Outra cena inteiramente fictícia.';expanded.fontes.push({id:'extra',texto:text,sha256:createHash('sha256').update(text).digest('hex')});expanded.registros.push({id:'extra',acao:'incorporar_privado',leitura:text,trecho:{fonte:'extra',de:0,ate:Array.from(text).length},vinculos:[]});expanded.gruposDeLeitura.push({id:'extra',titulo:'Outra cena',ordem:['extra']});
 await assert.rejects(f.call('story_import_preview',{profileId:f.p,document:expanded}),{code:'IMPORT_OVERLAP'});assert.equal((await f.call('story_list',{profileId:f.p})).total,2);assert.equal((await f.call('story_reference_list',{profileId:f.p})).total,2);
 const fresh=await f.call('story_import_preview',{profileId:f.p,document:expanded,exclude:['x1','x2']});assert.equal(fresh.createdStories,1);assert.equal(fresh.createdReferences,0);
});


test('desfazer importação fictícia preserva referência usada depois por ficha ou participação',async()=>{
 const f=await fixture(),input={profileId:f.p,document:doc,matches:{},exclude:[]};const preview=await f.call('story_import_preview',input);const committed=await f.call('story_import_commit',{...input,operationId:uuid(),expectedEpoch:preview.epoch,previewHash:preview.previewHash,confirmed:true});
 const batch=(await f.call('story_import_get',{profileId:f.p,batchId:committed.result.batchId})).batch,refs=batch.manifest.references.filter((r:any)=>r.created);assert.equal(refs.length,2);
 await f.call('ficha_question_save',{profileId:f.p,operationId:uuid(),expectedEpoch:await f.epoch(),fichaId:refs[0].id,questionId:uuid(),expectedRevision:0,prompt:'Pergunta posterior do ensaio',scope:'ficha'});
 const own=uuid();await f.call('ficha_answer_save',{profileId:f.p,operationId:uuid(),expectedEpoch:await f.epoch(),fichaId:own,typeId:'livre',answerId:uuid(),expectedRevision:0,questionId:'identity.label',questionVersion:1,value:'Ficha posterior fictícia',newSubject:{id:own,label:'Ficha posterior fictícia',kind:'livre',collectionId:'common.livre'},links:{upsert:[{id:uuid(),referenceId:refs[1].id,role:'participou'}]}});
 const undone=await f.call('story_import_undo',{profileId:f.p,batchId:batch.id,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,confirmed:true});assert.equal(undone.result.removedReferences,0);
 for(const r of refs)assert.equal((await f.call('story_reference_list',{profileId:f.p,referenceId:r.id})).items.length,1);
 assert.ok((await f.call('ficha_get',{profileId:f.p,fichaId:refs[0].id})).questions.some((q:any)=>q.prompt==='Pergunta posterior do ensaio'));
 assert.equal((await f.call('ficha_get',{profileId:f.p,fichaId:own})).answers[0].links[0].referenceId,refs[1].id);
});
