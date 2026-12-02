import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
const ctx=await localContext();after(ctx.close);
const code=(expected:string)=>(e:any)=>e.code===expected;

test('dois perfis próprios e um terceiro: contexto separa declaração, diagnóstico e percurso; exclusão tem alcance explícito',async()=>{
 const owner=await ctx.account(),a=await courseFixture(owner),b=await courseFixture(owner),third=await courseFixture(owner,false),{call}=a;
 const p=await call('profile_get',{profileId:a.profileId});await call('profile_edit',{operationId:uuid(),profileId:a.profileId,expectedRevision:p.revision,fields:{formation:'Letras, declaração sintética',knowledge:'Conheço tabelas simples.'},fieldEvidence:{formation:{kind:'context',origin:'holder_declaration'},knowledge:{kind:'declared_knowledge',origin:'holder_declaration'}}});
 const form=uuid();await call('questionnaire_save',{operationId:uuid(),questionnaireId:form,profileId:a.profileId,courseId:a.courseId,expectedRevision:0,questions:[{id:'origin',type:'single_choice',prompt:'Qual cláusula indica a origem?',required:true,options:[{id:'from',label:'FROM'},{id:'where',label:'WHERE'}]}],purposeByQuestion:{origin:'Distinguir origem de filtragem; não inferir habilidade pela formação.'},planningReference:'Diagnóstico finito de teste.'});await call('questionnaire_publish',{operationId:uuid(),questionnaireId:form,expectedRevision:1});await call('questionnaire_submit',{operationId:uuid(),questionnaireId:form,formRevision:1,answers:{origin:'where'},origin:'account_app'});
 await call('course_draft_save',{operationId:uuid(),draftId:a.draftId,expectedRevision:2,refreshInputs:true,nextStep:'Conferir entradas distintas antes da publicação.'});await a.publish(3);
 await call('course_study_event',{operationId:uuid(),courseId:a.courseId,publicationRevision:1,event:{kind:'visited',screenId:a.screenId}});await call('course_study_event',{operationId:uuid(),courseId:a.courseId,publicationRevision:1,event:{kind:'attempt',screenId:a.recallId,activityId:a.activityId,optionId:'select',review:false}});
 const profiles=(await call('profile_list',{})).items;assert.equal(profiles.length,3);assert.equal(profiles.filter((x:any)=>x.holderId===owner.id).length,2);assert.equal(profiles.find((x:any)=>x.id===third.profileId).holderId,null);
 const context=await call('profile_context',{profileId:a.profileId});assert.equal(context.profile.field_evidence.formation.kind,'context');assert.equal(context.profile.field_evidence.knowledge.kind,'declared_knowledge');assert.equal(context.submissions[0].origin,'account_app');assert.equal(context.attempts[0].correct,false);assert.match(context.interpretation,/não demonstram domínio/);
 for(const other of [b,third]){const c=await call('profile_context',{profileId:other.profileId});assert.equal(c.submissions.length,0);assert.equal(c.attempts.length,0);assert.equal(c.profile.fields.formation,undefined);assert.deepEqual(c.courses.map((x:any)=>x.id),[other.courseId]);}
 const changed=await call('profile_edit',{operationId:uuid(),profileId:a.profileId,expectedRevision:context.profile.revision,removeFields:['formation']});assert.match(changed.result.remainingCopies,/cursos, respostas e fontes/);assert.equal((await call('profile_context',{profileId:a.profileId})).profile.fields.formation,undefined);assert.ok((await call('course_get',{courseId:a.courseId})).package);
 await assert.rejects(call('profile_edit',{operationId:uuid(),profileId:a.profileId,expectedRevision:context.profile.revision,fields:{formation:'Sobrescrita obsoleta'}}),code('CONFLICT'));
 await call('profile_edit',{operationId:uuid(),profileId:a.profileId,expectedRevision:changed.result.revision,removeFields:['knowledge'],derivedData:'delete_courses_and_answers'});
 const deleted=await call('profile_context',{profileId:a.profileId});assert.equal(deleted.courses.length,0);assert.equal(deleted.submissions.length,0);assert.ok(await call('source_get',{sourceId:a.sourceId}));assert.ok(await call('course_get',{courseId:b.courseId}));assert.ok(await call('course_get',{courseId:third.courseId}));
});

test('falha na ativação reverte edição e recibo; leitor paralelo vê somente publicação completa',async()=>{
 const f=await courseFixture(await ctx.account()),{call}=f;await f.publish();
 const draftId=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,nextStep:'Atualização transacional de teste.'})).result.draftId;
 await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision:1});await call('course_review_read',{operationId:uuid(),draftId,expectedRevision:1});await call('course_inspect',{operationId:uuid(),draftId,expectedRevision:1,report:await f.reportFor(1,draftId)});
 const name='test_activation_'+uuid().replaceAll('-',''),args={operationId:uuid(),draftId,expectedRevision:1};
 // Test-owned trigger in the asserted local database; targets only this fixture.
 await ctx.admin.query(`create function um.${name}() returns trigger language plpgsql as $$ begin if new.id='${f.courseId}'::uuid then raise exception 'controlled-activation-failure'; end if; return new; end $$`);
 try{
  await ctx.admin.query(`create trigger ${name} before update of active_revision on um.courses for each row execute function um.${name}()`);
  try{await assert.rejects(call('course_publish',args),/controlled-activation-failure/);}finally{await ctx.admin.query(`drop trigger ${name} on um.courses`);}
  assert.equal((await call('course_get',{courseId:f.courseId})).package.revision,1);assert.equal((await ctx.admin.query('select count(*)::int n from um.course_publications where course_id=$1',[f.courseId])).rows[0].n,1);assert.equal((await ctx.admin.query('select id from um.operations where id=$1',[args.operationId])).rowCount,0);
  await ctx.admin.query('begin');await ctx.admin.query('select id from um.courses where id=$1 for update',[f.courseId]);
  const pending=call('course_publish',args).then(value=>({value,error:null}),error=>({value:null,error}));
  try{let waiting=false;for(let i=0;i<100;i++){await ctx.admin.query('select pg_stat_clear_snapshot()');waiting=Number((await ctx.admin.query("select count(*) from pg_stat_activity where application_name='um' and wait_event_type='Lock' and query like '%um.courses%'")).rows[0].count)>0;if(waiting)break;await new Promise(r=>setTimeout(r,20));}assert.ok(waiting);const previous=await call('course_get',{courseId:f.courseId});assert.equal(previous.package.revision,1);assert.equal(previous.package.screens.length,2);}finally{await ctx.admin.query('commit');}
  const result=await pending;assert.equal(result.error,null);assert.deepEqual(await call('course_publish',args),result.value);const current=await call('course_get',{courseId:f.courseId});assert.equal(current.package.revision,2);assert.equal(current.package.screens.length,2);assert.equal((await ctx.admin.query('select count(*)::int n from um.course_publications where course_id=$1',[f.courseId])).rows[0].n,2);
 }finally{await ctx.admin.query(`drop function um.${name}()`);}
});

test('remoção e substituição localizadas mantêm histórico sem transferir progresso a conteúdo novo',async()=>{
 const f=await courseFixture(await ctx.account()),{call}=f;await f.publish();
 for(const screenId of [f.screenId,f.recallId])await call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'visited',screenId}});
 await call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'bookmark',screenId:f.recallId,selected:true}});
 const old=(await call('course_get',{courseId:f.courseId})).package;
 const draftId=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,nextStep:'Remover tela e substituir conteúdo.'})).result.draftId,newId=uuid();
 const screens=[{...f.screens[0],blocks:[{type:'text',text:'Uma nova explicação material exige nova passagem; SELECT define a projeção das colunas.'}]},{...f.screens[1],id:newId,activity:{...f.screens[1].activity!,id:uuid()}}],plan={...f.plan,topics:f.plan.topics.map(t=>({...t,screenIds:[f.screenId,newId]})),requirements:f.plan.requirements.map(r=>({...r,screenIds:[f.screenId,newId]}))};
 await call('course_draft_save',{operationId:uuid(),draftId,expectedRevision:1,plan,screens,remove:[f.recallId],nextStep:'Reabrir toda a edição atualizada.'});
 await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision:2});await call('course_review_read',{operationId:uuid(),draftId,expectedRevision:2});
 const report={...await f.reportFor(2,draftId),requirements:plan.requirements.map(r=>({requirementId:r.id,screens:r.screenIds.map(screenId=>({screenId,relationship:'Contrato sintético após exclusão explícita.',evidence:'Projeção e pergunta persistidas na edição nova.'}))}))};
 await call('course_inspect',{operationId:uuid(),draftId,expectedRevision:2,report});await call('course_publish',{operationId:uuid(),draftId,expectedRevision:2});
 const current=(await call('course_get',{courseId:f.courseId})).package,state=(await call('course_study_get',{courseId:f.courseId})).data;
 assert.ok(!current.screens.some((s:any)=>s.id===f.recallId));assert.ok(state.bookmarks[f.recallId]);assert.ok(state.visited[f.recallId+':'+old.screenHashes[f.recallId]]);assert.equal(state.visited[f.screenId+':'+current.screenHashes[f.screenId]],undefined);assert.equal(state.visited[newId+':'+current.screenHashes[newId]],undefined);
 assert.ok((await call('profile_export_page',{profileId:f.profileId,section:'coursePublications'})).items.some((p:any)=>p.revision===1));
});

test('parecer exige cada tela, vínculo e fonte; recibo antigo não prova leitura da nova revisão',async()=>{
 const f=await courseFixture(await ctx.account()),{call}=f;
 const draftId=f.draftId,expectedRevision=2;
 await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision});
 await call('course_review_read',{operationId:uuid(),draftId,expectedRevision});
 for(const report of [
  {...f.report,screens:f.report.screens.slice(1)},
  {...f.report,screens:f.report.screens.map((s,i)=>i? s:{...s,hash:'0'.repeat(64)})},
  {...f.report,requirements:f.report.requirements.map(r=>({...r,screens:r.screens.slice(1)}))},
  {...f.report,sources:f.report.sources.map(s=>({...s,revision:2}))},
 ])await assert.rejects(call('course_inspect',{operationId:uuid(),draftId,expectedRevision,report}),code('REVIEW_COVERAGE'));
 await call('course_inspect',{operationId:uuid(),draftId,expectedRevision,report:f.report});
 await call('course_draft_save',{operationId:uuid(),draftId,expectedRevision,plan:f.plan,nextStep:'Rever o índice e todos os itens na revisão exata.'});
 await assert.rejects(call('course_publish',{operationId:uuid(),draftId,expectedRevision:3}),code('REVIEW_REQUIRED'));
 await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision:3});
 await assert.rejects(call('course_inspect',{operationId:uuid(),draftId,expectedRevision:3,report:f.report}),code('READ_REQUIRED'));
 await call('course_review_read',{operationId:uuid(),draftId,expectedRevision:3,limit:1});
 await assert.rejects(call('course_inspect',{operationId:uuid(),draftId,expectedRevision:3,report:f.report}),code('READ_REQUIRED'));
 await call('course_review_read',{operationId:uuid(),draftId,expectedRevision:3,offset:1,limit:1});
 await call('course_inspect',{operationId:uuid(),draftId,expectedRevision:3,report:f.report});
 await call('course_publish',{operationId:uuid(),draftId,expectedRevision:3});
 assert.equal((await call('course_get',{courseId:f.courseId})).package.revision,1);
});

test('Q1/Q2 distintos, nova rodada e edições preservam pendências pertinentes e progresso real',async()=>{
 const f=await courseFixture(await ctx.account()),{call}=f,screen2=uuid(),knowledge2=uuid(),activity2=uuid();
 const q2={...f.screens[1],id:screen2,knowledgeIds:[knowledge2],title:'Escolher uma origem',activity:{...f.screens[1].activity!,id:activity2,knowledgeId:knowledge2,prompt:'Qual cláusula indica a tabela de origem?',correctOptionId:'from'}};
 const plan={...f.plan,topics:f.plan.topics.map(t=>({...t,screenIds:[...t.screenIds,screen2]})),requirements:f.plan.requirements.map(r=>({...r,screenIds:[...r.screenIds,screen2]}))};
 await call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,screens:[q2],plan,nextStep:'Conferir conhecimentos distintos.'});
 const publish=async(draftId:string,revision:number)=>{
  await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision:revision});await call('course_review_read',{operationId:uuid(),draftId,expectedRevision:revision});
  const report={...await f.reportFor(revision,draftId),requirements:plan.requirements.map(r=>({requirementId:r.id,screens:r.screenIds.map(screenId=>({screenId,relationship:'Fixture técnica de conhecimentos distintos.',evidence:'Pergunta e retorno persistidos.'}))}))};
  await call('course_inspect',{operationId:uuid(),draftId,expectedRevision:revision,report});await call('course_publish',{operationId:uuid(),draftId,expectedRevision:revision});
 };
 await publish(f.draftId,3);
 const event=(event:any,publicationRevision=1)=>call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision,event});
 const attempt=(second:boolean,optionId:string,review=false,revision=1)=>event({kind:'attempt',screenId:second?screen2:f.recallId,activityId:second?activity2:f.activityId,optionId,review},revision);
 const state=async()=>(await call('course_study_get',{courseId:f.courseId})).data;
 await event({kind:'position',screenId:screen2});assert.equal(Object.keys((await state()).visited??{}).length,0);
 await event({kind:'visited',screenId:screen2});await event({kind:'visited',screenId:screen2});
 assert.equal(Object.keys((await state()).visited).length,1,'Concluir a última tela conta só ela; saltos não visitam intermediárias.');
 await event({kind:'bookmark',screenId:f.screenId,selected:true});
 await attempt(false,'select');await attempt(true,'where');assert.deepEqual(Object.keys((await state()).review).sort(),[f.knowledgeId,knowledge2].sort());
 await attempt(false,'where');assert.deepEqual(Object.keys((await state()).review),[knowledge2]);
 await attempt(true,'where');assert.equal(Object.keys((await state()).review).length,1);
 await attempt(false,'select');assert.equal(Object.keys((await state()).review).length,2);
 await attempt(false,'where',true);await attempt(true,'from',true);assert.deepEqual((await state()).review,{});
 assert.ok((await state()).bookmarks[f.screenId]);assert.equal((await call('course_attempts',{courseId:f.courseId})).items.length,7);
 const before=(await call('course_get',{courseId:f.courseId})).package;
 const d=(await call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,nextStep:'Corrigir explicação, sem declarar learningRevision.'})).result.draftId;
 await call('course_draft_save',{operationId:uuid(),draftId:d,expectedRevision:1,screens:[{...q2,blocks:[{type:'text',text:'Explicação material acrescentada: FROM estabelece a origem da consulta.'}]}],nextStep:'Reabrir e inspecionar.'});
 await publish(d,2);const current=(await call('course_get',{courseId:f.courseId})).package;
 assert.notEqual(current.screenHashes[screen2],before.screenHashes[screen2]);assert.equal((await state()).visited[`${screen2}:${current.screenHashes[screen2]}`],undefined);
 await attempt(true,'where',false,2);await attempt(true,'from',true,1);assert.ok((await state()).review[knowledge2],'Acerto atrasado da edição antiga não resolve erro da nova.');
});

test('relato do administrador não pode forjar titular por API ou SQL; campos removidos perdem procedência',async()=>{
 const actor=await ctx.account(),call=(name:any,args:any)=>execute(name,args,actor) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),fields:{name:'Terceiro sintético',experience:'Contexto relatado'},fieldEvidence:{experience:{kind:'declared_knowledge',origin:'administrator_report'}}})).result.profileId;
 await assert.rejects(call('profile_update',{operationId:uuid(),profileId,expectedRevision:1,fields:{experience:'Falsa declaração'},fieldEvidence:{experience:{kind:'declared_knowledge',origin:'holder_declaration'}}}),code('RESPONDENT'));
 const questionnaireId=uuid();await call('questionnaire_save',{operationId:uuid(),questionnaireId,profileId,courseId:null,expectedRevision:0,questions:[{id:'q',type:'text',prompt:'Qual contexto você deseja registrar?',required:false}],purposeByQuestion:{q:'Conhecer o repertório real'},planningReference:'Fixture de procedência'});
 await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
 await assert.rejects(call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,answers:{q:'Falso titular'},origin:'account_app'}),code('RESPONDENT'));
 await assert.rejects(transaction(actor,db=>db.query("insert into um.questionnaire_answers(questionnaire_id,profile_id,form_revision,origin,respondent_id,answers) values($1,$2,1,'holder_chat',$3,'{}')",[questionnaireId,profileId,actor.id])),/RESPONDENT/);
 await assert.rejects(call('questionnaire_draft',{operationId:uuid(),questionnaireId,formRevision:1,expectedRevision:0,answers:{q:'Falso rascunho do estudante'}}),code('RESPONDENT'));
 // Relatos administrativos continuam campos com procedência, nunca respostas do estudante.
 await assert.rejects(call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,answers:{q:'Relato identificado'},origin:'administrator_report'}),code('VALIDATION'));
 assert.equal((await call('profile_get',{profileId})).fieldEvidence.experience.origin,'administrator_report');
 assert.equal((await call('questionnaire_get',{questionnaireId})).submission,null);
 await call('profile_edit',{operationId:uuid(),profileId,expectedRevision:1,removeFields:['experience']});
 const p=await call('profile_get',{profileId});assert.equal(p.fields.experience,undefined);assert.equal(p.fieldEvidence.experience,undefined);
});

test('edição concorrente dos metadados não publica um retrato anterior à aquisição do bloqueio',async()=>{
 const f=await courseFixture(await ctx.account()),{call}=f;await call('course_production_complete',{operationId:uuid(),draftId:f.draftId,expectedRevision:2});await call('course_review_read',{operationId:uuid(),draftId:f.draftId,expectedRevision:2});await call('course_inspect',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,report:f.report});
 await ctx.admin.query('begin');await ctx.admin.query('select id from um.profiles where id=$1 for update',[f.profileId]);
 const pending=call('course_publish',{operationId:uuid(),draftId:f.draftId,expectedRevision:2}).then(value=>({value,error:null}),error=>({value:null,error}));
 try{
  let waiting=false;for(let n=0;n<100;n++){await ctx.admin.query('select pg_stat_clear_snapshot()');waiting=Number((await ctx.admin.query("select count(*) from pg_stat_activity where application_name='um' and wait_event_type='Lock' and query like '%um.profiles%'")).rows[0].count)>0;if(waiting)break;await new Promise(r=>setTimeout(r,20));}assert.ok(waiting,'Publicação deve disputar o bloqueio real do perfil.');
  const c=(await call('course_get',{courseId:f.courseId})).course;await call('course_update',{operationId:uuid(),courseId:f.courseId,expectedRevision:c.revision,title:'Título concorrente',metadata:{...c.metadata,noticeVersion:'2'}});
 }finally{await ctx.admin.query('commit');}
 const result=await pending;assert.equal(result.error?.code,'STALE_INPUTS');assert.equal((await call('course_get',{courseId:f.courseId})).package,null);
});
