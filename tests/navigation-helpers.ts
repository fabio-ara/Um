import {expect,type Page} from '@playwright/test';
// Current course route, including the discipline level and each edition card.
export async function openContestEditions(page:Page,contest='Concurso sintético Analista de Sistemas',discipline='Banco de Dados'){
 await page.getByRole('button',{name:'Concursos',exact:true}).click();
 await page.getByRole('button',{name:contest,exact:true}).click();
 await page.locator('[data-action=discipline]').filter({has:page.getByText(discipline,{exact:true})}).click();
 await expect(page.locator('.navigation-list')).toHaveAttribute('aria-busy','false');
 await expect(page.locator('main')).toBeFocused();
}
export async function openFixtureCourse(page:Page){
 await openContestEditions(page);
 await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();
 await expect(page.locator('.course-index')).toBeVisible();
}
// Legacy feature regressions still exercise their original behavior, reached
// through the account area's entry instead of the superseded home tab bar.
export async function openStudies(page:Page){
 await page.getByRole('button',{name:/^(Conta|Conta e perfis)$/}).click();
 await page.getByRole('button',{name:'Estudos anteriores e integração pessoal',exact:true}).click();
 await expect(page.getByRole('heading',{name:/^Estudos anteriores e integração pessoal$/})).toBeVisible();
}

// Historical QFP/RG forms remain reachable from the new concrete repertoire.
// Tests follow that explicit history entry rather than mounting hidden forms.
export async function repertoireHistory(page:Page){
 await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
 if(await page.locator('.concrete-repertoire').isVisible())await page.getByRole('button',{name:'Respostas e rascunhos anteriores',exact:true}).click();
 if(await page.locator('.guided-repertoire').isVisible()){await page.getByRole('button',{name:'Respostas anteriores e privacidade',exact:true}).click();await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();}
 const section=page.locator('.repertoire-view'),details=section.locator('details').filter({has:page.getByText('Consultar respostas e controlar o uso',{exact:true})});
 if(!await details.evaluate(e=>e.hasAttribute('open')))await details.locator('summary').click();
 await page.getByRole('button',{name:'Consultar minhas respostas',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();
}
export async function editRepertoire(page:Page,key:string){
 const q=page.locator('[id="q-'+key+'"]');if(await q.isVisible())return q;
 await repertoireHistory(page);await page.locator('[data-action=edit-record][data-question="'+key+'"]').click();await expect(q).toBeVisible();return q;
}
export async function exitRepertoire(page:Page){
 for(let n=0;n<8&&await page.locator('.repertoire-view,.guided-repertoire').isVisible();n++){
  const before=await page.locator('main').innerText();
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();
  await expect.poll(()=>page.locator('main').innerText()).not.toBe(before);
 }
 await expect(page.locator('.repertoire-view,.guided-repertoire')).toHaveCount(0);
}
