import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {navigationFixture} from './navigation-fixture.ts';
import {randomUUID as uuid} from 'node:crypto';

const widths=[320,360,390,480,1280,1920],dir='.local/layout-proof';
async function idle(page:Page){await expect(page.locator('main')).not.toHaveAttribute('aria-busy','true');}
async function action(page:Page,name:string){await page.locator(`[data-action="${name}"]`).first().click();await idle(page);}

test('barras e conteúdo compartilham as bordas em todas as famílias de telas',async({page})=>{
 test.setTimeout(120000);
 const ctx=await localContext({closePool:false}),owner=await ctx.accountSession(),f=await navigationFixture(owner.identity),measurements:any[]=[];
 const form=uuid();await f.call('questionnaire_save',{operationId:uuid(),questionnaireId:form,profileId:f.profileId,courseId:null,expectedRevision:0,questions:[{id:'context',type:'text',prompt:'Que situações ajudam você a compreender?',required:false}],purposeByQuestion:{context:'Escolher exemplos familiares'},planningReference:'Ensaio isolado de apresentação'});await f.call('questionnaire_publish',{operationId:uuid(),questionnaireId:form,expectedRevision:1});
 async function verify(view:string,content='main'){
  await expect(page.locator('.topbar')).toBeVisible();await expect(page.locator(content)).toBeVisible();
  for(const width of widths){await page.setViewportSize({width,height:900});const rects=await page.evaluate(selector=>['.topbar',selector].map(s=>{const r=document.querySelector(s)!.getBoundingClientRect();return {left:r.left,right:r.right};}),content);
   expect(Math.abs(rects[0].left-rects[1].left),view+' left').toBeLessThan(1);expect(Math.abs(rects[0].right-rects[1].right),view+' right').toBeLessThan(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);measurements.push({view,width,rects});
   if(width===320||width===1920)await page.screenshot({path:`${dir}/${view}-${width}.png`});
  }
 }
 try{
  await mkdir(dir,{recursive:true});await page.goto('/');await verify('entry');
  await action(page,'account');await expect(page.getByLabel('E-mail',{exact:true})).toBeVisible();await verify('account');
  await action(page,'home');await action(page,'create-account');await verify('signup');
  await action(page,'home');await action(page,'use-code');await verify('code');
  await action(page,'home');await action(page,'account');await page.getByLabel('E-mail',{exact:true}).fill(owner.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(owner.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.locator('.study-areas')).toBeVisible();await verify('areas');
  await action(page,'contests');await expect(page.locator('[data-action=contest]')).toBeVisible();await verify('contests');await action(page,'contest');await expect(page.locator('[data-action=open-course]')).toBeVisible();await verify('disciplines');
  await action(page,'account');await expect(page.locator('.profile-card')).toBeVisible();await verify('profiles');await action(page,'explore');await expect(page.locator('.explore-view')).toBeVisible();await verify('collection','.explore-view');
  await action(page,'account');await action(page,'studies');await expect(page.locator('[data-action=course-questionnaire]')).toBeVisible();await verify('studies');await action(page,'course-questionnaire');await expect(page.getByRole('textbox',{name:'Que situações ajudam você a compreender? Opcional',exact:true})).toBeVisible();await verify('questionnaire');
  await writeFile(dir+'/shell-geometry.json',JSON.stringify(measurements,null,2));
 }finally{await ctx.close();}
});

test('cabeçalho, abas e rodapé acompanham a leitura, fontes, revisão e marcações',async({page})=>{
 test.setTimeout(120000);const ctx=await localContext({closePool:false}),f=await navigationFixture(await ctx.account()),measurements:any[]=[],errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 async function verify(view:string){for(const width of widths){await page.setViewportSize({width,height:900});
  const rects=await page.evaluate(()=>['.course-content','[data-action=c-back]','[data-action=c-account]','[data-action=c-index]','.course-tabs','[data-action=c-prev]','[data-action=c-next]'].map(s=>{const r=document.querySelector(s)!.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};}));
  for(const i of [1,3,5])expect(Math.abs(rects[i].left-rects[0].left),view+' left '+i).toBeLessThan(1);
  for(const i of [2,4,6])expect(Math.abs(rects[i].right-rects[0].right),view+' right '+i).toBeLessThan(1);
  expect(rects[0].width).toBeLessThanOrEqual(760);for(const i of [1,2,5,6])expect(rects[i].width).toBe(44);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeInViewport();measurements.push({view,width,rects});
  if(width===320||width===1920)await page.screenshot({path:`${dir}/${view}-${width}.png`});
 }}
 try{
  await mkdir(dir,{recursive:true});await page.goto('/');await action(page,'use-code');await page.getByLabel('Código de acesso',{exact:true}).fill(f.code);await action(page,'code-submit');await expect(page.locator('.study-areas')).toBeVisible();await action(page,'contests');await action(page,'contest');await action(page,'open-course');await expect(page.locator('.course-index')).toBeVisible();await verify('index');
  await action(page,'c-topic');await expect(page.locator('#course-page')).toHaveValue('1');await verify('short');await action(page,'c-next');await verify('long');await action(page,'c-bookmark');await action(page,'c-marks');await verify('marks');await action(page,'c-review');await verify('review');
  await action(page,'c-index');await page.locator('[data-action=c-topic]').last().click();await idle(page);await page.getByLabel('FROM',{exact:true}).check();await action(page,'c-answer');await expect(page.locator('.course-feedback')).toBeVisible();await verify('feedback');await action(page,'c-source');await expect(page.locator('#course-page')).toHaveCount(0);await verify('source');
  await page.setViewportSize({width:320,height:900});await page.evaluate(()=>document.documentElement.style.fontSize='200%');await expect(page.getByRole('button',{name:'Conta e perfis',exact:true})).toBeInViewport();await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeInViewport();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.getByRole('tab',{selected:true}).focus();await page.keyboard.press('Home');await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeFocused();await expect(page.getByRole('tab',{name:'Índice',exact:true})).toHaveCSS('outline-offset','-3px');await page.screenshot({path:dir+'/source-font200.png'});expect(errors).toEqual([]);
  await writeFile(dir+'/course-geometry.json',JSON.stringify(measurements,null,2));
 }finally{await ctx.close();}
});
