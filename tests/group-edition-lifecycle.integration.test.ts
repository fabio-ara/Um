import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {execute} from '../src/service.ts';
import {blockCoincidence} from '../src/learning-policy.ts';

const ctx=await localContext(),groups:string[]=[],curricula:string[]=[];
after(async()=>{
 for(const id of groups)await ctx.admin.query('delete from um.study_groups where id=$1',[id]);
 for(const id of curricula)await ctx.admin.query('delete from um.curriculum_versions where id=$1',[id]);
 await ctx.close();
});

async function prepareSharedCourse(
 fixture:Awaited<ReturnType<typeof courseFixture>>,
 options:{curriculum:string;blockId:string;topicId:string;knowledgeId:string;extra?:boolean},
){
 const screens=fixture.screens.map(screen=>({
  ...screen,
  topicId:options.topicId,
  knowledgeIds:[options.knowledgeId],
  ...(screen.activity?{activity:{...screen.activity,knowledgeId:options.knowledgeId}}:{}),
 }));
 if(options.extra)screens.push({...screens[0],id:uuid(),title:'Comparação curricular adicional'});
   const screenIds=screens.map((screen:any)=>screen.id);
 const plan={
  ...fixture.plan,
  topics:[{...fixture.plan.topics[0],id:options.topicId,screenIds}],
  curriculumVersionId:options.curriculum,
  learningBlocks:[{
   id:options.blockId,
   title:'Consultas',
   topicId:options.topicId,
   screenIds,
   knowledgeIds:[options.knowledgeId],
   prerequisiteBlockIds:[],
  }],
 };
 await fixture.call('course_draft_save',{
  operationId:uuid(),
  draftId:fixture.draftId,
  expectedRevision:2,
  plan,
  screens,
  nextStep:'Revisar o escopo curricular comum.',
 });
 await fixture.publish(3);
 return {plan,screens};
}

test('F40: versão curricular muda não vira compatibilidade por título, ordinal ou bloco homônimo',{timeout:120000},async()=>{
 const first=await ctx.account(),second=await ctx.account(),a=await courseFixture(first),b=await courseFixture(second);
 const call=(actor:any,name:any,args:any,channel:'app'|'mcp'='app')=>execute(name,args,actor,channel) as Promise<any>;
 const blockId=uuid(),topicId=a.topicId,knowledgeId=a.knowledgeId,sourceUrl='https://example.org/group-edition-scope';
 const objective={contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',curriculumVersion:uuid()};
 const source={url:sourceUrl,title:'Escopo sintético',version:'1',sha256:'a'.repeat(64)};
 const block={id:blockId,title:'Consultas',topicId,topicTitle:'Consultas SQL',objective:'Distinguir filtragem.',knowledgeIds:[knowledgeId],prerequisiteBlockIds:[],sourceUrls:[sourceUrl]};
 const common=(await call(first,'curriculum_register',{operationId:uuid(),objective,sources:[source],blocks:[block],publicStructureOnly:true})).result.curriculumVersionId;
 const changed=(await call(first,'curriculum_register',{operationId:uuid(),objective:{...objective,curriculumVersion:uuid()},sources:[source],blocks:[block],publicStructureOnly:true})).result.curriculumVersionId;
 curricula.push(common,changed);assert.notEqual(changed,common);

 await prepareSharedCourse(a,{curriculum:common,blockId,topicId,knowledgeId});
 await prepareSharedCourse(b,{curriculum:common,blockId,topicId,knowledgeId,extra:true});
 const group=(await call(first,'group_create',{operationId:uuid(),courseId:a.courseId,title:'Grupo editorial sintético',displayName:'Pessoa A'})).result;
 groups.push(group.groupId);
 const invite=await call(first,'group_invite',{operationId:uuid(),groupId:group.groupId});
 const joined=(await call(second,'group_join',{operationId:uuid(),courseId:b.courseId,token:invite.token,displayName:'Pessoa B'})).result;

 async function publishSecondEdition(
  fixture:Awaited<ReturnType<typeof courseFixture>>,
  actor:any,
  curriculumId:string,
 ){
  const start=(await call(actor,'course_draft_create',{
   operationId:uuid(),courseId:fixture.courseId,expectedPublishedRevision:1,
   changeKind:'new_edition',editionTitle:'Edição 2',nextStep:'Produzir a segunda edição.',
  })).result;
  const prepared=await prepareSharedCourseForEdition(fixture,{actor,curriculum:curriculumId,blockId,topicId,knowledgeId});
  await call(actor,'course_draft_save',{
   operationId:uuid(),draftId:start.draftId,expectedRevision:1,
   plan:prepared.plan,screens:prepared.screens,nextStep:'Reler a segunda edição.',
  });
  await fixture.publish(2,start.draftId);
  return start.editionId as string;
 }

 async function prepareSharedCourseForEdition(
  fixture:Awaited<ReturnType<typeof courseFixture>>,
  options:{actor:any;curriculum:string;blockId:string;topicId:string;knowledgeId:string},
 ){
  const previous=(await call(options.actor,'course_get',{courseId:fixture.courseId})).package;
  const screens=previous.screens.map((screen:any)=>({
   ...screen,
   topicId:options.topicId,
   knowledgeIds:[options.knowledgeId],
   ...(screen.activity?{activity:{...screen.activity,knowledgeId:options.knowledgeId}}:{}),
  }));
  const screenIds=screens.map((screen:any)=>screen.id);
  return {
   screens,
   plan:{
    ...previous.plan,
    topics:[{...previous.plan.topics[0],id:options.topicId,screenIds}],
    curriculumVersionId:options.curriculum,
    learningBlocks:[{
     id:options.blockId,title:'Consultas',topicId:options.topicId,screenIds,
     knowledgeIds:[options.knowledgeId],prerequisiteBlockIds:[],
    }],
   },
  };
 }

 const a2=await publishSecondEdition(a,first,common);
 const b2=await publishSecondEdition(b,second,changed);
 const a2pkg=(await call(first,'course_get',{courseId:a.courseId,editionId:a2})).package;
 const b2pkg=(await call(second,'course_get',{courseId:b.courseId,editionId:b2})).package;
 assert.equal(a2pkg.editionOrdinal,2);assert.equal(b2pkg.editionOrdinal,2);
 assert.equal(a2pkg.editionTitle,'Edição 2');assert.equal(b2pkg.editionTitle,'Edição 2');
 assert.notEqual(a2pkg.plan.curriculumVersionId,b2pkg.plan.curriculumVersionId);

 async function share(actor:any,memberId:string,editionId:string,curriculumId:string){
  const leaseId=uuid();
  const lease=(await call(actor,'group_position_claim',{operationId:uuid(),memberId,leaseId})).result;
  await call(actor,'group_position',{
   memberId,leaseId,leaseEpoch:lease.leaseEpoch,editionId,curriculumVersionId:curriculumId,
   learningBlockId:blockId,sequence:1,observedAt:new Date().toISOString(),online:true,
  });
  return {leaseId,leaseEpoch:lease.leaseEpoch};
 }

 await share(first,group.memberId,a2,common);
 await share(second,joined.memberId,b2,changed);
 let state=await call(first,'group_get',{groupId:group.groupId});
 const positionA=state.participants.find((participant:any)=>participant.memberId===group.memberId).position;
 const positionB=state.participants.find((participant:any)=>participant.memberId===joined.memberId).position;
 assert.equal(blockCoincidence(positionA,positionB,new Date()),'incompatible');
 assert.equal((await call(second,'course_get',{courseId:b.courseId,editionId:b2})).package.editionId,b2,'estudo individual não é bloqueado');

  const mismatchLeaseId=uuid();
  const mismatchLease=(await call(second,'group_position_claim',{
   operationId:uuid(),memberId:joined.memberId,leaseId:mismatchLeaseId,
  })).result;
  await assert.rejects(call(second,'group_position',{
   memberId:joined.memberId,leaseId:mismatchLeaseId,leaseEpoch:mismatchLease.leaseEpoch,
   editionId:b2,curriculumVersionId:common,learningBlockId:blockId,sequence:1,
   observedAt:new Date().toISOString(),online:true,
  }),(error:any)=>error.code==='CONFLICT'&&error.status===409);

 await share(second,joined.memberId,(await call(second,'course_get',{courseId:b.courseId,publicationRevision:1})).package.editionId,common);
 state=await call(first,'group_get',{groupId:group.groupId});
 const returnedA=state.participants.find((participant:any)=>participant.memberId===group.memberId).position;
 const returnedB=state.participants.find((participant:any)=>participant.memberId===joined.memberId).position;
 assert.equal(blockCoincidence(returnedA,returnedB,new Date()),'same_block');
 assert.equal((await call(first,'group_list',{courseId:a.courseId})).items.length,1,'associação permanece durante edição incompatível');
});

test('F43: duas personas publicam e a terceira retoma rascunho interrompido sem anúncio agregado de conclusão',{timeout:120000},async()=>{
  const ownerA=await ctx.account(),ownerB=await ctx.account(),sessionC=await ctx.accountSession(),ownerC=sessionC.identity;
 const call=(actor:any,name:any,args:any)=>execute(name,args,actor,'app') as Promise<any>;
 async function persona(owner:any,name:string){
  const profileId=(await call(owner,'profile_create',{operationId:uuid(),self:true,fields:{name}})).result.profileId;
  const preparationId=(await call(owner,'preparation_create',{
   operationId:uuid(),profileId,title:'Curso sintético de '+name,
   objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},
   nextStep:'Preparar o escopo.',
  })).result.preparationId;
  await call(owner,'preparation_authorize',{
   operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,
   discourseAllowed:false,studyEvidenceAllowed:false,items:[],recipient:'chatgpt',understandsDisclosure:true,
  });
  return courseFixture(owner,true,{profileId,preparationId,contextIds:[]});
 }
 const a=await persona(ownerA,'Alfa'),b=await persona(ownerB,'Beta'),c=await persona(ownerC,'Gama');
 await Promise.all([a.publish(),b.publish(),c.publish()]);
 for(const fixture of [a,b,c]){
  const course=(await fixture.call('course_get',{courseId:fixture.courseId})).course;
  assert.equal(course.metadata.contest,'Concurso sintético');
  assert.equal(course.metadata.role,'Analista de Sistemas');
  assert.equal(course.metadata.discipline,'Banco de Dados');
 }

 async function secondDraft(fixture:Awaited<ReturnType<typeof courseFixture>>){
  return (await fixture.call('course_draft_create',{
   operationId:uuid(),courseId:fixture.courseId,expectedPublishedRevision:1,
   changeKind:'new_edition',editionTitle:'Edição 2',nextStep:'Produzir e reinspecionar integralmente.',
  })).result as {draftId:string;editionId:string};
 }
 const da=await secondDraft(a),db=await secondDraft(b),dc=await secondDraft(c);
 for(const [fixture,draft] of [[a,da],[b,db]] as const){
  await fixture.call('course_draft_save',{
   operationId:uuid(),draftId:draft.draftId,expectedRevision:1,
   plan:fixture.plan,screens:fixture.screens,nextStep:'Reler a edição completa.',
  });
  await fixture.publish(2,draft.draftId);
 }
 await c.call('course_draft_save',{
  operationId:uuid(),draftId:dc.draftId,expectedRevision:1,
  plan:{...c.plan,topics:[{...c.plan.topics[0],screenIds:[c.screenId]}]},
  screens:[c.screens[0]],
  nextStep:'Retomar com os demais itens do percurso.',
 });

 assert.ok((await a.call('course_get',{courseId:a.courseId,editionId:da.editionId})).package);
 assert.ok((await b.call('course_get',{courseId:b.courseId,editionId:db.editionId})).package);
  const unpublishedEdition=await c.call('course_get',{courseId:c.courseId,editionId:dc.editionId});
  assert.equal(unpublishedEdition.package,null);
  assert.equal(unpublishedEdition.edition.id,dc.editionId);
  assert.equal(unpublishedEdition.edition.latest_revision,null);
 const thirdStudy=await c.call('course_study_get',{courseId:c.courseId,editionId:dc.editionId});
 assert.equal(thirdStudy.editionId,dc.editionId);assert.deepEqual(thirdStudy.data,{});
 const completeList=await c.call('course_list',{profileId:c.profileId});
 const thirdEdition=completeList.items[0].editions.find((edition:any)=>edition.id===dc.editionId);
 assert.equal(thirdEdition.latest_revision,null,'publicação de outra persona não anuncia esta como pronta');

  async function localHttp(task:string,args:any){
   const response=await fetch('http://127.0.0.1:4417/api/'+task,{
    method:'POST',
    headers:{'X-Um-Version':'0.0.1',
     'content-type':'application/json',
     authorization:'Bearer '+sessionC.session.access_token,
    },
    body:JSON.stringify(args),
   });
   const payload=await response.json() as any;
   assert.equal(response.status,200,JSON.stringify(payload));
   return payload.data;
  }
  const resumedDraft=await localHttp('course_draft_get',{draftId:dc.draftId});
 assert.equal(resumedDraft.draft.revision,2);
 assert.equal(resumedDraft.draft.next_step,'Retomar com os demais itens do percurso.');
  await localHttp('course_draft_save',{
  operationId:uuid(),draftId:dc.draftId,expectedRevision:2,
  plan:c.plan,screens:c.screens,nextStep:'Reler a edição completa.',
  });
 await c.publish(3,dc.draftId);

 for(const [fixture,draft] of [[a,da],[b,db],[c,dc]] as const){
  const pkg=(await fixture.call('course_get',{courseId:fixture.courseId,editionId:draft.editionId})).package;
  assert.ok(pkg);assert.equal(pkg.editionOrdinal,2);
  await fixture.call('course_study_event',{
   operationId:uuid(),courseId:fixture.courseId,publicationRevision:pkg.revision,
   event:{kind:'visited',screenId:fixture.screenId},
  });
  assert.equal(Object.keys((await fixture.call('course_study_get',{courseId:fixture.courseId,editionId:draft.editionId})).data.visited).length,1);
 }
});
