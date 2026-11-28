import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
const cases=JSON.parse(await readFile('docs/aceite-v3/casos-pedagogicos.json','utf8')).cases;
const fixture=(id:string)=>cases.find((c:any)=>c.id===id).candidate;
const ctx=await localContext();after(ctx.close);

test('PED-F01/F02: tabela verdade e contraexemplo da afirmação do consequente',()=>{
 const rows=[false,true].flatMap(published=>[false,true].map(production_complete=>({published,production_complete,rule:!published||production_complete})));
 assert.deepEqual(rows.filter(r=>!r.rule).map(({published,production_complete})=>({published,production_complete})),[{published:true,production_complete:false}]);
 const counterexample=fixture('PED-F01').counterexample;assert.ok(rows.some(r=>r.rule&&r.published===counterexample.published&&r.production_complete===counterexample.production_complete));
 assert.ok(rows.some(r=>r.rule&&r.production_complete&&!r.published),'Produção concluída não implica publicação.');
});

test('PED-F06: executar consulta da fixture no PostgreSQL e conferir projeção/filtro sem ordem implícita',async()=>{
 const c=fixture('PED-F06');assert.equal(c.query,"SELECT nome FROM cursos WHERE instituicao = 'IFSP';");
 await ctx.admin.query('begin');
 try{await ctx.admin.query('create temporary table cursos(nome text,instituicao text) on commit drop');
  for(const row of c.table.rows)await ctx.admin.query('insert into cursos values($1,$2)',[row.nome,row.instituicao]);
  const rows=(await ctx.admin.query(c.query)).rows as {nome:string}[];assert.deepEqual(rows.sort((a,b)=>a.nome.localeCompare(b.nome)),[...c.expected_rows_unordered].sort((a:any,b:any)=>a.nome.localeCompare(b.nome)));
  assert.equal(rows.some(r=>Object.hasOwn(r,'instituicao')),false);assert.equal(rows.length,2);
 }finally{await ctx.admin.query('rollback');}
});

test('PED-F11/F12: operações concretas LIFO e contraexemplo à retirada do mais antigo',()=>{
 const c=fixture('PED-F11'),stack:string[]=[],removed:string[]=[];
 for(const event of c.operations){if(event.op==='push')stack.push(event.value);else{assert.equal(event.op,'pop');removed.push(stack.pop()!);}}
 assert.deepEqual(removed,c.expected_removed);assert.deepEqual(stack,c.expected_remaining_bottom_to_top);
 const queue:string[]=[],fifoRemoved:string[]=[];for(const event of c.operations)if(event.op==='push')queue.push(event.value);else fifoRemoved.push(queue.shift()!);
 assert.deepEqual(fifoRemoved,['A','B']);assert.notDeepEqual(fifoRemoved,removed,'O candidato F12 descreve outra disciplina de retirada.');
});
