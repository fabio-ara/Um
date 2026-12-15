/** Synthetic browser bridge used by the isolated course production proof. */
import {chromium,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
export async function guidedCourseInput(o:{session:any;profileId:string;preparationId:string;scene:string|null;caseId:string;call:(task:any,args:any)=>Promise<any>}){
 const origin=process.env.UM_PROOF_APP_ORIGIN||'http://127.0.0.1:4419';assert.ok(['127.0.0.1','localhost'].includes(new URL(origin).hostname),'This production rehearsal only uses the local synthetic app.');
 const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
 await mkdir('.local/simplification-proofs',{recursive:true});
 try{
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),o.session);await page.goto(origin);
  if(o.scene){
   await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByLabel('Buscar um assunto',{exact:true}).fill('experiencia');await page.locator('[data-action=type][data-id=experiencia]').click();await page.locator('[data-field=value]').fill('Coleção fictícia '+o.caseId);await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');
   await page.getByRole('button',{name:'Mais perguntas',exact:true}).click();await page.getByRole('button',{name:'O que aconteceu?',exact:true}).click();await page.locator('[data-field=value]').fill(o.scene+' Pessoa RESERVADA_925 no LUGAR_PRIVADO_412.');await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');
   await page.screenshot({path:'.local/simplification-proofs/guided-origin-'+o.caseId+'.png',fullPage:true});await page.getByRole('button',{name:'Estudar',exact:true}).click();
  }
  await page.locator(`[data-preparation="${o.preparationId}"]`).click();await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();
  if(o.scene){
   await page.getByRole('button',{name:'Escolher ou adaptar um trecho',exact:true}).click();await page.getByRole('button',{name:'Escolher respostas',exact:true}).click();await page.getByRole('checkbox',{name:'O que aconteceu?',exact:true}).check();await page.getByLabel('Texto que chegará ao autor',{exact:true}).fill(o.scene);await page.getByRole('button',{name:'Guardar versão',exact:true}).click();await expect(page.getByText('Versão escolhida. Confira a prévia e confirme a autorização para este curso.',{exact:true})).toBeVisible();
  }
  await page.getByRole('checkbox',{name:'Permitir que este autor prepare o estudo',exact:true}).check();await page.getByRole('button',{name:'Ver texto que chegará ao autor',exact:true}).click();
  await expect(page.locator('.authorization-preview')).not.toContainText('RESERVADA_925');await expect(page.locator('.authorization-preview')).not.toContainText('LUGAR_PRIVADO_412');if(o.scene)await expect(page.locator('.authorization-preview')).toContainText(o.scene);
  const previewText=await page.locator('.authorization-preview').innerText();await page.screenshot({path:'.local/simplification-proofs/guided-preview-'+o.caseId+'.png',fullPage:true});
  await page.getByRole('button',{name:'Salvar autorização',exact:true}).click();await expect(page.getByText('Autorização salva para esta preparação.',{exact:true})).toBeVisible();
  const state=await o.call('preparation_get',{preparationId:o.preparationId});const items=state.grants.filter((g:any)=>g.active).map((g:any)=>({itemId:g.item_id,revision:g.item_revision}));assert.equal(items.length,o.scene?1:0);
  const preview=await o.call('preparation_preview',{preparationId:o.preparationId,expectedRevision:state.preparation.revision,authorAllowed:true,items});
  return {items,preview,previewText,journey:'real-browser-guided-answer-and-per-course-consent'};
 }finally{await browser.close();}
}
