import {proofRoot} from './output.ts';
import {openStudies} from './navigation-helpers.ts';
import {test,expect} from '@playwright/test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';

test('primeira abertura sem configuração mostra erro acessível e permite tentar novamente',async({page})=>{
 await page.setViewportSize({width:320,height:844});
 await page.route('**/api/config',route=>route.fulfill({status:503,body:'Unavailable'}));await page.goto('/');
 await expect(page.getByRole('heading',{name:'Não foi possível abrir o Um'})).toBeVisible();await expect(page.locator('main')).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${proofRoot}/web/first-open-error-320.png`});
 await page.unroute('**/api/config');await page.getByRole('button',{name:'Tentar novamente'}).click();await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeVisible();
});

test('ações com texto visível funcionam por teclado e toque curto sem dicas',async({page,context})=>{
 await page.setViewportSize({width:360,height:900});await page.goto('/');
 for(const name of ['Entrar','Criar conta','Usar código'])await expect(page.getByRole('button',{name,exact:true})).toHaveText(name);
 await page.getByLabel('E-mail',{exact:true}).focus();await page.keyboard.press('Tab');await expect(page.getByLabel('Senha',{exact:true})).toBeFocused();
 const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 const button=page.getByRole('button',{name:'Usar código',exact:true}),r=(await button.boundingBox())!,touchPoints=[{x:r.x+r.width/2,y:r.y+r.height/2}];
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect(page.getByLabel('Código de acesso',{exact:true})).toBeVisible();await expect(page.getByRole('tooltip')).toBeHidden();
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await mkdir(`${proofRoot}/layout`,{recursive:true});await page.screenshot({path:`${proofRoot}/layout/code-touch-200.png`});await cdp.detach();
});
