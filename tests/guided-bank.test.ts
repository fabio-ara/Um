import {test} from 'node:test';
import assert from 'node:assert/strict';
import {guidedBank,validateGuidedBank,guidedEligibility,guidedQuestion,normalizeGuidedValue,presentedQuestion,initialGuidedSession,type GuidedAnswer} from '../src/guided-bank.ts';
import {guidedBankData} from '../src/guided-bank-data.ts';
const answer=(questionId:string,value:unknown,state='answered',referenceId='A'):GuidedAnswer=>({referenceId,questionId,questionVersion:1,state,value});
test('129 perguntas preservadas; entrada e núcleo finitos, sem resposta fabricada',()=>{
 assert.equal(guidedBank.questions.length,129);assert.equal(guidedBank.themes.length,10);
 for(const t of guidedBank.themes){assert.equal(initialGuidedSession(t.id,[],'A').length,5);const p=presentedQuestion('RGC-001',t.id,[],'A');assert.ok(p.prompt);assert.equal(p.variantId,t.id);}
 assert.equal(initialGuidedSession(null,[],'A').length,4);
});
test('banco rejeita ciclo, pergunta ausente, tipo e opção incompatíveis',()=>{
 const invalid=(mutate:(b:typeof guidedBankData)=>void)=>{const b=structuredClone(guidedBankData);mutate(b);assert.throws(()=>validateGuidedBank(b));};
 invalid(b=>{b.questions[0].when={question_id:'RGC-014',operator:'answered'} as any;b.questions[13].when={question_id:'RGC-001',operator:'answered'} as any;});
 invalid(b=>{b.questions[0].when={question_id:'ausente',operator:'answered'} as any;});
 invalid(b=>{b.questions[0].when={question_id:'RGC-007',operator:'equals',value:'nome_apenas'} as any;});
 invalid(b=>{b.questions[1].options![1].id=b.questions[1].options![0].id;});
 invalid(b=>{b.questions[0].when={question_id:'RGC-007',operator:'includes',value:'inexistente'} as any;});
 invalid(b=>{b.recommended_routes.core_reference.question_ids.push('inexistente');});
 invalid(b=>{b.themes[1].id=b.themes[0].id;});
 invalid(b=>{b.recommended_routes.concrete_follow_up.variant_priority.push('inexistente');});
 invalid(b=>{b.recommended_routes.optional_blocks[0].reference_kind_id='RMU-002';});
 invalid(b=>{b.recommended_routes.optional_blocks[0].relation_candidate_ids.push('RMU-005');});
});
test('ramo exige confirmação desta referência e propaga inativação transitiva',()=>{
 const all=[answer('RCO-001',['receitas']),answer('RCO-002','receita'),answer('RCO-010',['arquivo'])];
 assert.equal(guidedEligibility('A','cozinha',all).eligible('RCO-011'),true);
 assert.equal(guidedEligibility('B','cozinha',all).eligible('RCO-011'),false);
 all[1]=answer('RCO-002','lugar');assert.equal(guidedEligibility('A','cozinha',all).eligible('RCO-011'),false);
 for(const state of ['draft','skipped','dont_know','dont_remember','refused','deleted'])assert.equal(guidedEligibility('A','cozinha',[answer('RCO-002','receita',state)]).eligible('RCO-010'),false);
});
test('multi como conjunto; alternativas exclusivas não convivem com custom; single não usa formato QFP',()=>{
 const q=guidedQuestion('RGC-007')!;
 assert.deepEqual(normalizeGuidedValue(q,['sequencia','relacao']),normalizeGuidedValue(q,['relacao','sequencia']));
 for(const value of [['sequencia','sequencia'],['nome_apenas','relacao'],{choices:['nome_apenas'],custom:'Outro'},['ausente'],[]])assert.throws(()=>normalizeGuidedValue(q,value));
 assert.deepEqual(normalizeGuidedValue(q,{choices:[],custom:' Algo meu '}),{choices:[],custom:'Algo meu'});
 assert.throws(()=>normalizeGuidedValue(guidedQuestion('RGC-006')!,{referenceId:'x',level:'apenas_nome'}));
 assert.equal(normalizeGuidedValue(guidedQuestion('RGC-001')!,' Apelido '),'Apelido');
});

test('ausência recente do tema não ressuscita uma resposta antiga',()=>{
 const previous={...answer('RCO-001',['receitas']),themeId:'cozinha'};
 const withheld={...answer('RCO-001',null,'refused','B'),themeId:'cozinha'};
 assert.equal(guidedEligibility('A','cozinha',[previous,withheld]).effective('RCO-001'),undefined);
 assert.equal(initialGuidedSession('cozinha',[previous,withheld],'C').length,5);
});
test('variante concreta determinística; não transforma texto livre em aspecto lembrado',()=>{
 const a=[answer('RGC-007',['relacao','sequencia'])];
 assert.equal(presentedQuestion('RGC-008','musica',a,'A').variantId,'sequencia');
 const old={...answer('RGC-008','Depois de organizar'),variantId:'sequencia'};
 assert.equal(guidedEligibility('A','musica',[answer('RGC-007',['relacao']),old]).effective('RGC-008'),undefined);
 assert.equal(guidedEligibility('A','musica',[answer('RGC-001','Eu organizo em sequência')]).eligible('RGC-008'),false);
 assert.equal(guidedEligibility('A','musica',[answer('RGC-007',['nome_apenas'])]).eligible('RGC-008'),false);
});
