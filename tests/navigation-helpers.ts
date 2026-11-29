import {expect,type Page} from '@playwright/test';
// Legacy feature regressions still exercise their original behavior, reached
// through the account area's entry instead of the superseded home tab bar.
export async function openStudies(page:Page){
 const account=page.locator('.course-main').count().then(n=>n?'Conta e perfis':'Conta');
 await page.getByRole('button',{name:await account,exact:true}).click();
 await page.getByRole('button',{name:'Estudos e repertório',exact:true}).click();
 await expect(page.getByRole('heading',{name:/^(Meus estudos|Estudos e repertório)$/})).toBeVisible();
}
