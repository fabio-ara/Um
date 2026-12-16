import {expect,type Page} from '@playwright/test';
// Current course route, including the discipline level and each edition card.
export async function openContestEditions(page:Page,_contest='Concurso sintético Analista de Sistemas',_discipline='Banco de Dados'){
 await page.getByRole('button',{name:'Estudar',exact:true}).first().click();
 await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false',{timeout:15000});
}
export async function openFixtureCourse(page:Page){
 await openContestEditions(page);
 await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();
 await expect(page.locator('.course-index')).toBeVisible();
}
// Legacy feature regressions still exercise their original behavior, reached
// through the account area's entry instead of the superseded home tab bar.
export async function openStudies(page:Page){
 await page.getByRole('button',{name:'Estudar',exact:true}).first().click();
 await expect(page.getByRole('heading',{name:'O que você quer estudar?',exact:true})).toBeVisible();
}

// Historical QFP/RG forms remain reachable from the new concrete repertoire.
// Tests follow that explicit history entry rather than mounting hidden forms.
export async function repertoireHistory(page:Page){
 await expect(page.locator('.ficha-view:visible,.repertoire-tools:visible,.repertoire-view:visible').first()).toBeVisible();
 if(await page.getByRole('heading',{name:'Minhas respostas',exact:true}).isVisible())return;
 if(await page.locator('.ficha-view').isVisible()){await page.locator('.ficha-view > details > summary').click();await page.getByRole('button',{name:'Histórico e privacidade',exact:true}).click();}
 else if(await page.locator('.repertoire-tools').isVisible()){
  if(!await page.locator('.repertoire-tools').evaluate(e=>e.hasAttribute('open')))await page.locator('.repertoire-tools summary').click();
  await page.getByRole('button',{name:'Respostas e privacidade',exact:true}).click();
 }else{
  const details=page.locator('.repertoire-view details').filter({has:page.getByText('Consultar respostas e controlar o uso',{exact:true})});
  if(!await details.evaluate(e=>e.hasAttribute('open')))await details.locator('summary').click();
  await page.getByRole('button',{name:'Consultar minhas respostas',exact:true}).click();
 }
 await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();
}
export async function editRepertoire(page:Page,key:string){
 const q=page.locator('[id="q-'+key+'"]');if(await q.isVisible())return q;
 await repertoireHistory(page);await page.locator('[data-action=edit-record][data-question="'+key+'"]').click();await expect(q).toBeVisible();return q;
}
export async function exitRepertoire(page:Page){
 for(let n=0;n<8&&await page.locator('.ficha-view:visible,.repertoire-view:visible,.guided-repertoire:visible').count();n++){
  const before=await page.locator('main').innerText();
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();
  await expect.poll(()=>page.locator('main').innerText()).not.toBe(before);
 }
 await expect(page.locator('.ficha-view:visible,.repertoire-view:visible,.guided-repertoire:visible')).toHaveCount(0);
}
