import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {concreteBank,type ConcreteDetails} from '../src/concrete-bank.ts';
import {transaction} from '../src/db.ts';
import {courseFixture} from './course-fixture.ts';
const ctx=await localContext();after(ctx.close);
const bank={bankId:concreteBank.bank_id,bankVersion:concreteBank.version};
const empty=():ConcreteDetails=>({selected:[],fields:{},common:{}});
async function fixture(){
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa sintética concreta'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const inventory=async(labels:string[],collectionId='coz_pratos')=>{const args={operationId:uuid(),profileId,...bank,collectionId,expectedEpoch:await epoch(),rows:labels.map(label=>({id:uuid(),label,expectedRevision:0}))};return {args,receipt:await call('concrete_inventory_save',args)};};
 const get=(referenceId:string)=>call('concrete_reference_get',{profileId,referenceId});
 const details=async(referenceId:string,value:ConcreteDetails,privateFields:string[]=[])=>{const current=await get(referenceId);const args={operationId:uuid(),profileId,referenceId,...bank,collectionId:current.reference.collection_id,expectedEpoch:await epoch(),expectedRevision:current.reference.reference_revision,details:value,privateFields};return {args,receipt:await call('concrete_details_save',args)};};
 return {owner,profileId,call,epoch,inventory,get,details};
}
test('inventário plural atômico: última linha, vírgula, homônimos, replay e colisão',async()=>{
 const f=await fixture(),created=await f.inventory(['Sopa, com legumes','Sopa','Sopa','  ']);
 assert.equal(created.receipt.result.references.length,3);const listed=(await f.call('concrete_reference_list',{profileId:f.profileId})).items;assert.equal(listed.length,3);assert.equal(new Set(listed.map((r:any)=>r.id)).size,3);assert.ok(listed.some((r:any)=>r.label==='Sopa, com legumes'));
 assert.deepEqual(await f.call('concrete_inventory_save',created.args),created.receipt);
 await assert.rejects(f.call('concrete_inventory_save',{...created.args,rows:[{...created.args.rows[0],label:'Outra intenção'}]}),(e:any)=>e.code==='CONFLICT');
 const other=await fixture();await assert.rejects(other.call('concrete_inventory_save',{...created.args,profileId:other.profileId,operationId:uuid()}),(e:any)=>e.code==='CONFLICT');assert.equal((await other.call('concrete_reference_list',{profileId:other.profileId})).items.length,0);
 const before=(await f.call('concrete_reference_list',{profileId:f.profileId})).items.length;
 await assert.rejects(f.call('concrete_inventory_save',{...created.args,operationId:uuid(),rows:[{id:uuid(),label:'Deve ser revertido',expectedRevision:0},{...created.args.rows[0],expectedRevision:0}]}),(e:any)=>e.code==='CONFLICT');
 assert.equal((await f.call('concrete_reference_list',{profileId:f.profileId})).items.length,before);
});
test('detalhes separados, parcial, no-op e desmarcar todos sem fabricar resposta vazia',async()=>{
 const f=await fixture(),{args}=await f.inventory(['Prato sintético']),ref=args.rows[0].id;
 const initial=await f.details(ref,empty());assert.equal(initial.receipt.result.unchanged,true);assert.equal((await f.get(ref)).items.length,1);
 const value={selected:['coz_pratos.componentes','coz_pratos.preparo'],fields:{'coz_pratos.componentes.nomes':['fubá','leite']},common:{}};
 const first=await f.details(ref,value),state=await f.get(ref);assert.equal(state.reference.reference_revision,2);assert.equal(state.items.find((i:any)=>i.provenance.questionId==='coz_pratos.preparo').value,'selected_without_detail');
 assert.equal(state.items.find((i:any)=>i.provenance.questionId==='coz_pratos.componentes.nomes').provenance.aspectId,'coz_pratos.componentes');
 const noop=await f.details(ref,value);assert.equal(noop.receipt.result.unchanged,true);assert.equal(noop.receipt.result.epoch,first.receipt.result.epoch);assert.deepEqual((await f.get(ref)).items,state.items);
 const removed=await f.details(ref,empty());assert.equal(removed.receipt.result.unchanged,false);assert.deepEqual((await f.get(ref)).details,empty());assert.equal((await f.get(ref)).items.filter((i:any)=>i.guided_active).length,1);
 await assert.rejects(f.call('concrete_details_save',{...first.args,operationId:uuid()}),(e:any)=>['MEMORY_EPOCH','CONFLICT'].includes(e.code));
});
test('identidade, coleção e tipos não atravessam contextos nem permitem resposta MCP',async()=>{
 const f=await fixture(),{args}=await f.inventory(['Referência']),ref=args.rows[0].id;
 const good=(await f.details(ref,empty())).args;
 for(const value of [{selected:['liv_obras.cena'],fields:{},common:{}},{selected:['coz_pratos.componentes'],fields:{'coz_pratos.componentes.nomes':42},common:{}},{selected:[],fields:{'foreign.field':'Canário'},common:{}}])await assert.rejects(f.call('concrete_details_save',{...good,operationId:uuid(),details:value}));
 await assert.rejects(f.call('concrete_details_save',good,'mcp'),(e:any)=>e.code==='FORBIDDEN');
 await assert.rejects(f.call('concrete_inventory_save',args,'mcp'),(e:any)=>e.code==='FORBIDDEN');
 await assert.rejects(execute('concrete_details_save',good,{...f.owner,permission:'read'},'app'),(e:any)=>e.code==='FORBIDDEN');
 const other=await fixture();await assert.rejects(other.call('concrete_reference_get',{profileId:f.profileId,referenceId:ref}),(e:any)=>e.code==='FORBIDDEN');
 await assert.rejects(transaction(f.owner,db=>db.query("update um.guided_references set collection_id='liv_obras' where id=$1",[ref])),/GUIDED_IDENTITY_IMMUTABLE/);
 assert.equal((await f.get(ref)).items.length,1);
});
test('MCP recebe só campo autorizado, sem canários privados em nome ou metadados; retirada invalida grant',async()=>{
 const f=await fixture(),{args}=await f.inventory(['NOME_PRIVADO_4a6f']),ref=args.rows[0].id;
 const value={selected:['coz_pratos.componentes','coz_pratos.pessoas'],fields:{'coz_pratos.componentes.nomes':['milho'],'coz_pratos.pessoas.nomes':['PESSOA_PRIVADA_fca2'],'coz_pratos.pessoas.ocasiao':'OCASIAO_PRIVADA_8af0'},common:{'common.interest':'INTERESSE_PRIVADO_7b10'}};
 await f.details(ref,value,['identity.label','coz_pratos.pessoas.nomes','coz_pratos.pessoas.ocasiao','common.interest']);
 const state=await f.get(ref),item=state.items.find((i:any)=>i.provenance.fieldId==='coz_pratos.componentes.nomes');
 const request=await f.call('preparation_request',{operationId:uuid(),profileId:f.profileId,title:'Informática sintética',objective:{purpose:'contest',contest:'Concurso sintético',role:'Cargo sintético',discipline:'Informática',noticeUrl:'',goal:''}}),preparationId=request.result.preparationId;
 const authorize=await f.call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId:item.id,revision:item.revision}],recipient:'chatgpt',understandsDisclosure:true});
 const context=await f.call('preparation_context',{preparationId},'mcp');assert.equal(context.items.length,1);assert.deepEqual(context.items[0].value,['milho']);assert.doesNotMatch(JSON.stringify(context),/PRIVAD[AO]_[a-f0-9]+/);
 const noop=await f.details(ref,value,['identity.label','coz_pratos.pessoas.nomes','coz_pratos.pessoas.ocasiao','common.interest']);assert.equal(noop.receipt.result.unchanged,true);assert.equal((await f.call('preparation_context',{preparationId},'mcp')).items.length,1);
 await f.details(ref,{...value,selected:['coz_pratos.pessoas']},['identity.label','coz_pratos.pessoas.nomes','coz_pratos.pessoas.ocasiao','common.interest']);assert.equal((await f.call('preparation_context',{preparationId},'mcp')).items.length,0);
 assert.ok(authorize.result.revision>1);
});
test('todas as 33 coleções persistem tipos concretos sem modificar RG ou QFP',async()=>{
 const f=await fixture();
 for(const c of concreteBank.collections){
  const {args}=await f.inventory(['Registro sintético '+c.label],c.id),ref=args.rows[0].id,aspect=c.aspects[0],field=aspect.fields[0];
  const value=field.type==='name_list'?['Nome, com vírgula']:field.type==='multi'?[field.options![0].id]:field.type==='single'?field.options![0].id:'Descrição sintética';
  await f.details(ref,{selected:[aspect.id],fields:{[field.id]:value},common:{}});const read=await f.get(ref);assert.equal(read.reference.collection_id,c.id);assert.deepEqual(read.details.fields[field.id],value);
 }
 assert.equal((await f.call('guided_reference_list',{profileId:f.profileId,limit:50})).items.length,0);
 assert.equal((await f.call('concrete_reference_list',{profileId:f.profileId,limit:50})).items.length,33);
});
test('edições concorrentes: só uma revisão vence; exclusão impede reenvio antigo',async()=>{
 const f=await fixture(),{args}=await f.inventory(['Concorrência sintética']),ref=args.rows[0].id,base=(await f.details(ref,empty())).args;
 const outcomes=await Promise.allSettled(['A','B'].map(v=>f.call('concrete_details_save',{...base,operationId:uuid(),details:{selected:['coz_pratos.sabor'],fields:{'coz_pratos.sabor.descricao':v},common:{}}})));
 assert.equal(outcomes.filter(r=>r.status==='fulfilled').length,1);assert.equal(outcomes.filter(r=>r.status==='rejected').length,1);
 const erase={operationId:uuid(),profileId:f.profileId,referenceId:ref,expectedEpoch:await f.epoch()};await f.call('guided_reference_delete',erase);const read=await f.get(ref);assert.ok(read.reference.deleted_at);assert.equal(read.history.length,0);assert.ok(read.items.every((i:any)=>i.value===null));
 await assert.rejects(f.call('concrete_details_save',{...base,operationId:uuid(),expectedEpoch:await f.epoch()}),(e:any)=>e.code==='NOT_FOUND');
});

test('no-op concreto preserva edição e progresso; mudança retira somente a edição dependente',async()=>{
 const f=await fixture(),{args}=await f.inventory(['Lista sintética']),ref=args.rows[0].id;
 const value={selected:['coz_pratos.sabor'],fields:{'coz_pratos.sabor.descricao':'Suave'},common:{}};await f.details(ref,value);
 const item=(await f.get(ref)).items.find((i:any)=>i.provenance.fieldId==='coz_pratos.sabor.descricao');
 const prep=(await f.call('preparation_create',{operationId:uuid(),profileId:f.profileId,title:'Preservação concreta',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Conferir'})).result.preparationId;
 await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:1,authorAllowed:true,items:[{itemId:item.id,revision:item.revision}],recipient:'chatgpt',understandsDisclosure:true});
 const course=await courseFixture(f.owner,true,{profileId:f.profileId,preparationId:prep,contextIds:[item.id]});await course.publish();
 const independent=await courseFixture(f.owner);await independent.publish();const independentBefore=await f.call('course_get',{courseId:independent.courseId});
 const before=await f.call('course_get',{courseId:course.courseId}),epoch=await f.epoch();
 await f.call('course_study_event',{operationId:uuid(),courseId:course.courseId,publicationRevision:1,event:{kind:'visited',screenId:course.screenId}});const study=await f.call('course_study_get',{courseId:course.courseId});
 const noop=await f.details(ref,value);assert.equal(noop.receipt.result.unchanged,true);assert.equal(await f.epoch(),epoch);assert.deepEqual(await f.call('course_get',{courseId:course.courseId}),before);assert.deepEqual(await f.call('course_study_get',{courseId:course.courseId}),study);
 await f.details(ref,{...value,fields:{'coz_pratos.sabor.descricao':'Intenso'}});await assert.rejects(f.call('course_get',{courseId:course.courseId}),(e:any)=>e.code==='CONTEXT_REVOKED');assert.deepEqual(await f.call('course_get',{courseId:independent.courseId}),independentBefore);
});
