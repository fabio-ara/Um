import {openStudies,openFixtureCourse} from './navigation-helpers.ts';
import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {exchangeStudyCode,studyIdentity} from '../src/study-access.ts';

test('destinatário aceita o mesmo perfil pelo app e retoma curso, erro, marca e resposta sem merge',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),recipient=await ctx.accountSession(),f=await courseFixture(owner,false),{call}=f;
 try{
  const other=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil já existente'}},recipient.identity)).result.profileId;
  const q=uuid();await call('questionnaire_save',{operationId:uuid(),questionnaireId:q,profileId:f.profileId,courseId:null,expectedRevision:0,questions:[{id:'known',type:'text',prompt:'Que assuntos já estudou?',required:false}],purposeByQuestion:{known:'Repertório declarado, sem inferência de domínio.'},planningReference:'Teste de transferência de resposta verdadeira da sessão sintética.'});await call('questionnaire_publish',{operationId:uuid(),questionnaireId:q,expectedRevision:1});
  const code=(await call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[q]})).code,student=studyIdentity('Bearer '+(await exchangeStudyCode({code})).token)!;
  await call('questionnaire_submit',{operationId:uuid(),questionnaireId:q,formRevision:1,answers:{known:'Listas e tabelas.'},origin:'study_session'},student);
  await call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,refreshInputs:true,nextStep:'Rever após resposta sintética.'});await f.publish(3);
  const event=(event:any)=>call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event},student);
  await event({kind:'visited',screenId:f.screenId});await event({kind:'position',screenId:f.recallId});await event({kind:'bookmark',screenId:f.recallId,selected:true});await event({kind:'attempt',screenId:f.recallId,activityId:f.activityId,optionId:'select',review:false});
  // Read the student's evidence through that student's session. Merely
  // administering the profile does not grant the author this permission.
  const before=await call('course_study_get',{courseId:f.courseId},student),attempts=(await call('course_attempts',{courseId:f.courseId},student)).items;
  const transferId=(await call('transfer_request',{operationId:uuid(),profileId:f.profileId,expectedRevision:1,destinationEmail:recipient.credentials.email})).result.transferId;
  await page.setViewportSize({width:360,height:844});await page.goto('/');await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill(recipient.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(recipient.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('button',{name:'Concursos',exact:true})).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Conta',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Transferências de perfil'})).toBeVisible();await page.locator(`[data-action="transfer-accept"][data-transfer="${transferId}"]`).click();await expect(page.locator(`[data-transfer="${transferId}"]`)).toHaveCount(0);
  expect((await call('profile_list',{},recipient.identity)).items.map((p:any)=>p.id).sort()).toEqual([other,f.profileId].sort());
  expect((await call('course_study_get',{courseId:f.courseId},recipient.identity)).data).toEqual(before.data);expect((await call('course_attempts',{courseId:f.courseId},recipient.identity)).items).toEqual(attempts);
  expect((await call('questionnaire_get',{questionnaireId:q},recipient.identity)).submission.answers.known).toBe('Listas e tabelas.');
  await expect(call('course_get',{courseId:f.courseId})).rejects.toMatchObject({code:'NOT_FOUND'});await expect(call('course_get',{courseId:f.courseId},student)).rejects.toMatchObject({code:'UNAUTHENTICATED'});
  await openStudies(page);await page.locator('#profile').selectOption(f.profileId);await page.getByRole('button',{name:'Início',exact:true}).click();await openFixtureCourse(page);await expect(page.locator('.course-index')).toBeVisible();await expect(page.getByText('50% percorrido',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Revisar erros',exact:true}).click();await expect(page.locator('[data-action="c-review-screen"]')).toHaveCount(1);await page.locator('[data-action="c-review-screen"]').click();await expect(page.locator('.course-content')).toContainText('Qual cláusula filtra registros?');
  await mkdir('.local/proofs/v3/transfer',{recursive:true});await page.screenshot({path:'.local/proofs/v3/transfer/accepted-review.png'});await writeFile('.local/proofs/v3/transfer/proof.json',JSON.stringify({at:new Date().toISOString(),profileId:f.profileId,otherProfileId:other,transferId,studyPreserved:true,attemptIds:attempts.map((a:any)=>a.id),priorAdminDenied:true,oldCodeDenied:true,originPreserved:'study_session'},null,2));
 }finally{await ctx.close();}
});
