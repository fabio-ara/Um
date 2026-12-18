import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
test.setTimeout(90000);
test.use({actionTimeout:15000});
async function openImport(page:any){
 const old=page.locator('[data-repertoire-detail]:visible [data-action=story-import]');if(await old.isVisible()){await old.click();return;}
 await page.locator('[data-repertoire-home] details').filter({has:page.locator('summary').filter({hasText:'Mais opções'})}).locator('summary').click();await page.locator('[data-repertoire-home] [data-action=import]').click();
}
async function legacyDraft(page:any,accountId:string,profileId:string,body:string){
 await page.evaluate(async({accountId,profileId,body}:any)=>{const path='/src/web/offline.ts',{openOffline}=await import(path),store=await openOffline(accountId,profileId),id=crypto.randomUUID();await store.putRecord('story-workspace:1',{drafts:{[id]:{id,revision:0,title:'',body,nature:'memory',timeExpression:'',links:[],references:[],epoch:0}}});store.close();},{accountId,profileId,body});
 await page.getByRole('button',{name:'Estudar',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Continuar rascunho',exact:true}).click();
}
// First-touch, visible actions, scene links and both widths are covered in simplified-repertoire.browser.ts.
test('incorporação pelo titular: conferir, recuperar recibo perdido, repetir e desfazer',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de incorporação'}})).result.profileId;
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await openImport(page);await page.locator('[data-import-file]').setInputFiles('tests/fixtures/private-repertoire-input.json');await page.getByRole('button',{name:'Conferir importação',exact:true}).click();await expect(page.locator('main')).toContainText('2 lembranças novas');expect((await call('story_list',{profileId})).total).toBe(0);
  let lost=false;await page.route('**/api/story_import_commit',async route=>{if(!lost){lost=true;await route.fetch();await route.abort('failed');}else await route.continue();});await page.getByRole('button',{name:'Confirmar incorporação privada',exact:true}).click();await expect.poll(async()=>(await call('story_list',{profileId})).total).toBe(2);
  await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await openImport(page);await page.getByRole('button',{name:'Recuperar confirmação do lote',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Lote confirmado');expect((await call('story_reference_list',{profileId})).total).toBe(2);
  await openImport(page);await page.locator('[data-import-file]').setInputFiles('tests/fixtures/private-repertoire-input.json');await page.getByRole('button',{name:'Conferir importação',exact:true}).click();await expect(page.locator('main')).toContainText('Este documento já foi incorporado');await page.getByRole('button',{name:'Confirmar incorporação privada',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('0 registros novos');expect((await call('story_list',{profileId})).total).toBe(2);
  await openImport(page);await page.getByRole('button',{name:'Desfazer último lote preservando edições posteriores',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Desfazer lote',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Lote desfeito');expect((await call('story_list',{profileId})).total).toBe(0);
 }finally{await ctx.close();}
});

test('história anterior: trecho com hipótese conserva seleção, leitura editada, ordem e original',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de procedência'}})).result.profileId;
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await legacyDraft(page,account.identity.id,profileId,'🎨 Talvez fosse domingo. Foi o que me contaram.');const body=page.locator('[data-story-body]');await body.fill('🎨 Talvez fosse domingo. Foi o que me contaram.');await body.evaluate((el:HTMLTextAreaElement)=>{el.focus();el.setSelectionRange(3,23);});await page.getByRole('button',{name:'Opções da lembrança',exact:true}).click();await page.getByRole('button',{name:'Organizar trechos e procedências',exact:true}).click();await page.getByRole('button',{name:'Marcar o trecho selecionado',exact:true}).click();await page.getByRole('combobox',{name:'Procedência do trecho 1',exact:true}).selectOption('hypothesis');await page.getByLabel('Leitura ou correção, sem substituir o original',{exact:true}).fill('Não sei em qual dia aconteceu.');await page.getByRole('button',{name:'Voltar à frase',exact:true}).first().click();await expect(body).toBeFocused();expect(await body.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd])).toEqual([3,23]);await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Gravação confirmada.');
  const s=(await call('story_list',{profileId})).items[0],loaded=await call('story_get',{profileId,storyId:s.id});expect(loaded.story.metadata.annotations[0].nature).toBe('hypothesis');expect(loaded.story.metadata.annotations[0].reading).toBe('Não sei em qual dia aconteceu.');expect(loaded.story.original).toBe('🎨 Talvez fosse domingo. Foi o que me contaram.');
 }finally{await ctx.close();}
});

test('rascunho anterior e referência offline sobrevivem à reabertura; recibo perdido não duplica',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio offline'}})).result.profileId;
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await legacyDraft(page,account.identity.id,profileId,'No pátio, o vento mexia nas folhas.');const body=page.locator('[data-story-body]');await body.fill('No pátio, o vento mexia nas folhas.');
  await page.getByRole('button',{name:'Marcar no texto',exact:true}).click();await page.getByRole('button',{name:'Criar aqui',exact:true}).click();
  await context.setOffline(true);await page.getByLabel('Como você chama esta referência?',{exact:true}).fill('O pátio perto da ponte');await page.getByRole('combobox',{name:'Tipo',exact:true}).selectOption('lugar');await page.getByRole('button',{name:'Guardar referência e voltar à frase',exact:true}).click();
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Aguardando envio');await body.fill('No pátio, o vento mexia nas folhas. Acrescentei isto depois de enfileirar.');
  await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Continuar rascunho',exact:true}).click();await expect(page.locator('[data-story-body]')).toBeVisible();
  let lost=false;await page.route('**/api/story_save',async route=>{if(!lost){lost=true;await route.fetch();await route.abort('failed');}else await route.continue();});await context.setOffline(false);
  await expect.poll(async()=>(await call('story_list',{profileId})).total).toBe(1);
  if(await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).isVisible())await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).click();await expect(body).toHaveValue('No pátio, o vento mexia nas folhas. Acrescentei isto depois de enfileirar.');
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Gravação confirmada.');
  const list=await call('story_list',{profileId}),saved=await call('story_get',{profileId,storyId:list.items[0].id});expect(saved.story.body).toContain('Acrescentei');expect(saved.links).toHaveLength(1);expect((await call('story_reference_list',{profileId})).total).toBe(1);expect(lost).toBe(true);
 }finally{await context.setOffline(false);await ctx.close();}
});

test('conflito offline conserva as duas versões até a conferência explícita',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de conflito'}})).result.profileId,storyId=uuid(),epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 try{
  await call('story_save',{profileId,storyId,operationId:uuid(),expectedEpoch:await epoch(),expectedRevision:0,body:'Primeira versão fictícia.',links:[]});
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.locator('.ficha-collection .card').filter({hasText:'Primeira versão fictícia.'}).getByRole('button',{name:'Abrir',exact:true}).click();await page.getByText('Original e histórico',{exact:true}).click();await page.getByRole('button',{name:'Trechos e procedências',exact:true}).click();
  await expect(page.locator('[data-story-body]')).toHaveValue('Primeira versão fictícia.');await context.setOffline(true);await page.locator('[data-story-body]').fill('Minha edição offline.');await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-story-status]')).toContainText('Aguardando envio');
  await call('story_save',{profileId,storyId,operationId:uuid(),expectedEpoch:await epoch(),expectedRevision:1,body:'Edição confirmada no outro aparelho.',links:[]});await context.setOffline(false);
  await expect(async()=>{await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('aside[role=alert]')).toContainText('Edição confirmada no outro aparelho.');}).toPass({timeout:15000});
  await expect(page.locator('[data-story-body]')).toHaveValue('Minha edição offline.');expect((await call('story_get',{profileId,storyId})).story.body).toBe('Edição confirmada no outro aparelho.');
  await page.getByRole('button',{name:'Conferi as versões; continuar minha edição',exact:true}).click();await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-story-status]')).toHaveText('Gravação confirmada.');const saved=await call('story_get',{profileId,storyId});expect(saved.story.body).toBe('Minha edição offline.');expect(saved.history.map((h:any)=>h.snapshot.body)).toContain('Edição confirmada no outro aparelho.');
 }finally{await context.setOffline(false);await ctx.close();}
});

test('referência de tipo extensível mantém edição offline fora da história',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de catálogo'}})).result.profileId,referenceId=uuid();
 try{
  await call('story_reference_save',{profileId,operationId:uuid(),expectedEpoch:0,reference:{id:referenceId,label:'Costume inventado',kind:'costume-local',description:'Descrição anterior.'}});
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.locator('.ficha-collection .card').filter({hasText:'Costume inventado'}).getByRole('button',{name:'Abrir',exact:true}).click();await page.getByRole('button',{name:'Editar ficha',exact:true}).click();
  await context.setOffline(true);await page.getByLabel('Descrição',{exact:true}).fill('Descrição corrigida sem conexão.');await page.getByRole('button',{name:'Salvar ficha',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Envio pendente');await context.setOffline(false);
  await expect.poll(async()=>(await call('story_reference_list',{profileId,referenceId})).items[0].description).toBe('Descrição corrigida sem conexão.');expect((await call('story_reference_list',{profileId,referenceId})).items[0].kind).toBe('costume-local');
 }finally{await context.setOffline(false);await ctx.close();}
});

test('história longa volta à seleção e à rolagem depois de cancelar o vínculo',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 try{
  await execute('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de texto longo'}},account.identity,'app');await page.setViewportSize({width:390,height:844});await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/#invite=');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await page.getByLabel('Buscar tipo de registro',{exact:true}).fill('experiencia');await page.locator('[data-action=type][data-id=experiencia]').click();const body=page.locator('[data-field=value]'),text=Array.from({length:800},(_,i)=>`Cena fictícia ${i}: o vento mexia nas folhas. 🎨`).join('\n');await body.fill(text);
  await body.evaluate((el:HTMLTextAreaElement)=>{el.focus();el.setSelectionRange(13000,13025);el.scrollTop=1000;});await page.getByRole('button',{name:'Vincular',exact:true}).scrollIntoViewIfNeeded();
  const before=await body.evaluate((el:HTMLTextAreaElement)=>({start:el.selectionStart,end:el.selectionEnd,textScroll:el.scrollTop,pageScroll:el.closest('.shell')!.scrollTop}));expect(before.textScroll).toBeGreaterThan(0);
  await page.getByRole('button',{name:'Vincular',exact:true}).click();await page.getByRole('button',{name:'Fechar',exact:true}).click();await expect(body).toBeFocused();
  expect(await body.evaluate((el:HTMLTextAreaElement)=>({start:el.selectionStart,end:el.selectionEnd,textScroll:el.scrollTop,pageScroll:el.closest('.shell')!.scrollTop}))).toEqual(before);await expect(body).toHaveValue(text);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }finally{await ctx.close();}
});
