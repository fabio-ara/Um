import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
test.setTimeout(120000);
test.use({actionTimeout:15000});
for(const width of [360,1440])test(`ficha e coleção com nomes visíveis em ${width}px`,async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil de ensaio'}})).result.profileId;
 const home=async()=>{for(let n=0;n<4&&!await page.locator('.ficha-collection').isVisible();n++){await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.ficha-root')).toHaveAttribute('aria-busy','false');}await expect(page.locator('.ficha-collection')).toBeVisible();};
 const type=async(id:string)=>{await page.getByRole('button',{name:'Adicionar',exact:true}).click();await page.getByLabel('Buscar um assunto',{exact:true}).fill(id);await page.locator(`[data-action="type"][data-id="${id}"]`).click();};
 try{
  await page.setViewportSize({width,height:900});await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);
  await page.route('**/api/profile_list',async route=>{const response=await route.fetch();await new Promise(r=>setTimeout(r,500));await route.fulfill({response});});
  await page.goto('/');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await expect(page.getByRole('heading',{name:'O que você quer registrar?',exact:true})).toBeVisible();await expect(page.locator('main')).not.toContainText('Concursos');await expect(page.getByRole('button',{name:'Salvar',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:/Minha vida/}).click();await page.locator('[data-action="type"][data-id="experiencia"]').click();
  const body=page.locator('[data-field="value"]'),scene='Eu trocava figurinhas com a vizinha no pátio';await body.fill(scene);await expect(page.getByText('Rascunho local',{exact:true})).toBeVisible();
  await mkdir('.local/simplification-proofs',{recursive:true});await page.mouse.move(0,0);await page.screenshot({path:`.local/simplification-proofs/writing-${width}.png`,fullPage:true});
  const mark=page.getByRole('button',{name:'Vincular',exact:true});await expect(mark).toHaveText('Vincular');
  for(const [text,kind]of [['a vizinha','pessoa'],['pátio','lugar']]){
   await body.evaluate((el:HTMLTextAreaElement,text)=>{const start=el.value.indexOf(text);el.focus();el.setSelectionRange(start,start+text.length);},text!);
   const range=await body.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd]);await mark.click();
   await page.getByLabel('Tipo',{exact:true}).selectOption(kind!);await page.getByRole('button',{name:'Criar referência',exact:true}).click();
   await expect(page.getByLabel('Nome ou descrição',{exact:true})).toHaveValue(text!);await page.getByRole('button',{name:'Criar e vincular',exact:true}).click();await expect(body).toBeFocused();
   expect(await body.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd])).toEqual(range);
  }
  for(const label of ['Salvar','Vincular']){const rect=await page.getByRole('button',{name:label,exact:true}).boundingBox();expect(rect!.height).toBeGreaterThanOrEqual(44);expect(rect!.width).toBeGreaterThanOrEqual(44);}
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await home();
  const cards=page.locator('.ficha-collection .card');await expect(cards.filter({hasText:scene})).toHaveCount(1);
  const sceneSummary=(await call('repertoire_collection_list',{profileId,search:scene})).items[0],fichaId=sceneSummary.referenceId;
  await page.getByRole('button',{name:'Pessoas e personagens',exact:true}).click();await page.getByRole('button',{name:'Cadastrar personagem',exact:true}).click();await body.fill('Lua de papel');await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await home();
  await expect(cards.filter({hasText:'Lua de papel'})).toHaveCount(1);expect((await call('story_list',{profileId})).total).toBe(0);
  await cards.filter({hasText:'a vizinha'}).getByRole('button',{name:'Abrir',exact:true}).click();await page.getByRole('button',{name:'Editar resposta',exact:true}).click();await body.fill('Vizinha do ensaio');await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await home();
  await cards.filter({hasText:'Vizinha do ensaio'}).getByRole('button',{name:'Abrir',exact:true}).click();await page.getByRole('button',{name:'Abrir resposta',exact:true}).click();await page.getByRole('button',{name:'Editar resposta',exact:true}).click();await expect(body).toHaveValue(scene);
  await page.getByRole('button',{name:'Desvincular',exact:true}).first().click();await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');
  const sceneData=await call('ficha_get',{profileId,fichaId});expect(sceneData.answers[0].links).toHaveLength(1);expect(sceneData.answers[0].original).toBe(scene);expect((await call('story_reference_list',{profileId})).items.filter((r:any)=>['pessoa','personagem','lugar'].includes(r.kind))).toHaveLength(3);await home();
  await page.getByRole('button',{name:'Tudo',exact:true}).click();await type('habilidade');await body.fill('Gosto de desenhar');await page.getByRole('button',{name:'Estudar',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await page.getByRole('button',{name:'Continuar rascunho',exact:true}).click();await expect(body).toHaveValue('Gosto de desenhar');await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');
  await page.getByRole('button',{name:'Mais perguntas',exact:true}).click();await page.locator('[data-action="answer"][data-id="skill.what"]').click();await body.fill('Desenho barcos imaginários.');await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await home();
  const drawing=(await call('repertoire_collection_list',{profileId,search:'Gosto de desenhar'})).items[0],drawingData=await call('ficha_get',{profileId,fichaId:drawing.referenceId});expect(drawingData.answers[0].value).toBe('Gosto de desenhar');expect(drawingData.answers[0].original).toBe('Gosto de desenhar');expect(drawingData.answers.some((a:any)=>a.value==='Desenho barcos imaginários.')).toBe(true);
  for(const value of ['Desenho figuras','Não gosto de desenhar']){await type('habilidade');await expect(page.getByLabel('Nome ou descrição da habilidade',{exact:true})).toBeVisible();await body.fill(value);await expect(page.getByRole('heading',{name:'O que você gosta de desenhar?',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await home();}
  expect(await page.locator('button:visible').evaluateAll(bs=>bs.every(b=>Boolean(b.textContent?.trim())||b.classList.contains('icon-button--icon-only')))).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.mouse.move(0,0);await page.screenshot({path:`.local/simplification-proofs/repertoire-${width}.png`,fullPage:true});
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
