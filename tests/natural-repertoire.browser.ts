import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {naturalBank} from '../src/natural-bank.ts';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';

test.setTimeout(120000);test.use({actionTimeout:15000});
async function fixture(page:any){
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(t:any,a:any)=>execute(t,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil fictício do catálogo'}})).result.profileId;
 const epoch=async()=>(await call('memory_epoch_get',{profileId})).epoch;
 await mkdir('.local/natural-browser',{recursive:true});await page.addInitScript((s:any)=>localStorage.setItem('um-auth-v1',JSON.stringify(s)),account.session);await page.goto('/');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();return {ctx,profileId,call,epoch};
}
async function start(page:any,type:string){await page.getByLabel('Buscar um assunto',{exact:true}).fill(type);await page.locator(`[data-action=type][data-id="${type}"]`).click();}
async function save(page:any){await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await expect(page.locator('.ficha-root')).toHaveAttribute('aria-busy','false');}
async function question(page:any,id:string){if(await page.getByRole('button',{name:'Mais perguntas',exact:true}).isVisible())await page.getByRole('button',{name:'Mais perguntas',exact:true}).click();await page.locator(`[data-action=answer][data-id="${id}"]`).click();}

test('comida: identidade e detalhes independentes conservam uma ficha e o texto original',async({page})=>{
 const f=await fixture(page);try{
  await start(page,'comida');await page.locator('[data-field=value]').fill('Espaguete ao molho sugo');await save(page);
  for(const [id,value]of [['comida.facet.culinarias','Italiana'],['comida.detail','Lembro do cheiro do molho e de esperar à mesa.']]){await question(page,id);await page.locator('[data-field=value]').fill(value);await save(page);}
  await page.locator('[data-answer]').filter({hasText:'Lembro do cheiro'}).getByRole('button',{name:'Editar resposta',exact:true}).click();await page.locator('[data-field=value]').fill('Lembro do cheiro do molho na tarde inventada.');await save(page);
  const list=await f.call('repertoire_collection_list',{profileId:f.profileId});expect(list.total).toBe(1);const saved=await f.call('ficha_get',{profileId:f.profileId,fichaId:list.items[0].id});expect(saved.answers).toHaveLength(3);expect(saved.answers[0].value).toBe('Espaguete ao molho sugo');expect(saved.answers[1].value).toBe('Italiana');expect(saved.answers[2].original).toBe('Lembro do cheiro do molho e de esperar à mesa.');expect(saved.answers[2].history.length).toBeGreaterThan(0);
 }finally{await f.ctx.close();}
});

test('escolha e pergunta em 320/360/390/1440, escuro, 200%, teclado e alvos de toque',async({page})=>{
 const f=await fixture(page);try{
  for(const width of [320,360,390,1440]){await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:'dark'});await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`.local/natural-browser/choice-${width}-dark-200.png`,fullPage:true});}
  await page.evaluate(()=>document.documentElement.style.fontSize='');await start(page,'lugar');await page.locator('[data-field=value]').fill('Casa perto do clube inventado');
  for(const width of [320,360,390,1440]){await page.setViewportSize({width,height:900});await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.locator('[data-field=value]').focus();await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Salvar',exact:true})).toBeFocused();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(await page.locator('button:visible,input:visible,textarea:visible,select:visible').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().height>=44))).toBe(true);await page.screenshot({path:`.local/natural-browser/question-${width}-dark-200.png`,fullPage:true});}
  await page.evaluate(()=>document.documentElement.style.fontSize='');await page.emulateMedia({colorScheme:'light'});await save(page);
 }finally{await f.ctx.close();}
});

test('colunas e lista ordenada editam linhas sem perder identidade, ordem ou repetição',async({page})=>{
 const f=await fixture(page);try{
  await start(page,'musica');await page.locator('[data-field=value]').fill('Canção fictícia');await save(page);await question(page,'musica.action.letra.vozes');
  for(const [name,action]of [['Lua','Pergunta'],['Sol','Responde']]){await page.getByRole('button',{name:'Adicionar linha',exact:true}).click();await page.getByLabel('Voz ou personagem',{exact:true}).last().fill(name);await page.getByLabel('O que diz ou faz',{exact:true}).last().fill(action);}await save(page);
  await page.getByRole('button',{name:'Criar minha pergunta',exact:true}).click();await page.getByLabel('Sua pergunta',{exact:true}).fill('Qual é a ordem da seleção?');await page.getByLabel('Como responder',{exact:true}).selectOption('ordered');await page.getByRole('button',{name:'Salvar pergunta',exact:true}).click();if(await page.getByRole('button',{name:'Mais perguntas',exact:true}).isVisible())await page.getByRole('button',{name:'Mais perguntas',exact:true}).click();await page.getByRole('button',{name:'Qual é a ordem da seleção?',exact:true}).click();
  for(const [i,value]of ['Faixa A','Faixa B','Faixa A'].entries()){await page.getByRole('button',{name:'Adicionar item',exact:true}).click();await page.getByLabel(`Item ${i+1}`,{exact:true}).fill(value);}await save(page);
  const list=await f.call('repertoire_collection_list',{profileId:f.profileId}),saved=await f.call('ficha_get',{profileId:f.profileId,fichaId:list.items[0].id});const rows=saved.answers.find((a:any)=>a.questionId==='musica.action.letra.vozes').value;expect(rows.map((r:any)=>r.nome)).toEqual(['Lua','Sol']);expect(new Set(rows.map((r:any)=>r.id)).size).toBe(2);expect(saved.answers.find((a:any)=>a.prompt==='Qual é a ordem da seleção?').value).toEqual(['Faixa A','Faixa B','Faixa A']);
 }finally{await f.ctx.close();}
});

test('rascunho de pergunta pertence ao assunto de origem e volta por uma ação',async({page})=>{
 const f=await fixture(page);try{
  await start(page,'lugar');await page.locator('[data-field=value]').fill('Lugar sintético A');await save(page);await page.getByRole('button',{name:'Criar minha pergunta',exact:true}).click();await page.getByLabel('Sua pergunta',{exact:true}).fill('Pergunta pendente só do lugar A');await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();
  await page.getByRole('button',{name:'Adicionar',exact:true}).click();await start(page,'pessoa');await page.locator('[data-field=value]').fill('Pessoa sintética B');await save(page);await page.getByRole('button',{name:'Criar minha pergunta',exact:true}).click();await expect(page.getByLabel('Sua pergunta',{exact:true})).toHaveValue('');await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('button',{name:'Continuar pergunta',exact:true}).click();await expect(page.getByLabel('Sua pergunta',{exact:true})).toHaveValue('Pergunta pendente só do lugar A');await expect(page.getByRole('heading',{name:'Lugar sintético A',exact:true})).toBeVisible();
 }finally{await f.ctx.close();}
});
test('duas autorias e papéis já informados sobrevivem à edição única sem pedir ligação',async({page})=>{
 const f=await fixture(page);try{
  const id=uuid(),authors=[{id:uuid(),text:'Autora sintética A',role:'author'},{id:uuid(),text:'Autor sintético B',role:'coauthor'}];
  await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'livros.obra_escrita',rows:[{id,label:'Livro com coautoria',expectedRevision:0,details:{selected:[],fields:{'obra_escrita.facet.autoria':authors},common:{}}}]});
  await page.getByRole('button',{name:'Estudar',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.locator('.ficha-collection .card').filter({hasText:'Livro com coautoria'}).getByRole('button',{name:'Abrir',exact:true}).click();await page.locator('[data-answer]').filter({hasText:'Livro com coautoria'}).getByRole('button',{name:'Editar resposta',exact:true}).click();await page.locator('[data-field=value]').fill('Livro com coautoria — edição lembrada');await save(page);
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


test('buscar assunto mantém o editor ativo durante digitação rápida e composição',async({page})=>{
 const f=await fixture(page);try{
  const search=page.getByLabel('Buscar um assunto',{exact:true});await search.focus();await search.evaluate(el=>{(window as any).__searchInput=el;el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));});
  await page.keyboard.type('comida',{delay:0});await expect(search).toHaveValue('comida');await expect(search).toBeFocused();
  expect(await search.evaluate(el=>el===(window as any).__searchInput)).toBe(true);
  await search.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'comida'})));await expect(page.locator('[data-action="type"][data-id="comida"]')).toBeVisible();
 }finally{await f.ctx.close();}
});
