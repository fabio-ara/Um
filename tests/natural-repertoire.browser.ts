import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {naturalBank} from '../src/natural-bank.ts';
import {fixture,save,add,edit,list,themes,more} from './repertoire-browser-fixture.ts';
test.setTimeout(120000);test.use({actionTimeout:15000});

test('espaguete: três campos, um Salvar, leitura sem duplicação e retorno em 390 px',async({page})=>{
 const f=await fixture(page);try{
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('[data-repertoire-detail] input,[data-repertoire-detail] textarea,[data-repertoire-detail] select')).toHaveCount(0);
  await page.getByRole('button',{name:'Adicionar',exact:true}).click();await expect(page.locator('[data-repertoire-detail] input,[data-repertoire-detail] textarea')).toHaveCount(3);await expect(page.getByRole('combobox',{name:'Tipo',exact:true})).toBeVisible();await expect(page.locator('.natural-reading details')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(/Nome digitado|Usar um nome já salvo|Retirar ligação|Adicionar linha|nomes marcados|Informações opcionais sobre este nome/);
  await page.getByLabel('Nome do prato',{exact:true}).fill('Espaguete ao molho sugo');await page.getByLabel('Culinária ou modo de cozinhar (opcional)',{exact:true}).fill('Italiana');
  const story='Aprendi esta comida numa tarde tranquila. Lembro do cheiro do molho e de esperar à mesa; para mim, esse tempo importa.';await page.getByLabel('O que você conhece ou lembra dessa comida? (opcional)',{exact:true}).fill(story);
  await mkdir('.local/simple-browser',{recursive:true});await page.screenshot({path:'.local/simple-browser/spaghetti-add-390.png',fullPage:true});await save(page);await expect(page.locator('.natural-saved-card')).toHaveCount(1);
  await page.getByRole('button',{name:'Espaguete ao molho sugo',exact:true}).click();await expect(page.locator('[data-entry-field="comida.facet.culinarias"]')).toHaveValue('Italiana');await expect(page.locator('[data-entry-field="comida.detail"]')).toHaveValue(story);await expect(page.locator('[data-repertoire-detail] input,[data-repertoire-detail] textarea')).toHaveCount(3);await page.screenshot({path:'.local/simple-browser/spaghetti-read-390.png',fullPage:true});
  await edit(page);await expect(page.locator('[data-repertoire-detail] input,[data-repertoire-detail] textarea,[data-repertoire-detail] select')).toHaveCount(3);await expect(page.getByLabel('Nome do prato',{exact:true})).toHaveValue('Espaguete ao molho sugo');await expect(page.getByLabel('Culinária ou modo de cozinhar (opcional)',{exact:true})).toHaveValue('Italiana');await save(page);await more(page,'Histórico');await expect(page.locator('main')).toContainText(story);
 }finally{await f.ctx.close();}
});

test('celular: 320/360/390/430, 200%, foco, toque e desktop conservam a largura e o texto',async({page})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.getByRole('button',{name:'Adicionar',exact:true}).click();await page.getByLabel('Nome do prato',{exact:true}).fill('Prato sintético de nome comprido');
  await mkdir('.local/simple-browser',{recursive:true});
  for(const width of [320,360,390,430,768,1440]){await page.setViewportSize({width,height:850});await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.getByLabel('Nome do prato',{exact:true})).toHaveAccessibleName('Nome do prato');
   await page.getByLabel('Nome do prato',{exact:true}).focus();await page.keyboard.press('Tab');await expect(page.getByLabel('Culinária ou modo de cozinhar (opcional)',{exact:true})).toBeFocused();
   expect(await page.locator('input,textarea,button').evaluateAll(els=>els.filter(e=>(e as HTMLElement).offsetParent!==null).every(e=>e.getBoundingClientRect().height>=44))).toBe(true);
   await page.screenshot({path:`.local/simple-browser/form-${width}-200.png`,fullPage:true});await page.evaluate(()=>document.documentElement.style.fontSize='');
  }
  await save(page);await expect(page.getByRole('button',{name:'Prato sintético de nome comprido',exact:true})).toBeVisible();
 }finally{await f.ctx.close();}
});

test('cadastro offline e edição posterior conservam rascunho e uma única identidade',async({page,context})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await context.setOffline(true);await add(page,['Comida offline sintética']);await page.getByRole('button',{name:'Comida offline sintética',exact:true}).click();await edit(page);
  await page.locator('[data-entry-field="comida.detail"]').fill('Texto guardado sem conexão');await list(page);await page.getByRole('button',{name:'Comida offline sintética',exact:true}).click();await context.setOffline(false);
  await expect.poll(async()=>(await f.call('natural_reference_list',{profileId:f.profileId})).total,{timeout:30000}).toBe(1);await edit(page);await expect(page.locator('[data-entry-field="comida.detail"]')).toHaveValue('Texto guardado sem conexão');await save(page);await expect(page.locator('[data-entry-field="comida.detail"]')).toHaveValue('Texto guardado sem conexão');
  await list(page);await page.reload();await expect(page.locator('.study-home')).toBeVisible();await f.open();await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('.natural-saved-card')).toHaveCount(1);
 }finally{await context.setOffline(false);await f.ctx.close();}
});

test('sem transporte com indicador online: item pendente aparece e confirmação retira aviso antigo',async({page})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();
  await page.route('**/api/**',route=>route.abort());expect(await page.evaluate(()=>navigator.onLine)).toBe(true);
  await add(page,['Prato sintético sem transporte']);await expect(page.locator('.natural-saved-card')).toHaveCount(1);
  await expect(page.locator('.natural-saved-card')).toContainText('Aguardando sincronização');
  await page.unroute('**/api/**');await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect.poll(async()=>(await f.call('natural_reference_list',{profileId:f.profileId})).total,{timeout:30000}).toBe(1);
  await expect(page.locator('[data-concrete-status]')).toHaveText('Alterações confirmadas.');await expect(page.locator('[data-concrete-error]')).toBeEmpty();
  await expect(page.locator('.natural-saved-card')).toHaveCount(1);
 }finally{await page.unroute('**/api/**');await f.ctx.close();}
});

test('duas autorias e papéis já informados sobrevivem à edição única sem pedir ligação',async({page})=>{
 const f=await fixture(page);try{
  const id=uuid(),authors=[{id:uuid(),text:'Autora sintética A',role:'author'},{id:uuid(),text:'Autor sintético B',role:'coauthor'}];
  await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'livros.obra_escrita',rows:[{id,label:'Livro com coautoria',expectedRevision:0,details:{selected:[],fields:{'obra_escrita.facet.autoria':authors},common:{}}}]});
  await page.getByRole('button',{name:'Livros e histórias',exact:true}).click();await page.getByRole('button',{name:'Livro com coautoria',exact:true}).click();await edit(page);await expect(page.locator('[data-entry-field="obra_escrita.facet.autoria"]')).toHaveCount(2);await page.locator('[data-name]').fill('Livro com coautoria — edição lembrada');await save(page);
  expect((await f.call('natural_reference_get',{profileId:f.profileId,referenceId:id})).details.fields['obra_escrita.facet.autoria']).toEqual(authors);await expect(page.locator('main')).not.toContainText('Ligação não informada');
 }finally{await f.ctx.close();}
});
test('preferências: trecho opcional, confirmação explícita e fila offline sem perda',async({page,context})=>{
 const f=await fixture(page);
 try{
  const preparationId=(await f.call('preparation_request',{operationId:uuid(),profileId:f.profileId,objective:{purpose:'personal_integration',goal:'Ensaio sintético de preferências'}})).result.preparationId;
  await page.getByRole('button',{name:'Estudar',exact:true}).click();await page.locator(`[data-preparation="${preparationId}"]`).click();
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
