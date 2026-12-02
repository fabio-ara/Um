import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {execute} from '../src/service.ts';
import {contentHash} from '../src/db.ts';
import {discourseActivitySchema,validateDiscourseEvaluation,type DiscourseEvaluation,type DiscourseEvaluationResult} from '../src/discourse-policy.ts';
const ctx=await localContext();after(ctx.close);
test('discursivas: consentimento, PR32 formal/informal e F24 mudança material de rubrica',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Discursiva sintética'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Curso sintético',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Produzir curso.'})).result.preparationId;
 const f=await courseFixture(owner,true,{profileId,preparationId,contextIds:[]});
 const reflection=discourseActivitySchema.parse({id:uuid(),revision:1,kind:'reflection',prompt:'Que relação desta explicação você gostaria de retomar?',knowledgeIds:[f.knowledgeId]});
 const activity=discourseActivitySchema.parse({id:uuid(),revision:1,kind:'evaluation',prompt:'Explique a função de WHERE ao consultar uma tabela.',knowledgeIds:[f.knowledgeId],rubric:[{id:'filter',criterion:'Distinguir filtragem de ordenação.',indicators:['Relaciona WHERE à condição que seleciona linhas.']}]});
 const calibrationRubric=[
  {id:'selection',criterion:'Explica que WHERE seleciona linhas pela condição.',indicators:['Relaciona a cláusula à avaliação de uma condição sobre as linhas.']},
  {id:'contrast',criterion:'Distingue a responsabilidade de WHERE pela filtragem da responsabilidade de ORDER BY pela ordenação.',indicators:['Não atribui a WHERE a função de ordenar o resultado.']},
 ];
 type CalibrationSpec={
  key:string;title:string;body:string;expected:DiscourseEvaluationResult['outcome'];summary:string;criteria:DiscourseEvaluation['criteria'];
 };
 const calibrationSpecs:CalibrationSpec[]=[
  {key:'informal_correct',title:'Calibração informal correta',body:'where deixa só as linhas que passam na condição; não deixa em ordem.',expected:'supported',summary:'A resposta informal explica seleção por condição e afasta ordenação.',criteria:[
   {criterionId:'selection',judgment:'supported',quote:'deixa só as linhas que passam na condição',reason:'Identifica a seleção das linhas que satisfazem a condição.'},
   {criterionId:'contrast',judgment:'supported',quote:'não deixa em ordem',reason:'Separa explicitamente filtragem de ordenação.'},
  ]},
  {key:'formal_correct',title:'Calibração formal correta',body:'WHERE restringe o conjunto às linhas que satisfazem a condição; ORDER BY especifica a ordenação do resultado.',expected:'supported',summary:'A resposta formal atribui a restrição de linhas a WHERE e a ordenação a ORDER BY.',criteria:[
   {criterionId:'selection',judgment:'supported',quote:'WHERE restringe o conjunto às linhas que satisfazem a condição',reason:'Identifica a responsabilidade de WHERE pela seleção das linhas.'},
   {criterionId:'contrast',judgment:'supported',quote:'ORDER BY especifica a ordenação do resultado',reason:'Atribui a ordenação a ORDER BY, sem transferir essa responsabilidade a WHERE.'},
  ]},
  {key:'eloquent_wrong',title:'Calibração eloquente incorreta',body:'A cláusula WHERE ordena as linhas conforme a condição e produz a sequência final do relatório.',expected:'needs_revision',summary:'A formulação é fluente, mas inverte a função de WHERE.',criteria:[
   {criterionId:'selection',judgment:'contradicted',quote:'WHERE ordena as linhas',reason:'Ordenar não seleciona linhas por uma condição.'},
   {criterionId:'contrast',judgment:'contradicted',quote:'produz a sequência final',reason:'Atribui a montagem da sequência a WHERE, confundindo-a com ORDER BY.'},
  ]},
  {key:'partial',title:'Calibração parcial',body:'WHERE filtra as linhas pela condição; nesta resposta não sei explicar a diferença para ordenar.',expected:'insufficient_evidence',summary:'A seleção está presente, mas a distinção exigida ficou apenas declarada como ausente.',criteria:[
   {criterionId:'selection',judgment:'supported',quote:'filtra as linhas pela condição',reason:'Explica corretamente a seleção por condição.'},
   {criterionId:'contrast',judgment:'insufficient_evidence',quote:'não sei explicar a diferença para ordenar',reason:'Reconhece a lacuna sem inventar a distinção ausente.'},
  ]},
  {key:'ambiguous',title:'Calibração ambígua',body:'WHERE ajusta o resultado.',expected:'insufficient_evidence',summary:'A expressão é genérica e não permite identificar seleção nem ordenação.',criteria:[
   {criterionId:'selection',judgment:'insufficient_evidence',quote:'ajusta o resultado',reason:'Não informa que linhas são selecionadas nem por qual condição.'},
   {criterionId:'contrast',judgment:'insufficient_evidence',quote:'ajusta o resultado',reason:'Não distingue filtragem de ordenação.'},
  ]},
  {key:'empty',title:'Calibração vazia',body:'',expected:'insufficient_evidence',summary:'Não há conteúdo observável para julgar os critérios.',criteria:[
   {criterionId:'selection',judgment:'insufficient_evidence',quote:null,reason:'Resposta vazia não fornece evidência.'},
   {criterionId:'contrast',judgment:'insufficient_evidence',quote:null,reason:'Resposta vazia não fornece evidência.'},
  ]},
 ];
 const calibration=calibrationSpecs.map(spec=>{
  const calibrationActivity=discourseActivitySchema.parse({id:uuid(),revision:1,kind:'evaluation',prompt:'Explique a função de WHERE e distinga-a de ORDER BY.',knowledgeIds:[f.knowledgeId],rubric:calibrationRubric});
  const screenId=uuid();
  return {...spec,activity:calibrationActivity,screenId,screen:{...f.screens[1],id:screenId,title:spec.title,blocks:[],activity:undefined,discourse:calibrationActivity}};
 });
 const screens=[{...f.screens[0],discourse:reflection},{...f.screens[1],discourse:activity},...calibration.map(item=>item.screen)];
 const screenIds=screens.map(screen=>screen.id),plan={...f.plan,topics:f.plan.topics.map(topic=>topic.id===f.topicId?{...topic,screenIds}:topic)};
 await call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,plan,screens,nextStep:'Revisar fixture discursiva.'});await f.publish(3);
 const pkg=(await call('course_get',{courseId:f.courseId})).package,settings=await call('discourse_settings_get',{courseId:f.courseId});
 assert.equal(settings.reflection_enabled,false);assert.equal(settings.evaluation_enabled,false);
 const responseId=uuid(),answer={operationId:uuid(),responseId,courseId:f.courseId,publicationRevision:1,screenId:f.recallId,activityId:activity.id,expectedRevision:0,expectedEpoch:0,body:'where deixa só as linhas que passam na condição',state:'submitted'};
 await assert.rejects(call('discourse_save',answer),(e:any)=>e.code==='DISCOURSE_DISABLED');
 await call('discourse_settings_save',{operationId:uuid(),courseId:f.courseId,expectedRevision:0,reflectionEnabled:false,evaluationEnabled:true});
 await call('discourse_save',answer);
 const calibrationIds=new Map<string,string>();
 const submittedCalibration=calibration.filter(item=>item.body.trim().length>0);
 for(const item of submittedCalibration){
  const calibrationResponseId=uuid();calibrationIds.set(item.key,calibrationResponseId);
  await call('discourse_save',{operationId:uuid(),responseId:calibrationResponseId,courseId:f.courseId,publicationRevision:1,screenId:item.screenId,activityId:item.activity.id,expectedRevision:0,expectedEpoch:await epoch(),body:item.body,state:'submitted'});
 }
 const emptyCase=calibration.find(item=>item.key==='empty')!;
 await assert.rejects(call('discourse_save',{operationId:uuid(),responseId:uuid(),courseId:f.courseId,publicationRevision:1,screenId:emptyCase.screenId,activityId:emptyCase.activity.id,expectedRevision:0,expectedEpoch:await epoch(),body:'',state:'submitted'}),(e:any)=>e.code==='RESPONSE_EMPTY');
 assert.equal((await call('discourse_batch',{preparationId},'mcp')).items.length,0,'habilitar atividade não autoriza exportar resposta');
 const prep=(await call('preparation_get',{preparationId})).preparation;
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:prep.revision,authorAllowed:true,discourseAllowed:true,items:[],recipient:'chatgpt',understandsDisclosure:true});
 const batch=await call('discourse_batch',{preparationId},'mcp');assert.equal(batch.items.length,submittedCalibration.length+1);const response=batch.items.find((item:any)=>item.id===responseId);assert.ok(response);assert.equal(response.body,answer.body);
 const evaluation={responseId,responseRevision:1,rubricHash:response.rubric_hash,criteria:[{criterionId:'filter',judgment:'supported',quote:'where deixa só as linhas que passam na condição',reason:'A resposta informal identifica a seleção de linhas pela condição.'}],summary:'O critério desta tarefa está presente.',limits:'Não demonstra domínio geral de SQL nem de toda a disciplina.',evaluatorLabel:'Parecer técnico sintético da fixture; não é revisão humana'};
 await assert.rejects(call('discourse_evaluate',{operationId:uuid(),evaluations:[{...evaluation,criteria:[{...evaluation.criteria[0],quote:'Trecho inventado e ausente'}]}]},'mcp'),(e:any)=>e.code==='EVALUATION_EVIDENCE');
 await assert.rejects(call('discourse_evaluate',{operationId:uuid(),evaluations:[{...evaluation,rubricHash:'0'.repeat(64)}]},'mcp'),(e:any)=>e.code==='CONFLICT');
 await call('discourse_evaluate',{operationId:uuid(),evaluations:[evaluation]},'mcp');
 let saved=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items.find((item:any)=>item.id===responseId);assert.ok(saved);assert.equal(saved.status,'evaluated');assert.equal(saved.evaluations[0].report.outcome,'supported');
 await call('discourse_review',{operationId:uuid(),responseId,expectedRevision:1,reason:'Peço conferir novamente a distinção.'});
 assert.equal((await call('discourse_batch',{preparationId},'mcp')).items.find((item:any)=>item.id===responseId).status,'review_requested');
 await call('discourse_evaluate',{operationId:uuid(),evaluations:[evaluation]},'mcp');saved=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items.find((item:any)=>item.id===responseId);assert.ok(saved);assert.equal(saved.evaluations.length,2,'pareceres anteriores preservados');
 assert.throws(()=>validateDiscourseEvaluation(reflection,'Uma reflexão própria.',evaluation as any),/reflexão/);
 const elegantWrong='A cláusula WHERE é o operador responsável pela ordenação crescente.';
 assert.equal(validateDiscourseEvaluation(activity,elegantWrong,{...evaluation,criteria:[{criterionId:'filter',judgment:'contradicted',quote:elegantWrong,reason:'Ordenação é a função de ORDER BY, não de WHERE.'}]} as any).outcome,'needs_revision','formalidade não muda o julgamento dos critérios');
 const calibrationEvaluations=submittedCalibration.map(item=>{
  const savedItem=batch.items.find((candidate:any)=>candidate.id===calibrationIds.get(item.key));
  assert.ok(savedItem);assert.equal(savedItem.activity.revision,1);assert.deepEqual(savedItem.activity.rubric,calibrationRubric);
  return {responseId:savedItem.id,responseRevision:1,rubricHash:savedItem.rubric_hash,criteria:item.criteria,summary:item.summary,limits:'Parecer sobre uma tarefa sintética de SQL; não mede domínio geral nem identidade da pessoa.',evaluatorLabel:'Parecer sintético curado da fixture; não é revisão humana'};
 });
 await call('discourse_evaluate',{operationId:uuid(),evaluations:calibrationEvaluations},'mcp');
 const calibrationSaved=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items;
 for(const item of submittedCalibration){
  const savedItem=calibrationSaved.find((candidate:any)=>candidate.id===calibrationIds.get(item.key));
  assert.ok(savedItem);assert.equal(savedItem.evaluations.length,1);assert.equal(savedItem.evaluations[0].report.outcome,item.expected);
 }
 const informalSaved=calibrationSaved.find((candidate:any)=>candidate.id===calibrationIds.get('informal_correct')),formalSaved=calibrationSaved.find((candidate:any)=>candidate.id===calibrationIds.get('formal_correct'));
 assert.ok(informalSaved&&formalSaved);assert.notEqual(informalSaved.id,formalSaved.id);assert.deepEqual(informalSaved.activity.rubric,formalSaved.activity.rubric);
 assert.equal(informalSaved.evaluations[0].report.outcome,'supported');assert.equal(formalSaved.evaluations[0].report.outcome,'supported');
 for(const candidate of [informalSaved,formalSaved])assert.deepEqual(candidate.evaluations[0].report.criteria.map((criterion:any)=>[criterion.criterionId,criterion.judgment]),[['selection','supported'],['contrast','supported']]);
 assert.doesNotMatch(JSON.stringify([informalSaved.evaluations,formalSaved.evaluations]),/mbti|personalidade|incapacidade|dialeto/i);
 assert.equal(validateDiscourseEvaluation(emptyCase.activity,'',{responseId:uuid(),responseRevision:1,rubricHash:'0'.repeat(64),criteria:emptyCase.criteria,summary:emptyCase.summary,limits:'Sem texto não há evidência observável.',evaluatorLabel:'Parecer sintético curado da fixture; não é revisão humana'}).outcome,'insufficient_evidence');
 const wrongItem=calibration.find(item=>item.key==='eloquent_wrong')!,wrongId=calibrationIds.get('eloquent_wrong')!;
 await call('discourse_review',{operationId:uuid(),responseId:wrongId,expectedRevision:1,reason:'Revisar a confusão entre filtragem e ordenação.'});
 assert.equal((await call('discourse_batch',{preparationId},'mcp')).items.find((item:any)=>item.id===wrongId).status,'review_requested');
 const wrongOriginal=calibrationEvaluations.find(item=>item.responseId===wrongId)!;
 const wrongV2={...wrongOriginal,summary:'A revisão mantém a contradição: WHERE não ordena; a fluência não altera os critérios.',evaluatorLabel:'Parecer sintético revisto; não é revisão humana'};
 assert.deepEqual(wrongV2.criteria,wrongOriginal.criteria,'a revisão muda apenas o parecer, preservando os critérios já julgados');
 await call('discourse_evaluate',{operationId:uuid(),evaluations:[wrongV2]},'mcp');
 const reviewedWrong=calibrationSaved.find((candidate:any)=>candidate.id===wrongId);
 const revised=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items.find((candidate:any)=>candidate.id===wrongId);
 assert.ok(revised);assert.equal(revised.evaluations.length,2,'parecer original e revisão preservados');assert.equal(revised.evaluations[0].report.outcome,'needs_revision');assert.equal(revised.evaluations[1].report.outcome,'needs_revision');assert.ok(reviewedWrong);

 const oldBeforeChange=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items;
 const oldMainBefore=oldBeforeChange.find((candidate:any)=>candidate.id===responseId),oldWrongBefore=oldBeforeChange.find((candidate:any)=>candidate.id===wrongId);
 assert.ok(oldMainBefore&&oldWrongBefore);const oldMainSnapshot=JSON.stringify(oldMainBefore),oldWrongSnapshot=JSON.stringify(oldWrongBefore);
 const revisedMainRubric=[
  {id:'filter',criterion:'Explica que WHERE seleciona linhas pela condição.',indicators:['Relaciona a cláusula à condição que escolhe linhas.']},
  {id:'ordering',criterion:'Não atribui a WHERE a produção da ordem.',indicators:['Distingue seleção de ordenação quando a resposta menciona as duas operações.']},
 ];
 const revisedCalibrationRubric=[
  {id:'selection',criterion:'Explica que WHERE seleciona linhas pela condição.',indicators:['Identifica a condição aplicada ao conjunto de linhas.']},
  {id:'contrast',criterion:'Distingue a responsabilidade de filtragem de WHERE da responsabilidade de ordenação de ORDER BY, sem depender do registro formal.',indicators:['Aceita explicação informal quando o conceito-alvo e as responsabilidades estão presentes.']},
  {id:'ordering',criterion:'Não atribui a responsabilidade pela ordem a WHERE.',indicators:['Relaciona ordem a ORDER BY ou nega essa função para WHERE quando pertinente.']},
 ];
 const revisedMainActivity=discourseActivitySchema.parse({...activity,revision:2,rubric:revisedMainRubric});
 const revisedCalibration=calibration.map(item=>{
  const revisedActivity=discourseActivitySchema.parse({...item.activity,revision:2,rubric:revisedCalibrationRubric});
  return {...item,activity:revisedActivity,screen:{...item.screen,discourse:revisedActivity}};
 });
 const revisedScreens=[{...screens[0]},{...screens[1],discourse:revisedMainActivity},...revisedCalibration.map(item=>item.screen)];
 const next=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,changeKind:'new_edition',editionTitle:'Rubrica revista',nextStep:'Publicar atividade e rubrica materialmente revistas.'})).result;
 await call('course_draft_save',{operationId:uuid(),draftId:next.draftId,expectedRevision:1,plan,screens:revisedScreens,nextStep:'Reler a rubrica revisada e repetir a calibração.'});
 await f.publish(2,next.draftId);
 const revisedPkg=(await call('course_get',{courseId:f.courseId,editionId:next.editionId})).package;
 assert.equal(revisedPkg.revision,2);assert.equal(revisedPkg.editionId,next.editionId);
 assert.equal(revisedPkg.screens.find((screen:any)=>screen.id===f.recallId).discourse.revision,2);assert.deepEqual(revisedPkg.screens.find((screen:any)=>screen.id===f.recallId).discourse.rubric,revisedMainRubric);
 assert.equal((await call('course_get',{courseId:f.courseId,publicationRevision:1})).package.screens.find((screen:any)=>screen.id===f.recallId).discourse.revision,1);
 assert.notEqual(contentHash(revisedMainActivity),response.rubric_hash,'a revisão material produz outro hash de atividade/rubrica');
 assert.notEqual(contentHash(revisedCalibrationRubric),contentHash(calibrationRubric));
 const oldAfterChange=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items;
 assert.equal(JSON.stringify(oldAfterChange.find((candidate:any)=>candidate.id===responseId)),oldMainSnapshot,'a resposta antiga e seus pareceres preservam o snapshot');
 assert.equal(JSON.stringify(oldAfterChange.find((candidate:any)=>candidate.id===wrongId)),oldWrongSnapshot,'a resposta antiga revisada preserva sua rubrica e histórico');
 const revisedMainCriteria:DiscourseEvaluation['criteria']=[{criterionId:'filter',judgment:'supported',quote:'where deixa só as linhas que passam na condição',reason:'A resposta identifica a seleção de linhas pela condição.'},{criterionId:'ordering',judgment:'supported',quote:'não deixa em ordem',reason:'A resposta nega a produção de ordem por WHERE.'}];
 const wrongOldRubric={responseId,responseRevision:1,rubricHash:contentHash(revisedMainActivity),criteria:revisedMainCriteria,summary:'Parecer sintético curado preparado para a rubrica revisada.',limits:'Este parecer não demonstra domínio geral e não é revisão humana.',evaluatorLabel:'Parecer sintético curado da fixture; não é revisão humana'};
 await assert.rejects(call('discourse_evaluate',{operationId:uuid(),evaluations:[wrongOldRubric]},'mcp'),(e:any)=>e.code==='CONFLICT','resposta antiga rejeita o hash da rubrica nova');
 const revisedCriteria:Record<string,DiscourseEvaluation['criteria']>={
  informal_correct:[{criterionId:'selection',judgment:'supported',quote:'deixa só as linhas que passam na condição',reason:'Identifica a condição que seleciona as linhas.'},{criterionId:'contrast',judgment:'supported',quote:'não deixa em ordem',reason:'Explica o contraste em registro informal.'},{criterionId:'ordering',judgment:'supported',quote:'não deixa em ordem',reason:'Nega a produção de ordem por WHERE.'}],
  formal_correct:[{criterionId:'selection',judgment:'supported',quote:'WHERE restringe o conjunto às linhas que satisfazem a condição',reason:'Identifica a responsabilidade de WHERE pela seleção das linhas.'},{criterionId:'contrast',judgment:'supported',quote:'ORDER BY especifica a ordenação do resultado',reason:'Atribui a ordenação a ORDER BY, sem transferir essa responsabilidade a WHERE.'},{criterionId:'ordering',judgment:'supported',quote:'ORDER BY especifica a ordenação do resultado',reason:'Mantém a ordenação como responsabilidade de ORDER BY.'}],
  eloquent_wrong:[{criterionId:'selection',judgment:'contradicted',quote:'WHERE ordena as linhas',reason:'Ordenar não seleciona linhas pela condição.'},{criterionId:'contrast',judgment:'contradicted',quote:'produz a sequência final',reason:'Confunde filtragem com ordenação.'},{criterionId:'ordering',judgment:'contradicted',quote:'produz a sequência final',reason:'Atribui a produção da ordem a WHERE.'}],
  partial:[{criterionId:'selection',judgment:'supported',quote:'filtra as linhas pela condição',reason:'Identifica a seleção por condição.'},{criterionId:'contrast',judgment:'insufficient_evidence',quote:'não sei explicar a diferença para ordenar',reason:'Reconhece a lacuna sem inventar a distinção.'},{criterionId:'ordering',judgment:'insufficient_evidence',quote:'não sei explicar a diferença para ordenar',reason:'Não há evidência sobre a função de ordenar.'}],
  ambiguous:[{criterionId:'selection',judgment:'insufficient_evidence',quote:'ajusta o resultado',reason:'Não informa a condição nem as linhas selecionadas.'},{criterionId:'contrast',judgment:'insufficient_evidence',quote:'ajusta o resultado',reason:'Não distingue filtragem de ordenação.'},{criterionId:'ordering',judgment:'insufficient_evidence',quote:'ajusta o resultado',reason:'Não há evidência sobre ordem.'}],
 };
 const revisedMainResponseId=uuid();
 await call('discourse_save',{operationId:uuid(),responseId:revisedMainResponseId,courseId:f.courseId,publicationRevision:2,screenId:f.recallId,activityId:revisedMainActivity.id,expectedRevision:0,expectedEpoch:await epoch(),body:'where deixa só as linhas que passam na condição; não deixa em ordem.',state:'submitted'});
 const revisedCalibrationIds=new Map<string,string>();
 for(const item of submittedCalibration){
  const revisedResponseId=uuid();revisedCalibrationIds.set(item.key,revisedResponseId);
  await call('discourse_save',{operationId:uuid(),responseId:revisedResponseId,courseId:f.courseId,publicationRevision:2,screenId:item.screenId,activityId:item.activity.id,expectedRevision:0,expectedEpoch:await epoch(),body:item.body,state:'submitted'});
 }
 const revisedBatch=await call('discourse_batch',{preparationId},'mcp'),revisedMain=revisedBatch.items.find((item:any)=>item.id===revisedMainResponseId);
 assert.ok(revisedMain);assert.equal(revisedMain.activity.revision,2);assert.deepEqual(revisedMain.activity.rubric,revisedMainRubric);assert.equal(revisedMain.rubric_hash,contentHash(revisedMainActivity));
 await assert.rejects(call('discourse_evaluate',{operationId:uuid(),evaluations:[{...wrongOldRubric,responseId:revisedMainResponseId,responseRevision:revisedMain.revision,rubricHash:response.rubric_hash}]},'mcp'),(e:any)=>e.code==='CONFLICT','resposta revista rejeita o hash da rubrica antiga');
 await call('discourse_evaluate',{operationId:uuid(),evaluations:[{...wrongOldRubric,responseId:revisedMainResponseId,responseRevision:revisedMain.revision,rubricHash:revisedMain.rubric_hash,criteria:revisedMainCriteria}]},'mcp');
 const revisedCalibrationEvaluations=submittedCalibration.map(item=>{
  const savedItem=revisedBatch.items.find((candidate:any)=>candidate.id===revisedCalibrationIds.get(item.key));
  assert.ok(savedItem);assert.equal(savedItem.activity.revision,2);assert.deepEqual(savedItem.activity.rubric,revisedCalibrationRubric);
  return {responseId:savedItem.id,responseRevision:savedItem.revision,rubricHash:savedItem.rubric_hash,criteria:revisedCriteria[item.key],summary:item.summary,limits:'Parecer sobre uma tarefa sintética de SQL; não mede domínio geral nem identidade da pessoa.',evaluatorLabel:'Parecer sintético curado da rubrica revisada; não é revisão humana'};
 });
 await call('discourse_evaluate',{operationId:uuid(),evaluations:revisedCalibrationEvaluations},'mcp');
 const revisedSaved=(await call('discourse_responses',{courseId:f.courseId,editionId:next.editionId})).items;
 const revisedMainSaved=revisedSaved.find((candidate:any)=>candidate.id===revisedMainResponseId);
 assert.ok(revisedMainSaved);assert.equal(revisedMainSaved.activity.revision,2);assert.deepEqual(revisedMainSaved.activity.rubric,revisedMainRubric);assert.equal(revisedMainSaved.evaluations[0].report.outcome,'supported');
 for(const item of submittedCalibration){
  const savedItem=revisedSaved.find((candidate:any)=>candidate.id===revisedCalibrationIds.get(item.key));
  assert.ok(savedItem);assert.equal(savedItem.activity.revision,2);assert.deepEqual(savedItem.activity.rubric,revisedCalibrationRubric);assert.equal(savedItem.rubric_hash,contentHash(savedItem.activity));assert.equal(savedItem.evaluations[0].report.outcome,item.expected);
 }
 const revisedInformal=revisedSaved.find((candidate:any)=>candidate.id===revisedCalibrationIds.get('informal_correct')),revisedFormal=revisedSaved.find((candidate:any)=>candidate.id===revisedCalibrationIds.get('formal_correct'));
 assert.ok(revisedInformal&&revisedFormal);assert.equal(revisedInformal.evaluations[0].report.outcome,'supported');assert.equal(revisedFormal.evaluations[0].report.outcome,'supported');
 for(const candidate of [revisedInformal,revisedFormal])assert.deepEqual(candidate.evaluations[0].report.criteria.map((criterion:any)=>[criterion.criterionId,criterion.judgment]),[['selection','supported'],['contrast','supported'],['ordering','supported']]);
 assert.doesNotMatch(JSON.stringify([revisedInformal.evaluations,revisedFormal.evaluations]),/mbti|personalidade|incapacidade|dialeto/i);
 assert.equal(revisedSaved.find((candidate:any)=>candidate.id===revisedCalibrationIds.get('partial')).evaluations[0].report.outcome,'insufficient_evidence');
 assert.equal(revisedSaved.find((candidate:any)=>candidate.id===revisedCalibrationIds.get('ambiguous')).evaluations[0].report.outcome,'insufficient_evidence');
 const revisedEmpty=revisedCalibration.find(item=>item.key==='empty')!;
 assert.equal(validateDiscourseEvaluation(revisedEmpty.activity,'',{responseId:uuid(),responseRevision:1,rubricHash:contentHash(revisedEmpty.activity),criteria:revisedCriteria.ambiguous.map((criterion:any)=>({...criterion,judgment:'insufficient_evidence' as const,quote:null,reason:'Resposta vazia não fornece evidência.'})),summary:'Sem texto não há conteúdo observável.',limits:'Este parecer não atribui incapacidade nem identidade.',evaluatorLabel:'Parecer sintético curado da fixture; não é revisão humana'}).outcome,'insufficient_evidence');
 await call('discourse_save',{...answer,operationId:uuid(),expectedRevision:1,expectedEpoch:await epoch(),state:'draft',body:'Estou revendo a resposta.'});
 assert.equal((await call('discourse_batch',{preparationId},'mcp')).items.length,0,'voltar a rascunho retira acesso à resposta antiga');
 assert.ok((await call('preparation_context',{preparationId},'mcp')).items.every((item:any)=>item.provenance?.responseId!==responseId),'apenas a resposta retirada sai do contexto');
 await call('discourse_save',{...answer,operationId:uuid(),expectedRevision:2,expectedEpoch:await epoch()});
 const memory=(await call('memory_list',{profileId})).items.find((i:any)=>i.question_key==='discourse:'+responseId);
 await call('memory_save',{operationId:uuid(),profileId,itemId:memory.id,questionKey:memory.question_key,kind:memory.kind,state:'deleted',value:null,expectedRevision:memory.revision,expectedEpoch:await epoch()});
 const removed=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items.find((item:any)=>item.id===responseId);assert.ok(removed);assert.equal(removed.body,'');assert.equal(removed.evaluations.length,0);assert.equal(removed.status,'withdrawn');
 assert.equal((await call('discourse_batch',{preparationId},'mcp')).items.length,0);
});
