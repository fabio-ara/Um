import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {navigationFixture} from './navigation-fixture.ts';
import {personalStudyFixture} from './personal-study-fixture.ts';
import {randomUUID as uuid} from 'node:crypto';

const widths=[320,360,390,480,1280,1920],dir='.local/layout-proof';
async function idle(page:Page){await expect(page.locator('main')).not.toHaveAttribute('aria-busy','true');}
async function action(page:Page,name:string){if(['c-review','c-marks'].includes(name)&&!await page.locator(`[data-action=${name}]`).isVisible()){await page.locator('[data-action=c-index]').click();await idle(page);}await page.locator(`[data-action="${name}"]`).first().click();await idle(page);}

test('todas as telas conservam a mesma largura e posição entre rotas',async({page})=>{
 test.setTimeout(120000);
 const ctx=await localContext({closePool:false}),owner=await ctx.accountSession(),f=await navigationFixture(owner.identity,true),measurements:any[]=[],baseline=new Map<number,any>();
 const form=uuid();await f.call('questionnaire_save',{operationId:uuid(),questionnaireId:form,profileId:f.profileId,courseId:null,expectedRevision:0,questions:[{id:'context',type:'text',prompt:'Que situações ajudam você a compreender?',required:false}],purposeByQuestion:{context:'Escolher exemplos familiares'},planningReference:'Ensaio isolado de apresentação'});await f.call('questionnaire_publish',{operationId:uuid(),questionnaireId:form,expectedRevision:1});
 async function verify(view:string,content='main',header='.topbar'){
  await expect(page.locator(header)).toBeVisible();await expect(page.locator(content)).toBeVisible();
  for(const width of widths){await page.setViewportSize({width,height:900});const rects=await page.evaluate(selectors=>selectors.map(s=>{const r=document.querySelector(s)!.getBoundingClientRect();return {left:r.left,right:r.right};}),[header,content]);
   expect(Math.abs(rects[0].left-rects[1].left),view+' left').toBeLessThan(1);expect(Math.abs(rects[0].right-rects[1].right),view+' right').toBeLessThan(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   const scroll=await page.evaluate(selector=>{const shell=document.querySelector('.shell')!,content=document.querySelector(selector)!;return {scrollable:shell.scrollHeight>shell.clientHeight,clipped:shell.scrollWidth>shell.clientWidth||content.scrollWidth>content.clientWidth};},content);expect(scroll.clipped,view+' must not hide horizontal overflow').toBe(false);measurements.push({view,width,rects,...scroll});
   if(baseline.has(width))expect(rects,view+' must retain the entry screen boundaries at '+width).toEqual(baseline.get(width));else baseline.set(width,rects);
   if(width===320||width===1920)await page.screenshot({path:`${dir}/${view}-${width}.png`});
  }
 }
 try{
  await mkdir(dir,{recursive:true});await page.goto('/');await verify('entry');
  await action(page,'account');await expect(page.getByLabel('E-mail',{exact:true})).toBeVisible();await verify('account');
  await action(page,'home');await action(page,'create-account');await verify('signup');
  await action(page,'home');await action(page,'use-code');await verify('code');
  await action(page,'home');await action(page,'account');await page.getByLabel('E-mail',{exact:true}).fill(owner.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(owner.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.locator('.study-areas')).toBeVisible();await verify('areas');
  await action(page,'contests');await expect(page.locator('[data-action=contest]')).toBeVisible();await verify('contests');await action(page,'contest');await expect(page.locator('[data-action=discipline]')).toBeVisible();await verify('disciplines');await action(page,'discipline');await expect(page.locator('[data-action=open-course]')).toBeVisible();await verify('editions');
  await action(page,'account');await expect(page.locator('.profile-card')).toBeVisible();await verify('profiles');await action(page,'explore');await expect(page.locator('.explore-view')).toBeVisible();await verify('collection','.explore-view');
  await action(page,'account');await action(page,'legacy');await expect(page.locator('[data-action=course-questionnaire]')).toBeVisible();await verify('studies');await action(page,'course-questionnaire');await expect(page.getByRole('textbox',{name:'Que situações ajudam você a compreender? Opcional',exact:true})).toBeVisible();await verify('questionnaire');
  await action(page,'home');await action(page,'contests');await action(page,'contest');await action(page,'discipline');await action(page,'open-course');await expect(page.locator('.course-index')).toBeVisible();await verify('course-index','.course-content','.course-header-controls');
  await action(page,'c-topic');await verify('course-topic','.course-content','.course-header-controls');await action(page,'c-source');await verify('course-source','.course-content','.course-header-controls');
  await action(page,'c-account');await expect(page.locator('.profile-card')).toBeVisible();await verify('account-return');
  const legacy=await personalStudyFixture(owner.identity);await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await page.getByLabel('Perfil',{exact:true}).selectOption(legacy.profileId);await action(page,'account');await action(page,'legacy');await page.locator(`[data-action=reader][data-project="${legacy.projectId}"]`).click();await expect(page.locator('.reader-shell')).toBeVisible();await expect(page.getByText('Um exemplo sintético para conferir direitos e persistência.',{exact:true})).toBeVisible();await verify('legacy-reader','.reader-shell');
  expect(measurements.some(r=>r.scrollable)).toBe(true);expect(measurements.some(r=>!r.scrollable)).toBe(true);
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
  await mkdir(dir,{recursive:true});await page.goto('/');await action(page,'use-code');await page.getByLabel('Código de acesso',{exact:true}).fill(f.code);await action(page,'code-submit');await expect(page.locator('.study-areas')).toBeVisible();await action(page,'contests');await action(page,'contest');await action(page,'discipline');await action(page,'open-course');await expect(page.locator('.course-index')).toBeVisible();await verify('index');
  await action(page,'c-topic');await expect(page.locator('#course-page')).toHaveValue('1');await verify('short');await action(page,'c-next');await verify('long');await action(page,'c-bookmark');await action(page,'c-marks');await verify('marks');await action(page,'c-review');await verify('review');
  await action(page,'c-index');await page.locator('[data-action=c-topic]').last().click();await idle(page);await page.getByLabel('FROM',{exact:true}).check();await action(page,'c-answer');await expect(page.locator('.course-feedback')).toBeVisible();await verify('feedback');await action(page,'c-source');await expect(page.locator('#course-page')).toHaveCount(0);await verify('source');
  await page.setViewportSize({width:320,height:900});await page.evaluate(()=>document.documentElement.style.fontSize='200%');await expect(page.getByRole('button',{name:'Conta e perfis',exact:true})).toBeInViewport();await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeInViewport();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.getByRole('tab',{selected:true}).focus();await page.keyboard.press('Home');await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeFocused();await expect(page.getByRole('tab',{name:'Índice',exact:true})).toHaveCSS('outline-offset','-3px');await page.screenshot({path:dir+'/source-font200.png'});expect(errors).toEqual([]);
  await writeFile(dir+'/course-geometry.json',JSON.stringify(measurements,null,2));
 }finally{await ctx.close();}
});
