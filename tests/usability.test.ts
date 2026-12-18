import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findRepertoireTypes} from '../src/repertoire-question-bank.ts';
import {fichaDraftChanged,fichaDraftSnapshot} from '../src/web/ficha-drafts.ts';
for(const [query,id]of Object.entries({'músicas':'musica','culinária':'comida','avó':'pessoa','mãe':'pessoa','cachorro':'animal','templo':'lugar','restaurante':'lugar','moradia':'lugar','lembrança':'experiencia','filme':'audiovisual','filmes':'audiovisual','canções':'musica'}))test('busca prioriza '+query,()=>assert.equal(findRepertoireTypes(query)[0]?.id,id));
test('busca desconhecida não inventa um tipo',()=>assert.deepEqual(findRepertoireTypes('zzzyyxxx'),[]));
test('rascunho compara conteúdo, ignorando relógio, posição e rótulos remotos',()=>{
 const d:any={value:'Cena',state:'answered',nature:'memory',certainty:'',time:{expression:''},subject:{variant:null},links:[{id:'l',referenceId:'r',role:'junto',time:{expression:''},label:'Nome anterior',revision:1}],removed:[],references:[]};d.baseline=fichaDraftSnapshot(d);
 assert.equal(fichaDraftChanged(d),false);d.updated=99;d.selection={start:1};d.links[0].label='Nome corrigido';d.links[0].revision=2;assert.equal(fichaDraftChanged(d),false);
 d.time={expression:'Na infância'};assert.equal(fichaDraftChanged(d),true);d.time={expression:''};d.links[0].role='ensinou';assert.equal(fichaDraftChanged(d),true);
});
test('rascunhos antigos, conflitos e envios pendentes nunca são descartados por igualdade',()=>{for(const d of [{value:'igual'},{baseline:'{}',pending:{}},{baseline:'{}',conflict:'Mudou'}])assert.equal(fichaDraftChanged(d),true);});
