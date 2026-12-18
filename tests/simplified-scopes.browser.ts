import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {courseFixture} from './course-fixture.ts';
test.setTimeout(90000);
test('coleção encontra resposta antiga e respeita escolha explícita entre perfis',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 try{
  const ids=[];for(const name of ['Perfil Um','Perfil Dois'])ids.push((await call('profile_create',{operationId:uuid(),self:true,fields:{name}})).result.profileId);
  await call('memory_save',{profileId:ids[0],operationId:uuid(),itemId:uuid(),expectedEpoch:0,expectedRevision:0,kind:'repertoire',questionKey:'QFP-01',state:'answered',value:'Eu anotava receitas de abóbora no caderno.'});
  await call('story_save',{profileId:ids[1],operationId:uuid(),storyId:uuid(),expectedEpoch:0,expectedRevision:0,body:'Cena reservada do segundo perfil.',links:[]});
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/');
  await expect(page.getByLabel('Perfil em uso',{exact:true})).toHaveValue('');await page.getByLabel('Perfil em uso',{exact:true}).selectOption(ids[0]);
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('searchbox',{name:'Buscar itens salvos',exact:true}).fill('abóbora');await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await page.locator('.ficha-collection .ui-list-item').filter({hasText:'Resposta guardada'}).click();
  await page.getByRole('button',{name:/^Editar resposta:/}).click();await page.getByRole('button',{name:'Corrigir resposta',exact:true}).click();await expect(page.locator('[data-field="value"]')).toHaveValue('Eu anotava receitas de abóbora no caderno.');await page.locator('[data-field="value"]').fill('Eu anotava receitas de abóbora e milho.');
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();
  await expect(page.getByRole('searchbox',{name:'Buscar itens salvos',exact:true})).toHaveValue('abóbora');await expect(page.locator('main')).not.toContainText('segundo perfil');
  await page.getByRole('button',{name:'Estudar',exact:true}).click();await page.getByLabel('Perfil em uso',{exact:true}).selectOption(ids[1]);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await expect(page.locator('.ficha-collection .ui-list-item')).toHaveCount(1);await expect(page.locator('.ficha-collection')).not.toContainText('Cena reservada do segundo perfil.');await page.locator('.ficha-collection .ui-list-item').click();await expect(page.locator('[data-answer]')).toContainText('Cena reservada do segundo perfil.');await expect(page.locator('main')).not.toContainText('abóbora');await expect(page.locator('.profile-in-use')).toContainText('Perfil Dois');
 }finally{await ctx.close();}
});
test('código restrito não oferece repertório ou novas preparações',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),call=(n:any,a:any)=>execute(n,a,owner,'app') as Promise<any>;
 try{
  const fixture=await courseFixture(owner,true);await fixture.publish();const profileId=fixture.profileId;
  await call('story_save',{profileId,operationId:uuid(),storyId:uuid(),expectedEpoch:0,expectedRevision:0,body:'Cena privada fora do código.',links:[]});
  const code=(await call('study_code_create',{operationId:uuid(),profileId,courseIds:[fixture.courseId],questionnaireIds:[],repertoireAccess:false})).code;
  await page.goto('/');await page.getByRole('button',{name:'Usar código',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.getByRole('heading',{name:'O que você quer estudar?',exact:true})).toBeVisible();await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');
  await expect(page.getByRole('button',{name:'Meu repertório',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Preparar um estudo',exact:true})).toHaveCount(0);await expect(page.locator('main')).not.toContainText('Cena privada');
  const status=await page.evaluate(async profileId=>{const token=JSON.parse(localStorage.getItem('um-study-session-v2')!).token;return (await fetch('http://127.0.0.1:4417/api/repertoire_collection_list',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({profileId})})).status;},profileId);expect(status).toBe(403);
 }finally{await ctx.close();}
});
