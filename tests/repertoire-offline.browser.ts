import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {courseFixture} from './course-fixture.ts';
import {openStudies,editRepertoire,exitRepertoire} from './navigation-helpers.ts';

// The former test saved memory_save(state=draft) over a confirmed answer.
// That behavior is superseded: a local draft must preserve the publication.
// Lost receipts and multiple pending new references are also exercised in
// guided-repertoire.browser.ts, using the new ordinary entry.
test('QFP anterior: rascunho offline não substitui resposta nem retira curso; recibo é recuperado',async({page,context})=>{
 test.setTimeout(120000);
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),call=(n:any,a:any)=>execute(n,a,owner,'app') as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Legado sintético offline'}})).result.profileId;
  const itemId=uuid(),independentId=uuid();
  const original=[{name:'Astronomia sintética',description:'Reconheço apenas o nome.'}];
  await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-11',kind:'repertoire',state:'answered',value:original});
  await call('memory_save',{operationId:uuid(),profileId,itemId:independentId,expectedRevision:0,expectedEpoch:0,questionKey:'QFP-12',kind:'repertoire',state:'draft',value:'Rascunho antigo da versão anterior.'});
  const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Preparação sintética persistente',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Etapa autoral reservada.'})).result.preparationId;
  await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
  const course=await courseFixture(owner,true,{profileId,preparationId,contextIds:[itemId]});await course.publish();
  const published=await call('course_get',{courseId:course.courseId}),epoch=(await call('memory_epoch_get',{profileId})).epoch;
  const code=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[course.courseId],questionnaireIds:[],repertoireAccess:true});
  await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();
  let question=await editRepertoire(page,'QFP-11');await expect(question).toContainText('Respondido');
  await context.setOffline(true);await question.getByRole('textbox',{name:'O que conhece ou gosta nele (opcional)'}).fill('Reconheço nomes; ainda não sei explicar.');await question.locator('summary').click();await question.getByRole('button',{name:'Salvar rascunho sem avançar',exact:true}).click();
  await expect(page.locator('#live')).toContainText('Rascunho guardado neste aparelho');
  const current=async()=>(await ctx.admin.query('select * from um.memory_items where id=$1',[itemId])).rows[0];
  expect((await current()).value).toEqual(original);expect((await current()).revision).toBe(1);expect((await call('memory_epoch_get',{profileId})).epoch).toBe(epoch);expect(await call('course_get',{courseId:course.courseId})).toEqual(published);
  await editRepertoire(page,'QFP-12');const other=page.locator('#q-QFP-12');await other.getByRole('textbox').fill('Rascunho local independente sobre uma biblioteca.');await other.locator('summary').click();await other.getByRole('button',{name:'Salvar rascunho sem avançar',exact:true}).click();
  await exitRepertoire(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();question=await editRepertoire(page,'QFP-11');await expect(question.getByRole('textbox',{name:'O que conhece ou gosta nele (opcional)'})).toHaveValue('Reconheço nomes; ainda não sei explicar.');await expect(question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true})).toBeEnabled();
  await context.setOffline(false);let lost=false,lostOperation='';await page.route('**/api/memory_save',async route=>{const response=await route.fetch();if(!lost){lost=true;lostOperation=route.request().postDataJSON().operationId;await route.abort('failed');}else await route.fulfill({response});});
  await question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect.poll(async()=>(await current()).revision).toBe(2);
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();question=await editRepertoire(page,'QFP-11');await expect(question.getByRole('textbox',{name:'Interesse',exact:true})).toHaveValue('Astronomia sintética');await expect(question.getByRole('textbox',{name:'O que conhece ou gosta nele (opcional)'})).toHaveValue('Reconheço nomes; ainda não sei explicar.');
  expect(lost).toBe(true);expect((await current()).revision).toBe(2);expect((await ctx.admin.query('select id from um.study_operations where id=$1 and profile_id=$2',[lostOperation,profileId])).rows).toHaveLength(1);
  await expect(call('course_get',{courseId:course.courseId})).rejects.toMatchObject({code:'CONTEXT_REVOKED'});
  await editRepertoire(page,'QFP-12');await expect(other.getByRole('textbox')).toHaveValue('Rascunho local independente sobre uma biblioteca.');
  expect((await ctx.admin.query('select value,revision from um.memory_items where id=$1',[independentId])).rows[0]).toEqual({value:'Rascunho antigo da versão anterior.',revision:1});
 }finally{await context.setOffline(false);await ctx.close();}
});
