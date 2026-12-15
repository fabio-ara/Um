import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from '../tests/local-context.ts';
import {courseFixture} from '../tests/course-fixture.ts';
import {execute} from '../src/service.ts';
import {connectLocalMcp} from './local-mcp-client.ts';
import {contentHash} from '../src/db.ts';
import {courseScreenSchema} from '../src/course-contracts.ts';
assert.equal(process.env.APP_MODE,'local');
const ctx=await localContext(),proofs:any[]=[];
const cases=[
 {id:'oficina',scene:'Na oficina, separo as peças com medida maior que dez antes de levá-las à bancada.',explanation:'Cada peça corresponde a uma linha. O teste da medida corresponde à condição. As peças que passam formam o resultado: WHERE medida > 10. Uma peça fora da medida não entra no resultado, mas continua existindo na tabela. A sequência de chegada das peças não determina uma ordem SQL.',limit:'A comparação termina na seleção por uma condição. SQL não transporta peças, não altera a tabela ao consultar e não promete ordem sem ORDER BY.'},
 {id:'biblioteca',scene:'Na estante, separo os livros marcados com uma fita azul para levá-los à mesa de leitura.',explanation:"Cada livro corresponde a uma linha. A fita azul funciona como o critério: WHERE fita = 'azul'. O resultado reúne somente os livros com essa marca, mantendo os demais fora da consulta. O título e o autor são atributos: escolher essas colunas seria tarefa de SELECT, distinta de testar a fita.",limit:'A comparação termina na seleção pelo critério declarado. Uma fita real pode cair ou ter significados diferentes; a consulta usa o valor armazenado. A consulta não muda os livros de lugar nem ordena as linhas.'},
 {id:'sem-repertorio',scene:null,explanation:"A tabela amostras contém linhas com os campos identificador, origem e temperatura. WHERE temperatura > 10 devolve somente as linhas cuja temperatura atende ao teste. SELECT identificador escolhe o atributo exibido; ORDER BY temperatura ordena o resultado. Filtrar linhas e escolher colunas são operações distintas.",limit:'O exemplo usa valores fictícios e uma condição simples. Não trata valores nulos, collation, agregações ou otimização.'},
];
try{for(const example of cases){
 const account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>,profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio '+example.id}})).result.profileId;
 const preparationId=(await call('preparation_request',{operationId:uuid(),profileId,title:'Filtrar linhas',objective:{purpose:'contest',contest:'Corpus sintético',role:'Estudante de ensaio',discipline:'Banco de Dados',noticeUrl:'',goal:'Distinguir condição, colunas e ordenação.'}})).result.preparationId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch),items:any[]=[];let storyId:string|undefined;
 if(example.scene){storyId=uuid();await call('story_save',{profileId,operationId:uuid(),expectedEpoch:await epoch(),storyId,expectedRevision:0,body:'Contexto reservado fictício. '+example.scene,links:[]});const itemId=uuid();await call('story_excerpt_save',{profileId,operationId:uuid(),expectedEpoch:await epoch(),storyId,storyRevision:1,preparationId,itemId,expectedRevision:0,text:example.scene});items.push({itemId,revision:1});}
 const selection={preparationId,expectedRevision:1,authorAllowed:true,items},preview=await call('preparation_preview',selection);
 await call('preparation_authorize',{...selection,previewHash:preview.previewHash,operationId:uuid(),recipient:'chatgpt',understandsDisclosure:true});
 const mcp=await connectLocalMcp(account.session),context=await mcp.call('preparation_context',{preparationId});assert.deepEqual(context.items,preview.items);assert.ok(!JSON.stringify(context).includes('reservado fictício'));
 await mcp.call('preparation_define',{operationId:uuid(),preparationId,expectedRevision:2,objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Produzir o recorte sintético da operação de filtragem.'});
 const f=await courseFixture(account.identity,true,{profileId,preparationId,contextIds:items.map(i=>i.itemId)}),base=f.screens[0],activity=f.screens[1].activity!;
 const application={...activity,id:uuid(),kind:'application' as const,prompt:'Qual operação mantém apenas as linhas que atendem ao critério do exemplo?'};
 const transfer={...activity,id:uuid(),prompt:'Uma tabela de ônibus contém linhas de várias rotas. Qual cláusula permite obter somente a rota 12, sem prometer uma ordem?',kind:'recall' as const};
 const screens=[{...base,title:'Condição e conjunto de linhas',blocks:[...(example.scene?[{type:'callout',title:'Relação escolhida',text:example.scene}]:[]),{type:'text',text:example.explanation},{type:'callout',title:'Onde a comparação termina',text:example.limit}]},{...base,id:uuid(),title:'Aplicar com apoio',blocks:[{type:'text',text:'Confira o critério do exemplo anterior; separe a escolha das linhas da escolha das colunas.'}],activity:application},{...base,id:uuid(),title:'Escolher atributos',blocks:[{type:'text',text:'SELECT determina as colunas devolvidas. A escolha de atributos não decide por si só quais linhas satisfazem uma condição.'}]},{...f.screens[1],title:'Lembrar sem o exemplo',blocks:[]},{...base,id:uuid(),title:'Aplicar em outro contexto',blocks:[],activity:transfer}];
 const plan={...f.plan,topics:[{...f.plan.topics[0],screenIds:screens.map(s=>s.id)}],requirements:[{...f.plan.requirements[0],screenIds:screens.map(s=>s.id)}]};
 await mcp.call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,plan,screens,nextStep:'Reler a edição e conferir a relação e os limites.'});
 const saved=await mcp.call('course_items',{draftId:f.draftId,expectedRevision:3});assert.equal(saved.items.length,5);
 await mcp.call('course_production_complete',{operationId:uuid(),draftId:f.draftId,expectedRevision:3});await mcp.call('course_review_read',{operationId:uuid(),draftId:f.draftId,expectedRevision:3});
 const report={...f.report,screens:saved.items.map((s:any)=>({screenId:s.id,hash:s.hash,assessment:'Revisão técnica pelo coordenador: a relação escolhida distingue linhas/condição/resultado, explicita limites e retira o apoio antes da transferência.',evidence:s.body.blocks.map((b:any)=>b.text??'').join(' ')||s.body.activity.prompt})),requirements:plan.requirements.map(r=>({requirementId:r.id,screens:r.screenIds.map(screenId=>({screenId,relationship:'Apoio, retirada de pista e transferência da mesma operação.',evidence:'WHERE restringe linhas; SELECT escolhe atributos; ORDER BY ordena.'}))})),globalConsistency:'Ensaio isolado com conteúdo fictício, sem aceite humano nem alegação de eficácia.'};
 await mcp.call('course_inspect',{operationId:uuid(),draftId:f.draftId,expectedRevision:3,report});await mcp.call('course_publish',{operationId:uuid(),draftId:f.draftId,expectedRevision:3});
 const published=await call('course_get',{courseId:f.courseId});assert.equal(published.package.screens.length,5);
 const answer=async(screen:any,optionId:string)=>call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'attempt',screenId:screen.id,activityId:screen.activity.id,optionId,review:false}});
 await answer(screens[1],'select');await answer(screens[1],'where');await answer(screens[3],'where');await answer(screens[4],'where');
 await assert.rejects(mcp.call('course_attempts',{courseId:f.courseId}));
 let followup:any=null;
 if(example.id==='oficina'){
  const next=(await call('preparation_request',{operationId:uuid(),profileId,title:'Retomar a relação entre linhas e colunas',objective:{purpose:'contest',contest:'Retomada sintética',role:'Analista de Sistemas',discipline:'Banco de Dados',noticeUrl:'',goal:'Distinguir filtragem e projeção.'}})).result.preparationId;
  await call('preparation_authorize',{operationId:uuid(),preparationId:next,expectedRevision:1,authorAllowed:true,items:[],recipient:'chatgpt',understandsDisclosure:true});
  await mcp.call('preparation_define',{operationId:uuid(),preparationId:next,expectedRevision:2,objective:{purpose:'contest',contest:'Retomada sintética',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Produzir retomada autossuficiente, sem acesso às tentativas.'});
  const nextCourse=await courseFixture(account.identity,true,{profileId,preparationId:next,contextIds:[],sourceId:f.sourceId,contest:'Retomada sintética'});
  const withoutEvidence=await mcp.call('course_items',{draftId:nextCourse.draftId,expectedRevision:2});
  followup={fixture:nextCourse,withoutEvidence};
 }
 const p=(await call('preparation_get',{preparationId})).preparation,consent={...selection,expectedRevision:p.revision},updatedPreview=await call('preparation_preview',consent);
 await call('preparation_authorize',{...consent,studyEvidenceAllowed:true,previewHash:updatedPreview.previewHash,operationId:uuid(),recipient:'chatgpt',understandsDisclosure:true});
 const attempts=await mcp.call('course_attempts',{courseId:f.courseId});assert.equal(attempts.items.length,4);
 let nextEdition=null;
 if(followup){
  const nf=followup.fixture,confusion=attempts.items.some((a:any)=>!a.correct&&a.option_ids?.includes('select'));
  assert.ok(confusion);
  const changed=[{...nf.screens[0],title:'Separar duas decisões',blocks:[{type:'text',text:'Um cadastro fictício contém rotas e horários. Primeiro decida quais linhas satisfazem rota = 12; depois decida quais colunas exibir. WHERE rota = 12 restringe as linhas. SELECT horario escolhe o atributo. A resposta corrigida depois do retorno não é uma oportunidade independente.'}]},{...nf.screens[1],title:'Aplicar sem apoio',activity:{...nf.screens[1].activity,prompt:'Quero apenas o horário dos ônibus da rota 12. Qual cláusula restringe as linhas, antes de escolher o atributo horário?'}}];
  await mcp.call('course_draft_save',{operationId:uuid(),draftId:nf.draftId,expectedRevision:2,plan:nf.plan,screens:changed,nextStep:'A comparação entre filtragem e projeção foi ampliada após evidência autorizada de confusão nessa relação. Não inferir domínio geral.'});
  const withEvidence=await mcp.call('course_items',{draftId:nf.draftId,expectedRevision:3});assert.notDeepEqual(withEvidence.items.map((s:any)=>s.hash),followup.withoutEvidence.items.map((s:any)=>s.hash));
  nextEdition={withoutEvidence:followup.withoutEvidence.items,withEvidence:withEvidence.items,authorizedAttemptIds:attempts.items.map((a:any)=>a.id),published:false};
  const current=(await call('preparation_get',{preparationId})).preparation;
  await call('preparation_authorize',{...selection,operationId:uuid(),expectedRevision:current.revision,studyEvidenceAllowed:false,recipient:'chatgpt',understandsDisclosure:true,previewHash:(await call('preparation_preview',{...selection,expectedRevision:current.revision})).previewHash});
  await assert.rejects(mcp.call('course_attempts',{courseId:f.courseId}));
 }
 proofs.push({case:example.id,context:context.items.map((i:any)=>i.value),screens:published.package.screens,hashes:published.package.screenHashes,attempts:attempts.items,nextEdition,adaptation:'O acerto após retorno não prova recuperação independente. As duas oportunidades sem o exemplo fornecem evidência específica desta relação; não inferir domínio geral.',mcpCalls:mcp.proof.calls,humanAcceptance:false});
 }}finally{await ctx.close();}
await mkdir('.local/v2-proofs',{recursive:true});await writeFile('.local/v2-proofs/courses.json',JSON.stringify({environment:'local-synthetic',publishedInProduction:false,proofs},null,2)+'\n');console.log('PASS: três edições locais, MCP HTTP/OAuth, prévia exata, limites, redução de pistas, transferência e evidência com consentimento.');
