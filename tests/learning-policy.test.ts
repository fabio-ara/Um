import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialRetrievalState,traverseLogicalScreen,recordRetrievalAttempt,offerRetrieval,acceptBlockPosition,blockCoincidence,type SharedBlockPosition} from '../src/learning-policy.ts';
test('SYN-11: somente três telas lógicas novas tornam a variante elegível',()=>{
 let state=recordRetrievalAttempt(initialRetrievalState('edition'),'knowledge');
 const variant={id:'v1',knowledgeId:'knowledge',prerequisiteScreenIds:['s2']},policy={version:1,distance:3,maxAtPoint:1};
 state=traverseLogicalScreen(state,'edition','s2');state=traverseLogicalScreen(state,'edition','s2');
 assert.deepEqual(offerRetrieval(state,'early',[variant],policy).variantIds,[]);
 // A jump is a position event, not a call to traverse each intermediate screen.
 state=traverseLogicalScreen(state,'edition','s9');assert.equal(state.traversed.length,2);
 assert.deepEqual(offerRetrieval(state,'middle',[variant],policy).variantIds,[]);
 state=traverseLogicalScreen(state,'edition','s10');const offered=offerRetrieval(state,'last',[variant],policy);assert.deepEqual(offered.variantIds,['v1']);
 state=recordRetrievalAttempt(offered.state,'knowledge','v1');assert.deepEqual(offerRetrieval(state,'last',[variant],policy).variantIds,[]);
 assert.throws(()=>traverseLogicalScreen(state,'another-edition','s11'));
});
test('variantes são finitas, pré-requisitos são respeitados e o limite não se repõe no mesmo ponto',()=>{
 let state=initialRetrievalState('e');state=recordRetrievalAttempt(state,'a');state=recordRetrievalAttempt(state,'b');state=traverseLogicalScreen(state,'e','s');
 const variants=[{id:'a2',knowledgeId:'a',prerequisiteScreenIds:[]},{id:'a1',knowledgeId:'a',prerequisiteScreenIds:[]},{id:'b1',knowledgeId:'b',prerequisiteScreenIds:['missing']}],policy={version:1,distance:1,maxAtPoint:1};
 const offer=offerRetrieval(state,'point',variants,policy);assert.deepEqual(offer.variantIds,['a1']);
 const consumed=recordRetrievalAttempt(offer.state,'a','a1');assert.deepEqual(offerRetrieval(consumed,'point',variants,policy).variantIds,[]);
 const later=traverseLogicalScreen(consumed,'e','next');assert.deepEqual(offerRetrieval(later,'next',variants,policy).variantIds,['a2']);
 assert.throws(()=>offerRetrieval(state,'point',variants,{...policy,distance:0}));
});
const now=new Date('2026-12-01T12:00:00Z');
const position=(extra:Partial<SharedBlockPosition>={}):SharedBlockPosition=>({curriculumVersionId:'curriculum',learningBlockId:'block',editionId:'e1',sequence:1,observedAt:now.toISOString(),receivedAt:now.toISOString(),online:true,completedScreens:2,totalScreens:3,...extra});
test('SYN-09: coincidência usa bloco curricular, não página nem extensão pessoal',()=>{
 const x=position(),y=position({editionId:'e2',completedScreens:4,totalScreens:5});assert.equal(blockCoincidence(x,y,now),'same_block');
 assert.equal(blockCoincidence(position({learningBlockId:'next'}),y,now),'different_block');
 assert.equal(blockCoincidence(x,position({curriculumVersionId:'other'}),now),'incompatible');
 assert.equal(blockCoincidence(x,position({online:false}),now),'last_known');
});
test('F39–F41: evento atrasado, relógio futuro e replay não renovam presença; voltar é permitido',()=>{
 const old=position({observedAt:'2026-12-01T11:58:00Z'}),accepted=acceptBlockPosition(null,old,now);assert.equal(accepted.online,false);
 assert.equal(blockCoincidence(position(),accepted,now),'last_known');
 assert.equal(acceptBlockPosition(null,position({observedAt:'2026-12-01T12:03:00Z'}),now).online,false);
 const current=position({sequence:3,learningBlockId:'next'});assert.deepEqual(acceptBlockPosition(current,position({sequence:2}),now),current);
 assert.equal(acceptBlockPosition(current,position({sequence:4,learningBlockId:'previous'}),now).learningBlockId,'previous');
 assert.equal(blockCoincidence(position(),position(),new Date('2026-12-01T12:01:01Z')),'last_known');
});
test('revisão independente: variante bloqueada não está esgotada; posição atrasada não substitui atual',()=>{
 let state=recordRetrievalAttempt(initialRetrievalState('e'),'k','used');state=traverseLogicalScreen(state,'e','s');
 assert.deepEqual(offerRetrieval(state,'p',[{id:'used',knowledgeId:'k',prerequisiteScreenIds:[]},{id:'future',knowledgeId:'k',prerequisiteScreenIds:['future-screen']}],{version:1,distance:1,maxAtPoint:1}).exhaustedKnowledgeIds,[]);
 const current=position({sequence:5});assert.deepEqual(acceptBlockPosition(current,position({sequence:6,observedAt:'2026-12-01T11:58:00Z'}),now),current);
 const editionA=acceptBlockPosition(null,position({sequence:10}),now),editionB=acceptBlockPosition(editionA,position({editionId:'e2',sequence:1,observedAt:'2026-12-01T12:00:01Z'}),new Date('2026-12-01T12:00:01Z'));
 assert.deepEqual(acceptBlockPosition(editionB,position({sequence:2,observedAt:'2026-12-01T12:00:02Z'}),new Date('2026-12-01T12:00:02Z')),editionB);
});
