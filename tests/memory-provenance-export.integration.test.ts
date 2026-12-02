import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {execute} from '../src/service.ts';
import {discourseActivitySchema,type DiscourseEvaluation} from '../src/discourse-policy.ts';

const ctx=await localContext();
after(ctx.close);

type Call=(task:any,args:any,channel?:'app'|'mcp')=>Promise<any>;

async function exportPages(call:Call,profileId:string,section:string,limit:number){
 const items:any[]=[];
 for(let offset=0;;){
  const page=await call('profile_export_page',{profileId,section,offset,limit});
  assert.equal(page.offset,offset);assert.equal(page.limit,limit);assert.equal(page.section,section);
  items.push(...page.items);
  if(page.items.length<limit)return items;
  offset+=page.items.length;
 }
}

test('interesse acadêmico em Kant e no Gita conserva declaração/versão sem inferir crença ou personalidade',async()=>{
 const owner=await ctx.account(),call:Call=(task,args,channel='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Interesse acadêmico sintético'}})).result.profileId;
 const itemId=uuid();
 await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-06',kind:'repertoire',state:'answered',value:'Leio Kant por interesse acadêmico.'});
 await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:1,expectedEpoch:(await call('memory_epoch_get',{profileId})).epoch,questionKey:'QFP-06',kind:'repertoire',state:'answered',value:'Estudo Kant e o Bhagavad Gita por interesse acadêmico.'});
 const memory=await call('memory_list',{profileId,limit:50}),interest=memory.items.find((item:any)=>item.id===itemId);
 assert.ok(interest);
 assert.equal(interest.value,'Estudo Kant e o Bhagavad Gita por interesse acadêmico.');
 assert.equal(interest.kind,'repertoire');assert.equal(interest.revision,2);assert.equal(interest.bank_version,'1.1.0');
 assert.equal(interest.provenance.origin,'holder_app');assert.equal(interest.provenance.questionId,'QFP-06');assert.equal(interest.provenance.meaning,'declared_not_mastery');
 const profile=await call('profile_get',{profileId});
 assert.deepEqual(profile.fields,{name:'Interesse acadêmico sintético'});assert.deepEqual(Object.keys(profile.fieldEvidence),['name']);
 assert.equal(memory.items.filter((item:any)=>item.question_key==='QFP-06').length,1,'uma declaração não gera registros deduzidos');
 assert.doesNotMatch(JSON.stringify({profile,memory}),/mbti|religi[ãa]o|religios[oa]|cren[çc]a|personalidade/i);
 const inventory=await call('profile_export',{profileId}),exported=await exportPages(call,profileId,'memory',1);
 assert.equal(inventory.sections.find((section:any)=>section.name==='memory').total,memory.items.length);
 assert.deepEqual(exported.map((item:any)=>item.id),memory.items.map((item:any)=>item.id).sort());
 const exportedInterest=exported.find((item:any)=>item.id===itemId);
 assert.ok(exportedInterest);assert.deepEqual(exportedInterest,interest);
 assert.doesNotMatch(JSON.stringify({inventory,exported}),/mbti|religi[ãa]o|religios[oa]|cren[çc]a|personalidade/i);
});

test('omissão sensível permanece fora do MCP e terceiro fictício é minimizado antes da autorização',async()=>{
 const owner=await ctx.account(),call:Call=(task,args,channel='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Privacidade sintética'}})).result.profileId;
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Privacidade e terceiros',objective:{purpose:'personal_integration',goal:'Usar somente o contexto revisado pelo titular.'},nextStep:'Revisar antes de autorizar.'})).result.preparationId;
 const itemId=uuid(),epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:0,expectedEpoch:await epoch(),questionKey:'QFP-09',kind:'repertoire',state:'skipped',value:null,privateOnly:true});
 let item=(await call('memory_list',{profileId})).items.find((entry:any)=>entry.id===itemId);
 assert.ok(item);assert.equal(item.semantic_state,'skipped');assert.equal(item.value,null);assert.equal(item.private_only,true);
 assert.deepEqual((await call('preparation_context',{preparationId},'mcp')).items,[]);
 await assert.rejects(call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true}),(e:any)=>e.code==='CONSENT');
 await assert.rejects(call('profile_export',{profileId},'mcp'),(e:any)=>e.code==='FORBIDDEN');
 const capabilities=await call('capabilities',{},'mcp');
 assert.ok(capabilities.tasks.every((task:any)=>!/^profile_export/.test(task.name)));
 const omitted=(await call('profile_export_page',{profileId,section:'memory',limit:50})).items.find((entry:any)=>entry.id===itemId);
 assert.equal(omitted.semantic_state,'skipped');assert.equal(omitted.value,null,'a omissão própria não se transforma em dado substantivo');

 const thirdPartyName='Lia Fictícia de Teste',street='Rua das Fixtures, 987',intimate='detalhe íntimo inventado exclusivamente para privacidade';
 const raw=`${thirdPartyName}; ${street}; ${intimate}`;
 await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:1,expectedEpoch:await epoch(),questionKey:'QFP-09',kind:'repertoire',state:'answered',value:raw,privateOnly:true});
 item=(await call('memory_list',{profileId})).items.find((entry:any)=>entry.id===itemId);
 assert.equal(item.revision,2);assert.equal(item.value,raw);
 await assert.rejects(call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:2}],recipient:'chatgpt',understandsDisclosure:true}),(e:any)=>e.code==='CONSENT');
 assert.deepEqual((await call('preparation_context',{preparationId},'mcp')).items,[]);

 const minimized='Uma pessoa próxima aparece apenas por apelido em um episódio sintético.';
 await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:2,expectedEpoch:await epoch(),questionKey:'QFP-09',kind:'repertoire',state:'answered',value:minimized,privateOnly:false});
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:3}],recipient:'chatgpt',understandsDisclosure:true});
 const context=(await call('preparation_context',{preparationId},'mcp')).items;
 assert.equal(context.length,1);assert.equal(context[0].id,itemId);assert.equal(context[0].revision,3);assert.equal(context[0].value,minimized);
 assert.doesNotMatch(JSON.stringify(context),new RegExp([thirdPartyName,street,intimate].map(value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')));
 const exported=(await call('profile_export_page',{profileId,section:'memory',limit:50})).items.find((entry:any)=>entry.id===itemId);
 assert.equal(exported.revision,3);assert.equal(exported.value,minimized);assert.equal(exported.provenance.meaning,'declared_not_mastery');
 assert.doesNotMatch(JSON.stringify(exported),new RegExp([thirdPartyName,street,intimate].map(value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')));
});

test('export próprio pagina memória, leitura, tentativa, reflexão, avaliação e rubrica sem misturar colega',async()=>{
 const owner=await ctx.account(),colleague=await ctx.account();
 const call:Call=(task,args,channel='app')=>execute(task,args,owner,channel) as Promise<any>;
 const peerCall:Call=(task,args,channel='app')=>execute(task,args,colleague,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Titular da exportação sintética'}})).result.profileId;
 const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Exportação pedagógica sintética',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Produzir uma atividade discursiva.'})).result.preparationId;
 const memoryId=uuid();
 await call('memory_save',{operationId:uuid(),profileId,itemId:memoryId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-03',kind:'repertoire',state:'answered',value:'Referência sintética sobre Kant e o Bhagavad Gita.'});
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,discourseAllowed:true,studyEvidenceAllowed:true,items:[{itemId:memoryId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const f=await courseFixture(owner,true,{profileId,preparationId,contextIds:[memoryId]});
 const reflection=discourseActivitySchema.parse({id:uuid(),revision:1,kind:'reflection',prompt:'Que relação acadêmica você quer retomar?',knowledgeIds:[f.knowledgeId]});
 const rubric=[{id:'filter',criterion:'Seleciona linhas pela condição.',indicators:['Relaciona WHERE à condição aplicada às linhas.']},{id:'order',criterion:'Distingue filtragem de ordenação.',indicators:['Relaciona ORDER BY à ordem do resultado.']}];
 const evaluation=discourseActivitySchema.parse({id:uuid(),revision:1,kind:'evaluation',prompt:'Explique WHERE e ORDER BY.',knowledgeIds:[f.knowledgeId],rubric});
 const screens=[{...f.screens[0],discourse:reflection},{...f.screens[1],discourse:evaluation}];
 await call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,plan:f.plan,screens,nextStep:'Conferir a fixture discursiva.'});
 await f.publish(3);
 const pkg=(await call('course_get',{courseId:f.courseId})).package;
 await call('discourse_settings_save',{operationId:uuid(),courseId:f.courseId,expectedRevision:0,reflectionEnabled:true,evaluationEnabled:true});
 await call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'visited',screenId:f.screenId}});
 await call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'attempt',screenId:f.recallId,activityId:f.activityId,optionId:'where',review:false}});
 const reflectionResponseId=uuid(),evaluationResponseId=uuid();
 await call('discourse_save',{operationId:uuid(),responseId:reflectionResponseId,courseId:f.courseId,publicationRevision:1,screenId:f.screenId,activityId:reflection.id,expectedRevision:0,expectedEpoch:await epoch(),body:'Quero relacionar a leitura sintética de Kant à pergunta sobre condições.',state:'submitted'});
 const evaluationBody='WHERE escolhe as linhas pela condição e ORDER BY ordena o resultado.';
 await call('discourse_save',{operationId:uuid(),responseId:evaluationResponseId,courseId:f.courseId,publicationRevision:1,screenId:f.recallId,activityId:evaluation.id,expectedRevision:0,expectedEpoch:await epoch(),body:evaluationBody,state:'submitted'});
 const batch=await call('discourse_batch',{preparationId},'mcp'),answer=batch.items.find((entry:any)=>entry.id===evaluationResponseId);
 assert.ok(answer);assert.equal(answer.activity.kind,'evaluation');assert.deepEqual(answer.activity.rubric,rubric);
 const report:DiscourseEvaluation={responseId:evaluationResponseId,responseRevision:answer.revision,rubricHash:answer.rubric_hash,criteria:[{criterionId:'filter',judgment:'supported',quote:'WHERE escolhe as linhas pela condição',reason:'Relaciona a cláusula à seleção de linhas.'},{criterionId:'order',judgment:'supported',quote:'ORDER BY ordena o resultado',reason:'Distingue a ordenação da filtragem.'}],summary:'Os dois critérios aparecem na resposta sintética.',limits:'Parecer sobre esta tarefa; não demonstra domínio geral.',evaluatorLabel:'Parecer sintético desta fixture; não é revisão humana'};
 await call('discourse_evaluate',{operationId:uuid(),evaluations:[report]},'mcp');

 const peer=await courseFixture(colleague),peerReflection=discourseActivitySchema.parse({id:uuid(),revision:1,kind:'reflection',prompt:'Reflexão exclusiva do colega sintético.',knowledgeIds:[peer.knowledgeId]});
 const peerScreens=[{...peer.screens[0],discourse:peerReflection},peer.screens[1]];
 await peerCall('course_draft_save',{operationId:uuid(),draftId:peer.draftId,expectedRevision:2,plan:peer.plan,screens:peerScreens,nextStep:'Publicar reflexão isolada.'});
 await peer.publish(3);
 await peerCall('discourse_settings_save',{operationId:uuid(),courseId:peer.courseId,expectedRevision:0,reflectionEnabled:true,evaluationEnabled:false});
 const peerResponseId=uuid(),peerMarker='RESPOSTA-EXCLUSIVA-DO-COLEGA-SINTETICO-PR19';
 await peerCall('discourse_save',{operationId:uuid(),responseId:peerResponseId,courseId:peer.courseId,publicationRevision:1,screenId:peer.screenId,activityId:peerReflection.id,expectedRevision:0,expectedEpoch:Number((await peerCall('memory_epoch_get',{profileId:peer.profileId})).epoch),body:peerMarker,state:'submitted'});

 const inventory=await call('profile_export',{profileId});
 const section=(name:string)=>inventory.sections.find((entry:any)=>entry.name===name);
 for(const name of ['memory','editionProgress','courseAttempts','discourseResponses','discourseEvaluations'])assert.ok(section(name),`seção ${name} no inventário`);
 const localMemory=(await call('memory_list',{profileId,limit:50})).items;
 const exportedMemory=await exportPages(call,profileId,'memory',1);
 assert.equal(section('memory').total,localMemory.length);assert.equal(exportedMemory.length,localMemory.length);
 assert.deepEqual(exportedMemory.map((entry:any)=>entry.id),localMemory.map((entry:any)=>entry.id).sort());
 assert.equal(new Set(exportedMemory.map((entry:any)=>entry.id)).size,exportedMemory.length,'paginação não repete registros');
 assert.ok(exportedMemory.find((entry:any)=>entry.id===memoryId)?.provenance.meaning==='declared_not_mastery');
 assert.ok(exportedMemory.find((entry:any)=>entry.provenance?.responseId===evaluationResponseId));

 const importedProgress=await exportPages(call,profileId,'editionProgress',1);
 assert.equal(importedProgress.length,section('editionProgress').total);
 assert.equal(importedProgress[0].profile_id,profileId);assert.ok(importedProgress[0].revision>=1);
 assert.equal(importedProgress[0].data.visited[`${f.screenId}:${pkg.screenHashes[f.screenId]}`],true);
 const attempts=await exportPages(call,profileId,'courseAttempts',1);
 assert.equal(attempts.length,1);assert.equal(attempts[0].profile_id,profileId);assert.equal(attempts[0].activity_revision,1);assert.deepEqual(attempts[0].option_ids,['where']);
 assert.equal(attempts[0].snapshot.id,f.activityId);assert.equal(attempts[0].snapshot.correctOptionId,'where');assert.equal(attempts[0].snapshot.prompt,f.screens[1].activity!.prompt);

 const localResponses=(await call('discourse_responses',{courseId:f.courseId,editionId:pkg.editionId})).items;
 const responses=await exportPages(call,profileId,'discourseResponses',1);
 assert.equal(responses.length,2);assert.equal(section('discourseResponses').total,2);assert.equal(new Set(responses.map((entry:any)=>entry.id)).size,2);
 assert.deepEqual(responses.map((entry:any)=>entry.id).sort(),localResponses.map((entry:any)=>entry.id).sort());
 const exportedReflection=responses.find((entry:any)=>entry.id===reflectionResponseId),exportedEvaluation=responses.find((entry:any)=>entry.id===evaluationResponseId);
 assert.ok(exportedReflection);assert.equal(exportedReflection.activity.kind,'reflection');assert.equal(exportedReflection.state,'submitted');assert.match(exportedReflection.body,/Kant/);
 assert.ok(exportedEvaluation);assert.equal(exportedEvaluation.activity.kind,'evaluation');assert.deepEqual(exportedEvaluation.activity.rubric,rubric);assert.equal(exportedEvaluation.rubric_hash,answer.rubric_hash);assert.equal(exportedEvaluation.revision,1);
 const evaluations=await exportPages(call,profileId,'discourseEvaluations',1);
 assert.equal(evaluations.length,1);assert.equal(section('discourseEvaluations').total,1);assert.equal(evaluations[0].response_id,evaluationResponseId);assert.equal(evaluations[0].response_revision,1);assert.equal(evaluations[0].evaluator_id,undefined,'exportação própria minimiza o identificador de quem avaliou');
 assert.equal(evaluations[0].report.outcome,'supported');assert.equal(evaluations[0].report.rubricHash,answer.rubric_hash);assert.deepEqual(evaluations[0].report.criteria.map((criterion:any)=>criterion.criterionId),['filter','order']);
 assert.equal(evaluations[0].report.criteria[0].quote,'WHERE escolhe as linhas pela condição');

 const exposed=JSON.stringify({inventory,exportedMemory,importedProgress,attempts,responses,evaluations});
 assert.ok(!exposed.includes(peer.profileId),'perfil do colega ausente');assert.ok(!exposed.includes(peerResponseId),'resposta do colega ausente');assert.ok(!exposed.includes(peerMarker),'conteúdo do colega ausente');
 assert.ok(exportedMemory.every((entry:any)=>entry.profile_id===profileId));assert.ok(responses.every((entry:any)=>entry.profile_id===profileId));assert.ok(importedProgress.every((entry:any)=>entry.profile_id===profileId));assert.ok(attempts.every((entry:any)=>entry.profile_id===profileId));
});
