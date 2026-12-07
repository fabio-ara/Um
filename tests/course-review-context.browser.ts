import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {openFixtureCourse} from './navigation-helpers.ts';

test('revisão conserva os dados da aplicação e oculta a explicação da recuperação até a tentativa',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),f=await courseFixture(owner,false);
 try{
  const applicationKnowledge=uuid();
  f.screens[0].blocks=[{type:'text',text:'Some apenas os chamados pendentes da tabela.'},{type:'table',headers:['Chamado','Situação','Minutos'],rows:[['A','Pendente','8'],['B','Concluído','6'],['C','Pendente','5'],['D','Pendente','4']]}];
  f.screens[0].knowledgeIds=[applicationKnowledge];
  f.screens[0].activity={id:uuid(),revision:1,knowledgeId:applicationKnowledge,kind:'application',prompt:'Qual é o total dos chamados pendentes?',options:[{id:'all',text:'23 minutos',feedback:'Inclui os seis minutos do chamado concluído.'},{id:'pending',text:'17 minutos',feedback:'A, C e D: 8 + 5 + 4 = 17 minutos.'}],correctOptionId:'pending'};
  f.screens[1].blocks=[{type:'concept',term:'Cláusula WHERE',definition:'WHERE seleciona as linhas que satisfazem uma condição.'}];
  await f.call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,screens:f.screens,nextStep:'Conferir aplicação com tabela e recuperação sem antecipar definição.'});await f.publish(3);
  const code=(await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[]})).code;
  await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await openFixtureCourse(page);
  await page.getByRole('button',{name:'Consultas SQL 0%',exact:true}).click();await expect(page.getByRole('cell',{name:'Concluído',exact:true})).toBeVisible();
  await page.getByLabel('23 minutos',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade',exact:true}).click();await expect(page.getByRole('heading',{name:'Confira as alternativas'})).toBeVisible();
  await page.getByRole('button',{name:'Próxima tela',exact:true}).click();await expect(page.getByRole('heading',{name:'Recuperação de memória'})).toBeVisible();await expect(page.getByText('WHERE seleciona as linhas que satisfazem uma condição.',{exact:true})).toHaveCount(0);
  await page.getByLabel('FROM',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade',exact:true}).click();await expect(page.getByRole('heading',{name:'Confira as alternativas'})).toBeVisible();
  await page.getByRole('tab',{name:'Índice',exact:true}).click();await page.getByRole('button',{name:'Revisar erros',exact:true}).click();
  await page.getByRole('button',{name:'Escolher cursos por instituição',exact:true}).click();
  // These operands were missing in the hosted reader. The answer cannot be
  // recovered from a prior attempt or supplied through a test-side API.
  await expect(page.getByRole('cell',{name:'Concluído',exact:true})).toBeVisible();await expect(page.getByRole('row',{name:'D Pendente 4'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Resposta correta',exact:true})).toHaveCount(0);
  await page.getByLabel('17 minutos',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade',exact:true}).click();await expect(page.getByRole('heading',{name:'Resposta correta'})).toBeVisible();
  await page.getByRole('button',{name:'Voltar à revisão',exact:true}).click();await expect(page.getByRole('button',{name:'Escolher cursos por instituição',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Filtrar registros',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Recuperação de memória',exact:true})).toBeVisible();await expect(page.getByText('WHERE seleciona as linhas que satisfazem uma condição.',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Fonte 1',exact:true})).toHaveCount(0);
  await page.getByLabel('WHERE',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade',exact:true}).click();await expect(page.getByRole('heading',{name:'Resposta correta'})).toBeVisible();await expect(page.getByText('WHERE seleciona as linhas que satisfazem uma condição.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Voltar à revisão',exact:true}).click();await expect(page.getByText('Nenhum erro pendente de revisão.',{exact:true})).toBeVisible();
 }finally{await ctx.close();}
});
