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
export async function openStudies(page:Page){
 await page.getByRole('button',{name:'Estudar',exact:true}).first().click();
 await expect(page.getByRole('heading',{name:'O que você quer estudar?',exact:true})).toBeVisible();
}
