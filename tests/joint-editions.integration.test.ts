import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture,alignFixtureTargets} from './course-fixture.ts';
import {execute} from '../src/service.ts';

test('F42: dificuldades distintas originam edições pessoais compatíveis sem divulgar a resposta do colega',async()=>{
 const ctx=await localContext(),author=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,author,channel) as Promise<any>;
 let groupId:string|undefined,curriculumId:string|undefined;
 try{
  async function person(name:string){
   const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name}})).result.profileId;
   const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Revisão sintética de consultas',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Conferir dificuldades autorizadas.'})).result.preparationId;
   return {...await courseFixture(author,true,{profileId,preparationId,contextIds:[]}),preparationId};
  }
  const a=await person('Pessoa A sintética'),b=await person('Pessoa B sintética'),topicId=a.topicId,filterId=a.knowledgeId,orderId=uuid(),blockId=uuid();
  const sourceUrl='https://example.org/fixture-joint-revision';
  curriculumId=(await call('curriculum_register',{operationId:uuid(),objective:{contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',curriculumVersion:uuid()},sources:[{url:sourceUrl,title:'Escopo sintético de consultas',version:'1',sha256:'d'.repeat(64)}],blocks:[{id:blockId,title:'Escolher e ordenar linhas',topicId,topicTitle:'Consultas SQL',objective:'Distinguir seleção de colunas, filtragem de linhas e ordenação.',knowledgeIds:[filterId,orderId],prerequisiteBlockIds:[],sourceUrls:[sourceUrl]}],publicStructureOnly:true})).result.curriculumVersionId;
  const cases=[a,b].map((p,i)=>{
   const filter={...p.screens[1],topicId,knowledgeIds:[filterId],activity:{...p.screens[1].activity!,knowledgeId:filterId}};
   const order={...filter,id:uuid(),title:'Organizar o resultado',knowledgeIds:[orderId],activity:{id:uuid(),revision:1,knowledgeId:orderId,kind:'recall',prompt:'Qual cláusula ordena as linhas do resultado?',correctOptionId:'order',options:[{id:'where',text:'WHERE',feedback:'WHERE filtra as linhas por uma condição; não estabelece sua ordem.'},{id:'order',text:'ORDER BY',feedback:'ORDER BY estabelece a ordem das linhas, sem eliminar as que já pertencem ao resultado.'},{id:'select',text:'SELECT',feedback:'SELECT escolhe as colunas mostradas; não ordena linhas.'},{id:'from',text:'FROM',feedback:'FROM indica a origem dos dados.'}]}};
   const intro={...p.screens[0],topicId,knowledgeIds:[filterId,orderId],blocks:[{type:'text',text:'Cada linha da tabela cursos descreve um curso; as colunas guardam seu nome e instituição. SELECT escolhe as colunas devolvidas. WHERE mantém as linhas que atendem à condição. ORDER BY organiza a ordem das linhas do resultado.'}]};
   return {p,persona:i===0?'A':'B',screens:[intro,filter,order],filter,order};
  });
  function planFor(screens:any[]){return {topics:[{id:topicId,title:'Consultas SQL',screenIds:screens.map(s=>s.id)}],requirements:[{id:filterId,description:'Filtrar linhas sem confundir com escolha de colunas.',screenIds:[screens[0].id,screens[1].id]},{id:orderId,description:'Ordenar sem confundir com filtragem.',screenIds:[screens[0].id,screens[2].id]}],prerequisites:[],curriculumVersionId:curriculumId,learningBlocks:[{id:blockId,title:'Escolher e ordenar linhas',topicId,screenIds:screens.map(s=>s.id),knowledgeIds:[filterId,orderId],prerequisiteBlockIds:[]}]};}
  async function publish(p:typeof a,draftId:string,revision:number,plan:any){
   await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision:revision});
   const read=await call('course_review_read',{operationId:uuid(),draftId,expectedRevision:revision});assert.equal(read.result.nextOffset,null);assert.equal(read.items.length,3);
   const items=await call('course_items',{draftId,expectedRevision:revision});assert.equal(items.items.length,3);
   const report={dimensions:Object.fromEntries(['curricular','conceptual','pedagogical','editorial','activities','representation','sources_privacy'].map(k=>[k,'Fixture de integração: filtragem escolhe linhas, SELECT escolhe colunas e ORDER BY ordena. Não certifica aprendizagem.'])),screens:items.items.map((s:any)=>({screenId:s.id,hash:s.hash,assessment:'Conferida a relação entre condição, linhas e ordem; atividade sem solução antes da tentativa.',evidence:s.body.blocks[0]?.text??s.body.activity.prompt})),requirements:plan.requirements.map((r:any)=>({requirementId:r.id,screens:r.screenIds.map((id:string)=>({screenId:id,relationship:r.description,evidence:items.items.find((s:any)=>s.id===id).body.blocks[0]?.text??items.items.find((s:any)=>s.id===id).body.activity.prompt}))})),sources:[{sourceId:p.sourceId,revision:1,evidence:'Fonte sintética distingue SELECT, WHERE e ORDER BY.'}],findings:[],globalConsistency:'Três telas do recorte sintético; duas distinções e atividades próprias, sem respostas ou dificuldades de colegas.'};
   await call('course_inspect',{operationId:uuid(),draftId,expectedRevision:revision,report});await call('course_publish',{operationId:uuid(),draftId,expectedRevision:revision});return (await call('course_get',{courseId:p.courseId})).package;
  }
  for(const c of cases){await alignFixtureTargets(call,c.p.preparationId,[{id:filterId,exactTarget:'WHERE',meaning:'WHERE filtra linhas conforme uma condição'},{id:orderId,exactTarget:'ORDER BY',meaning:'ORDER BY ordena as linhas sem filtrar'}]);const plan=planFor(c.screens);await call('course_draft_save',{operationId:uuid(),draftId:c.p.draftId,expectedRevision:2,plan,screens:c.screens,refreshInputs:true,nextStep:'Reler o recorte sintético.'});await publish(c.p,c.p.draftId,3,plan);}
  const created=(await call('group_create',{operationId:uuid(),courseId:a.courseId,title:'Revisão conjunta sintética',displayName:'Pessoa A'})).result;groupId=created.groupId;
  const invite=await call('group_invite',{operationId:uuid(),groupId});const joined=(await call('group_join',{operationId:uuid(),courseId:b.courseId,token:invite.token,displayName:'Pessoa B'})).result;
  const members=[created.memberId,joined.memberId];
  for(const [i,c] of cases.entries()){
   const screen=i===0?c.filter:c.order,wrong=i===0?'select':'where';
   await call('course_study_event',{operationId:uuid(),courseId:c.p.courseId,publicationRevision:1,event:{kind:'attempt',screenId:screen.id,activityId:screen.activity.id,optionId:wrong,review:false}});
   const prep=(await call('preparation_get',{preparationId:c.p.preparationId})).preparation;
   await call('preparation_authorize',{operationId:uuid(),preparationId:c.p.preparationId,expectedRevision:prep.revision,authorAllowed:true,studyEvidenceAllowed:true,items:[],recipient:'chatgpt',understandsDisclosure:true});
   await call('group_authorize',{operationId:uuid(),memberId:members[i],expectedRevision:1,preparationId:c.p.preparationId});
  }
  const planId=(await call('joint_plan_create',{operationId:uuid(),groupId,members:members.map(memberId=>({memberId,revision:2})),knowledgeIds:[filterId,orderId]},'mcp')).result.planId;
  const pedagogicalPlans=[
   'Comparar a retirada de colunas com a retirada de linhas. A mesma tabela permite perceber que escolher nome não seleciona só os cursos de uma instituição.',
   'Comparar a seleção de linhas com a sua reordenação. Conservar as mesmas linhas em outra ordem mostra por que ordenar não elimina cursos de outra instituição.'
  ];
  const explanations=[
   'Imagine uma tabela com os cursos de duas instituições. Cada linha descreve um curso; nome e instituição são colunas.\n\nSe você quer ver apenas a coluna nome, os cursos das duas instituições continuam no resultado: SELECT nome escolhe o que mostrar de cada linha.\n\nSe quer somente os cursos do Instituto Horizonte, precisa escolher quais linhas ficam. WHERE instituicao = \'Instituto Horizonte\' testa essa condição em cada linha.\n\nDepois da seleção, ORDER BY nome pode colocar os nomes em ordem. Escolher colunas, filtrar linhas e ordenar são operações diferentes.',
   'Imagine uma lista com três cursos: dois do Instituto Horizonte e um de outra instituição. Você quer apenas os cursos do Horizonte, em ordem de nome.\n\nOrdenar os três nomes com ORDER BY nome muda sua posição, mas os três cursos continuam na lista. A ordenação não elimina o curso da outra instituição.\n\nWHERE instituicao = \'Instituto Horizonte\' mantém somente as duas linhas desejadas. Depois, ORDER BY nome organiza essas duas linhas.\n\nSELECT nome escolhe a coluna exibida. WHERE decide quais linhas entram no resultado; ORDER BY decide sua ordem.'
  ];
  const next:any[]=[];
  for(const [i,c] of cases.entries()){
   const start=(await call('course_draft_create',{operationId:uuid(),courseId:c.p.courseId,expectedPublishedRevision:1,changeKind:'new_edition',editionTitle:'Comparações para retomar consultas',editionScope:'focused',scopeDescription:'Somente seleção, filtragem e ordenação em consultas SQL.',nextStep:pedagogicalPlans[i]})).result;
   const screens=c.screens.map((s,j)=>j===0?{...s,blocks:[{type:'text',text:explanations[i]}]}:s),plan=planFor(screens);
   await call('course_draft_save',{operationId:uuid(),draftId:start.draftId,expectedRevision:1,plan,screens,nextStep:'Reler a nova comparação e as atividades.'});
   await call('joint_plan_bind',{operationId:uuid(),planId,memberId:members[i],draftId:start.draftId},'mcp');
   next.push(await publish(c.p,start.draftId,2,plan));
   assert.equal((await call('course_get',{courseId:c.p.courseId,publicationRevision:1})).package.revision,1);
   assert.deepEqual((await call('course_study_get',{courseId:c.p.courseId,editionId:start.editionId})).data,{});
   await call('course_study_event',{operationId:uuid(),courseId:c.p.courseId,publicationRevision:2,event:{kind:'visited',screenId:screens[0].id}});
   const leaseId=uuid(),lease=(await call('group_position_claim',{operationId:uuid(),memberId:members[i],leaseId})).result;
   await call('group_position',{memberId:members[i],leaseId,leaseEpoch:lease.leaseEpoch,editionId:start.editionId,curriculumVersionId:curriculumId,learningBlockId:blockId,sequence:1,observedAt:new Date().toISOString(),online:true});
  }
  assert.equal(next[0].screens.find((s:any)=>s.id===a.screenId).blocks[0].text,explanations[0]);
  assert.equal(next[1].screens.find((s:any)=>s.id===b.screenId).blocks[0].text,explanations[1]);
  assert.notEqual(explanations[0],explanations[1]);
  assert.equal(next[0].plan.curriculumVersionId,next[1].plan.curriculumVersionId);
  const shared=await call('group_get',{groupId});assert.equal(shared.participants.length,2);assert.ok(shared.participants.every((p:any)=>p.position.learningBlockId===blockId));
  const sharedText=JSON.stringify(shared.participants);for(const forbidden of ['attempt','selectedOption','nextStep','err','Pessoa A sintética','Pessoa B sintética'])assert.ok(!sharedText.includes(forbidden));
  assert.equal((await call('joint_plan_get',{planId},'mcp')).participants.filter((p:any)=>p.draft_id).length,2);
 }finally{if(groupId)await ctx.admin.query('delete from um.study_groups where id=$1',[groupId]);if(curriculumId)await ctx.admin.query('delete from um.curriculum_versions where id=$1',[curriculumId]);await ctx.close();}
});
