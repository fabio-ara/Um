import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';

test('questionário mantém a origem e aguarda o rascunho ao voltar pelo formulário ou cabeçalho',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 const call=(task:any,args:any)=>execute(task,args,account.identity,'app') as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Origem sintética'}})).result.profileId;
  const preparationId=(await call('preparation_request',{operationId:uuid(),profileId,objective:{purpose:'contest',contest:'Concurso sintético',role:'Cargo sintético',discipline:'Informática',noticeUrl:'',goal:''}})).result.preparationId;
  await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[],recipient:'chatgpt',understandsDisclosure:true});
  const questionnaireId=uuid();await call('questionnaire_save',{operationId:uuid(),profileId,questionnaireId,preparationId,courseId:null,contextIds:[],expectedRevision:0,questions:[{id:'context',type:'text',prompt:'Qual situação você deseja explicar?',required:false}],purposeByQuestion:{context:'Selecionar uma relação para a explicação'},planningReference:'Regressão de retorno à preparação.'});
  await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
  await page.goto('/');await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('button',{name:'Concursos',exact:true}).click();await page.getByRole('button',{name:/Concurso sintético/}).click();await page.locator('[data-action=discipline]').click();await page.getByRole('button',{name:'Abrir perguntas e preparação de Informática',exact:true}).click();
  for(const exit of ['form','header']){
   await page.getByRole('button',{name:'Consultar ou responder perguntas',exact:true}).click();
   const text='Rascunho sintético pela saída '+exit;await page.getByRole('textbox').fill(text);
   let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});let held=false;
   await page.route('**/api/questionnaire_draft',async route=>{held=true;await gate;await route.continue();});
   await (exit==='form'?page.getByRole('button',{name:'Voltar aos estudos',exact:true}):page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true})).click();
   await expect.poll(()=>held).toBe(true);await expect(page.getByRole('textbox')).toHaveValue(text);
   release();await expect(page.getByRole('button',{name:'Consultar ou responder perguntas',exact:true})).toBeVisible();await page.unroute('**/api/questionnaire_draft');
   expect((await call('questionnaire_get',{questionnaireId})).draft.answers.context).toBe(text);
   await page.getByRole('button',{name:'Consultar ou responder perguntas',exact:true}).click();await expect(page.getByRole('textbox')).toHaveValue(text);
   await page.getByRole('button',{name:'Voltar aos estudos',exact:true}).click();await expect(page.getByRole('button',{name:'Consultar ou responder perguntas',exact:true})).toBeVisible();
  }
 }finally{await ctx.close();}
});
