import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contestTree,contestDisciplineCard} from '../src/web/navigation-view.ts';
test('disciplina existe antes da publicação e continua no mesmo concurso depois',()=>{
 const p={id:'p',title:'Pedido',status:'questions',purpose:'contest',objective:{contest:'Concurso sintético',role:'Analista',discipline:'Informática'}};
 const before=contestTree([], [p]);assert.equal(before.length,1);assert.equal(before[0].disciplines.length,1);assert.equal(before[0].disciplines[0].preparations[0].id,'p');
 const course={id:'c',title:'Informática pessoal',active_revision:1,metadata:{contest:'Concurso sintético',role:'Analista',discipline:'Informática'}};
 const after=contestTree([course],[{...p,course_id:'c'}]);assert.equal(after.length,1);assert.equal(after[0].key,before[0].key);assert.equal(after[0].disciplines.length,1);assert.equal(after[0].disciplines[0].courses[0].id,'c');
 assert.match(contestDisciplineCard(after[0].disciplines[0]),/data-action="discipline"/);
});
test('nomes de navegação agrupam sem fundir identidades ou cursos de cargos diferentes',()=>{
 const metadata={contest:'Concurso',role:'Cargo A',discipline:'Informática'};
 const a={id:'a',title:'A',active_revision:1,metadata};const b={...a,id:'b'};
 const groups=contestTree([a,b,{...a,id:'c',metadata:{...metadata,role:'Cargo B'}}],[]);
 assert.equal(groups.length,2);assert.deepEqual(groups[0].disciplines[0].courses.map(c=>c.id),['a','b']);
});
test('pedido incompleto e integração facultativa não inventam concurso',()=>{
 const p={id:'p',title:'Pedido',status:'questions',purpose:'contest',objective:{contest:'',role:'',discipline:''}};
 const groups=contestTree([],[p,{...p,id:'i',purpose:'personal_integration'}]);
 assert.equal(groups.length,1);assert.equal(groups[0].title,'Concurso a definir');assert.equal(groups[0].disciplines[0].title,'Disciplina a definir');assert.equal(groups[0].disciplines[0].preparations.length,1);
});
