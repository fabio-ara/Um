import {proofRoot} from './output.ts';
import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {navigationFixture} from './navigation-fixture.ts';
import {randomUUID as uuid} from 'node:crypto';

const widths=[320,360,390,480,1280,1920],dir=proofRoot+'/web/layout';
async function idle(page:Page){await expect(page.locator('main')).not.toHaveAttribute('aria-busy','true');}
async function action(page:Page,name:string){if(['c-review','c-marks'].includes(name)&&!await page.locator(`[data-action=${name}]`).isVisible()){await page.locator('[data-action=c-index]').click();await idle(page);}await page.locator(`[data-action="${name}"]`).first().click();await idle(page);}

test('cabeçalho, abas e rodapé acompanham a leitura, fontes, revisão e marcações',async({page})=>{
 test.setTimeout(120000);const ctx=await localContext({closePool:false}),f=await navigationFixture(await ctx.account()),measurements:any[]=[],errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 async function verify(view:string){for(const width of widths){await page.setViewportSize({width,height:900});
  const rects=await page.evaluate(()=>['.course-content','[data-action=back]','[data-action=account]','[data-action=c-index]','.course-tabs','[data-action=c-prev]','[data-action=c-next]','[data-action=c-sync]'].map(s=>{const r=document.querySelector(s)!.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};}));
  for(const i of [5,7])expect(Math.abs(rects[i].left-rects[0].left),view+' left '+i).toBeLessThan(1);
  for(const i of [4,6])expect(Math.abs(rects[i].right-rects[0].right),view+' right '+i).toBeLessThan(1);
  for(const i of [1,2]){expect(rects[i].left,view+' header in bounds '+i).toBeGreaterThanOrEqual(rects[0].left-1);expect(rects[i].right,view+' header in bounds '+i).toBeLessThanOrEqual(rects[0].right+1);}
  expect(rects[0].width).toBeLessThanOrEqual(960);if(width>=1024)expect(rects[0].width).toBe(960);for(const i of [1,2,3,5,6])expect(rects[i].width,view+' min 44 '+i).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeInViewport();measurements.push({view,width,rects});
  if(width===320||width===1920)await page.screenshot({path:`${dir}/${view}-${width}.png`});
 }}
 try{
  await mkdir(dir,{recursive:true});await page.goto('/');await action(page,'use-code');await page.getByLabel('Código de acesso',{exact:true}).fill(f.code);await action(page,'code-submit');await expect(page.locator('.study-home')).toBeVisible();await page.getByRole('button',{name:/^Abrir Banco de Dados — /}).click();await expect(page.locator('.course-index')).toBeVisible();await verify('index');
  await action(page,'c-topic');await expect(page.locator('#course-page')).toHaveValue('1');await verify('short');await action(page,'c-next');await verify('long');await action(page,'c-bookmark');await action(page,'c-marks');await verify('marks');await action(page,'c-review');await verify('review');
  await action(page,'c-index');await page.locator('[data-action=c-topic]').last().click();await idle(page);await page.getByLabel('FROM',{exact:true}).check();await action(page,'c-answer');await expect(page.locator('.course-feedback')).toBeVisible();await verify('feedback');await action(page,'c-source');await expect(page.locator('#course-page')).toHaveCount(0);await verify('source');
  await page.setViewportSize({width:320,height:900});await page.evaluate(()=>document.documentElement.style.fontSize='200%');await expect(page.locator('[data-action=account]')).toBeInViewport();await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeInViewport();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.getByRole('tab',{selected:true}).focus();await page.keyboard.press('Home');await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeFocused();await expect(page.getByRole('tab',{name:'Índice',exact:true})).toHaveCSS('outline-offset','-3px');await page.screenshot({path:dir+'/source-font200.png'});expect(errors).toEqual([]);
  await writeFile(dir+'/course-geometry.json',JSON.stringify(measurements,null,2));
 }finally{await ctx.close();}
});
