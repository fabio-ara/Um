import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
test.setTimeout(90000);
test.use({actionTimeout:15000});
for(const width of [390,1280])test(`titular: primeiro toque, frase, vínculo e reabertura em ${width}px`,async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(task:any,a:any)=>execute(task,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Titular sintético'}})).result.profileId;
 try{
  await page.setViewportSize({width,height:900});await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);
  if(width===390)await page.route('**/api/profile_list',async route=>{const response=await route.fetch();await new Promise(r=>setTimeout(r,700));await route.fulfill({response});});
  await page.goto('/#invite=');await expect(page.getByRole('button',{name:'Meu repertório',exact:true})).toBeVisible();
  await page.evaluate(()=>{(window as any).destinations=[];new MutationObserver(()=>{const title=document.querySelector('main h1')?.textContent;if(title)(window as any).destinations.push(title);}).observe(document.getElementById('app')!,{subtree:true,childList:true});});
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.guided-themes')).toBeVisible();expect(await page.evaluate(()=>(window as any).destinations)).not.toContain('Concursos');
  await page.getByRole('button',{name:'Guardar uma lembrança',exact:true}).click();const body=page.getByRole('textbox',{name:'O que você quer guardar?',exact:true});await body.fill('Lembro do cheiro de madeira quando chovia.');
  await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Salvo.');
  await body.focus();await body.evaluate((el:HTMLTextAreaElement)=>el.setSelectionRange(20,27));await page.getByRole('button',{name:'Vincular à lembrança',exact:true}).click();await page.getByRole('button',{name:'Criar referência aqui',exact:true}).click();await page.getByLabel('Como você chama esta referência?',{exact:true}).fill('A oficina na curva');await page.getByRole('combobox',{name:'Tipo',exact:true}).selectOption('lugar');await page.getByRole('button',{name:'Guardar referência e voltar à frase',exact:true}).click();await expect(body).toHaveValue('Lembro do cheiro de madeira quando chovia.');await expect(body).toBeFocused();expect(await body.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd])).toEqual([20,27]);
  await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Salvo.');
  await page.getByRole('button',{name:'Voltar às lembranças',exact:true}).click();await expect(page.locator('.story-card')).toHaveCount(1);await page.getByRole('button',{name:/Abrir Lembro do cheiro/}).click();await expect(body).toHaveValue('Lembro do cheiro de madeira quando chovia.');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(await page.locator('.story-view button').evaluateAll(bs=>bs.every(b=>b.querySelector('svg')&&b.getAttribute('aria-label')&&!b.textContent?.trim()))).toBe(true);
  await mkdir('.local/v2-proofs',{recursive:true});await page.screenshot({path:`.local/v2-proofs/story-${width}.png`,fullPage:true});
  const stories=await call('story_list',{profileId});expect(stories.total).toBe(1);expect((await call('story_get',{profileId,storyId:stories.items[0].id})).links).toHaveLength(1);
  await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.guided-themes')).toBeVisible();await expect(body).toHaveCount(0);
 }finally{await ctx.close();}
});

test('incorporação pelo titular: conferir, recuperar recibo perdido, repetir e desfazer',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de incorporação'}})).result.profileId;
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Buscar lembranças',exact:true}).click();
  await page.getByRole('button',{name:'Incorporar relato privado',exact:true}).click();await page.locator('[data-import-file]').setInputFiles('tests/fixtures/private-repertoire-input.json');await page.getByRole('button',{name:'Conferir importação',exact:true}).click();await expect(page.locator('main')).toContainText('2 lembranças novas');expect((await call('story_list',{profileId})).total).toBe(0);
  let lost=false;await page.route('**/api/story_import_commit',async route=>{if(!lost){lost=true;await route.fetch();await route.abort('failed');}else await route.continue();});await page.getByRole('button',{name:'Confirmar incorporação privada',exact:true}).click();await expect.poll(async()=>(await call('story_list',{profileId})).total).toBe(2);
  await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Buscar lembranças',exact:true}).click();await page.getByRole('button',{name:'Incorporar relato privado',exact:true}).click();await page.getByRole('button',{name:'Recuperar confirmação do lote',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Lote confirmado');expect((await call('story_reference_list',{profileId})).total).toBe(2);
  await page.getByRole('button',{name:'Incorporar relato privado',exact:true}).click();await page.locator('[data-import-file]').setInputFiles('tests/fixtures/private-repertoire-input.json');await page.getByRole('button',{name:'Conferir importação',exact:true}).click();await expect(page.locator('main')).toContainText('Este documento já foi incorporado');await page.getByRole('button',{name:'Confirmar incorporação privada',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('0 registros novos');expect((await call('story_list',{profileId})).total).toBe(2);
  await page.getByRole('button',{name:'Incorporar relato privado',exact:true}).click();await page.getByRole('button',{name:'Desfazer último lote preservando edições posteriores',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Desfazer lote',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Lote desfeito');expect((await call('story_list',{profileId})).total).toBe(0);
 }finally{await ctx.close();}
});

test('trecho com hipótese conserva seleção, leitura editada, ordem e original',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de procedência'}})).result.profileId;
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Guardar uma lembrança',exact:true}).click();
  const body=page.locator('[data-story-body]');await body.fill('🎨 Talvez fosse domingo. Foi o que me contaram.');await body.evaluate((el:HTMLTextAreaElement)=>{el.focus();el.setSelectionRange(3,23);});await page.getByRole('button',{name:'Detalhes da lembrança',exact:true}).click();await page.getByRole('button',{name:'Organizar trechos e procedências',exact:true}).click();await page.getByRole('button',{name:'Marcar o trecho selecionado',exact:true}).click();await page.getByRole('combobox',{name:'Procedência do trecho 1',exact:true}).selectOption('hypothesis');await page.getByLabel('Leitura ou correção, sem substituir o original',{exact:true}).fill('Não sei em qual dia aconteceu.');await page.getByRole('button',{name:'Voltar à frase',exact:true}).first().click();await expect(body).toBeFocused();expect(await body.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd])).toEqual([3,23]);await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Salvo.');
  const s=(await call('story_list',{profileId})).items[0],loaded=await call('story_get',{profileId,storyId:s.id});expect(loaded.story.metadata.annotations[0].nature).toBe('hypothesis');expect(loaded.story.metadata.annotations[0].reading).toBe('Não sei em qual dia aconteceu.');expect(loaded.story.original).toBe('🎨 Talvez fosse domingo. Foi o que me contaram.');
 }finally{await ctx.close();}
});

test('rascunho e referência offline sobrevivem à reabertura; recibo perdido não duplica',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio offline'}})).result.profileId;
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Guardar uma lembrança',exact:true}).click();
  const body=page.getByRole('textbox',{name:'O que você quer guardar?',exact:true});await body.fill('No pátio, o vento mexia nas folhas.');
  await page.getByRole('button',{name:'Vincular à lembrança',exact:true}).click();await page.getByRole('button',{name:'Criar referência aqui',exact:true}).click();
  await context.setOffline(true);await page.getByLabel('Como você chama esta referência?',{exact:true}).fill('O pátio perto da ponte');await page.getByRole('combobox',{name:'Tipo',exact:true}).selectOption('lugar');await page.getByRole('button',{name:'Guardar referência e voltar à frase',exact:true}).click();
  await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Aguardando envio');await body.fill('No pátio, o vento mexia nas folhas. Acrescentei isto depois de enfileirar.');
  await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.guided-themes')).toBeVisible();
  let lost=false;await page.route('**/api/story_save',async route=>{if(!lost){lost=true;await route.fetch();await route.abort('failed');}else await route.continue();});await context.setOffline(false);
  await page.getByRole('button',{name:'Buscar lembranças',exact:true}).click();await expect.poll(async()=>(await call('story_list',{profileId})).total).toBe(1);
  await page.getByRole('button',{name:/Abrir No pátio/}).click();await expect(body).toHaveValue('No pátio, o vento mexia nas folhas. Acrescentei isto depois de enfileirar.');
  await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Salvo.');
  const list=await call('story_list',{profileId}),saved=await call('story_get',{profileId,storyId:list.items[0].id});expect(saved.story.body).toContain('Acrescentei');expect(saved.links).toHaveLength(1);expect((await call('story_reference_list',{profileId})).total).toBe(1);expect(lost).toBe(true);
 }finally{await context.setOffline(false);await ctx.close();}
});

test('conflito offline conserva as duas versões até a conferência explícita',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de conflito'}})).result.profileId,storyId=uuid(),epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 try{
  await call('story_save',{profileId,storyId,operationId:uuid(),expectedEpoch:await epoch(),expectedRevision:0,body:'Primeira versão fictícia.',links:[]});
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Buscar lembranças',exact:true}).click();await page.getByRole('button',{name:'Abrir Primeira versão fictícia.',exact:true}).click();
  await expect(page.locator('[data-story-body]')).toHaveValue('Primeira versão fictícia.');await context.setOffline(true);await page.locator('[data-story-body]').fill('Minha edição offline.');await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Aguardando envio');
  await call('story_save',{profileId,storyId,operationId:uuid(),expectedEpoch:await epoch(),expectedRevision:1,body:'Edição confirmada no outro aparelho.',links:[]});await context.setOffline(false);
  await expect(async()=>{await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('aside[role=alert]')).toContainText('Edição confirmada no outro aparelho.');}).toPass({timeout:15000});
  await expect(page.locator('[data-story-body]')).toHaveValue('Minha edição offline.');expect((await call('story_get',{profileId,storyId})).story.body).toBe('Edição confirmada no outro aparelho.');
  await page.getByRole('button',{name:'Conferi as versões; continuar minha edição',exact:true}).click();await page.getByRole('button',{name:'Salvar lembrança',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Salvo.');const saved=await call('story_get',{profileId,storyId});expect(saved.story.body).toBe('Minha edição offline.');expect(saved.history.map((h:any)=>h.snapshot.body)).toContain('Edição confirmada no outro aparelho.');
 }finally{await context.setOffline(false);await ctx.close();}
});

test('referência de tipo extensível mantém edição offline fora da história',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de catálogo'}})).result.profileId,referenceId=uuid();
 try{
  await call('story_reference_save',{profileId,operationId:uuid(),expectedEpoch:0,reference:{id:referenceId,label:'Costume inventado',kind:'costume-local',description:'Descrição anterior.'}});
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Buscar lembranças',exact:true}).click();await page.getByRole('button',{name:'Pessoas, lugares e referências',exact:true}).click();await page.getByRole('button',{name:'Abrir Costume inventado',exact:true}).click();await expect(page.getByRole('combobox',{name:'Tipo',exact:true})).toHaveValue('costume-local');
  await context.setOffline(true);await page.getByRole('textbox',{name:'O que ajuda a reconhecer? (opcional)',exact:true}).fill('Descrição corrigida sem conexão.');await page.getByRole('button',{name:'Salvar referência',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('aguarda envio');await page.getByRole('button',{name:'Abrir Costume inventado',exact:true}).click();await expect(page.getByRole('textbox',{name:'O que ajuda a reconhecer? (opcional)',exact:true})).toHaveValue('Descrição corrigida sem conexão.');await context.setOffline(false);
  await expect.poll(async()=>(await call('story_reference_list',{profileId,referenceId})).items[0].description).toBe('Descrição corrigida sem conexão.');expect((await call('story_reference_list',{profileId,referenceId})).items[0].kind).toBe('costume-local');
 }finally{await context.setOffline(false);await ctx.close();}
});

test('história longa volta à seleção e à rolagem depois de cancelar o vínculo',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 try{
  await execute('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de texto longo'}},account.identity,'app');await page.setViewportSize({width:390,height:844});await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Guardar uma lembrança',exact:true}).click();
  const body=page.locator('[data-story-body]'),text=Array.from({length:800},(_,i)=>`Cena fictícia ${i}: o vento mexia nas folhas. 🎨`).join('\n');await body.fill(text);
  await body.evaluate((el:HTMLTextAreaElement)=>{el.focus();el.setSelectionRange(13000,13025);el.scrollTop=1000;});await page.getByRole('button',{name:'Vincular à lembrança',exact:true}).scrollIntoViewIfNeeded();
  const before=await body.evaluate((el:HTMLTextAreaElement)=>({start:el.selectionStart,end:el.selectionEnd,textScroll:el.scrollTop,pageScroll:el.closest('.shell')!.scrollTop}));expect(before.textScroll).toBeGreaterThan(0);
  await page.getByRole('button',{name:'Vincular à lembrança',exact:true}).click();await page.getByRole('button',{name:'Cancelar vínculo e voltar à frase',exact:true}).click();await expect(body).toBeFocused();
  expect(await body.evaluate((el:HTMLTextAreaElement)=>({start:el.selectionStart,end:el.selectionEnd,textScroll:el.scrollTop,pageScroll:el.closest('.shell')!.scrollTop}))).toEqual(before);await expect(body).toHaveValue(text);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }finally{await ctx.close();}
});
