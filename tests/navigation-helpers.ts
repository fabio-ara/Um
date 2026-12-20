import {expect,type Page} from '@playwright/test';

export async function expectCenteredBrand(page:Page){
 const mark=page.locator('.brand:visible');
 await expect(mark).toHaveText('Um');
 const layout=await mark.evaluate(el=>{
  const box=el.getBoundingClientRect(),symbol=getComputedStyle(el,'::before');
  const overlaps=Array.from(el.parentElement!.querySelectorAll('button')).some(b=>{
   const r=b.getBoundingClientRect();
   return b!==el&&r.left<box.right&&r.right>box.left&&r.top<box.bottom&&r.bottom>box.top;
  });
  return {offset:Math.abs((box.left+box.right-innerWidth)/2),overlaps,
   complete:parseFloat(symbol.width)>0&&symbol.backgroundImage!=='none'&&parseFloat(getComputedStyle(el).fontSize)>0&&el.scrollWidth<=el.clientWidth+1};
 });
 expect(layout.offset).toBeLessThanOrEqual(.5);
 expect(layout.overlaps).toBe(false);
 expect(layout.complete).toBe(true);
}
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
export async function openStudies(page:Page){
 await page.getByRole('button',{name:'Estudar',exact:true}).first().click();
 await expect(page.getByRole('heading',{name:'O que você quer estudar?',exact:true})).toBeVisible();
}
