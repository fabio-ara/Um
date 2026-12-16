import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';

test.use({actionTimeout:10000});

test('rascunhos dos três formatos anteriores abrem pelo trecho, sem menu de versões',async({page})=>{
 test.setTimeout(90000);const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 const call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Recuperação sintética'}})).result.profileId;
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/');
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.ficha-view')).toBeVisible();
  await page.evaluate(async({accountId,profileId,referenceId,rowId})=>{
   const path='/src/web/offline.ts', {openOffline}=await import(path),store=await openOffline(accountId,profileId);
   await store.putRecord('concrete-workspace:2',{route:{view:'inventory',collectionId:'coz_pratos'},inventories:{coz_pratos:[{id:rowId,label:'Prato do rascunho sintético',expectedRevision:0}]},details:{},references:{}});
   const route={view:'question',referenceId,themeId:'cozinha',plan:['RGC-001'],step:0};
   await store.putRecord('guided-workspace',{route,paused:route,drafts:{[referenceId+':RGC-001:1']:{itemId:crypto.randomUUID(),value:'Nome guardado apenas no aparelho',baseRevision:0,variantId:null,updatedAt:new Date().toISOString()}},localReferences:{[referenceId]:{id:referenceId,theme_id:'cozinha'}},search:'',themeFilter:'',page:0});
   await store.putRecord('guided-legacy-drafts',{'QFP-12':{baseRevision:0,text:'Uma lembrança curta ainda local.'},'QFP-11':{baseRevision:0,refs:[{name:'',description:''}]}});
  },{accountId:account.identity.id,profileId,referenceId:uuid(),rowId:uuid()});
  const open=async()=>{await page.getByRole('button',{name:'Estudar',exact:true}).first().click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.ficha-view')).toBeVisible();};
  await open();await expect(page.getByRole('button',{name:'Continuar rascunho',exact:true})).toHaveCount(3);
  const resume=async(text:string)=>{await expect(page.locator('.ficha-view')).not.toContainText('Uma lembrança curta ainda local.');const index=text.startsWith('Uma')?2:text.startsWith('Nome')?1:0;await page.locator('.ficha-view [data-action=legacy-draft]').nth(index).click();};
  await resume('Uma lembrança curta');await expect(page.getByRole('textbox',{name:'Sua resposta (opcional)',exact:true})).toHaveValue('Uma lembrança curta ainda local.');
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.ficha-view')).toBeVisible();
  await resume('Nome guardado apenas');await expect(page.getByRole('textbox',{name:'Sua resposta (opcional)',exact:true})).toHaveValue('Nome guardado apenas no aparelho');
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.ficha-view')).toBeVisible();
  await resume('Prato do rascunho');await expect(page.locator('[data-row]')).toHaveValue('Prato do rascunho sintético');
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.ficha-view')).toBeVisible();
  expect((await call('memory_list',{profileId})).items).toHaveLength(0);
  await resume('Uma lembrança curta');await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();
  await expect.poll(async()=>(await call('memory_list',{profileId})).items.length).toBe(1);
  await open();await expect(page.getByRole('button',{name:'Continuar rascunho',exact:true})).toHaveCount(2);
  expect((await call('memory_list',{profileId})).items[0].value).toBe('Uma lembrança curta ainda local.');
 }finally{await ctx.close();}
});
