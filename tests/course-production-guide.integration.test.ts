import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {courseProductionGuide} from '../src/course-authoring-guide.ts';
import {consolidationPromptAddenda} from '../src/course-prompt-responsibilities.ts';
import {promptHash} from '../src/course-prompts.ts';
const ctx=await localContext();after(ctx.close);

test('criação, replay e retomada entregam o par salvo; padrões posteriores não o substituem',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner);
 await f.publish();
 const original=(await f.call('course_draft_get',{draftId:f.draftId})).draft.prompts;
 const text='Orientação editorial sintética personalizada: explique relações com exemplos e preserve termos técnicos.';
 await f.call('course_prompt_save',{operationId:uuid(),kind:'editorial',expectedRevision:0,text});
 const args={operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,useCurrentPrompts:true,nextStep:'Planejar a sequência pelo par aplicado.'};
 const created=await f.call('course_draft_create',args);
 assert.deepEqual(created.productionGuide,courseProductionGuide);
 // Consolidation composes the authored override with versioned responsibilities.
 assert.equal(created.appliedPrompts.editorial.text,text+'\n\n'+consolidationPromptAddenda.editorial);
 assert.equal(created.appliedPrompts.editorial.revision,1);
 assert.deepEqual(created.appliedPrompts.pedagogical,original.pedagogical);
 assert.equal(created.result.appliedPrompts,undefined);
 const receipt=await f.call('operation_get',{operationId:args.operationId});
 assert.deepEqual(receipt.result,created.result);
 const nextText='Nova orientação sintética: construir relações e verificar condições de generalização.';
 await f.call('course_prompt_save',{operationId:uuid(),kind:'editorial',expectedRevision:1,text:nextText});
 assert.deepEqual(await f.call('course_draft_create',args),created);
 const resumed=await f.call('course_draft_get',{draftId:created.result.draftId});
 assert.deepEqual(resumed.draft.prompts,created.appliedPrompts);
 assert.deepEqual(resumed.productionGuide,courseProductionGuide);
 const current=await f.call('course_prompt_get',{});
 assert.equal(current.current.editorial.text,nextText+'\n\n'+consolidationPromptAddenda.editorial);
 assert.deepEqual(current.productionGuide,courseProductionGuide);
 await f.call('course_abandon',{operationId:uuid(),draftId:created.result.draftId,expectedRevision:1});
 const historical=await f.call('course_draft_create',{...args,operationId:uuid(),useCurrentPrompts:false});
 assert.deepEqual(historical.appliedPrompts,original);
});

test('leitura de prompts sem histórico é paginada, completa, estável e preserva Unicode e snapshots',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner);
 const original=(await f.call('course_draft_get',{draftId:f.draftId})).draft.prompts;
 const text=('a'.repeat(255)+'🧠'+' relações e condições. '.repeat(60)).trimEnd();
 await f.call('course_prompt_save',{operationId:uuid(),kind:'editorial',expectedRevision:0,text});
 const first=await f.call('course_prompt_get',{view:'current',kind:'editorial',textLimit:256});
 const p=first.current.editorial;assert.equal(p.text,'a'.repeat(255)+'🧠');assert.equal(p.hashScope,'complete_text');assert.equal(p.textComplete,false);assert.equal(p.nextTextOffset,256);
 assert.equal(first.history,undefined);assert.equal(first.templateHistory,undefined);assert.deepEqual(Object.keys(first.current),['editorial']);
 let body=p.text,offset=p.nextTextOffset;
 while(offset!==null){const page=(await f.call('course_prompt_get',{view:'current',kind:'editorial',textOffset:offset,textLimit:256,expectedHash:p.hash})).current.editorial;assert.equal(page.hash,p.hash);body+=page.text;offset=page.nextTextOffset;}
 assert.equal(body,text+'\n\n'+consolidationPromptAddenda.editorial);assert.equal(promptHash(body),p.hash);
 await assert.rejects(f.call('course_prompt_get',{view:'current',kind:'editorial',textOffset:256}),/hash da primeira/);
 await f.call('course_prompt_save',{operationId:uuid(),kind:'editorial',expectedRevision:1,text:text+' mudou'});
 await assert.rejects(f.call('course_prompt_get',{view:'current',kind:'editorial',textOffset:256,expectedHash:p.hash}),(e:any)=>e.code==='CONFLICT');
 for(const kind of ['pedagogical','editorial'] as const){
  let expectedHash:string|undefined,offset=0;const chunks:string[]=[];
  for(;;){const page=await f.call('course_draft_get',{draftId:f.draftId,view:'prompts',kind,textOffset:offset,expectedHash});assert.equal(page.inspections,undefined);assert.equal(page.draft.plan,undefined);assert.deepEqual(Object.keys(page.draft.prompts),[kind]);const fragment=page.draft.prompts[kind];assert.equal(fragment.hash,original[kind].hash);chunks.push(fragment.text);if(fragment.nextTextOffset===null)break;expectedHash=fragment.hash;offset=fragment.nextTextOffset;}
  assert.equal(chunks.join(''),original[kind].text);assert.equal(promptHash(chunks.join('')),original[kind].hash);
 }
 await assert.rejects(f.call('course_prompt_get',{view:'current'}),/Escolha/);
 await assert.rejects(f.call('course_draft_get',{draftId:f.draftId,view:'prompts'}),/Escolha/);
 const other=await ctx.account();await assert.rejects(f.call('course_draft_get',{draftId:f.draftId,view:'prompts',kind:'editorial'},other),/indisponível/);
});

test('metadados não ampliam autorização de criação/replay nem sobrevivem à revogação',async()=>{
 const owner=await ctx.account(),other=await ctx.account(),f=await courseFixture(owner);
 await f.publish();
 const args={operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,nextStep:'Retomar com autorização vigente.'};
 const created=await f.call('course_draft_create',args);
 assert.ok(created.appliedPrompts.editorial.text);
 await assert.rejects(f.call('course_draft_create',args,{...owner,permission:'read'}),/leitura/);
 await assert.rejects(f.call('course_draft_create',args,other),/indisponível/);
 await assert.rejects(f.call('course_draft_get',{draftId:created.result.draftId},other),/indisponível/);
 await ctx.admin.query('delete from auth.sessions where id=$1',[owner.sessionId]);
 await assert.rejects(f.call('course_draft_create',args),/revogada/);
 await assert.rejects(f.call('course_draft_get',{draftId:created.result.draftId}),/revogada/);
});
