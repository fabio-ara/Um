import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {openStudies,openContestEditions} from './navigation-helpers.ts';

test.setTimeout(60000);
async function home(page:Page){if(!await page.getByRole('button',{name:'Estudar',exact:true}).isVisible())await page.getByRole('button',{name:'Início',exact:true}).click();await openContestEditions(page);}

test('biblioteca por código conserva cursos e repertório durante falha de rede com indicador online',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),f=await courseFixture(owner,false);
 try{
  await f.publish();
  const issued=await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[],repertoireAccess:true});
  await page.goto('/');await page.getByRole('button',{name:'Usar código',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(issued.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await openStudies(page);await expect(page.getByRole('button',{name:'Meu repertório',exact:true})).toBeVisible();
  await home(page);
  const open=()=>page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`);
  await expect(open()).toBeVisible();
  await open().click();await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.route('**/api/**',route=>route.abort('failed'));await page.reload();
  expect(await page.evaluate(()=>navigator.onLine)).toBe(true);
  await openContestEditions(page);
  await expect(open()).toBeVisible();await expect(page.getByRole('alert')).toHaveCount(0);
  await open().click();await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.unroute('**/api/**');
  await f.call('study_code_update',{operationId:uuid(),profileId:f.profileId,codeId:issued.result.codeId,expectedRevision:1,courseIds:[],questionnaireIds:[],repertoireAccess:false,revoked:true});
  await page.reload();await expect(page.getByRole('button',{name:'Usar código',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).toBeNull();
 }finally{await ctx.close();}
});

test('edição não carregada e questionários sem cache não escondem cursos disponíveis offline',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),f=await courseFixture(owner,false);
 try{
  const other=await courseFixture(owner,false,{profileId:f.profileId,preparationId:undefined as any,contextIds:[],contest:'Outro concurso sintético'});
  await f.publish();await other.publish();
  await page.route('**/api/course_get',route=>route.request().postDataJSON().courseId===other.courseId?route.abort('failed'):route.continue());
  await page.route('**/api/questionnaire_list',route=>route.abort('failed'));
  const issued=await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId,other.courseId],questionnaireIds:[],repertoireAccess:true});
  await page.goto('/');await page.getByRole('button',{name:'Usar código',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(issued.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await openContestEditions(page);

  await page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`).click();
  await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.route('**/api/**',route=>route.abort('failed'));await page.reload();
  await openContestEditions(page,'Outro concurso sintético Analista de Sistemas');
  await expect(page.getByText('Esta edição ainda precisa ser carregada com conexão neste dispositivo.',{exact:true})).toBeVisible();
  await home(page);
  await expect(page.getByText('Conecte-se para conferir os questionários ainda não carregados neste dispositivo.',{exact:true})).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await home(page);
  await expect(page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`)).toBeVisible();
  await page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`).click();
  await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.unroute('**/api/**');await page.unroute('**/api/course_get');await page.unroute('**/api/questionnaire_list');await home(page);
  await openContestEditions(page,'Outro concurso sintético Analista de Sistemas');
  await expect(page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`)).toBeVisible();
  await expect(page.getByText('Esta edição ainda precisa ser carregada com conexão neste dispositivo.',{exact:true})).toHaveCount(0);
  await expect(page.locator(`[data-action="open-course"][data-course="${other.courseId}"]`)).toHaveAttribute('aria-label','Abrir Banco de Dados — Edição 1');
  await home(page);
  await expect(page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`)).toBeVisible();
 }finally{await ctx.close();}
});

test('conta abre curso salvo sem exigir cache prévio de projetos anteriores',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),f=await courseFixture(account.identity);
 try{
  await f.publish();await page.route('**/api/project_list',route=>route.abort('failed'));await page.goto('/');
  await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await openContestEditions(page);

  await page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`).click();
  await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.route('**/api/**',route=>route.abort('failed'));await page.reload();
  await openStudies(page);
  await expect(page.getByText('Conecte-se para conferir estudos ainda não carregados neste aparelho.',{exact:true})).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await home(page);
  await expect(page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`)).toBeVisible();
  await page.locator(`[data-action="open-course"][data-course="${f.courseId}"]`).click();
  await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
 }finally{await ctx.close();}
});
