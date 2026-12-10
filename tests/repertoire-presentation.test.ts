import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrangeRepertoire,explicitFoodName,type ReadingReference,type ReadingItem} from '../src/repertoire-presentation.ts';
const ref=(id:string,label:string,bank='UM-REPERTORIO-CONCRETO-20261207'):ReadingReference=>({id,label,profile_id:'p',theme_id:'cozinha',collection_id:'cozinha.comida',bank_id:bank});
const label=(r:ReadingReference):ReadingItem=>({id:'label-'+r.id,profile_id:r.profile_id,guided_reference_id:r.id,revision:1,value:r.label,semantic_state:'answered',guided_active:true,private_only:true,provenance:{questionId:r.bank_id.includes('GUIADO')?'RGC-001':'identity.label'}});
test('a frase antiga fica inteira sob um único prato; nada é regravado ou autorizado',()=>{
 const old=ref('old','Gosto de arroz de forno, que leva ervilhas e cenoura.','UM-REPERTORIO-GUIADO-20261207'),dish=ref('dish','Arroz de forno'),items=[label(old),label(dish)],snapshot=structuredClone(items);
 const plan=arrangeRepertoire([old,dish],items);assert.equal(plan.groups.length,1);assert.equal(plan.groups[0].reference.id,'dish');assert.deepEqual(plan.groups[0].fragments,[items[0]]);assert.deepEqual(items,snapshot);assert.equal(plan.groups[0].fragments[0].private_only,true);
 assert.equal(explicitFoodName('Gosto de tonkatsu kare, que é arroz, kare e tonkatsu.'),'tonkatsu kare');
});
test('homônimos, pratos parecidos, frases compostas e textos incertos permanecem separados',()=>{
 const old=ref('old','Gosto de sopa, que leva legumes.','UM-REPERTORIO-GUIADO-20261207'),a=ref('a','Sopa'),b=ref('b','Sopa');
 let plan=arrangeRepertoire([old,a,b],[old,a,b].map(label));assert.equal(plan.groups.length,3);assert.deepEqual(plan.ambiguous.get('old'),['a','b']);
 const other=ref('c','Sopa de ervilhas');plan=arrangeRepertoire([old,other],[old,other].map(label));assert.equal(plan.groups.length,2);
 for(const text of ['Sopa','Não gosto de sopa','Gosto de sopa e arroz','Talvez eu goste de sopa','Gosto de sopa, e também de arroz','Gosto de sopa\nOutro prato'])assert.equal(explicitFoodName(text),null,text);
 const names=[ref('a','Aurora'),ref('b','Aurora')];assert.equal(arrangeRepertoire(names,names.map(label)).groups.length,2);
});
test('perfil, tema, identidade duplicada e estado inativo não atravessam a projeção',()=>{
 const old=ref('old','Gosto de sopa, que leva legumes.','UM-REPERTORIO-GUIADO-20261207'),a=ref('a','Sopa');
 const foreign={...label(old),id:'foreign',profile_id:'another'};
 assert.equal(arrangeRepertoire([old,a],[label(old),label(a),foreign]).groups[0].fragments.some(i=>i.id==='foreign'),false);
 const wrongTheme={...a,theme_id:'livros'};assert.equal(arrangeRepertoire([old,wrongTheme],[label(old),label(wrongTheme)]).attached.size,0);
 const duplicate={...label(a),id:'second-identity'};
 for(const items of [[label(old),label(a),duplicate],[duplicate,label(a),label(old)]])assert.equal(arrangeRepertoire([old,a],items).attached.size,0);
 const inactive={...label(old),id:'inactive',guided_active:false};assert.equal(arrangeRepertoire([old,a],[label(old),label(a),inactive]).groups[0].fragments.some(i=>i.id==='inactive'),false);
});
test('uma escolha explícita pode separar; uma escolha obsoleta nunca reconcilia sozinha',()=>{
 const old=ref('old','Gosto de sopa, que leva legumes.','UM-REPERTORIO-GUIADO-20261207'),a=ref('a','Sopa'),items=[label(old),label(a)];
 const separate={source_item_id:items[0].id,source_revision:1,target_reference_id:null,target_label_id:null,target_label_revision:null,decision:'separate' as const,revision:1};
 assert.equal(arrangeRepertoire([old,a],items,[separate]).groups.length,2);
 const together={...separate,decision:'together' as const,target_reference_id:a.id,target_label_id:items[1].id,target_label_revision:1};
 assert.equal(arrangeRepertoire([old,a],items,[together]).groups.length,1);
 assert.equal(arrangeRepertoire([old,a],[{...items[0],revision:2},items[1]],[together]).groups.length,2);
});
