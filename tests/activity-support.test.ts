import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyActivityAnswer} from '../src/activity-answer.ts';
const activity=(id:string,kind='recall'):any=>({id,knowledgeId:'k',kind,selection:'single',options:[{id:'a'},{id:'b'}],correctOptionId:'a'});
test('ajuda em uma variante não contamina a outra; repetir a mesma mantém feedback exposto',()=>{
 const q=activity('v1'),other=activity('v2'),pkg:any={revision:1,screenHashes:{s:'h'}},data:any={retrievalDecisions:{v1:{action:'help',screenId:'s',revision:1,screenHash:'h'}}};
 assert.equal(applyActivityAnswer(data,pkg,other,{screenId:'s',optionId:'a'}).support,'independent');
 assert.equal(applyActivityAnswer(data,pkg,q,{screenId:'s',optionId:'a'}).support,'feedback_exposed');
 const offline=JSON.parse(JSON.stringify(data));assert.equal(applyActivityAnswer(offline,pkg,q,{screenId:'s',optionId:'a'}).support,'feedback_exposed');
 pkg.revision=2;pkg.screenHashes.s='next';assert.equal(applyActivityAnswer(offline,pkg,q,{screenId:'s',optionId:'a'}).support,'independent');
});
test('correção após feedback não vira evidência independente',()=>{
 const q=activity('v1','application'),pkg:any={revision:1,screenHashes:{s:'h'}},data:any={};
 assert.equal(applyActivityAnswer(data,pkg,q,{screenId:'s',optionId:'b'}).support,'explanation_available');
 assert.ok(data.review.k);assert.equal(applyActivityAnswer(data,pkg,q,{screenId:'s',optionId:'a'}).support,'feedback_exposed');assert.equal(data.review.k,undefined);
});
