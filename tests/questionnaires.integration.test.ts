import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {courseFixture} from './course-fixture.ts';
import {transaction} from '../src/db.ts';
const ctx=await localContext();after(ctx.close);

test('revisão independente: RLS de convite, criação concorrente e curso fora do perfil são conferidos no banco real',async()=>{
 const owner=await ctx.account(),stranger=await ctx.account(),f=await courseFixture(owner,false),other=await courseFixture(owner),{call}=f;
 const invite=await call('invite_create',{operationId:uuid(),profileId:f.profileId});await assert.rejects(call('invite_revoke',{operationId:uuid(),inviteId:invite.result.inviteId},stranger),(e:any)=>e.code==='NOT_FOUND');assert.equal((await ctx.admin.query('select revoked from um.invites where id=$1',[invite.result.inviteId])).rows[0].revoked,false);
 const questionnaireId=uuid(),definition={questionnaireId,profileId:f.profileId,courseId:f.courseId,expectedRevision:0,questions:[{id:'q',type:'text',prompt:'Qual exemplo conhece?',required:false}],purposeByQuestion:{q:'Repertório pertinente'},planningReference:'Fixture adversarial W12.'};
 await ctx.admin.query('begin');await ctx.admin.query('select id from um.profiles where id=$1 for update',[f.profileId]);
 const pending=[0,1].map(()=>call('questionnaire_save',{...definition,operationId:uuid()}).then(value=>({value,error:null}),error=>({value:null,error})));
 try{let count=0;for(let i=0;i<100;i++){await ctx.admin.query('select pg_stat_clear_snapshot()');count=Number((await ctx.admin.query("select count(*) from pg_stat_activity where application_name='um' and wait_event_type='Lock' and query like '%um.profiles%'")).rows[0].count);if(count>=2)break;await new Promise(r=>setTimeout(r,20));}assert.ok(count>=2);}finally{await ctx.admin.query('commit');}
 const results=await Promise.all(pending);assert.equal(results.filter(r=>!r.error).length,1);assert.equal(results.find(r=>r.error)!.error.code,'CONFLICT');assert.equal(results.find(r=>r.error)!.error.status,409);
 const wrong=uuid();await assert.rejects(call('questionnaire_save',{...definition,questionnaireId:wrong,courseId:other.courseId,operationId:uuid()}),(e:any)=>e.code==='SCOPE'&&e.status===403);assert.equal((await ctx.admin.query('select id from um.questionnaires where id=$1',[wrong])).rowCount,0);
 await assert.rejects(transaction(owner,db=>db.query('insert into um.questionnaires(id,profile_id,course_id,revision,definition) values($1,$2,$3,1,$4)',[wrong,f.profileId,other.courseId,JSON.stringify({})])),(e:any)=>e.code==='23503','FK composta continua a proteger o SQL direto.');
});

test('questionário independente: ramos finitos, CAS, descarte de resposta oculta e origem real',async()=>{
 const actor=await ctx.account();const call=(task:any,args:any)=>execute(task,args,actor) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil sintético'}})).result.profileId;
 const questionnaireId=uuid(),questions=[
  {id:'area',type:'single_choice',prompt:'Qual assunto já estudou?',required:true,options:[{id:'math',label:'Matemática'},{id:'history',label:'História'}]},
  {id:'detail',type:'text',prompt:'O que estudou em matemática?',required:false,showWhen:{questionId:'area',operator:'equals',values:['math']}},
 ];
 const save={operationId:uuid(),questionnaireId,profileId,courseId:null,expectedRevision:0,questions,purposeByQuestion:{area:'Identificar repertório declarado',detail:'Escolher exemplos pertinentes'},planningReference:'Formulário sintético independente',maxQuestions:2};
 await call('questionnaire_save',save);await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
 const draft=(revision:number,answers:any)=>call('questionnaire_draft',{operationId:uuid(),questionnaireId,formRevision:1,expectedRevision:revision,answers});
 assert.equal((await draft(0,{area:'math',detail:'Álgebra'})).result.draftRevision,1);
 assert.equal((await draft(1,{area:'history',detail:'Resposta que saiu do ramo'})).result.draftRevision,2);
 await assert.rejects(draft(1,{area:'math',detail:'Concorrente'}),(e:any)=>e.code==='CONFLICT');
 assert.deepEqual((await call('questionnaire_get',{questionnaireId})).draft.answers,{area:'history'});
 // Consolidation v2.1 moves every student submission to the app. Legacy Chat
 // submission is replaced by this real app-origin proof plus an MCP denial.
 await assert.rejects(execute('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,origin:'account_app',answers:{area:'history'}},actor,'mcp'),(e:any)=>e.code==='FORBIDDEN');
 const submitted=await call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,origin:'account_app',answers:{area:'history',detail:'Não deve ser persistida'}});
 const answer=(await call('questionnaire_answers',{profileId,questionnaireId})).items.find((x:any)=>x.id===submitted.result.submissionId);
 assert.equal(answer.origin,'account_app');assert.deepEqual(answer.answers,{area:'history'});
 const excessive=uuid();await assert.rejects(call('questionnaire_save',{...save,operationId:uuid(),questionnaireId:excessive,maxQuestions:1}),(e:any)=>e.code==='QUESTION_BUDGET_EXCEEDED');
 assert.equal((await call('questionnaire_list',{profileId})).items.some((x:any)=>x.id===excessive),false);
 await assert.rejects(call('questionnaire_save',{...save,operationId:uuid(),questionnaireId:uuid(),questions:[questions[1],questions[0]]}),(e:any)=>e.code==='CONDITION_NOT_PREVIOUS');
});

test('resposta concorrente não usa revisão superada; edição e rascunho disputam o mesmo perfil',async()=>{
 const actor=await ctx.account(),call=(task:any,args:any)=>execute(task,args,actor) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Concorrência sintética'}})).result.profileId,questionnaireId=uuid();
 const definition={questionnaireId,profileId,courseId:null,questions:[{id:'q',type:'text',prompt:'Qual exemplo conhece?',required:false}],purposeByQuestion:{q:'Repertório declarado'},planningReference:'Prova de concorrência'};
 await call('questionnaire_save',{...definition,operationId:uuid(),expectedRevision:0});await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
 await ctx.admin.query('begin');await ctx.admin.query('select id from um.questionnaires where id=$1 for update',[questionnaireId]);
 const pending=call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,origin:'account_app',answers:{q:'Resposta real da fixture'}}).then(value=>({value,error:null}),error=>({value:null,error}));
 try{
  let waiting=false;for(let n=0;n<100;n++){await ctx.admin.query('select pg_stat_clear_snapshot()');waiting=Number((await ctx.admin.query("select count(*) from pg_stat_activity where application_name='um' and wait_event_type='Lock' and query like '%insert into um.questionnaire_answers%'")).rows[0].count)>0;if(waiting)break;await new Promise(r=>setTimeout(r,20));}assert.ok(waiting,'Resposta disputa o bloqueio real da revisão.');
  await ctx.admin.query('update um.questionnaires set revision=2,published=false,definition=jsonb_set(definition,\'{revision}\',\'2\') where id=$1',[questionnaireId]);
 }finally{await ctx.admin.query('commit');}
 assert.equal((await pending).error?.code,'CONFLICT');assert.equal((await call('questionnaire_answers',{profileId,questionnaireId})).items.length,0);
 await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:2});
 await call('questionnaire_draft',{operationId:uuid(),questionnaireId,formRevision:2,expectedRevision:0,answers:{q:'Inicial'}});
 await ctx.admin.query('begin');await ctx.admin.query('select id from um.profiles where id=$1 for update',[profileId]);
 const draft=call('questionnaire_draft',{operationId:uuid(),questionnaireId,formRevision:2,expectedRevision:1,answers:{q:'Concorrente'}}).then(value=>({value,error:null}),error=>({value:null,error}));
 const save=call('questionnaire_save',{...definition,operationId:uuid(),expectedRevision:2}).then(value=>({value,error:null}),error=>({value:null,error}));
 try{
  let waiting=0;for(let n=0;n<100;n++){await ctx.admin.query('select pg_stat_clear_snapshot()');waiting=Number((await ctx.admin.query("select count(*) from pg_stat_activity where application_name='um' and wait_event_type='Lock' and query like '%um.profiles%'")).rows[0].count);if(waiting>=2)break;await new Promise(r=>setTimeout(r,20));}assert.ok(waiting>=2,'Ambos escritores devem adquirir o perfil antes das linhas do formulário/rascunho.');
 }finally{await ctx.admin.query('commit');}
 const [d,s]=await Promise.all([draft,save]);assert.equal(s.error,null);if(d.error)assert.equal(d.error.code,'CONFLICT');
 const current=await call('questionnaire_get',{questionnaireId});assert.equal(current.definition.revision,3);assert.equal(current.published,false);assert.equal(current.draft,null);
});
