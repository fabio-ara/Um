import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture,alignFixtureTargets} from './course-fixture.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
const ctx=await localContext(),curricula:string[]=[],groups:string[]=[];
after(async()=>{for(const id of groups)await ctx.admin.query('delete from um.study_groups where id=$1',[id]);for(const id of curricula)await ctx.admin.query('delete from um.curriculum_versions where id=$1',[id]);await ctx.close();});
test('reelaboração conjunta exige autorização de cada pessoa para o mesmo autor e conserva rascunhos próprios',async()=>{
 const author=await ctx.account(),call=(name:any,args:any,channel:'app'|'mcp'='app')=>execute(name,args,author,channel) as Promise<any>;
 async function personal(){const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Participante sintético'}})).result.profileId;const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Preparação própria',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Preparar curso sintético.'})).result.preparationId;return {...await courseFixture(author,true,{profileId,preparationId,contextIds:[]}),preparationId};}
 const f=await personal(),g=await personal(),blockId=uuid();
 const curriculum=(await call('curriculum_register',{operationId:uuid(),objective:{contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',curriculumVersion:uuid()},sources:[{url:'https://example.org/joint-scope',title:'Escopo sintético',version:'1',sha256:'d'.repeat(64)}],blocks:[{id:blockId,title:'Consultas',topicId:f.topicId,topicTitle:'Consultas SQL',objective:'Distinguir filtragem.',knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[],sourceUrls:['https://example.org/joint-scope']}],publicStructureOnly:true})).result.curriculumVersionId;curricula.push(curriculum);
 for(const c of [f,g]){await alignFixtureTargets(call,c.preparationId,[{id:f.knowledgeId,exactTarget:'WHERE',meaning:'WHERE filtra linhas conforme uma condição'}]);const screens=c.screens.map(s=>({...s,topicId:f.topicId,knowledgeIds:[f.knowledgeId],...(s.activity?{activity:{...s.activity,knowledgeId:f.knowledgeId}}:{})})),ids=screens.map(s=>s.id),plan={...c.plan,topics:[{...c.plan.topics[0],id:f.topicId,screenIds:ids}],curriculumVersionId:curriculum,learningBlocks:[{id:blockId,title:'Consultas',topicId:f.topicId,screenIds:ids,knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[]}]};await call('course_draft_save',{operationId:uuid(),draftId:c.draftId,expectedRevision:2,plan,screens,refreshInputs:true,nextStep:'Revisar fixture conjunta.'});await c.publish(3);}
 const group=(await call('group_create',{operationId:uuid(),courseId:f.courseId,title:'Reelaboração sintética',displayName:'Pessoa A'})).result;groups.push(group.groupId);const invite=await call('group_invite',{operationId:uuid(),groupId:group.groupId});
 const joined=(await call('group_join',{operationId:uuid(),courseId:g.courseId,token:invite.token,displayName:'Pessoa B'})).result;
 await call('group_authorize',{operationId:uuid(),memberId:group.memberId,expectedRevision:1,preparationId:f.preparationId});
 const args={operationId:uuid(),groupId:group.groupId,members:[{memberId:group.memberId,revision:2},{memberId:joined.memberId,revision:1}],knowledgeIds:[f.knowledgeId]};
 await assert.rejects(call('joint_plan_create',args,'mcp'),'a associação sozinha não autoriza a outra pessoa');
 await call('group_authorize',{operationId:uuid(),memberId:joined.memberId,expectedRevision:1,preparationId:g.preparationId});args.members[1].revision=2;
 const planId=(await call('joint_plan_create',{...args,operationId:uuid()},'mcp')).result.planId;
 const firstDraft=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,nextStep:'Reelaborar o percurso pessoal.'})).result.draftId,secondDraft=(await call('course_draft_create',{operationId:uuid(),courseId:g.courseId,expectedPublishedRevision:1,nextStep:'Reelaborar outro percurso pessoal.'})).result.draftId;
 await assert.rejects(call('joint_plan_bind',{operationId:uuid(),planId,memberId:group.memberId,draftId:secondDraft},'mcp'),(e:any)=>e.code==='SCOPE');
 await call('joint_plan_bind',{operationId:uuid(),planId,memberId:group.memberId,draftId:firstDraft},'mcp');await call('joint_plan_bind',{operationId:uuid(),planId,memberId:joined.memberId,draftId:secondDraft},'mcp');
 const result=await call('joint_plan_get',{planId},'mcp');assert.equal(result.participants.length,2);assert.equal(new Set(result.participants.map((p:any)=>p.draft_id)).size,2);
 await call('group_authorize',{operationId:uuid(),memberId:joined.memberId,expectedRevision:2,preparationId:null});await assert.rejects(call('joint_plan_bind',{operationId:uuid(),planId,memberId:joined.memberId,draftId:secondDraft},'mcp'),(e:any)=>e.code==='FORBIDDEN');
 assert.equal((await call('course_get',{courseId:g.courseId})).package.revision,1,'retirar a autorização conjunta preserva o curso pessoal');
});
test('blocos de extensões diferentes, autores distintos, entrada tardia, leases e privacidade de colegas',async()=>{
 const one=await ctx.account(),two=await ctx.account(),other=await ctx.account(),f=await courseFixture(one),g=await courseFixture(two);
 const call=(who:any,name:any,args:any,channel:'app'|'mcp'='app')=>execute(name,args,who,channel) as Promise<any>;
 const blockId=uuid(),canonical={operationId:uuid(),objective:{contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',curriculumVersion:uuid()},sources:[{url:'https://example.org/scope',title:'Escopo sintético',version:'1',sha256:'c'.repeat(64)}],blocks:[{id:blockId,title:'Consultas',topicId:f.topicId,topicTitle:'Consultas SQL',objective:'Escolher registros.',knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[],sourceUrls:['https://example.org/scope']}],publicStructureOnly:true};
 const curriculum=(await call(one,'curriculum_register',canonical)).result.curriculumVersionId;curricula.push(curriculum);
 const block=(screens:any[])=>({id:blockId,title:'Consultas',topicId:f.topicId,screenIds:screens.map(s=>s.id),knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[]});
 await f.call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,plan:{...f.plan,curriculumVersionId:curriculum,learningBlocks:[block(f.screens)]},nextStep:'Revisar fixture.'});await f.publish(3);
 const created=(await call(one,'group_create',{operationId:uuid(),courseId:f.courseId,title:'Grupo sintético',displayName:'Pessoa A'})).result;groups.push(created.groupId);
 const invite=await call(one,'group_invite',{operationId:uuid(),groupId:created.groupId});assert.equal(invite.token.length,48);
 const receipt=await call(one,'operation_get',{operationId:invite.operationId});assert.ok(!JSON.stringify(receipt).includes(invite.token),'segredo fora do recibo');
 // A second author can create a compatible personal course later, with three screens.
 const screens=g.screens.map(s=>({...s,topicId:f.topicId,knowledgeIds:[f.knowledgeId],...(s.activity?{activity:{...s.activity,knowledgeId:f.knowledgeId}}:{})}));screens.push({...screens[0],id:uuid(),title:'Outra comparação sintética'});
 const plan={...g.plan,topics:[{...g.plan.topics[0],id:f.topicId,screenIds:screens.map(s=>s.id)}],curriculumVersionId:curriculum,learningBlocks:[block(screens)]};
 await g.call('course_draft_save',{operationId:uuid(),draftId:g.draftId,expectedRevision:2,plan,screens,nextStep:'Revisar fixture.'});await g.publish(3);
 const joined=(await call(two,'group_join',{operationId:uuid(),courseId:g.courseId,token:invite.token,displayName:'Pessoa B'})).result;
 const p1=(await f.call('course_get',{courseId:f.courseId})).package,p2=(await g.call('course_get',{courseId:g.courseId})).package;
 async function share(who:any,memberId:string,editionId:string,offsetMs=0){const leaseId=uuid(),lease=(await call(who,'group_position_claim',{operationId:uuid(),memberId,leaseId})).result,serverMs=Date.parse(lease.serverNow);assert.ok(Number.isFinite(serverMs),'claim devolve relógio do banco');const args={memberId,leaseId,leaseEpoch:lease.leaseEpoch,editionId,curriculumVersionId:curriculum,learningBlockId:blockId,sequence:1,observedAt:new Date(serverMs+offsetMs).toISOString(),online:true};await call(who,'group_position',args);return args;}
 const position=await share(one,created.memberId,p1.editionId);await share(two,joined.memberId,p2.editionId);
 let state=await call(one,'group_get',{groupId:created.groupId});assert.equal(state.participants.length,2);assert.deepEqual(state.participants.map((p:any)=>p.position.totalScreens).sort(),[2,3]);
 assert.ok(state.participants.every((p:any)=>p.position.learningBlockId===blockId));assert.ok(!JSON.stringify(state.participants).includes(g.profileId));assert.ok(!JSON.stringify(state.participants).includes(g.courseId));assert.ok(!JSON.stringify(state.participants).includes('body'));
 await assert.rejects(call(other,'group_get',{groupId:created.groupId}));await assert.rejects(call(two,'group_get',{groupId:created.groupId},'mcp'));
 assert.equal((await call(one,'group_position',{...position,sequence:2,observedAt:new Date(Date.parse(position.observedAt)-120000).toISOString()})).accepted,false,'evento atrasado não renova presença');
 assert.equal((await call(one,'group_position',position)).accepted,false,'replay não renova presença');
 const next=await share(one,created.memberId,p1.editionId);await assert.rejects(call(one,'group_position',{...position,sequence:3,observedAt:new Date().toISOString()}),(e:any)=>e.code==='CONFLICT');
 await call(one,'group_position',{...next,sequence:2,online:false});state=await call(two,'group_get',{groupId:created.groupId});assert.equal(state.participants.find((p:any)=>p.memberId===created.memberId).position.online,false);
 const ahead=await share(one,created.memberId,p1.editionId,120000);state=await call(two,'group_get',{groupId:created.groupId});assert.equal(state.participants.find((p:any)=>p.memberId===created.memberId).position.online,false,'+2 min não vira presença');assert.equal((await call(one,'group_position',ahead)).accepted,false,'replay futuro não renova presença');
 await share(one,created.memberId,p1.editionId,-120000);state=await call(two,'group_get',{groupId:created.groupId});assert.equal(state.participants.find((p:any)=>p.memberId===created.memberId).position.online,false,'−2 min não vira presença');
 await share(one,created.memberId,p1.editionId);state=await call(two,'group_get',{groupId:created.groupId});assert.equal(state.participants.find((p:any)=>p.memberId===created.memberId).position.online,true,'posição ancorada no relógio do banco volta a ser recente');
 // Neither the API nor SQL accepts a fabricated curriculum position.
 await assert.rejects(transaction(one,db=>db.query('select um.save_group_position($1,$2,$3,$4)',[created.memberId,next.leaseId,next.leaseEpoch,JSON.stringify({...next,sequence:3,curriculumVersionId:uuid()})])));
 await assert.rejects(call(one,'joint_plan_create',{operationId:uuid(),groupId:created.groupId,members:[{memberId:created.memberId,revision:1},{memberId:joined.memberId,revision:1}],knowledgeIds:[f.knowledgeId]},'mcp'));
 await call(one,'group_invite_revoke',{operationId:uuid(),inviteId:invite.result.inviteId});await assert.rejects(call(two,'group_join',{operationId:uuid(),courseId:g.courseId,token:invite.token,displayName:'Pessoa B'}));
 await call(two,'group_leave',{operationId:uuid(),memberId:joined.memberId});assert.equal((await call(one,'group_get',{groupId:created.groupId})).participants.length,1);assert.equal((await g.call('course_get',{courseId:g.courseId})).package.editionId,p2.editionId,'sair não apaga estudo');
 await assert.rejects(call(two,'group_get',{groupId:created.groupId}));
});
