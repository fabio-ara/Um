import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyContentCoverage} from '../src/repertoire-coverage.ts';
import {isOrdinaryFragment,semanticField} from '../src/repertoire-semantics.ts';
import {readRepertoire} from '../src/repertoire-reading.ts';
import {guidedBank} from '../src/guided-bank.ts';

test('a redundant source stays literal and private; any changed source, target, membership or active state restores it',()=>{
 const item=(id:string,value:string)=>({id,value,revision:1,semantic_state:'answered',guided_active:true,private_only:id==='old',provenance:{fieldId:'comida.detail'}});
 const originals=[item('old','Gosto de sopa inventada, feita com legumes.'),item('name','Sopa inventada'),item('parts','Legumes.')];
 const map=[{item_id:'old',profile_id:'p',entry_id:'dish',coverage:{version:1,sourceRevision:1,method:'reviewed_overlap',by:[{itemId:'name',revision:1},{itemId:'parts',revision:1}]}},{item_id:'name',profile_id:'p',entry_id:'dish'},{item_id:'parts',profile_id:'p',entry_id:'dish'}];
 const copy=structuredClone(originals);applyContentCoverage(copy,map);assert.equal(copy[0].value,originals[0].value);assert.equal(copy[0].private_only,true);assert.equal(isOrdinaryFragment(copy[0]),false);assert.equal(isOrdinaryFragment(copy[2]),true);
 for(const mutate of [
  (xs:any[],ms:any[])=>xs[0].revision++,
  (xs:any[],ms:any[])=>xs[2].revision++,
  (xs:any[],ms:any[])=>xs[2].guided_active=false,
  (xs:any[],ms:any[])=>xs[2].semantic_state='deleted',
  (xs:any[],ms:any[])=>ms[2].entry_id='different',
  (xs:any[],ms:any[])=>ms[2].profile_id='other-person',
  (xs:any[],ms:any[])=>ms[2].coverage=ms[0].coverage,
  (xs:any[],ms:any[])=>ms[0].coverage.by=[null],
  (xs:any[],ms:any[])=>ms[0].coverage.by=[{itemId:'parts',revision:'1'}],
 ]){const xs=structuredClone(originals),ms=structuredClone(map);mutate(xs,ms);applyContentCoverage(xs,ms);assert.equal(isOrdinaryFragment(xs[0]),true);}
});

test('similar words and a shared title never create a coverage decision',()=>{
 const items=[{id:'a',revision:1,value:'Gosto da peça Horizonte porque me lembra uma viagem.',semantic_state:'answered',guided_active:true,provenance:{fieldId:'comida.detail'}},{id:'b',revision:1,value:'Horizonte',semantic_state:'answered',guided_active:true,provenance:{fieldId:'comida.detail'}}];
 applyContentCoverage(items,items.map(i=>({item_id:i.id,profile_id:'p',entry_id:'same-title'})));assert.ok(items.every(isOrdinaryFragment));
});

test('a reference outside the supported route cannot cover a visible original',async()=>{
 const items=[{id:'old',value:'Uma lembrança fictícia',revision:1,semantic_state:'answered',guided_active:true,guided_reference_id:'old-ref',provenance:{questionId:'RGC-001'}},{id:'target',value:'Uma lembrança fictícia',revision:1,semantic_state:'answered',guided_active:true,guided_reference_id:'unsupported-ref',provenance:{questionId:'identity.label'}}];
 const tables:any={guided_references:[{id:'old-ref',bank_id:guidedBank.bank_id,theme_id:'cozinha'},{id:'unsupported-ref',bank_id:'unknown',collection_id:'unsupported',theme_id:'cozinha'}],memory_items:items,repertoire_read_links:[],repertoire_entries:[{id:'entry',primary_reference_id:'old-ref',kind:'earlier'}],repertoire_sources:[{entry_id:'entry',source_reference_id:'old-ref'},{entry_id:'entry',source_reference_id:'unsupported-ref'}],repertoire_fragments:[{item_id:'old',profile_id:'p',entry_id:'entry',coverage:{version:1,sourceRevision:1,method:'same_value',by:[{itemId:'target',revision:1}]}},{item_id:'target',profile_id:'p',entry_id:'entry'}],repertoire_moves:[]};
 const result=await readRepertoire({query:async(sql:string)=>({rows:tables[sql.match(/from um\.([a-z_]+)/)![1]]})} as any,'p');
 assert.equal(result.references.length,1);assert.ok(result.groups[0].fragments.some(i=>i.id==='old'&&isOrdinaryFragment(i)));
});

test('voices and characters belong to the work; personal listening company stays separate',()=>{
 for(const fieldId of ['mus_faixas.voz.nomes','liv_obras.personagens.acao','fil_personagens.relacoes.relacao','ide_textos.pessoas.nomes'])assert.equal(semanticField({provenance:{fieldId}}).section,'about');
 assert.equal(semanticField({provenance:{fieldId:'mus_faixas.escuta.companhia'}}).section,'connections');
});
