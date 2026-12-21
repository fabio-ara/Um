import {test,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {proofRoot} from './output.ts';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {expectCenteredBrand} from './navigation-helpers.ts';

test('abas e Conta conservam a moldura e a saída do editor aguarda o rascunho',async({page})=>{
 test.setTimeout(150000);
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
  const sheet=page.getByRole('dialog',{name:'Quando foi?',exact:true});
  await record('tool:quando');
  await expect(sheet.locator('.time-options button')).toHaveText(['Data ou período','Idade','Semestre','Época ou hábito']);
  await expect(sheet.getByRole('button',{name:'Cancelar'})).toHaveCount(0);
  for(const [width,height,scale] of [...sizes,[430,844],[360,640,150]]){
   await page.setViewportSize({width,height});
   await page.evaluate(size=>document.documentElement.style.fontSize=size?size+'%':'',scale);
   await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const geometry=await sheet.evaluate(dialog=>{
    const bounds=dialog.getBoundingClientRect();
    const box=(s:string)=>dialog.querySelector(s)!.getBoundingClientRect();
    const title=box('h2'), close=box('[data-rec="sheet-close"]'), icon=box('[data-rec="sheet-close"] svg');
    const grid=box('.time-options');
    const buttons=Array.from(dialog.querySelectorAll('.time-options button'));
    const rects=buttons.map(b=>b.getBoundingClientRect());
    const spacings=rects.slice(1).map((r,i)=>r.y===rects[i].y?r.left-rects[i].right:r.top-rects[i].bottom);
    return {
     margins:[title.top-bounds.top,grid.left-bounds.left,bounds.right-grid.right,bounds.bottom-grid.bottom],
     icon:icon.right-grid.right, target:[close.width,close.height], gaps:spacings,
     equal:rects.every(r=>Math.abs(r.width-rects[0].width)<1&&r.height>=44&&r.height===rects[0].height),
     fits:[dialog,...buttons].every(el=>el.scrollWidth<=el.clientWidth+1),
    };
   });
   samples.push({view:'quando',width,height,scale,geometry});
   await page.screenshot({path:dir+'/quando-'+width+'-'+(scale||100)+'.png'});
   expect(geometry.margins).toEqual([16,16,16,16]);
   expect(Math.abs(geometry.icon)).toBeLessThanOrEqual(1);
   expect(geometry.target).toEqual([44,44]);
   expect(geometry.gaps).toEqual([8,8,8]);
   expect(geometry.equal&&geometry.fits).toBe(true);
  }
  await sheet.getByRole('button',{name:'Fechar'}).click();
  await expect(sheet).toBeHidden();
  await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  await page.setViewportSize({width:390,height:844});
  await record('tool:quando');
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  for(const [width,height] of [[1920,959],[390,844],[568,320]]){
   await page.setViewportSize({width,height});
   await record('more-menu');await record('more-help');
   const help=page.getByRole('dialog',{name:'Como usar',exact:true});
   const first=help.locator('summary').first();
   await expect(first).toHaveText('Marcar uma palavra');
   const measureHelp=()=>help.evaluate(el=>{
    const frame=(node:Element)=>{
     const {x,y,width,height}=node.getBoundingClientRect();
     return [x,y,width,height];
    };
    const summaries=el.querySelectorAll('summary');
    return {fixed:[frame(el),frame(el.querySelector('h2')!),frame(el.querySelector('.sheet-header button')!),frame(summaries[0])],
     next:summaries[1].getBoundingClientRect().top,scroll:el.scrollHeight>el.clientHeight};
   });
   const before=await measureHelp();
   await first.click();
   const expanded=await measureHelp();
   samples.push({view:'ajuda',width,before,expanded});
   await page.screenshot({path:dir+'/ajuda-'+width+'.png'});
   expect(expanded.fixed).toEqual(before.fixed);
   expect(expanded.next).toBeGreaterThan(before.next);
   expect(expanded.scroll).toBe(true);
   await first.press('Enter');
   expect(await measureHelp()).toEqual(before);
   await first.press('Space');
   await help.evaluate(el=>el.scrollTop=el.scrollHeight);
   await expect(help.locator('summary').last()).toBeInViewport();
   await expect(help.getByRole('button',{name:'Fechar'})).toBeInViewport();
   await record('sheet-close');
   await record('more-menu');await record('more-perspective');
   const perspective=page.getByRole('dialog',{name:'Como você conta esta cena?'});
   await expect(perspective.getByRole('button',{name:'Cancelar'})).toHaveCount(0);
   const control=perspective.getByRole('combobox');
   const save=perspective.getByRole('button',{name:'Salvar'});
   const geometry=await perspective.evaluate(el=>{
    const box=el.getBoundingClientRect(),rect=(s:string)=>el.querySelector(s)!.getBoundingClientRect();
    const select=rect('[role=combobox]'),button=rect('[data-rec=perspective-save]');
    return [rect('h2').top-box.top,select.left-box.left,box.right-select.right,box.bottom-button.bottom,
     select.left-button.left,select.right-button.right,select.right-rect('.sheet-header svg').right];
   });
   expect(geometry).toEqual([16,16,16,16,0,0,0]);
   await page.screenshot({path:dir+'/perspectiva-'+width+'.png'});
   await control.click();
   await page.getByRole('option',{name:'Lembrança',exact:true}).click();
   await expect(control).toHaveText('Lembrança');
   await record('sheet-close');
   await record('more-menu');await record('more-perspective');
   await expect(control).toHaveText('Sem classificação');
   await expect(save).toBeVisible();
   await page.keyboard.press('Escape');
  }
  await page.setViewportSize({width:390,height:844});
  await record('open-list');await expect(page.locator('#find8')).toBeVisible();
  await inspect('repertoire','lista');
  await click('back');await page.locator('#evName').fill('Trajeto');
  await page.locator('#body').fill('Caminhei até a praça.');
  await click('repertoire');await expect(page.locator('#evName')).toHaveValue('Trajeto');
  await click('account');await expect(page.locator('.profile-card')).toBeVisible();
  await expect(page.locator('.profile-name')).toHaveText('Meu perfil');
  await expect(page.locator('#file-removal')).toBeHidden();
  await expect(page.locator('.topbar .icon-button--icon-only')).toHaveCount(2);
  await expect(page.locator('[data-action=theme]')).toHaveText('Sistema');
  const disclosure=page.locator('.profile-removal summary');
  const collapsed=await disclosure.boundingBox();
  await disclosure.click();
  expect(await disclosure.boundingBox()).toEqual(collapsed);
  const remove=page.getByRole('button',{name:'Excluir este perfil',exact:true});
  await expect(remove).toHaveAccessibleDescription(/Não é possível desfazer/);
  await inspect('account','conta');
  await remove.click();
  await expect(page.getByRole('button',{name:'Cancelar',exact:true})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(remove).toBeFocused();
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

test('respostas tardias mantêm o foco, os filtros e o nome da ocasião',async({page})=>{
 test.setTimeout(120000);
 const ctx=await localContext({closePool:false});
 const pending=new Set<()=>void>();
 const rec=(action:string)=>page.locator('[data-rec="'+action+'"]').first().click();
 async function slowFichas(){
  let release!:()=>void;
  const wait=new Promise<void>(r=>release=r);
  pending.add(release);
  const isFicha=(request:import('@playwright/test').Request)=>request.url().endsWith('/api/repertoire_list')&&request.method()==='POST'&&request.postDataJSON().kind==='ficha';
  await page.route('**/api/repertoire_list',async route=>{
   if(isFicha(route.request()))await wait;
   await route.continue();
  });
  return async()=>{
   const received=page.waitForResponse(response=>isFicha(response.request()));
   release();
   await (await received).finished();
   await page.unroute('**/api/repertoire_list');
   pending.delete(release);
  };
 }
 try{
  const {credentials,identity}=await ctx.accountSession();
  const {profileId}=(await execute('profile_create',{operationId:crypto.randomUUID(),self:true,fields:{}},identity) as any).result;
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByLabel('E-mail',{exact:true}).fill(credentials.email);
  await page.getByLabel('Senha',{exact:true}).fill(credentials.password);
  await page.locator('[data-action=signin]').click();
  await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');
  const finishFilters=await slowFichas();
  await page.locator('[data-action=repertoire]').click();
  await rec('open-list');await rec('event-filters');
  const dialog=page.locator('dialog[open]'),text=page.locator('#rec-f-texto');
  await expect(page.locator('#rec-f-ficha')).toBeDisabled();
  await text.fill('Praça');
  const bounds=async()=>[await dialog.boundingBox(),await dialog.locator('h2').boundingBox(),await text.boundingBox()];
  const before=await bounds();
  await finishFilters();
  await expect(page.locator('#rec-f-ficha')).toBeEnabled();
  expect(await bounds()).toEqual(before);
  await expect(text).toBeFocused();
  await expect(text).toHaveValue('Praça');
  await rec('sheet-close');
  await page.reload();
  await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');
  const finishTime=await slowFichas();
  await page.locator('[data-action=repertoire]').click();
  await page.locator('#evName').fill('Passeio');
  await page.locator('#body').fill('Saí para caminhar.');
  await rec('tool:quando');await rec('when-mode:habito');
  const name=dialog.getByLabel('Nome do hábito ou época');
  await expect(dialog.getByRole('textbox')).toHaveCount(1);
  await expect(name).toHaveValue('');
  await name.fill('Aos sábados');
  const position=await name.boundingBox();
  await finishTime();
  await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('Aos sábados');
  expect(await name.boundingBox()).toEqual(position);
  await rec('when-confirm');
  await expect(dialog).toHaveCount(0);
  await page.locator('[data-action=studies]').click();
  await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');
  const response=await execute('repertoire_list',{profileId,kind:'rascunho'},identity) as any;
  expect(response.items[0].body.detalhes.alteracoes).toContainEqual(expect.objectContaining({
   kind:'ficha',body:expect.objectContaining({classe:'recorrencia',nome:'Aos sábados'}),
  }));
 }finally{for(const release of pending)release();await ctx.close();}
});
