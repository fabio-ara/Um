import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {proofRoot} from './output.ts';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {expectCenteredBrand} from './navigation-helpers.ts';

const sizes = [[320,480],[360,640],[390,844],[768,1024],[844,390],[568,320],[1024,600],[1440,900],[320,600,200]];
const dir=proofRoot+'/web/geometry';

async function measure(page:Page) {
 return page.evaluate(()=>{
  const controls='button,input,select,textarea,label,legend,summary,form,fieldset,dialog,.card,.icon-button__label,.section-title,nav,header,main,.shell';
  const shell=document.querySelector<HTMLElement>('.shell')!;
  const expected=Math.min(960,shell.clientWidth-(innerWidth<=360?24:32));
  const visible=[...document.querySelectorAll<HTMLElement>(controls)].filter(e=>e.getClientRects().length);
  const bad:string[]=[],rects=[];const round=(v:number)=>Math.round(v*100)/100;
  for(const e of visible){
   const r=e.getBoundingClientRect(),s=getComputedStyle(e);
   const name=e.tagName+' '+(e.dataset.action||e.id||e.className||e.getAttribute('name')||'');
   const v=[r.left,r.top+Number(e.closest('.shell')?.scrollTop??0),r.width,r.height].map(round);
   rects.push([name,...v,s.backgroundColor,s.color]);
   if(e.matches('header.topbar,nav.primary-tabs,main#main') && (Math.abs(r.width-expected)>.5 || Math.abs(2*r.x+r.width-innerWidth)>1))
    bad.push(name+' alinhamento '+v.join(',')+' largura esperada '+expected);
   if(e.matches('header.topbar')&&Number.parseFloat(getComputedStyle(document.documentElement).fontSize)===16&&Math.abs(r.height-56)>.5)
    bad.push(name+' altura do cabeçalho '+r.height);
   if(e.matches('.field input:not([type=radio],[type=checkbox],[type=file]),.profile-field input:not([type=file],[type=checkbox],[type=radio])') && Math.abs(r.height-(22+Number.parseFloat(s.fontSize)*1.45))>.5)
    bad.push(name+' altura do campo '+r.height);
   if(r.left < -1 || r.right > innerWidth+1)bad.push(name+' fora da tela '+v.join(','));
   if(e.scrollWidth>e.clientWidth+2 && !e.matches('input,textarea,select') && s.display!=='inline')
    bad.push(name+' largura '+e.scrollWidth+'/'+e.clientWidth);
   if(e.matches('button,.icon-button__label')&&e.scrollHeight>e.clientHeight+2)bad.push(name+' texto cortado');
   if(e.matches('button,summary,select,textarea,input:not([type=checkbox],[type=radio],[type=hidden])')&&r.height<43.9)bad.push(name+' altura '+r.height);
   if(e.matches('.topbar .icon-button__label')&&r.height>Number.parseFloat(s.lineHeight)+1)bad.push(name+' comando partido');
   if(e.matches('button')&&['rgb(31, 35, 40)','rgb(0, 0, 0)'].includes(s.backgroundColor))bad.push(name+' fundo preto');
   if(e.matches('button[aria-current=page],[data-action=signin],[data-action=next],[data-action=submit],[data-action=request-save]')&&s.backgroundColor!=='rgb(11, 87, 208)')bad.push(name+' cor da ação '+s.backgroundColor);
  }
  for(const parent of document.querySelectorAll('.topbar,.submit-row,.toolbar,.primary-tabs,.profile-form-actions,.prepare-options')){
   const items=[...parent.children].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
   items.forEach((r,i)=>items.slice(i+1).forEach(t=>{
    if(Math.min(r.right,t.right)-Math.max(r.x,t.x)>1&&Math.min(r.bottom,t.bottom)-Math.max(r.top,t.top)>1)bad.push('sobreposição '+parent.className);
   }));
  }
  if(document.documentElement.scrollWidth>innerWidth)bad.push('documento maior que a tela');
  return {bad,rects};
 });
}

test('controles, cores e dimensões da entrada até o questionário',async({page})=>{
 test.setTimeout(160000);
 const ctx=await localContext({closePool:false});
 const evidence:any[]=[],errors:string[]=[];
 await mkdir(dir,{recursive:true});
 const {identity,credentials}=await ctx.accountSession();
 const call=(n:Parameters<typeof execute>[0],a:Record<string,unknown>)=>execute(n,a,identity) as Promise<any>;
 const click=async(action:string)=>page.locator('[data-action="'+action+'"]:visible').first().click();
 async function visit(view:string){
  for(const [width,height,font=100] of sizes){
   await page.setViewportSize({width,height});
   await page.evaluate(async f=>{document.documentElement.style.fontSize=f+'%';await document.fonts.ready;document.querySelector('.shell')?.scrollTo(0,0);},font);
   const result=await measure(page);
   await expectCenteredBrand(page);
   evidence.push({view,width,height,font,...result});
   for(const x of result.bad)errors.push([view,width,font,x].join(' '));
   if(width===390||width===320&&font===200||result.bad.length&&width===320)await page.screenshot({path:dir+'/'+[view,width,height,font].join('-')+'.png'});
  }
  await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  await page.setViewportSize({width:390,height:844});
 }
 try{
  const profileId=(await call('profile_create',{operationId:randomUUID(),self:true,fields:{name:'Nome de ensaio '+ 'A'.repeat(76)}})).result.profileId;
  const questionnaireId=randomUUID();
  await call('questionnaire_save',{operationId:randomUUID(),profileId,questionnaireId,courseId:null,expectedRevision:0,questions:[
   {id:'one',type:'text',prompt:'Como você explica a relação entre as duas situações com suas palavras?',required:false},
   {id:'two',type:'single_choice',prompt:'Escolha uma resposta entre as opções apresentadas.',required:true,options:[{id:'a',label:'Uma opção com um rótulo comprido que vai ocupar mais de uma linha.'},{id:'b',label:'Outra opção.'}]}
  ],purposeByQuestion:{one:'Escolher o ponto de partida',two:'Ajustar o exemplo'},planningReference:'Teste local de dimensões.'});
  await call('questionnaire_publish',{operationId:randomUUID(),questionnaireId,expectedRevision:1});
  await page.goto('/');await expect(page.locator('#login')).toBeVisible();await visit('entrada');
  await click('use-code');await expect(page.locator('#study-code')).toBeVisible();await visit('codigo');
  await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill(credentials.email);
  await page.getByLabel('Senha',{exact:true}).fill(credentials.password);await click('signin');
  await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');await visit('estudar');
  await click('preparation-request');await expect(page.locator('#preparation-request')).toBeVisible();await visit('concurso');
  await page.locator('#preparation-request summary').click();
  const field=page.locator('[name=goal]');await field.fill('Uma descrição de ensaio. '.repeat(120));await visit('edital');
  const prior=await field.boundingBox();await field.focus();await expect(field).toBeFocused();
  const focused=await field.boundingBox();expect(focused?.width).toBe(prior?.width);expect(focused?.height).toBe(prior?.height);
  await click('request-back');await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false');
  await page.getByRole('button',{name:/Responder questionário/}).first().click();await expect(page.locator('#questions textarea')).toBeVisible();
  await visit('pergunta');await click('next');await expect(page.locator('#questions .option')).toHaveCount(2);await visit('opcoes');
  await page.locator('#questions .option').first().click();await visit('marcada');
  await click('account');await expect(page.locator('.profile-card')).toBeVisible();await visit('conta');
  await page.getByRole('button',{name:'Editar este perfil',exact:true}).click();await expect(page.locator('.profile-form')).toBeVisible();await visit('perfil');
  expect(errors.slice(0,24)).toEqual([]);
 } finally {
  await writeFile(dir+'/controles.json',JSON.stringify({errors,evidence},null,2));
  await ctx.close();
 }
});
