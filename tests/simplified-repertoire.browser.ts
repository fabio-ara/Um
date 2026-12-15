import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
test.setTimeout(120000);
test.use({actionTimeout:15000});
for(const width of [360,1440])test(`escrita e coleção com nomes visíveis em ${width}px`,async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil de ensaio'}})).result.profileId;
 try{
  await page.setViewportSize({width,height:900});await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);
  await page.route('**/api/profile_list',async route=>{const response=await route.fetch();await new Promise(r=>setTimeout(r,500));await route.fulfill({response});});
  await page.goto('/');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  const body=page.getByRole('textbox',{name:'O que você quer contar?',exact:true});await expect(body).toBeVisible();
  await expect(page.locator('main')).not.toContainText('Concursos');await expect(page.getByRole('button',{name:'Salvar',exact:true})).toBeHidden();
  await body.fill('Eu trocava figurinhas com a vizinha no pátio');
  await expect(page.locator('[data-story-status]')).toContainText('Salve para incluir na coleção');await expect(page.locator('[data-story-status]')).toBeInViewport();
  for(const label of ['Salvar','Marcar no texto']){const r=await page.getByRole('button',{name:label,exact:true}).boundingBox();expect(r!.height).toBeGreaterThanOrEqual(44);}
  await mkdir('.local/simplification-proofs',{recursive:true});await page.mouse.move(0,0);await page.screenshot({path:`.local/simplification-proofs/writing-${width}.png`,fullPage:true});
  const mark=page.getByRole('button',{name:'Marcar no texto',exact:true});await expect(mark).toHaveText('Marcar no texto');
  for(const [text,kind]of [['a vizinha','Pessoa'],['pátio','Lugar']]){
   await body.evaluate((el:HTMLTextAreaElement,text)=>{const start=el.value.indexOf(text);el.focus();el.setSelectionRange(start,start+text.length);},text);
   const range=await body.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd]);await mark.click();
   await page.getByRole('button',{name:kind,exact:true}).click();await page.getByRole('button',{name:'Criar aqui',exact:true}).click();
   await expect(page.getByLabel('Como você chama esta referência?',{exact:true})).toHaveValue(text);
   await page.getByRole('button',{name:'Guardar referência e voltar à frase',exact:true}).click();await expect(body).toBeFocused();
   expect(await body.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd])).toEqual(range);
  }
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Gravação confirmada');await expect(body).toHaveValue('');
  const cards=page.locator('.repertoire-collection .story-card');await expect(cards.filter({hasText:'Eu trocava figurinhas'})).toHaveCount(1);
  await page.getByRole('button',{name:'Pessoas e personagens',exact:true}).click();await page.getByRole('button',{name:'Cadastrar personagem',exact:true}).click();
  await page.getByLabel('Como você chama esta referência?',{exact:true}).fill('Lua de papel');await page.getByRole('button',{name:'Salvar referência',exact:true}).click();
  await expect(cards.filter({hasText:'Lua de papel'})).toHaveCount(1);expect((await call('story_list',{profileId})).total).toBe(1);
  await cards.filter({hasText:'a vizinha'}).getByRole('button',{name:'Abrir',exact:true}).click();await page.getByLabel('Como você chama esta referência?',{exact:true}).fill('Vizinha do ensaio');await page.getByRole('button',{name:'Salvar referência',exact:true}).click();
  await cards.filter({hasText:'Vizinha do ensaio'}).getByRole('button',{name:'Abrir',exact:true}).click();await page.getByRole('button',{name:'Também aparece em',exact:true}).click();await page.getByRole('button',{name:/Abrir Eu trocava/}).click();
  await expect(page.locator('[data-story-body]')).toHaveValue('Eu trocava figurinhas com a vizinha no pátio');
  await page.getByRole('button',{name:/Remover vínculo/}).first().click();await page.getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'O que você quer contar?',exact:true})).toHaveValue('');expect((await call('story_reference_list',{profileId})).total).toBe(3);const story=(await call('story_list',{profileId})).items[0];expect((await call('story_get',{profileId,storyId:story.id})).links).toHaveLength(1);
  await page.getByRole('button',{name:'Tudo',exact:true}).click();await body.fill('Gosto de desenhar');await page.getByRole('button',{name:'Estudar',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await page.getByRole('button',{name:'Continuar rascunho',exact:true}).click();await expect(page.locator('[data-story-body]')).toHaveValue('Gosto de desenhar');await page.getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(cards.filter({hasText:'Gosto de desenhar'})).toHaveCount(1);
  await cards.filter({hasText:'Gosto de desenhar'}).getByRole('button',{name:'Abrir',exact:true}).click();
  await page.getByRole('button',{name:'Responder uma pergunta',exact:true}).click();await expect(page.getByRole('heading',{name:'O que você gosta de desenhar?',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Agora não',exact:true}).click();await expect(page.locator('[data-story-body]')).toHaveValue('Gosto de desenhar');
  await page.getByRole('button',{name:'Responder uma pergunta',exact:true}).click();await page.getByLabel('Seu detalhe (opcional)',{exact:true}).fill('Desenho barcos imaginários.');await page.getByRole('button',{name:'Acrescentar ao texto',exact:true}).click();await page.getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'O que você quer contar?',exact:true})).toHaveValue('');
  const drawing=(await call('story_list',{profileId,search:'Gosto de desenhar'})).items[0];const drawingFull=await call('story_get',{profileId,storyId:drawing.id});expect(drawingFull.story.original).toBe('Gosto de desenhar');expect(drawingFull.story.body).toContain('Desenho barcos imaginários.');
  expect(await page.locator('button:visible').evaluateAll(bs=>bs.every(b=>Boolean(b.textContent?.trim())||b.classList.contains('icon-button--icon-only')))).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await mkdir('.local/simplification-proofs',{recursive:true});await page.mouse.move(0,0);await page.screenshot({path:`.local/simplification-proofs/repertoire-${width}.png`,fullPage:true});
 }finally{await ctx.close();}
});

test('entrada oferece as três ações por texto e teclado',async({page})=>{
 await page.setViewportSize({width:360,height:900});await page.goto('/');
 await expect(page.getByLabel('E-mail',{exact:true})).toBeVisible();await expect(page.getByLabel('Senha',{exact:true})).toBeVisible();
 for(const label of ['Entrar','Criar conta','Usar código'])await expect(page.getByRole('button',{name:label,exact:true})).toHaveText(label);
 await expect(page.getByRole('button',{name:'Conta',exact:true})).toHaveCount(0);
 await page.getByLabel('E-mail',{exact:true}).focus();await page.keyboard.press('Tab');await expect(page.getByLabel('Senha',{exact:true})).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeFocused();
 await page.getByRole('button',{name:'Criar conta',exact:true}).click();await expect(page.getByRole('heading',{name:'Criar conta',exact:true})).toBeVisible();
 await page.goto('/');await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeVisible();await page.mouse.move(0,0);await page.screenshot({path:'.local/simplification-proofs/entry-360.png',fullPage:true});
});
