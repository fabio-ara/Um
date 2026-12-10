import {test,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {semanticFixture} from './repertoire-semantic-fixture.ts';
import {fixture,save,edit,more,list} from './repertoire-browser-fixture.ts';

test.use({viewport:{width:390,height:844}});test.setTimeout(120000);
test('historic populated items: meaningful labels, literal narratives, no empty duplicate or theme questionnaire; offline editing and theme recovery',async({page,context})=>{
 const f=await fixture(page);try{
  const ids=await semanticFixture(f);
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();
  await expect(page.locator('.natural-saved-card')).toHaveCount(1);
  await page.getByRole('button',{name:'Sopa da vila fictícia',exact:true}).click();
  await expect(page.getByText(ids.foodFields['coz_pratos.ocasiao.relato'],{exact:true})).toBeVisible();
  await expect(page.getByText('O que faz parte do seu contato com comida?',{exact:true})).toHaveCount(0);
  await edit(page);
  await expect(page.getByLabel('Sabor e textura',{exact:true})).toHaveValue(ids.foodFields['coz_pratos.sabor.descricao']);
  await expect(page.getByLabel('Uma ocasião ou fase da vida',{exact:true})).toHaveValue(ids.foodFields['coz_pratos.ocasiao.relato']);
  await expect(page.getByLabel('Pessoas que associo a esta comida',{exact:true})).toHaveValue(ids.foodFields['coz_pratos.pessoas.nomes'][0]);
  await expect(page.getByLabel('Seu relato',{exact:true})).toHaveCount(0);
  await expect(page.locator('[data-entry-field="comida.detail"]')).toHaveCount(0);
  await expect(page.getByText('Sua resposta',{exact:true})).toHaveCount(0);
  await expect(page.locator('.natural-reading details')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Lembranças e significado',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Pessoas e convivência',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Salvar',exact:true})).toHaveCount(1);
  await mkdir('.local/semantic-proof',{recursive:true});await writeFile('.local/semantic-proof/filled-food-390.png',await page.screenshot({fullPage:true}));
  for(const width of [320,360,390,430]){
   await page.setViewportSize({width,height:560});await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await page.locator('.natural-reading').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
   const input=page.getByLabel('Sabor e textura',{exact:true});await input.focus();await expect(input).toBeFocused();
  }
  await page.evaluate(()=>document.documentElement.style.fontSize='');await page.setViewportSize({width:390,height:844});
  await context.setOffline(true);await page.getByLabel('Sabor e textura',{exact:true}).fill('Cremosa, com ervas. Texto inteiramente fictício.');await save(page);
  await expect(page.getByText(/aguarda sincronização/)).toBeVisible();
  await context.setOffline(false);await expect.poll(async()=>(await f.call('natural_reference_get',{profileId:f.profileId,referenceId:ids.food})).storyFragments.find((i:any)=>i.provenance.fieldId==='coz_pratos.sabor.descricao').value).toBe('Cremosa, com ervas. Texto inteiramente fictício.');
  await more(page,'Histórico');await expect(page.getByText(ids.foodFields['coz_pratos.sabor.descricao'],{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Voltar ao relato',exact:true}).click();await more(page,'Preferências de estudo');
  await expect(page.getByRole('group',{name:'Quero encontrar este item em exemplos de estudo?',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Voltar ao relato',exact:true}).click();await list(page);
  await page.getByRole('button',{name:'Minha relação com este tema',exact:true}).click();
  await page.getByRole('button',{name:/O que faz parte do seu contato com comida/}).click();await edit(page);
  await expect(page.getByLabel('Comer fora',{exact:true})).toBeChecked();await expect(page.getByLabel('Escolher pratos',{exact:true})).toBeChecked();
  await page.getByLabel('Outra resposta',{exact:true}).fill('Passear por uma feira imaginária');await context.setOffline(true);await save(page);await context.setOffline(false);
  await expect.poll(async()=>(await f.call('natural_earlier_get',{profileId:f.profileId,itemId:ids.theme})).item.value.custom).toBe('Passear por uma feira imaginária');
  await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await page.getByRole('button',{name:'Voltar aos temas',exact:true}).click();
  await page.getByRole('button',{name:'Música',exact:true}).click();await page.getByRole('button',{name:'Canção do jardim imaginário',exact:true}).click();await edit(page);
  await expect(page.getByLabel('Seu relato',{exact:true})).toHaveCount(0);await expect(page.locator('[data-entry-field="musica.detail"]')).toHaveCount(0);
  await expect(page.locator('textarea').filter({hasText:'É uma interpretação pessoal, não uma afirmação do autor.'})).toHaveCount(1);
  await writeFile('.local/semantic-proof/filled-music-390.png',await page.screenshot({fullPage:true}));
 }finally{await context.setOffline(false);await f.ctx.close();}
});
