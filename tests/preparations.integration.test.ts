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
 assert.deepEqual((await call('memory_list',{profileId})).items,[]);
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
test('repertório privado, autorização por preparação e tombstone rejeitam reenvio antigo',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa sintética'}})).result.profileId;
 const p=(await call('preparation_create',{operationId:uuid(),profileId,title:'Integração facultativa sintética',objective:{purpose:'personal_integration',goal:'Relacionar somente referências já conhecidas.'},nextStep:'Aguardar escolhas facultativas.'})).result;
 const itemId=uuid(),save={operationId:uuid(),profileId,itemId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-03',kind:'repertoire',state:'answered',value:'Referência fictícia sintética para testar autorização.'};
 await assert.rejects(call('memory_save',save,'mcp'),/própria conta/);
 await call('memory_save',save);assert.equal((await call('memory_list',{profileId})).items.length,1);
 assert.deepEqual((await call('preparation_context',{preparationId:p.preparationId},'mcp')).items,[],'guardar não autoriza exportar');
 await transaction({...owner,channel:'mcp'},async db=>assert.equal((await db.query('select id,value from um.memory_items where profile_id=$1',[profileId])).rowCount,0,'RLS também bloqueia leitura bruta pelo canal MCP'));
 await call('preparation_authorize',{operationId:uuid(),preparationId:p.preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 assert.equal((await call('preparation_context',{preparationId:p.preparationId},'mcp')).items[0].value,save.value);
 const other=(await call('preparation_create',{operationId:uuid(),profileId,title:'Outra finalidade',objective:{purpose:'personal_integration',goal:'Outra preparação sintética independente.'},nextStep:'Aguardar autorização própria.'})).result;
 assert.deepEqual((await call('preparation_context',{preparationId:other.preparationId},'mcp')).items,[]);
 const deletion={...save,operationId:uuid(),expectedRevision:1,state:'deleted',value:null};const removed=await call('memory_save',deletion);assert.equal(removed.result.epoch,1);
 assert.deepEqual((await call('preparation_context',{preparationId:p.preparationId},'mcp')).items,[]);
 await assert.rejects(call('memory_save',{...save,operationId:uuid(),expectedRevision:1}),/mudaram/);
 assert.deepEqual(await call('memory_save',deletion),removed,'replay recupera o recibo sem executar novamente');
 const records=await call('memory_list',{profileId});assert.equal(records.items[0].semantic_state,'deleted');assert.equal(records.items[0].value,null);
 const stranger=await ctx.account();await assert.rejects(execute('preparation_context',{preparationId:p.preparationId},stranger,'mcp'));
});

test('retirada alcança edições históricas e rascunhos; referência sem vínculo não invalida curso',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Derivações sintéticas'}})).result.profileId;
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Curso sintético',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Selecionar contexto.'})).result.preparationId;
 const itemId=uuid(),otherId=uuid(),save={profileId,expectedEpoch:0,expectedRevision:0,kind:'repertoire',state:'answered'};
 await call('memory_save',{...save,operationId:uuid(),itemId,questionKey:'QFP-03',value:'Referência pessoal sintética A'});
 await call('memory_save',{...save,operationId:uuid(),itemId:otherId,questionKey:'QFP-04',value:'Referência pessoal sintética B'});
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 const f=await courseFixture(owner,true,{profileId,preparationId,contextIds:[itemId]});
 await call('memory_save',{...save,operationId:uuid(),itemId:otherId,questionKey:'QFP-04',value:'B mudou sem vínculo',expectedRevision:1});
 await f.publish();assert.equal((await call('course_get',{courseId:f.courseId})).package.contextManifest[0].id,itemId);
 const next=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,changeKind:'new_edition',contextIds:[itemId],nextStep:'Nova edição própria.'})).result;
 await call('memory_save',{...save,operationId:uuid(),itemId,questionKey:'QFP-03',value:null,state:'deleted',expectedRevision:1,expectedEpoch:1});
 await assert.rejects(call('course_get',{courseId:f.courseId,publicationRevision:1}),(e:any)=>e.code==='CONTEXT_REVOKED');
 await assert.rejects(call('course_production_complete',{operationId:uuid(),draftId:next.draftId,expectedRevision:1}));
 const rows=(await ctx.admin.query('select package,prompts,withdrawn from um.course_publications where course_id=$1',[f.courseId])).rows;
 assert.ok(rows.every(r=>r.withdrawn&&JSON.stringify(r.package)==='{"withdrawn":true}'&&JSON.stringify(r.prompts)==='{}'));
 assert.equal((await ctx.admin.query('select count(*)::int n from um.course_items i join um.course_drafts d on d.id=i.draft_id where d.course_id=$1',[f.courseId])).rows[0].n,0);
});

test('resposta de diagnóstico só sai por seleção; revogar referência retira perguntas e derivados',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Diagnóstico sintético',privateField:'Não exportar automaticamente'}})).result.profileId;
 assert.deepEqual((await call('profile_get',{profileId},'mcp')).fields,{});
 await assert.rejects(call('profile_export',{profileId},'mcp'),(e:any)=>e.code==='FORBIDDEN');
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Preparação sintética',objective:{purpose:'personal_integration',goal:'Relacionar referências conhecidas.'},nextStep:'Preparar uma pergunta pertinente.'})).result.preparationId,itemId=uuid(),questionnaireId=uuid();
 const reference={profileId,itemId,expectedEpoch:0,expectedRevision:0,questionKey:'QFP-03',kind:'repertoire',state:'answered',value:'Ponte sintética para a pergunta'};
 await call('memory_save',{...reference,operationId:uuid()});
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 await call('questionnaire_save',{operationId:uuid(),questionnaireId,profileId,courseId:null,preparationId,contextIds:[itemId],expectedRevision:0,questions:[{id:'q',type:'text',prompt:'O que lembra da ponte sintética?',required:false}],purposeByQuestion:{q:'Distinguir reconhecimento de lembrança.'},planningReference:'Prova técnica de derivação, sem resposta humana.'},'mcp');
 await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1},'mcp');
 await call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,expectedEpoch:0,origin:'account_app',answers:{q:'Resposta da fixture sintética'}});
 const diagnostic=(await call('memory_list',{profileId})).items.find((i:any)=>i.kind==='diagnostic');assert.ok(diagnostic);
 assert.equal((await call('questionnaire_get',{questionnaireId},'mcp')).submission,null);
 assert.equal((await call('preparation_context',{preparationId},'mcp')).items.length,1,'diagnóstico não recebe autorização automática');
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:2,authorAllowed:true,items:[{itemId,revision:1},{itemId:diagnostic.id,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 assert.equal((await call('preparation_context',{preparationId},'mcp')).items.length,2);
 await call('memory_save',{...reference,operationId:uuid(),state:'deleted',value:null,expectedRevision:1});
 assert.equal((await call('questionnaire_get',{questionnaireId})).withdrawn,true);
 assert.equal((await call('memory_list',{profileId})).items.find((i:any)=>i.id===diagnostic.id).semantic_state,'deleted');
 assert.deepEqual((await call('preparation_context',{preparationId},'mcp')).items,[]);
});
test('não respostas não recebem valor; radio e checkbox mantêm o significado',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Outro perfil sintético'}})).result.profileId;
 const base={operationId:uuid(),profileId,itemId:uuid(),expectedRevision:0,expectedEpoch:0,questionKey:'QFP-00',kind:'repertoire',state:'answered',value:['cozinha','musica']};
 await call('memory_save',base);assert.deepEqual((await call('memory_list',{profileId})).items[0].value,['cozinha','musica']);
 await assert.rejects(call('memory_save',{...base,operationId:uuid(),itemId:uuid(),questionKey:'QFP-03',state:'refused',value:'valor inventado'}),/não resposta/);
 await call('memory_save',{...base,operationId:uuid(),itemId:uuid(),questionKey:'QFP-03',state:'dont_remember',value:null});
 await assert.rejects(call('memory_save',{...base,operationId:uuid(),itemId:uuid(),questionKey:'QFP-14',value:['apenas_nome','consigo_explicar']}),/referência e um único/);
 await assert.rejects(call('memory_save',{...base,operationId:uuid(),itemId:uuid(),questionKey:'QFP-15',value:[]}),/não é resposta exportável/);
});

test('familiaridade conserva declarações independentes e perde validade quando a referência muda',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Familiaridades sintéticas'}})).result.profileId;
 const references=[uuid(),uuid()],familiarities=[uuid(),uuid()];
 for(let i=0;i<2;i++){
  await call('memory_save',{operationId:uuid(),profileId,itemId:references[i],expectedRevision:0,expectedEpoch:0,questionKey:i?'QFP-04':'QFP-03',kind:'repertoire',state:'answered',value:i?'Filme sintético conhecido só pelo título':'História sintética que consigo contar'});
  await call('memory_save',{operationId:uuid(),profileId,itemId:familiarities[i],expectedRevision:0,expectedEpoch:0,questionKey:'QFP-14:'+references[i],kind:'repertoire',state:'answered',value:{referenceId:references[i],level:i?'apenas_nome':'consigo_explicar'}});
 }
 const before=(await call('memory_list',{profileId})).items;
 assert.equal(before.find((i:any)=>i.id===familiarities[0]).value.level,'consigo_explicar');assert.equal(before.find((i:any)=>i.id===familiarities[1]).value.level,'apenas_nome');
 await call('memory_save',{operationId:uuid(),profileId,itemId:references[0],expectedRevision:1,expectedEpoch:0,questionKey:'QFP-03',kind:'repertoire',state:'deleted',value:null});
 const after=(await call('memory_list',{profileId})).items;
 assert.equal(after.find((i:any)=>i.id===familiarities[0]).semantic_state,'deleted');assert.equal(after.find((i:any)=>i.id===familiarities[0]).value,null);
 assert.equal(after.find((i:any)=>i.id===familiarities[1]).value.level,'apenas_nome');
 await assert.rejects(call('memory_save',{operationId:uuid(),profileId,itemId:uuid(),expectedRevision:0,expectedEpoch:(await call('memory_epoch_get',{profileId})).epoch,questionKey:'QFP-14:'+references[0],kind:'repertoire',state:'answered',value:{referenceId:references[1],level:'apenas_nome'}}));
});

test('interesses na mesma lista mantêm familiaridades próprias e uma edição da lista invalida as relações anteriores',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Lista sintética'}})).result.profileId;
 const itemId=uuid(),base={profileId,expectedEpoch:0,expectedRevision:0,kind:'repertoire',state:'answered'};
 const values=[{name:'História fictícia A',description:'Consigo contar o enredo'},{name:'Obra fictícia B',description:'Conheço só o título'}];
 await call('memory_save',{...base,operationId:uuid(),itemId,questionKey:'QFP-11',value:values});
 await assert.rejects(call('memory_save',{...base,operationId:uuid(),itemId:uuid(),questionKey:'QFP-14:'+itemId,value:{referenceId:itemId,level:'consigo_explicar'}}),/separadamente/);
 const children=[uuid(),uuid()];
 for(let i=0;i<2;i++)await call('memory_save',{...base,operationId:uuid(),itemId:children[i],questionKey:`QFP-14:${itemId}:${i}`,value:{referenceId:itemId,referenceIndex:i,level:i?'apenas_nome':'consigo_explicar'}});
 const before=(await call('memory_list',{profileId})).items;
 assert.deepEqual(children.map(id=>before.find((m:any)=>m.id===id).value.level),['consigo_explicar','apenas_nome']);
 await assert.rejects(call('memory_save',{...base,operationId:uuid(),itemId:uuid(),questionKey:`QFP-14:${itemId}:2`,value:{referenceId:itemId,referenceIndex:2,level:'apenas_nome'}}),/separadamente/);
 await call('memory_save',{...base,operationId:uuid(),itemId,expectedRevision:1,questionKey:'QFP-11',value:[...values].reverse()});
 const after=(await call('memory_list',{profileId})).items;
 assert.ok(children.every(id=>after.find((m:any)=>m.id===id).semantic_state==='deleted'));
});

test('recuperação de campo anterior preserva procedência, não autoriza MCP e não ressuscita exclusão',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil de migração sintético',experiencia:'Uma observação sintética do administrador'},fieldEvidence:{experiencia:{kind:'context',origin:'administrator_report'}}})).result.profileId;
 const before=await call('memory_list',{profileId}),item=before.items.find((i:any)=>i.question_key==='profile_field:experiencia');assert.ok(item);assert.equal(item.provenance.origin,'administrator_report');assert.equal(item.provenance.meaning,'recorded_not_mastery');
 assert.equal((await call('memory_list',{profileId})).items.find((i:any)=>i.id===item.id).revision,1,'recuperar de novo não inventa nova resposta');
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Teste de contexto anterior',objective:{purpose:'personal_integration',goal:'Usar somente o autorizado.'},nextStep:'Aguardar seleção.'})).result.preparationId;
 assert.deepEqual((await call('preparation_context',{preparationId},'mcp')).items,[]);
 await call('memory_save',{operationId:uuid(),profileId,itemId:item.id,expectedRevision:1,expectedEpoch:before.epoch,questionKey:item.question_key,kind:item.kind,state:'deleted',value:null});
 assert.equal((await call('profile_get',{profileId})).fields.experiencia,undefined);
 assert.equal((await call('memory_list',{profileId})).items.find((i:any)=>i.id===item.id).semantic_state,'deleted');
 await assert.rejects(call('reader_records',{projectId:uuid(),profileId,kind:'note'},'mcp'),(e:any)=>e.code==='FORBIDDEN');
});

test('editar campo recuperado invalida só seus derivados e não conserva autorização da revisão anterior',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Edição sintética',repertoire:'Livros sintéticos',empty:' '}})).result.profileId;
 const before=await call('memory_list',{profileId}),item=before.items.find((i:any)=>i.question_key==='profile_field:repertoire');
 assert.equal(before.items.find((i:any)=>i.question_key==='profile_field:empty').semantic_state,'draft');
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Atualização de origem sintética',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Verificar origem.'})).result.preparationId;
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId:item.id,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 const f=await courseFixture(owner,true,{profileId,preparationId,contextIds:[item.id]});await f.publish();
 const profile=await call('profile_get',{profileId});
 await call('profile_update',{operationId:uuid(),profileId,expectedRevision:profile.revision,fields:{repertoire:'Música sintética'}});
 const after=await call('memory_list',{profileId}),changed=after.items.find((i:any)=>i.id===item.id);
 assert.equal(changed.value,'Música sintética');assert.equal(changed.revision,2);assert.equal(changed.provenance.origin,'holder_declaration');assert.ok(after.epoch>before.epoch);
 assert.deepEqual((await call('preparation_context',{preparationId},'mcp')).items,[]);
 await assert.rejects(call('course_get',{courseId:f.courseId}),(e:any)=>e.code==='CONTEXT_REVOKED');
 await call('profile_edit',{operationId:uuid(),profileId,expectedRevision:profile.revision+1,removeFields:['repertoire']});
 assert.equal((await call('memory_list',{profileId})).items.find((i:any)=>i.id===item.id).semantic_state,'deleted');
 await transaction({...owner,channel:'app'},async db=>{await assert.rejects(db.query('select um.withdraw_memory_derivatives_internal($1)',[item.id]),/permission denied/);});
});
