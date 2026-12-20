import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';

test('duas cenas do mesmo parágrafo preservam a primeira revisão, CRLF e posições',async({page})=>{
 test.setTimeout(75000);
 const ctx=await localContext({closePool:false});
 try{
  const {identity,credentials}=await ctx.accountSession();
  const profileId=(await execute('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil temporário'}},identity) as any).result.profileId;
  const dataEpochs=await execute('data_epoch_get',{},identity);
  const id=uuid(),texto='📚 Inicio.\r\nEntrei no trem. Li a palavra Água. Desci na estação.';
  const body={titulo:'Cenas',texto};
  await execute('repertoire_apply',{profileId,operationId:uuid(),dataEpochs,changes:[{id,kind:'relato',expectedRevision:0,body}]},identity);
  await page.setViewportSize({width:320,height:480});
  await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill(credentials.email);
  await page.getByLabel('Senha',{exact:true}).fill(credentials.password);
  const action=(name:string)=>page.locator('[data-rec="'+name+'"]');
  await page.locator('[data-action=signin]').click();
  await page.locator('[data-action=repertoire]').click();
  await action('open-list').click();await action('tab:2').click();
  await action('relato:'+id).click();
  await action('separate-relato:'+id).click();
  await action('relato-manual').click();
  const parts=['Li a palavra Água.','Entrei no trem.'];
  for(const part of parts){
   const area=page.locator('#relato-fonte');
   await area.evaluate((e:HTMLTextAreaElement,t:string)=>{
    const start=e.value.indexOf(t);if(start<0)throw Error('Trecho ausente');
    e.focus();e.setSelectionRange(start,start+t.length);
   },part);
   await action('relato-mark').click();
   await expect(page.locator('#rec-slices')).toContainText(part);
   expect(await page.locator('dialog[open]').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
  }
  await action('relato-split-confirm').click();await action('sheet-confirm').click();
  const events=async()=>(await execute('repertoire_list',{profileId,kind:'evento'},identity) as any).items;
  await expect.poll(async()=>(await events()).length).toEqual(2);
  const saved=await execute('repertoire_get',{profileId,id},identity) as any;
  expect(saved.revision).toEqual(1);expect(saved.body).toEqual(body);
  const seen:string[]=[];
  for(const event of await events()){
   const [range]=event.body.fontes;
   expect(range.relato).toEqual(id);expect(range.revision).toEqual(1);
   expect(Array.from(texto).slice(range.de,range.ate).join('')).toEqual(range.trecho);
   seen.push(range.trecho);
  }
  expect(seen.sort()).toEqual(parts.sort());
  const [scene]=await events(),person=uuid(),mark=uuid();
  const changes=[
   {id:person,kind:'ficha',expectedRevision:0,body:{nome:'Passageiro',classe:'pessoa',tipo:false,eixo:'quem'}},
   {id:mark,kind:'marca',expectedRevision:0,body:{evento:scene.id,modo:'conjunto',recorte:null,
    alvos:[{alvoId:uuid(),id:person,papel:'participou'}]}}
  ];
  const preview=await execute('repertoire_preview',{profileId,changes,dataEpochs},identity) as any;
  await execute('repertoire_apply',{profileId,changes,operationId:uuid(),dataEpochs,seal:preview.seal},identity);
  await page.locator('[data-action=studies]').click();await expect(page.locator('.study-home')).toBeVisible();
  await page.locator('[data-action=repertoire]').click();
  await action('open-list').click();await action('tab:2').click();await action('relato:'+id).click();
  await action('delete-relato:'+id).click();await action('sheet-confirm').click();
  await expect.poll(async()=>(await events()).map((e:any)=>!!e.body.fontes)).toEqual([false,false]);
  const persisted=await execute('repertoire_get',{profileId,id:mark},identity) as any;
  expect(persisted.body.evento).toBe(scene.id);
  await expect.poll(async()=>(await execute('repertoire_history',{profileId,id},identity) as any).items).toEqual([]);
 }finally{await ctx.close();}
});
