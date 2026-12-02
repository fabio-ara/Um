import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {sourceView} from '../src/sources.ts';
import {courseScreenSchema,type CoursePlan} from '../src/course-contracts.ts';

const ctx=await localContext();after(ctx.close);
type Call=(task:any,args:any,channel?:'app'|'mcp',actor?:any)=>Promise<any>;

type ScreenInput={title:string;text:string;activity?:{prompt:string;options:{id:string;text:string;feedback:string}[];correctOptionId:string}};
type PersonalOptions={profileId:string;preparationId:string;contextIds:string[];title:string;discipline:string;goal:string;sourceTexts:string[];screens:ScreenInput[]};

async function personalCourse(owner:any,options:PersonalOptions){
 const call:Call=(task,args,channel='app',actor=owner)=>execute(task,args,actor,channel) as Promise<any>;
 const sourceId=(await call('source_import',{operationId:uuid(),format:'structured',blocks:options.sourceTexts.map(text=>({kind:'paragraph',text})),metadata:{title:`Fonte sintética de ${options.title}`,language:'pt',nature:'original',extent:'fragment',authors:[],rights:{status:'permission',statement:'Fonte criada exclusivamente para a fixture local.',evidence:'Autoria curada pelo teste.',offlineAllowed:true},provenance:'Fixture sintética de continuidade; nenhum dado real.'}})).result.sourceId;
 const source=await sourceView(owner,sourceId);assert.equal(source.blocks.length,options.sourceTexts.length);
 const anchor=(index:number,exact:string)=>({sourceId,sourceRevision:1,elementId:source.blocks[index].id,start:0,end:exact.length,exact,prefix:'',suffix:''});
 const firstWord=(value:string)=>value.trim().split(/\s+/)[0];
 const topicId=uuid(),knowledgeId=uuid();
 const screens=courseScreenSchema.array().parse(options.screens.map((spec,index)=>({
  id:uuid(),topicId,title:spec.title,blocks:[{type:'text',text:spec.text}],knowledgeIds:[knowledgeId],references:[anchor(index,firstWord(source.blocks[index].text))],
  ...(spec.activity?{activity:{id:uuid(),revision:1,knowledgeId,kind:'recall',prompt:spec.activity.prompt,options:spec.activity.options,correctOptionId:spec.activity.correctOptionId}}:{}),
 })));
 const plan:CoursePlan={topics:[{id:topicId,title:options.title,screenIds:screens.map(screen=>screen.id)}],requirements:[{id:uuid(),description:options.goal,screenIds:screens.map(screen=>screen.id)}],prerequisites:[]};
 const courseId=(await call('course_create',{operationId:uuid(),profileId:options.profileId,preparationId:options.preparationId,title:options.title,metadata:{purpose:'personal_integration',discipline:options.discipline,goal:options.goal,sourceIds:[sourceId]}})).result.courseId;
 const draft=(await call('course_draft_create',{operationId:uuid(),courseId,expectedPublishedRevision:0,contextIds:options.contextIds,nextStep:'Autoria curada pela fixture; conferir cobertura antes de publicar.'})).result;
 await call('course_draft_save',{operationId:uuid(),draftId:draft.draftId,expectedRevision:1,plan,screens,nextStep:'Conteúdo autoral sintético salvo para releitura.'});
 async function reportFor(draftId:string,expectedRevision:number,activePlan=plan){
  const loaded=await call('course_items',{draftId,expectedRevision,limit:50});
  return {dimensions:Object.fromEntries(['curricular','conceptual','pedagogical','editorial','activities','representation','sources_privacy'].map(key=>[key,'Parecer sintético da fixture; não certifica qualidade pedagógica nem revisão humana.'])),screens:loaded.items.map((row:any)=>({screenId:row.id,hash:row.hash,assessment:`Leitura sintética de ${row.body.title}.`,evidence:row.body.blocks[0]?.text??row.body.title})),requirements:activePlan.requirements.map(requirement=>({requirementId:requirement.id,screens:requirement.screenIds.map(screenId=>({screenId,relationship:'Cobertura estrutural preservada pela fixture.',evidence:'Conteúdo autoral sintético.'}))})),sources:[{sourceId,revision:1,evidence:'Fonte independente sintética usada como referência do curso.'}],findings:[],globalConsistency:'Percursos sintéticos de integração pessoal; autoria curada pelo teste, sem runtime de IA.'};
 }
 async function publish(draftId:string,expectedRevision:number,activePlan=plan){
  await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision});
  await call('course_review_read',{operationId:uuid(),draftId,expectedRevision,limit:50});
  await call('course_inspect',{operationId:uuid(),draftId,expectedRevision,report:await reportFor(draftId,expectedRevision,activePlan)});
  return call('course_publish',{operationId:uuid(),draftId,expectedRevision});
 }
 return {call,sourceId,source,topicId,knowledgeId,courseId,draftId:draft.draftId,screens,plan,reportFor,publish};
}

test('F07: diagnóstico finito no app altera exemplo, plano e justificativa sem reduzir cobertura',async()=>{
 const owner=await ctx.account(),call:Call=(task,args,channel='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil sintético de ética'}})).result.profileId;
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Relações entre dever e ação',objective:{purpose:'personal_integration',goal:'Relacionar Kant e o Bhagavad Gita sem tratar as tradições como idênticas.'},nextStep:'Preparar curso pessoal.'})).result.preparationId;
 const memoryId=uuid();
 await call('memory_save',{operationId:uuid(),profileId,itemId:memoryId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-06',kind:'repertoire',state:'answered',value:'Estudo acadêmico de Kant e do Bhagavad Gita.'});
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId:memoryId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 const f=await personalCourse(owner,{profileId,preparationId,contextIds:[memoryId],title:'Kant e Gita em diálogo',discipline:'Filosofia',goal:'Relacionar Kant e o Bhagavad Gita sem tratar as tradições como idênticas.',sourceTexts:['Kant pergunta se uma máxima pode ser universalizada.','O Bhagavad Gita trata da ação sem apego ao resultado.','A comparação exige preservar semelhanças e diferenças entre as duas perguntas.'],screens:[{title:'Ética do dever',text:'Kant parte de uma máxima que possa valer universalmente.'},{title:'Ação desinteressada',text:'No Gita, a ação é examinada sem apego ao fruto.'}]});
 await f.publish(f.draftId,2);
 const baseline=(await call('course_get',{courseId:f.courseId})).package;
 assert.equal(baseline.revision,1);assert.equal(baseline.metadata.purpose,'personal_integration');assert.equal(baseline.metadata.contest,'');
 const questionnaireId=uuid(),relationAnswer='Entendo que as duas perguntas tratam de como agir, mas não são a mesma doutrina.';
 const questions=[{id:'support',type:'single_choice',prompt:'Qual apoio ajuda mais neste percurso?',required:true,options:[{id:'example',label:'Exemplo concreto'},{id:'definition',label:'Definição geral'}]},{id:'relation',type:'text',prompt:'Qual relação entre as duas referências você já consegue explicar?',required:false}];
 await call('questionnaire_save',{operationId:uuid(),questionnaireId,profileId,courseId:f.courseId,preparationId,contextIds:[],expectedRevision:0,questions,purposeByQuestion:{support:'Escolher exemplo ou definição sem inferir domínio.',relation:'Identificar a relação já declarada e limitar a intervenção autoral.'},planningReference:'Diagnóstico curto e finito no mesmo curso pessoal.',maxQuestions:2},'mcp');
 await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1},'mcp');
 await assert.rejects(call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,expectedEpoch:Number((await call('memory_epoch_get',{profileId})).epoch),answers:{support:'example',relation:relationAnswer},origin:'account_app'},'mcp'),(error:any)=>error.code==='FORBIDDEN');
 const submitted=await call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,expectedEpoch:Number((await call('memory_epoch_get',{profileId})).epoch),answers:{support:'example',relation:relationAnswer},origin:'account_app'});
 const form=await call('questionnaire_get',{questionnaireId}),answer=(await call('questionnaire_answers',{profileId,questionnaireId})).items.find((item:any)=>item.id===submitted.result.submissionId);
 assert.equal(form.definition.questions.length,2);assert.equal(form.definition.maxQuestions,2);assert.equal(Object.keys(form.definition.purposeByQuestion).length,2);
 assert.ok(answer);assert.equal(answer.origin,'account_app');assert.deepEqual(answer.answers,{support:'example',relation:relationAnswer});
 const diagnostics=(await call('memory_list',{profileId,limit:50})).items.filter((item:any)=>item.provenance?.questionnaireId===questionnaireId);
 assert.equal(diagnostics.length,2);assert.ok(diagnostics.every((item:any)=>item.provenance.origin==='holder_app'&&item.provenance.meaning==='response_not_mastery'));
 const justification=`Resposta real do app: apoio="example"; relação="${relationAnswer}". Acrescentar exemplo concreto, preservar todos os requisitos e registrar autoria curada pela fixture, sem runtime de IA.`;
 const next=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,changeKind:'conceptual',changeReason:justification,contextIds:[memoryId],nextStep:'Aplicar a resposta ao exemplo e preservar cobertura.'})).result;
 const draft=await call('course_draft_get',{draftId:next.draftId});assert.equal(draft.draft.change_reason,justification);
 const nextPlan:CoursePlan={...baseline.plan,prerequisites:[...(baseline.plan.prerequisites??[]),{description:`Apoio escolhido: exemplo concreto. Relação declarada: ${relationAnswer}`,evidence:`questionnaire:${questionnaireId}; resposta origin account_app`}]};
 const nextScreens=structuredClone(baseline.screens),nextUsed=nextScreens.find((screen:any)=>screen.id===f.screens[0].id)!;nextUsed.blocks.push({type:'callout',title:'Exemplo concreto para comparar',text:'Ao avaliar uma promessa, pergunte se a máxima pode ser universalizada; no Gita, examine a ação sem apego ao resultado. O exemplo precisa manter a diferença entre as tradições.'});
 await call('course_draft_save',{operationId:uuid(),draftId:next.draftId,expectedRevision:1,plan:nextPlan,screens:nextScreens,nextStep:'Conteúdo revisado a partir da resposta exata; cobertura preservada.'});
 await f.publish(next.draftId,2,nextPlan);
 const revised=(await call('course_get',{courseId:f.courseId})).package;
 assert.equal(revised.revision,2);assert.equal(revised.courseId,baseline.courseId);assert.equal(revised.metadata.purpose,'personal_integration');assert.equal(revised.metadata.contest,'');
 assert.deepEqual(revised.plan.requirements,baseline.plan.requirements,'cobertura prometida permanece idêntica');
 assert.deepEqual(revised.plan.requirements.flatMap((requirement:any)=>requirement.screenIds),baseline.plan.requirements.flatMap((requirement:any)=>requirement.screenIds));
 assert.ok(JSON.stringify(revised.plan.prerequisites).includes(relationAnswer));
 assert.equal(JSON.stringify(baseline.screens).includes('Exemplo concreto para comparar'),false);assert.equal(JSON.stringify(revised.screens).includes('Exemplo concreto para comparar'),true);
 assert.deepEqual(revised.screens.find((screen:any)=>screen.id===f.screens[1].id),baseline.screens.find((screen:any)=>screen.id===f.screens[1].id),'a segunda tela e a cobertura independente permanecem');
});

test('F09/F14: referência não usada é inerte; a usada retira derivados e exige revisão sanitizada',async()=>{
 const owner=await ctx.account(),call:Call=(task,args,channel='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil sintético de continuidade'}})).result.profileId;
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Continuidade seletiva',objective:{purpose:'personal_integration',goal:'Relacionar uma referência própria de Informática à leitura de registros sem perder o percurso.'},nextStep:'Preparar integração pessoal publicada.'})).result.preparationId;
 const usedId=uuid(),unusedId=uuid(),oldUsedMarker='MARCADOR-REFERENCIA-USADA-ANTIGA',newUsedMarker='MARCADOR-REFERENCIA-USADA-NOVA';
 await call('memory_save',{operationId:uuid(),profileId,itemId:usedId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-06',kind:'repertoire',state:'answered',value:`Tabelas organizam registros. ${oldUsedMarker}`});
 await call('memory_save',{operationId:uuid(),profileId,itemId:unusedId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-03',kind:'repertoire',state:'answered',value:'Leitura literária sintética sem vínculo com Informática.'});
 await call('memory_save',{operationId:uuid(),profileId,itemId:uuid(),expectedRevision:0,expectedEpoch:0,questionKey:'QFP-01',kind:'repertoire',state:'answered',value:'Receita sintética de cozinha.'});
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId:usedId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 const f=await personalCourse(owner,{profileId,preparationId,contextIds:[usedId],title:'Tabelas e leitura de registros',discipline:'Informática',goal:'Relacionar uma referência própria de Informática à leitura de registros sem perder o percurso.',sourceTexts:[`Tabelas organizam registros em linhas e colunas. ${oldUsedMarker}`,'BLOCO-INDEPENDENTE explica que uma consulta seleciona colunas sem alterar os registros armazenados.'],screens:[{title:'Tabelas',text:`Conteúdo derivado da referência usada. ${oldUsedMarker}`},{title:'Consulta independente',text:'Uma consulta escolhe colunas e preserva os registros armazenados.',activity:{prompt:'Qual escolha de colunas não altera os registros armazenados?',options:[{id:'select',text:'SELECT de colunas',feedback:'A seleção de leitura devolve colunas sem reescrever as linhas.'},{id:'delete',text:'DELETE de linhas',feedback:'DELETE altera os registros e não é uma leitura.'}],correctOptionId:'select'}}]});
 await f.publish(f.draftId,2);
 const baseline=(await call('course_get',{courseId:f.courseId})).package;
 assert.deepEqual(baseline.contextManifest,[{id:usedId,revision:1}]);
 await call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'visited',screenId:f.screens[0].id}});
 await call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'attempt',screenId:f.screens[1].id,activityId:f.screens[1].activity!.id,optionId:'select',review:false}});
 const progressBefore=(await call('course_study_get',{courseId:f.courseId,editionId:baseline.editionId})).data;
 assert.ok(Object.keys(progressBefore.visited).length>=1);assert.ok(Object.keys(progressBefore.responses).length>=1);
 const pending=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,changeKind:'new_edition',editionTitle:'Atualização seletiva',contextIds:[usedId],nextStep:'Editar somente referências pertinentes.'})).result;
 const draftBefore=await call('course_draft_get',{draftId:pending.draftId}),itemsBefore=await call('course_items',{draftId:pending.draftId,expectedRevision:draftBefore.draft.revision,limit:50});
 const packageBefore=JSON.stringify((await call('course_get',{courseId:f.courseId})).package);
 await call('memory_save',{operationId:uuid(),profileId,itemId:unusedId,expectedRevision:1,expectedEpoch:Number((await call('memory_epoch_get',{profileId})).epoch),questionKey:'QFP-03',kind:'repertoire',state:'answered',value:'Leitura literária sintética revisada, ainda fora do contexto de Informática.'});
 assert.equal(JSON.stringify((await call('course_get',{courseId:f.courseId})).package),packageBefore,'referência não usada não invalida o pacote');
 assert.deepEqual((await call('course_study_get',{courseId:f.courseId,editionId:baseline.editionId})).data,progressBefore,'progresso permanece');
 const draftAfterUnused=await call('course_draft_get',{draftId:pending.draftId}),itemsAfterUnused=await call('course_items',{draftId:pending.draftId,expectedRevision:draftBefore.draft.revision,limit:50});
 assert.equal(draftAfterUnused.draft.revision,draftBefore.draft.revision);assert.equal(draftAfterUnused.draft.status,'writing');assert.deepEqual(draftAfterUnused.draft.plan,draftBefore.draft.plan);
 assert.deepEqual(itemsAfterUnused.items.map((item:any)=>[item.id,item.hash]),itemsBefore.items.map((item:any)=>[item.id,item.hash]),'draft não é invalidado pela referência não usada');
 const epochBeforeUsed=Number((await call('memory_epoch_get',{profileId})).epoch);
 await call('memory_save',{operationId:uuid(),profileId,itemId:usedId,expectedRevision:1,expectedEpoch:epochBeforeUsed,questionKey:'QFP-06',kind:'repertoire',state:'answered',value:`Tabelas relacionam registros por colunas. ${newUsedMarker}`});
 await assert.rejects(call('course_get',{courseId:f.courseId,publicationRevision:1}),(error:any)=>error.code==='CONTEXT_REVOKED');
 const publicationExport=(await call('profile_export_page',{profileId,section:'coursePublications',limit:100})).items;
 assert.equal(publicationExport.find((item:any)=>item.revision===1).package,null);
 const attemptExport=(await call('profile_export_page',{profileId,section:'courseAttempts',limit:100})).items[0];assert.deepEqual(attemptExport.snapshot,{},'snapshot do consumo retirado é sanitizado');
 const abandoned=await call('course_draft_get',{draftId:pending.draftId});assert.equal(abandoned.draft.status,'abandoned');
 assert.equal((await call('course_items',{draftId:pending.draftId,expectedRevision:abandoned.draft.revision,limit:50})).items.length,0,'a estrutura retira o draft inteiro, não apenas o bloco dependente');
 const progressAfterWithdrawal=(await call('course_study_get',{courseId:f.courseId,editionId:baseline.editionId})).data;
 assert.deepEqual(progressAfterWithdrawal.visited,progressBefore.visited,'percurso visitado continua');assert.deepEqual(progressAfterWithdrawal.positions,progressBefore.positions);
 assert.deepEqual(progressAfterWithdrawal.responses??{}, {},'respostas derivadas são retiradas');assert.deepEqual(progressAfterWithdrawal.bookmarks??{},{});assert.deepEqual(progressAfterWithdrawal.review??{},{});
 assert.equal((await call('source_get',{sourceId:f.sourceId})).blocks[1].text,f.source.blocks[1].text,'bloco de fonte independente permanece');
 assert.equal((await call('memory_list',{profileId,limit:50})).items.find((item:any)=>item.id===unusedId).value,'Leitura literária sintética revisada, ainda fora do contexto de Informática.');
 const preparation=await call('preparation_get',{preparationId});assert.ok(preparation.grants.some((grant:any)=>grant.item_id===usedId&&!grant.active));
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:preparation.preparation.revision,authorAllowed:true,items:[{itemId:usedId,revision:2}],recipient:'chatgpt',understandsDisclosure:true});
 const reauthorized=(await call('preparation_context',{preparationId},'mcp')).items;assert.equal(reauthorized.length,1);assert.equal(reauthorized[0].id,usedId);assert.equal(reauthorized[0].revision,2);
 const sanitizedPlan:CoursePlan={...baseline.plan};
 const sanitizedScreens=structuredClone(baseline.screens),sanitizedUsed=sanitizedScreens.find((screen:any)=>screen.id===f.screens[0].id)!;sanitizedUsed.blocks[0]={type:'text',text:'Conteúdo autoral sanitizado sobre tabelas, sem reutilizar o marcador retirado.'};
 const sanitized=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,editionId:pending.editionId,expectedPublishedRevision:1,changeKind:'conceptual',changeReason:'Referência usada revisada. Nova revisão sanitizada pela fixture; bloco independente preservado.',contextIds:[usedId],nextStep:'Reautorizar a referência atualizada e salvar conteúdo sanitizado.'})).result;
 await call('course_draft_save',{operationId:uuid(),draftId:sanitized.draftId,expectedRevision:1,plan:sanitizedPlan,screens:sanitizedScreens,nextStep:'Revisão sanitizada pronta para releitura.'});
 await f.publish(sanitized.draftId,2,sanitizedPlan);
 const revised=(await call('course_get',{courseId:f.courseId})).package;
 assert.equal(revised.revision,2);assert.equal(revised.editionId,pending.editionId);assert.deepEqual(revised.contextManifest,[{id:usedId,revision:2}]);assert.deepEqual(revised.plan.requirements,baseline.plan.requirements);
 assert.equal(JSON.stringify(revised.screens).includes(oldUsedMarker),false);assert.equal(JSON.stringify(revised.screens).includes(newUsedMarker),false,'a revisão sanitizada não copia o texto atual da referência');assert.match(revised.screens.find((screen:any)=>screen.id===f.screens[0].id)!.blocks[0].text,/sanitizado/);
 assert.deepEqual(revised.screens.find((screen:any)=>screen.id===f.screens[1].id),baseline.screens.find((screen:any)=>screen.id===f.screens[1].id),'bloco independente é preservado na nova revisão curada');
 assert.deepEqual((await call('course_study_get',{courseId:f.courseId,editionId:baseline.editionId})).data,progressAfterWithdrawal,'o percurso restante da edição anterior não é apagado');
});

test('PR20: memória externa em chamada MCP é rejeitada e perfil novo não é repovoado',async()=>{
 const oldAccount=await ctx.account(),fresh=await ctx.account();
 const oldCall:Call=(task,args,channel='app')=>execute(task,args,oldAccount,channel) as Promise<any>,freshCall:Call=(task,args,channel='app')=>execute(task,args,fresh,channel) as Promise<any>;
 const staleProfile=(await oldCall('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil anterior sintético'}})).result.profileId,staleItem=uuid(),foreignMarker='MEMORIA-EXTERNA-CHATGPT-ARAHUB-PR20';
 await oldCall('memory_save',{operationId:uuid(),profileId:staleProfile,itemId:staleItem,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-06',kind:'repertoire',state:'answered',value:foreignMarker});
 const injectedProfile={operationId:uuid(),self:true,fields:{name:'Perfil novo sintético'},chatgptMemory:foreignMarker,arahubHistory:[foreignMarker]};
 await assert.rejects(freshCall('profile_create',injectedProfile,'mcp'),(error:any)=>error.code==='VALIDATION');
 await assert.rejects(freshCall('preparation_create',{operationId:uuid(),profileId:uuid(),title:'Injeção externa',objective:{purpose:'personal_integration',goal:'Importar memória externa sem autorização.'},nextStep:'Não deve persistir.',chatgptMemory:foreignMarker},'mcp'),(error:any)=>error.code==='VALIDATION');
 const newProfile=(await freshCall('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil novo refeito no app'}})).result.profileId;
 const realItem=uuid();
 await freshCall('memory_save',{operationId:uuid(),profileId:newProfile,itemId:realItem,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-06',kind:'repertoire',state:'answered',value:'Resposta real registrada no app depois da nova conta.'});
 const memory=await freshCall('memory_list',{profileId:newProfile,limit:50});
 assert.ok(memory.items.some((item:any)=>item.id===realItem&&item.value==='Resposta real registrada no app depois da nova conta.'));
 assert.equal(JSON.stringify(memory).includes(foreignMarker),false);assert.ok(memory.items.every((item:any)=>item.profile_id===newProfile&&['holder_declaration','holder_app'].includes(item.provenance?.origin)));
 await assert.rejects(freshCall('memory_list',{profileId:newProfile},'mcp'),(error:any)=>error.code==='FORBIDDEN');
 await assert.rejects(freshCall('profile_context',{profileId:newProfile},'mcp'),(error:any)=>error.code==='PURPOSE_REQUIRED');
 const preparationId=(await freshCall('preparation_create',{operationId:uuid(),profileId:newProfile,title:'Nova preparação sintética',objective:{purpose:'personal_integration',goal:'Usar somente respostas reais do Um.'},nextStep:'Autorizar contexto próprio.'})).result.preparationId;
 await assert.rejects(freshCall('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId:staleItem,revision:1}],recipient:'chatgpt',understandsDisclosure:true}),(error:any)=>error.code==='CONSENT');
 assert.deepEqual((await freshCall('preparation_context',{preparationId},'mcp')).items,[]);
 assert.equal(JSON.stringify(await freshCall('profile_get',{profileId:newProfile},'mcp')).includes(foreignMarker),false);
});
