import {test,expect} from '@playwright/test';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import type {Entry} from '../src/entries.ts';
import {expectCenteredBrand} from './navigation-helpers.ts';

test('rascunhos independentes preservam texto, notas, fichas e marcas em nova sessão',async({page})=>{
 test.setTimeout(85000);
 const ctx=await localContext({closePool:false});
 try{
  const {identity,credentials}=await ctx.accountSession();
  const action=(v:string)=>page.locator('[data-rec="'+v+'"]').first();
  const go=async(v:string)=>action(v).click();
  await page.setViewportSize({width:320,height:480});
  await page.goto('/');
  await page.getByLabel('E-mail',{exact:true}).fill(credentials.email);
  await page.getByLabel('Senha',{exact:true}).fill(credentials.password);
  await page.locator('[data-action=signin]').click();
  await page.locator('[data-action=repertoire]').click();
  await page.locator('#evName').fill('Passagem');
  await expectCenteredBrand(page);
  const profileId=(await execute('profile_list',{},identity) as any).items[0].id;
  const all=async()=>(await execute('repertoire_list',{profileId},identity) as {items:Entry[]}).items;
  await page.locator('#body').fill('Eu li o cartaz na estação.');
  await page.locator('#eu10').check();
  await go('more-menu');await go('more-notes');
  const note='  Texto da nota com espaços.  ';
  await page.locator('#noteTexto').fill(note);
  await go('note-save');await page.locator('[data-action=studies]').click();
  await expect(page.locator('.study-home')).toBeVisible();
  const [first]=await all();expect(first.kind).toBe('rascunho');
  expect(first.body.detalhes.alteracoes.map((e:Entry)=>e.kind).sort()).toEqual(['ficha','marca','nota']);
  await page.locator('[data-action=repertoire]').click();
  for(let i=1;i<=2;i++){
   await go('open-new-relato');
   await page.locator('#nomeTexto15').fill('Relato '+i);
   await page.locator('#texto15').fill('Texto '+i);
   await page.locator('[data-action=studies]').click();
   await expect(page.locator('.study-home')).toBeVisible();
   await page.locator('[data-action=repertoire]').click();
  }
  expect((await all()).filter(r=>r.kind==='rascunho')).toHaveLength(3);
  await page.reload();
  await page.locator('[data-action=repertoire]').click();
  await go('open-list');
  await expectCenteredBrand(page);
  await go('resume-rasc:rascunho:'+first.id);
  await expect(page.locator('#eu10')).toBeChecked();
  await expect(page.locator('#body')).toHaveValue('Eu li o cartaz na estação.');
  await go('save-event');
  await expect.poll(async()=>(await all()).map(e=>e.kind).sort()).toEqual(['evento','ficha','marca','nota','rascunho','rascunho']);
  const entries=await all(),event=entries.find(e=>e.kind==='evento')!;
  expect(entries.find(e=>e.kind==='nota')?.body).toMatchObject({em:event.id,texto:note});
  expect(entries.find(e=>e.kind==='marca')?.body.evento).toEqual(event.id);
  const drafts=entries.filter(e=>e.kind==='rascunho');
  await go('open-list');await go('tab:2');
  for(const r of drafts){
   await go('resume-rasc:relato:'+r.id);
   await expect(page.locator('#texto15')).toHaveValue(r.body.texto);
   await go('save-relato');
   await expect(page.locator('[data-rec^="separate-relato:"]').first()).toBeVisible();
   await go('open-list');await go('tab:2');
  }
  const saved=(await all()).filter(e=>e.kind==='relato');
  expect(saved).toHaveLength(2);
  await go('relato:'+saved[0].id);await go('delete-relato:'+saved[0].id);await go('sheet-confirm');
  await expect.poll(async()=>(await all()).filter(e=>e.kind==='relato')).toEqual([saved[1]]);
 }finally{await ctx.close();}
});
