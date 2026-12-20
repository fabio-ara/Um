import {test,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {proofRoot} from './output.ts';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {expectCenteredBrand} from './navigation-helpers.ts';

test('abas e Conta conservam a moldura e a saída do editor aguarda o rascunho',async({page})=>{
 test.setTimeout(90000);
 const ctx=await localContext({closePool:false});
 const samples:unknown[]=[];
 const dir=proofRoot+'/web/navegacao';
 await mkdir(dir,{recursive:true});
 const sizes=[[320,480],[360,740],[390,844],[568,320],[768,1024],[1280,720],[1920,959],[320,600,200]];
 const initial=new Map<string,number[][]>();
 const click=async(action:string)=>page.locator('[data-action="'+action+'"]').first().click();
 const record=async(action:string)=>page.locator('[data-rec="'+action+'"]').first().click();
 try{
  const {credentials,identity}=await ctx.accountSession();
  const profileId=(await execute('profile_create',{operationId:crypto.randomUUID(),self:true,fields:{}},identity) as any).result.profileId;
  await page.goto('/');
  await page.getByLabel('E-mail',{exact:true}).fill(credentials.email);
  await page.getByLabel('Senha',{exact:true}).fill(credentials.password);
  await click('signin');await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');
  const header=await page.locator('header.topbar').elementHandle();
  async function inspect(area:string,view:string){
   await expect(page.locator('[aria-current=page][data-action="'+area+'"]')).toHaveCount(1);
   await expect(page.locator('.brand')).toHaveCount(1);
   expect(await header!.evaluate(el=>el.isConnected)).toBe(true);
   for(const [width,height,scale=100] of sizes){
    const key=[width,height,scale].join('-');
    await page.setViewportSize({width,height});
    await page.evaluate(async size=>{
     document.documentElement.style.fontSize=size+'%';
     await document.fonts.ready;document.querySelector('.shell')!.scrollTop=0;
    },scale);
    await expectCenteredBrand(page);
    const {frame,issues}=await page.evaluate(()=>{
     const selectors=['.topbar','.brand','.top-actions button','.primary-tabs','[data-action=studies]','[data-action=repertoire]'];
     const frame=selectors.map(selector=>{
      const {x,y,width,height}=document.querySelector(selector)!.getBoundingClientRect();
      return [x,y,width,height];
     });
     const issues:string[]=[];
     const column=document.querySelector('.primary-tabs')!.getBoundingClientRect();
     if(Math.abs(column.left+column.right-innerWidth)>1)issues.push('coluna desalinhada');
     for(const el of document.querySelectorAll<HTMLElement>('button,summary,label,select,textarea,input,.shell,.profile-card,.section-title')){
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      const name=el.dataset.action||el.dataset.rec||el.className||el.tagName;
      if(r.left<-.5||r.right>innerWidth+.5)issues.push(name+' fora da tela');
      if(!el.matches('textarea,input,select')&&el.scrollWidth>el.clientWidth+2&&getComputedStyle(el).display!=='inline')issues.push(name+' estourou');
      if(el.matches('button,summary,select,textarea,input:not([type=checkbox],[type=radio])')&&r.height<43.9)issues.push(name+' menor que 44');
      if(el.matches('.profile-card,.section-title')&&Math.abs(r.width-column.width)>.5)issues.push(name+' largura divergente');
     }
     return {frame,issues};
    });
    samples.push({view,key,frame,issues});
    if(width===320||width===390||width===1280)await page.screenshot({path:dir+'/'+view+'-'+key+'.png'});
    expect(issues,view+' '+key).toEqual([]);
    if(!initial.has(key))initial.set(key,frame);
    expect(frame,view+' '+key).toEqual(initial.get(key));
   }
   await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
   await page.setViewportSize({width:390,height:844});
  }
  await inspect('studies','estudar');
  await click('repertoire');await expect(page.locator('#evName')).toBeVisible();
  await inspect('repertoire','evento');
  await record('open-list');await expect(page.locator('#find8')).toBeVisible();
  await inspect('repertoire','lista');
  await click('back');await page.locator('#evName').fill('Trajeto');
  await page.locator('#body').fill('Caminhei até a praça.');
  await click('repertoire');await expect(page.locator('#evName')).toHaveValue('Trajeto');
  await click('account');await expect(page.locator('.profile-card')).toBeVisible();
  await expect(page.locator('.profile-name')).toHaveText('Meu perfil');
  await expect(page.locator('#file-removal')).toBeHidden();
  await inspect('account','conta');
  const records=await execute('repertoire_list',{profileId,kind:'rascunho'},identity) as any;
  expect(records.items.map((r:any)=>r.body.texto)).toEqual(['Caminhei até a praça.']);
  await page.locator('.account-invite summary').click();
  await page.locator('#invite').fill('convite');
  await click('theme');await expect(page.locator('#invite')).toHaveValue('convite');
  await click('back');await expect(page.locator('#evName')).toBeVisible();
  await record('open-new-relato');await expect(page.locator('#texto15')).toBeVisible();
  await inspect('repertoire','relato');
  await click('studies');await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');
  await inspect('studies','volta');
 }finally{
  await writeFile(dir+'/medidas.json',JSON.stringify(samples,null,2));
  await ctx.close();
 }
});
