import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';

test('biblioteca por código conserva cursos e repertório durante falha de rede com indicador online',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),f=await courseFixture(owner,false);
 try{
  await f.publish();
  const issued=await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[],repertoireAccess:true});
  await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(issued.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await page.getByRole('button',{name:'Meus estudos, repertório e preparações',exact:true}).click();
  const open=()=>page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true});
  await expect(open()).toBeVisible();await expect(page.getByRole('button',{name:'Seu repertório e privacidade',exact:true})).toBeVisible();
  await open().click();await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.route('**/api/**',route=>route.abort('failed'));await page.reload();
  expect(await page.evaluate(()=>navigator.onLine)).toBe(true);
  await page.getByRole('button',{name:'Meus estudos, repertório e preparações',exact:true}).click();
  await expect(open()).toBeVisible();await expect(page.getByRole('alert')).toHaveCount(0);
  await open().click();await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.unroute('**/api/**');
  await f.call('study_code_update',{operationId:uuid(),profileId:f.profileId,codeId:issued.result.codeId,expectedRevision:1,courseIds:[],questionnaireIds:[],repertoireAccess:false,revoked:true});
  await page.reload();await expect(page.getByRole('button',{name:'Usar código de acesso',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).toBeNull();
 }finally{await ctx.close();}
});
