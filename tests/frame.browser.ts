import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {navigationFixture} from './navigation-fixture.ts';
import {expectCenteredBrand} from './navigation-helpers.ts';

const dir='.local/frame-proof';
const configurations=[...([320,360,390,480,1280,1920].map(width=>({width,height:900,font:100}))),{width:320,height:360,font:100},{width:480,height:360,font:200},{width:1920,height:600,font:200}];
const rectSelectors=['.topbar','.course-tabbar-controls','.course-reading','.course-footer-controls','.course-position','[data-action=back]','[data-action=studies]','[data-action=c-sync]','[data-action=account]','[data-action=c-index]','[data-action=c-prev]','[data-action=c-bookmark]','[data-action=c-next]','.primary-tabs'];
async function idle(page:Page){await expect(page.locator('main')).not.toHaveAttribute('aria-busy','true');}
async function action(page:Page,name:string){if(['c-review','c-marks'].includes(name)&&!await page.locator(`[data-action=${name}]`).isVisible()){await page.locator('[data-action=c-index]').click();await idle(page);}await page.locator(`[data-action="${name}"]`).first().click();await idle(page);}

test('moldura pintada e controles permanecem no lugar em todos os estados de leitura',async({page})=>{
 test.setTimeout(180000);const ctx=await localContext({closePool:false}),f=await navigationFixture(await ctx.account());
 const baseline=new Map<string,any>(),tabSizes=new Map<string,any>(),pagers=new Map<string,any>(),rows:any[]=[];
 async function verify(state:string){for(const config of configurations){
  await page.setViewportSize({width:config.width,height:config.height});await page.evaluate(font=>{document.documentElement.style.fontSize=font+'%';document.querySelector('.course-workspace')!.scrollTop=0;},config.font);
  const measured=await page.evaluate(selectors=>{
   const fixed=selectors.map(selector=>{const r=document.querySelector(selector)!.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};});
   const r=document.querySelector('.course-content')!.getBoundingClientRect();
   const outside=['.course-tabbar','.course-footer'].map(s=>{const c=getComputedStyle(document.querySelector(s)!);return {background:c.backgroundColor,borders:[c.borderTopWidth,c.borderRightWidth,c.borderBottomWidth,c.borderLeftWidth]};});
   const tabs=[...document.querySelectorAll('.course-tab')].map(e=>{const r=e.getBoundingClientRect();return {y:r.y,width:r.width,height:r.height};});
   const input=document.querySelector('#course-page')?.getBoundingClientRect(),jump=document.querySelector('[data-action=c-jump]')?.getBoundingClientRect();
   return {fixed,content:{x:r.x,width:r.width},outside,tabs,pager:input&&jump?{inputX:input.x,inputY:input.y,inputHeight:input.height,jumpX:jump.x,jumpY:jump.y,jumpWidth:jump.width,jumpHeight:jump.height}:null,overflow:document.documentElement.scrollWidth>innerWidth,workspaceBottom:document.querySelector('.course-workspace')!.getBoundingClientRect().top+document.querySelector('.course-workspace')!.scrollHeight,bodyScroll:scrollY,readingHeight:document.querySelector('.course-reading')!.clientHeight};
  },rectSelectors);
  const key=JSON.stringify(config);
  await expectCenteredBrand(page);
  if(baseline.has(key))expect(measured.fixed,state+' '+key).toEqual(baseline.get(key));else baseline.set(key,measured.fixed);
  for(const i of [1,3]){expect(measured.fixed[i].x).toBe(measured.content.x);expect(measured.fixed[i].width).toBe(measured.content.width);}
  for(const outer of measured.outside){expect(outer.background).toBe('rgba(0, 0, 0, 0)');expect(outer.borders).toEqual(['0px','0px','0px','0px']);}
  expect(measured.fixed[3].y+measured.fixed[3].height).toBeLessThanOrEqual(measured.workspaceBottom+1);expect(measured.readingHeight).toBeGreaterThanOrEqual(44);expect(measured.overflow).toBe(false);expect(measured.bodyScroll).toBe(0);
  for(const tab of measured.tabs){if(tabSizes.has(key))expect(tab).toEqual(tabSizes.get(key));else tabSizes.set(key,tab);expect(tab.height).toBe(measured.fixed[rectSelectors.indexOf('[data-action=c-index]')].height);}
  if(measured.pager){if(pagers.has(key))expect(measured.pager).toEqual(pagers.get(key));else pagers.set(key,measured.pager);}
  for(const index of [5,6,7,8]){const button=measured.fixed[index],header=measured.fixed[index===6?13:index===7?1:0];expect(button.y,state+' header button').toBeGreaterThanOrEqual(header.y);expect(button.y+button.height,state+' complete header button').toBeLessThanOrEqual(header.y+header.height);}
  const next=page.locator('[data-action=c-next]');if(await next.isVisible()){await next.scrollIntoViewIfNeeded();await expect(next).toBeInViewport();
  const hit=await next.evaluate(e=>{const r=e.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {reachable:e.contains(target),rect:{y:r.y,height:r.height},target:target?.outerHTML.slice(0,200)};});if(!hit.reachable)await page.screenshot({path:dir+'/footer-failure.png'});expect(hit.reachable,state+' '+key+' footer reachable '+JSON.stringify(hit)).toBe(true);
  if(config.width===480&&config.font===200&&state==='short')await page.screenshot({path:dir+'/short-footer-480-200.png'});
  await page.locator('.course-workspace').evaluate(e=>{e.scrollTop=0;});}
  rows.push({state,config,...measured});
  if(config.width===1920&&config.font===100||config.width===480&&config.font===200)await page.screenshot({path:`${dir}/${state}-${config.width}-${config.height}-${config.font}.png`});
 }}
 try{
  await mkdir(dir,{recursive:true});await page.goto('/');await action(page,'use-code');await page.getByLabel('Código de acesso',{exact:true}).fill(f.code);await action(page,'code-submit');await expect(page.locator('.study-home')).toBeVisible();await page.getByRole('button',{name:/^Abrir Banco de Dados — /}).click();await expect(page.locator('.course-index')).toBeVisible();await expect(page.locator('.topbar button')).toHaveCount(2);await expect(page.locator('.primary-tabs [data-action=studies]')).toBeVisible();await expect(page.locator('[data-action=repertoire]')).toHaveCount(0);await expect(page.locator('.course-content [data-action=c-review]')).toBeVisible();await expect(page.locator('.course-content [data-action=c-marks]')).toBeVisible();await verify('index');
  await action(page,'c-topic');await verify('short');await action(page,'c-next');await verify('long');await page.locator('.course-reading').evaluate(e=>{e.scrollTop=e.scrollHeight;});await verify('scrolled');
  await action(page,'c-bookmark');await action(page,'c-marks');await verify('marks');await action(page,'c-review');await verify('review');
  await action(page,'c-index');await page.locator('[data-action=c-topic]').last().click();await idle(page);await page.getByLabel('FROM',{exact:true}).check();await action(page,'c-answer');await expect(page.locator('.course-feedback')).toBeVisible();await verify('feedback');await action(page,'c-source');await expect(page.locator('#course-page')).toHaveCount(0);await verify('source');
  for(let i=0;i<5;i++){await action(page,'c-index');await action(page,'c-topic');}await expect(page.locator('.course-tab')).toHaveCount(8);await verify('many-tabs');
  // Selecting a tab cannot resize its box or displace adjacent close buttons.
  await page.setViewportSize({width:1920,height:900});await page.evaluate(()=>document.documentElement.style.fontSize='100%');const sizes=await page.locator('.course-tab').evaluateAll(es=>es.map(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));
  await page.locator('[data-action=c-tab]').nth(1).click();await idle(page);expect(await page.locator('.course-tab').evaluateAll(es=>es.map(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})))).toEqual(sizes);
  await action(page,'c-sync');await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'Fechar conexão',exact:true}).click();await verify('after-dialog');
  // Controlled transport failure: the dialog remains usable and never claims
  // the synchronization succeeded. This is fault injection, not a live 429 proof.
  await page.route('**/api/data_epoch_get',route=>route.fulfill({status:429,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'RATE_LIMIT',message:'Aguarde antes de enviar mais operações.'}})}));
  await action(page,'c-sync');await expect(page.getByRole('dialog')).toContainText('Não foi possível confirmar a sincronização.');await expect(page.getByRole('dialog')).toContainText('Aguarde antes de enviar mais operações.');await page.getByRole('button',{name:'Fechar conexão',exact:true}).click();await page.unroute('**/api/data_epoch_get');
  await page.getByRole('tab',{name:'Índice',exact:true}).focus();await page.keyboard.press('Enter');await idle(page);await expect(page.locator('.course-reading')).toBeFocused();
  await expect(page.locator('.course-reading')).toHaveCSS('outline-style','none');await expect(page.locator('.course-content')).toHaveCSS('outline-style','solid');
  const focus=await page.locator('.course-content').boundingBox();expect(focus!.width).toBe(760);await page.screenshot({path:dir+'/keyboard-focus-1920.png'});
  await writeFile(dir+'/frame-geometry.json',JSON.stringify(rows,null,2));
 }finally{await ctx.close();}
});
