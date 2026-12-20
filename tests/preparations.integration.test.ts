import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
import {courseFixture} from './course-fixture.ts';
const ctx=await localContext();after(ctx.close);
test('preparação solicitada no Um existe antes do curso, sem respostas inventadas e com finalidade própria',async()=>{
 const owner=await ctx.account(),call=(name:any,args:any,channel:'app'|'mcp'='app')=>execute(name,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Solicitação sintética'}})).result.profileId;
 const requested=await call('preparation_request',{operationId:uuid(),profileId,title:'Relacionar referências conhecidas',objective:{purpose:'personal_integration',goal:'Recuperar lembranças escolhidas antes de relacioná-las.'}});
 const p=(await call('preparation_get',{preparationId:requested.result.preparationId})).preparation;assert.equal(p.purpose,'personal_integration');assert.equal(p.objective.contest,undefined);assert.equal(p.course_id,null);
 assert.equal(p.author_allowed,false,'pedir um estudo não concede autorização de autoria');
 assert.equal((await call('preparation_list',{profileId},'mcp')).items.length,0,'o pedido ainda não concede acesso ao autor pelo MCP');
 assert.deepEqual((await call('repertoire_list',{profileId})).items,[]);
 await call('preparation_authorize',{operationId:uuid(),preparationId:p.id,expectedRevision:1,authorAllowed:true,items:[],recipient:'chatgpt',understandsDisclosure:true});
 assert.equal((await call('preparation_list',{profileId},'mcp')).items.length,1);assert.deepEqual((await call('preparation_context',{preparationId:p.id},'mcp')).items,[]);
 await assert.rejects(call('preparation_request',{operationId:uuid(),profileId,title:'Resposta alheia',objective:{purpose:'personal_integration',goal:'Objetivo sintético'}},'mcp'),(e:any)=>e.code==='FORBIDDEN');
});

test('pedido de disciplina dispensa título repetido e edital, conservando campos ainda desconhecidos',async()=>{
 const owner=await ctx.account(),call=(name:any,args:any)=>execute(name,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pedido sintético'}})).result.profileId;
 const objective={purpose:'contest',contest:'Concurso sintético',role:'',discipline:'Informática',noticeUrl:'',goal:''};
 const result=await call('preparation_request',{operationId:uuid(),profileId,objective});
 const p=(await call('preparation_get',{preparationId:result.result.preparationId})).preparation;
 assert.equal(p.title,'Informática');assert.equal(p.author_allowed,false);assert.equal(p.objective.role,'');assert.equal(p.objective.noticeUrl,'');assert.equal(p.course_id,null);
});

test('Projeção de uma revisão não abre o acervo e expira após edição',async()=>{
 const owner=await ctx.account(),call=(name:any,args:any,channel:'app'|'mcp'='app')=>execute(name,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil'}})).result.profileId;
 const preparationId=(await call('preparation_request',{operationId:uuid(),profileId,objective:{purpose:'contest',contest:'Estudo',role:'',discipline:'Dados',noticeUrl:'',goal:''}})).result.preparationId;
 const base={dataEpochs:await call('data_epoch_get',{}),profileId};
 const save=(id:string,expectedRevision:number,texto:string)=>call('repertoire_apply',{...base,operationId:uuid(),changes:[{id,kind:'evento',expectedRevision,body:{titulo:'Estudo',texto}}]});
 const itemId=uuid();await save(itemId,0,'Sinal visível');await save(uuid(),0,'Privado fora do escopo');
 const selection={preparationId,authorAllowed:true,expectedRevision:1,items:[{itemId,revision:1}]};
 const preview=await call('preparation_preview',selection);
 await call('preparation_authorize',{...selection,previewHash:preview.previewHash,operationId:uuid(),recipient:'chatgpt',understandsDisclosure:true});
 const context=()=>call('preparation_context',{preparationId},'mcp');
 const granted=await context();assert.match(JSON.stringify(granted),/Sinal visível/);assert.doesNotMatch(JSON.stringify(granted),/Privado fora/);
 await save(itemId,1,'Outra versão');
 assert.doesNotMatch(JSON.stringify(await context()),/Sinal visível|Outra versão/);
});
