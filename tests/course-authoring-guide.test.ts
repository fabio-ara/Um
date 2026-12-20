import {test} from 'node:test';
import assert from 'node:assert/strict';
import {courseProductionGuide,profilePreparationGuide,courseReviewGuide,authoringGuideVersion} from '../src/course-authoring-guide.ts';
import {defaultCoursePrompts,promptHash} from '../src/course-prompts.ts';
import {approvedEntriesPromptMarker,incorporateRepertoire} from '../src/course-prompt-responsibilities.ts';

test('orientações de autoria usam o repertório versionado e exemplos aprovados',()=>{
 assert.equal(authoringGuideVersion,'2026-12-20.1');
 const contract=courseProductionGuide.planningContract.entries;
 assert.match(contract,/preparation_context/);
 assert.match(contract,/relato, evento, ficha, marca, ligacao ou nota/);
 assert.match(contract,/rascunho nunca é exemplo aprovado/);
 assert.match(contract,/revision/);
 assert.match(contract,/value e provenance/);
 assert.doesNotMatch(contract,/\bbody\b/);
 assert.match(courseProductionGuide.planningContract.continuation,/Revogação/);
 assert.ok(courseProductionGuide.sequence.some(item=>item.includes('rascunho não entra no curso')));
 assert.ok(courseProductionGuide.sequence.some(item=>item.includes('retirada da pista')));
 assert.equal(profilePreparationGuide.concreteRepertoire.context,'preparation_context');
 assert.ok(!('bank' in profilePreparationGuide.concreteRepertoire));
 assert.ok(!('legacy' in profilePreparationGuide.concreteRepertoire));
 assert.ok(courseReviewGuide.screenAssessment.some(item=>item.includes('revisão aprovada')));
 assert.ok(courseReviewGuide.screenAssessment.some(item=>item.includes('“Evito”')));
 assert.match(courseReviewGuide.report,/exemplo não aprovado/);
});

test('os dois padrões recebem responsabilidades de entradas aprovadas sem repetição',()=>{
 for(const kind of ['pedagogical','editorial'] as const){
  const text=defaultCoursePrompts[kind];
  assert.equal(text.split(approvedEntriesPromptMarker).length-1,1);
  if(kind==='pedagogical'){
   assert.match(text,/relato, evento, ficha, marca, ligação e nota/);
   assert.match(text,/rascunho/i);
   assert.match(text,/preparation_context/);
   assert.match(text,/value/);
   assert.doesNotMatch(text,/identificadas por id, kind, revision e body/);
  }else{
   assert.match(text,/entrada aprovada/);
   assert.match(text,/retire a pista/);
  }
  assert.doesNotMatch(text,/natural_bank|QFP|selected_without_detail|memory_items/);
  assert.equal(promptHash(text),promptHash(defaultCoursePrompts[kind]));
  const composed=incorporateRepertoire(kind,text);
  assert.equal(composed,text);
  const custom='Orientação editorial sintética: relações explícitas e limites.\n';
  const once=incorporateRepertoire(kind,custom);
  assert.equal(once.split(approvedEntriesPromptMarker).length-1,1);
  assert.equal(incorporateRepertoire(kind,once),once);
 }
});
