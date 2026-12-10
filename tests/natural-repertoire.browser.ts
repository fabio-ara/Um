import {guidedBank,presentedQuestion} from '../src/guided-bank.ts';
import {naturalBank} from '../src/natural-bank.ts';
import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {mkdir} from 'node:fs/promises';
test.setTimeout(180000);
test.use({actionTimeout:15000});
async function fixture(page:Page){
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio natural inteiramente sintético'}})).result.profileId;
 const access=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true});
 await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(access.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(page.locator('.study-areas')).toBeVisible();
 const open=async()=>{await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.natural-reading')).toBeVisible();};
 await open();return {ctx,profileId,call,open,refs:async()=>(await ctx.admin.query('select * from um.guided_references where profile_id=$1 order by created_at,id',[profileId])).rows};
}

async function next(page:Page){await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await expect(page.locator('[data-concrete-error]')).toBeEmpty();}
async function names(page:Page,labels:string[]){await page.getByRole('button',{name:'Adicionar',exact:true}).click();for(let i=0;i<labels.length;i++){if(i)await page.getByRole('button',{name:'Adicionar outro nome',exact:true}).click();await page.locator('[data-row]').nth(i).fill(labels[i]);}await next(page);}
async function edit(page:Page,field?:string){await page.locator('[data-concrete="edit-main"]').click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');if(field){if(await page.locator('[data-concrete="edit-options"]').count())await page.locator('[data-concrete="edit-options"]').click();await page.locator(`[data-concrete="edit-field"][data-field="${field}"]`).click();}}
async function list(page:Page){await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');}
async function themes(page:Page){await list(page);await page.getByRole('button',{name:'Voltar aos temas',exact:true}).click();}
test('natural: detalhes opcionais no cadastro, aplicação explícita e fila offline conservam as linhas',async({page,context})=>{
 const f=await fixture(page);await mkdir('.local/natural-browser',{recursive:true});try{
  await page.locator('[data-theme="cozinha"]').click();await page.getByRole('button',{name:'Adicionar',exact:true}).click();
  for(const [i,label] of ['Prato A','Prato B','Prato C'].entries()){if(i)await page.getByRole('button',{name:'Adicionar outro nome',exact:true}).click();await page.locator('[data-row]').nth(i).fill(label);}
  await page.getByText('Acrescentar detalhes agora',{exact:true}).click();await page.locator('[data-concrete="entry-details"]').click();await page.locator('[data-concrete="inline-context"]').first().click();
  await page.locator('[data-natural-editor="comida.facet.culinarias"] summary').click();await page.locator('[data-natural-rows="comida.facet.culinarias"]').getByRole('button',{name:'Adicionar linha',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await page.locator('[data-column="text"]').fill('Caseira');
  await page.locator('[data-context-target]').first().check();await page.locator('[data-concrete="apply-inline-context"]').click();await page.locator('[data-concrete="inline-context"]').nth(1).click();await page.locator('[data-natural-rows="comida.facet.culinarias"]').getByRole('button',{name:'Adicionar linha',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await page.locator('[data-column="text"]').last().fill('Outra tradição declarada');
  await page.setViewportSize({width:320,height:850});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'.local/natural-browser/inline-context.png',fullPage:true});
  await page.getByRole('button',{name:'Adicionar outro nome',exact:true}).click();await page.locator('[data-row]').last().fill('Prato D');await context.setOffline(true);await next(page);await context.setOffline(false);
  await expect.poll(async()=>(await f.refs()).length,{timeout:30000}).toBe(4);await expect.poll(async()=>(await f.ctx.admin.query("select count(*)::int n from um.memory_items where profile_id=$1 and provenance->>'fieldId'='comida.facet.culinarias' and guided_active",[f.profileId])).rows[0].n,{timeout:30000}).toBe(3);
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await f.open();await page.getByRole('button',{name:'Prato B',exact:true}).click();await expect(page.locator('.natural-story')).toHaveText(['Caseira','Outra tradição declarada']);await edit(page,'comida.facet.culinarias');await expect(page.locator('[data-column="text"]').first()).toHaveValue('Caseira');await expect(page.locator('[data-column="text"]').last()).toHaveValue('Outra tradição declarada');
 }finally{await context.setOffline(false);await f.ctx.close();}
});
test('natural: nomes bastam, homônimos, conteúdo estruturado e refluxo de 320 a desktop',async({page})=>{
 const f=await fixture(page);await mkdir('.local/natural-browser',{recursive:true});try{
  await page.locator('[data-theme="cozinha"]').click();await expect(page.locator('[data-row]')).toHaveCount(0);await names(page,['Bolo, com milho','Sopa','Sopa']);expect(await f.refs()).toHaveLength(3);await expect(page.locator('[data-row]')).toHaveCount(0);
  await page.getByRole('button',{name:'Bolo, com milho',exact:true}).click();await expect(page.locator('textarea')).toHaveCount(0);await list(page);expect((await f.refs())[0].reference_revision).toBe(1);
  await page.getByRole('button',{name:'Bolo, com milho',exact:true}).click();await edit(page);await page.locator('[data-concrete-field="comida.detail"]').fill('Misturo o milho à massa. Reconheço a textura pelo que vejo e toco.');await next(page);await edit(page,'comida.facet.culinarias');
  const cuisine=page.locator('[data-natural-rows="comida.facet.culinarias"]');await cuisine.getByRole('button',{name:'Adicionar linha',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await cuisine.locator('[data-column="text"]').fill('Caseira');
  for(const width of [320,360,390,430,1440]){await page.setViewportSize({width,height:850});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'.local/natural-browser/food-'+width+'.png',fullPage:true});}
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.setViewportSize({width:320,height:850});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'.local/natural-browser/food-200percent.png',fullPage:true});await page.evaluate(()=>document.documentElement.style.fontSize='');await next(page);
  await themes(page);await page.locator('[data-theme="musica"]').click();await names(page,['Faixa sintética A','Faixa sintética B','Faixa sintética C']);expect(await f.refs()).toHaveLength(6);await page.getByRole('button',{name:'Faixa sintética A',exact:true}).click();await edit(page,'musica.facet.creditos');
  const credits=page.locator('[data-natural-rows="musica.facet.creditos"]');await credits.getByRole('button',{name:'Adicionar linha',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await credits.locator('[data-column="text"]').fill('Artista sintético');await credits.locator('select').selectOption('performer');await next(page);await expect(page.locator('.natural-story')).toContainText('Canta ou toca');await edit(page,'musica.facet.creditos');await expect(credits.locator('[data-column="text"]')).toHaveValue('Artista sintético');await expect(credits.locator('select')).toHaveValue('performer');await page.screenshot({path:'.local/natural-browser/music-mobile.png',fullPage:true});
 }finally{await f.ctx.close();}
});
test('natural: conflito de detalhe compara as versões antes de nova intenção',async({page})=>{
 const f=await fixture(page);try{
  await page.locator('[data-theme="cozinha"]').click();await names(page,['Prato concorrente']);const reference=(await f.refs())[0];await page.getByRole('button',{name:'Prato concorrente',exact:true}).click();await edit(page);await page.locator('[data-concrete-field]').fill('Meu relato');
  await f.call('natural_details_save',{operationId:uuid(),profileId:f.profileId,referenceId:reference.id,expectedEpoch:(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch,expectedRevision:1,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',details:{selected:[],fields:{'comida.detail':'Outro aparelho'},common:{}},privateFields:[]});
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-concrete-error]')).not.toBeEmpty();await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await f.open();await expect(page.locator('main')).toContainText('Outro aparelho');await expect(page.locator('[data-concrete-field]')).toHaveValue('Meu relato');await page.locator('[data-concrete="reconcile"]').click();await next(page);await expect(page.locator('.natural-story')).toHaveText('Meu relato');
 }finally{await f.ctx.close();}
});
test('natural: rascunho offline posterior ao nome sobrevive à confirmação tardia',async({page,context})=>{
 const f=await fixture(page);try{
  await page.locator('[data-theme="cozinha"]').click();await context.setOffline(true);await names(page,['Comida offline sintética']);expect(await f.refs()).toHaveLength(0);await page.getByRole('button',{name:'Comida offline sintética',exact:true}).click();await edit(page);await page.locator('[data-concrete-field="comida.detail"]').fill('Texto guardado sem conexão');await next(page);
  await context.setOffline(false);await expect.poll(async()=>(await f.refs()).length,{timeout:30000}).toBe(1);
  if(await page.locator('.natural-saved-card').count())await page.getByRole('button',{name:'Comida offline sintética',exact:true}).click();await edit(page);await expect(page.locator('[data-concrete-field="comida.detail"]')).toHaveValue('Texto guardado sem conexão');await next(page);
  await expect.poll(async()=>(await f.ctx.admin.query("select value from um.memory_items where profile_id=$1 and provenance->>'fieldId'='comida.detail' and guided_active",[f.profileId])).rows[0]?.value,{timeout:30000}).toBe('Texto guardado sem conexão');await list(page);await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await f.open();await expect(page.locator('.natural-saved-card')).toHaveCount(1);
 }finally{await context.setOffline(false);await f.ctx.close();}
});
test('preferências: trecho opcional, confirmação explícita e fila offline sem perda',async({page,context})=>{
 const f=await fixture(page);
 try{
  const preparationId=(await f.call('preparation_request',{operationId:uuid(),profileId:f.profileId,objective:{purpose:'personal_integration',goal:'Ensaio sintético de preferências'}})).result.preparationId;
  await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Estudos anteriores e integração pessoal',exact:true}).click();await page.locator(`[data-preparation="${preparationId}"]`).click();
  const open=()=>page.getByRole('button',{name:'Como prefiro as explicações (opcional)',exact:true}).click();await open();
  await page.locator('[data-style="preferences"]').fill('Prefiro um exemplo antes do termo.');await page.locator('[data-style="mode"]').selectOption('new');await page.locator('[data-style="text"]').fill('Eu comparo uma lista pequena antes de generalizar.');
  await page.getByRole('button',{name:'Guardar preferência',exact:true}).click();await expect(page.locator('[data-style-status]')).toContainText('Confirme que o trecho');
  await page.locator('[data-style="ownText"]').check();await context.setOffline(true);await page.getByRole('button',{name:'Guardar preferência',exact:true}).click();await expect(page.locator('[data-style="text"]')).toBeDisabled();
  await page.screenshot({path:'.local/natural-browser/preferences-pending.png',fullPage:true});await context.setOffline(false);
  await expect.poll(async()=>(await f.ctx.admin.query("select value from um.memory_items where profile_id=$1 and question_key=$2",[f.profileId,'explanation:'+preparationId])).rows[0]?.value?.preferences,{timeout:30000}).toBe('Prefiro um exemplo antes do termo.');
  await page.getByRole('button',{name:'Voltar à preparação',exact:true}).click();await open();await expect(page.locator('[data-style="text"]')).toHaveValue('Eu comparo uma lista pequena antes de generalizar.');await expect(page.locator('[data-style="text"]')).toBeEnabled();
  expect((await f.ctx.admin.query('select count(*)::int n from um.memory_grants where preparation_id=$1 and active',[preparationId])).rows[0].n).toBe(0);
  await page.setViewportSize({width:320,height:850});await page.locator('[data-style="preferences"]').focus();await page.keyboard.press('Tab');expect(await page.locator('[data-style="mode"]').evaluate(e=>document.activeElement===e)).toBe(true);await page.screenshot({path:'.local/natural-browser/preferences-mobile.png',fullPage:true});
 }finally{await context.setOffline(false);await f.ctx.close();}
});



test('natural: duas autorias vinculadas e relato RG editável sem conversão',async({page})=>{
 const f=await fixture(page);try{
  const epoch=async()=>(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch;
  const authors=[{id:uuid(),label:'Autora sintética A',expectedRevision:0},{id:uuid(),label:'Autor sintético B',expectedRevision:0}];await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'livros.criador',rows:authors});
  await page.locator('[data-theme="livros"]').click();await names(page,['Livro com coautoria']);await page.getByRole('button',{name:'Livro com coautoria',exact:true}).click();const field='obra_escrita.facet.autoria';await edit(page,field);const rows=page.locator(`[data-natural-rows="${field}"]`);
  for(const author of authors){await rows.getByRole('button',{name:'Adicionar linha',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await rows.locator('[data-concrete="choose-natural-reference"]').last().click();await page.locator(`[data-concrete="select-natural-reference"][data-refid="${author.id}"]`).click();}
  await next(page);await edit(page,field);await expect(rows.locator('[data-column="text"]')).toHaveCount(2);expect(await rows.locator('[data-column="text"]').evaluateAll(els=>els.map(e=>(e as HTMLTextAreaElement).value))).toEqual(authors.map(a=>a.label));await page.setViewportSize({width:390,height:850});await page.screenshot({path:'.local/natural-browser/coauthors.png',fullPage:true});await page.getByRole('button',{name:'Voltar ao relato',exact:true}).click();await themes(page);
  const referenceId=uuid();for(const [questionId,value] of [['RGC-001','Relato RG sintético'],['RCO-001',{choices:[],custom:'Contato próprio com comida'}]] as const){const q=presentedQuestion(questionId,'cozinha',[],referenceId);await f.call('guided_answer_save',{operationId:uuid(),profileId:f.profileId,referenceId,itemId:uuid(),expectedEpoch:await epoch(),expectedRevision:0,bankId:guidedBank.bank_id,bankVersion:1,questionId,questionVersion:1,themeId:'cozinha',variantId:q.variantId,state:'answered',value});}
  await page.locator('[data-theme="cozinha"]').click();await page.getByRole('button',{name:'Relato RG sintético',exact:true}).click();await edit(page);await page.locator('[data-legacy-custom]').fill('Relato longo preservado: '+ 'um detalhe próprio. '.repeat(35));await next(page);await expect(page.locator('.natural-story')).toContainText('Relato longo preservado');await page.screenshot({path:'.local/natural-browser/legacy-rg.png',fullPage:true});
 }finally{await f.ctx.close();}
});
