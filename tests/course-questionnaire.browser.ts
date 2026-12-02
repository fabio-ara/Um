import {openStudies} from './navigation-helpers.ts';
import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
test('questionário por código: duas gravações, interrupção, retomada e submissão',async({page})=>{
 const ctx=await localContext({closePool:false}),actor=await ctx.account(),call=(n:any,a:any)=>execute(n,a,actor) as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:false,fields:{name:'Repertório sintético'}})).result.profileId,questionnaireId=uuid();
  await call('questionnaire_save',{operationId:uuid(),profileId,questionnaireId,courseId:null,expectedRevision:0,questions:[{id:'experience',type:'text',prompt:'Que experiência você já tem?',required:false},{id:'time',type:'single_choice',prompt:'Quanto tempo tem por dia?',required:true,options:[{id:'short',label:'20 minutos'},{id:'long',label:'45 minutos'}]}],purposeByQuestion:{experience:'Escolher exemplos familiares',time:'Dimensionar sessões'},planningReference:'Questionário finito de repertório'});
  await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});const issued=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[questionnaireId]});
  await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(issued.code);await page.getByRole('button',{name:'Abrir meu estudo'}).click();await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Responder questionário'}).click();
  await page.getByRole('textbox',{name:'Que experiência você já tem? Opcional'}).fill('Organizo planilhas.');await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.locator('.statusline')).toContainText('Rascunho');
  await page.getByRole('textbox').fill('Organizo planilhas e agendas.');await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();
  expect((await call('questionnaire_get',{questionnaireId})).draft).toBeNull();
  await expect.poll(async()=>{const row=(await ctx.admin.query('select count(*)::int n,max(revision)::int revision from um.questionnaire_drafts where profile_id=$1 and questionnaire_id=$2',[profileId,questionnaireId])).rows[0];return {n:row.n,revision:row.revision};}).toEqual({n:1,revision:2});
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Responder questionário'}).click();await page.getByRole('button',{name:'Pergunta anterior',exact:true}).click();await expect(page.getByRole('textbox')).toHaveValue('Organizo planilhas e agendas.');await page.getByRole('button',{name:'Próxima pergunta',exact:true}).click();await page.getByLabel('20 minutos',{exact:true}).check();await page.getByRole('button',{name:'Enviar respostas',exact:true}).click();await expect(page.locator('.statusline')).toContainText('Respostas enviadas');
  expect((await call('questionnaire_answers',{profileId})).items).toHaveLength(0);const answers=(await ctx.admin.query('select origin,answers from um.questionnaire_answers where profile_id=$1 and questionnaire_id=$2',[profileId,questionnaireId])).rows;expect(answers).toHaveLength(1);expect(answers[0].origin).toBe('study_session');expect(answers[0].answers.experience).toBe('Organizo planilhas e agendas.');
 }finally{await ctx.close();}
});
