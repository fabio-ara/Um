import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {sealSyntheticReset} from './reset-fixture.ts';

test('reset real retira cache e fila de um perfil no Chrome, preserva outra conta e permite resposta nova',async({page,context})=>{
 const ctx=await localContext({closePool:false}),{identity,session}=await ctx.accountSession();
 const call=(task:any,args:any)=>execute(task,args,identity) as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa fictícia da fila'}})).result.profileId;
  const itemId=uuid();await call('repertoire_apply',{operationId:uuid(),profileId,dataEpochs:await call('data_epoch_get',{}),changes:[{id:itemId,kind:'relato',expectedRevision:0,body:{titulo:'Registro',texto:'Resposta sintética anterior ao corte'}}]});
  await page.goto('/tests/browser-harness.html');
  await page.evaluate(async({account,profile,token})=>{
   const [{courseClient},{openOffline},{epochRequest},{AppError}]=await Promise.all(['/src/web/course-client.ts','/src/web/offline.ts','/src/web/data-epochs.ts','/src/errors.ts'].map(path=>import(/* @vite-ignore */ path)));
   const state=window as any;state.sent=[];
   const send=async(task:string,args:any)=>{state.sent.push(task);const r=await fetch('http://127.0.0.1:4417/api/'+task,{method:'POST',headers:{'X-Um-Version':'0.0.1',authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args)}),v=await r.json();if(!v.ok)throw new AppError(v.error.code,v.error.message,r.status);return v.data;};
   state.client=await courseClient(account,profile,(task:string,args:any)=>epochRequest(account,task,args,send));
   state.other=await openOffline('another-synthetic-account','another-profile');await state.other.putRecord('sentinel','intact');
   localStorage.setItem('another-product-sentinel','intact');
   const loaded=await state.client.api('repertoire_list',{profileId:profile});state.memoryEpoch=loaded.epoch;
  },{account:identity.id,profile:profileId,token:session.access_token});
  await context.setOffline(true);
  await page.evaluate(async({profile,item,op})=>{
   const w=window as any;await w.client.api('repertoire_apply',{operationId:op,profileId:profile,changes:[{id:item,kind:'relato',expectedRevision:1,body:{titulo:'Registro',texto:'Fila sintética antiga que não pode retornar'}}]});
   const q=await w.client.store.operations();if(q.length!==1||q[0].arguments.dataEpochs.account!==0)throw Error('Expected frozen epoch zero');
  },{profile:profileId,item:itemId,op:uuid()});
  const campaign=await sealSyntheticReset(ctx,identity.id,profileId);
  await page.evaluate(async({profile,op,item})=>{const w=window as any;await w.client.api('repertoire_apply',{operationId:op,profileId:profile,changes:[{id:item,kind:'relato',expectedRevision:0,body:{titulo:'Registro',texto:'Relato novo escrito offline depois do corte'}}]});},{profile:profileId,op:uuid(),item:uuid()});
  await campaign.run();await ctx.admin.query('select um.complete_reset_campaign($1,$2)',[campaign.id,campaign.hash]);
  await context.setOffline(false);
  const observed=await page.evaluate(async({profile,newItem,newOp})=>{
   const w=window as any;w.sent=[];await w.client.sync();
   const afterSync={queue:(await w.client.store.operations()).filter((o:any)=>!o.retainedAfterReset).length,retained:(await w.client.store.operations()).filter((o:any)=>o.retainedAfterReset).map((o:any)=>({value:o.arguments.changes[0].body.texto,state:o.state})),sent:[...w.sent],other:await w.other.record('sentinel'),otherProduct:localStorage.getItem('another-product-sentinel')};
   const current=await w.client.api('repertoire_list',{profileId:profile});
   const saved=await w.client.api('repertoire_apply',{operationId:newOp,profileId:profile,changes:[{id:newItem,kind:'relato',expectedRevision:0,body:{titulo:'Registro',texto:'Resposta nova deliberada'}}]});
   const next=await w.client.api('repertoire_list',{profileId:profile});const edited=await w.client.api('repertoire_apply',{operationId:crypto.randomUUID(),profileId:profile,changes:[{id:newItem,kind:'relato',expectedRevision:1,body:{titulo:'Registro',texto:'Resposta nova revisada'}}]});await w.client.sync();const generation=await w.client.store.record('data-epochs');const path='/src/web/reset-recovery-view.ts';const {mountResetRecovery}=await import(/* @vite-ignore */ path);const panel=document.createElement('section');panel.id='recovery';document.body.append(panel);await mountResetRecovery(panel,w.client.store);const result={...afterSync,itemsBefore:current.items.length,status:saved.status,edited:edited.status,epoch:generation.profiles[profile]};await w.other.clear();w.other.close();localStorage.removeItem('another-product-sentinel');return result;
  },{profile:profileId,newItem:uuid(),newOp:uuid()});
  expect(observed.queue).toBe(0);expect(observed.sent).not.toContain('repertoire_apply');expect(observed.other).toBe('intact');expect(observed.otherProduct).toBe('intact');expect(observed.itemsBefore).toBe(0);expect(observed.status).toBe('confirmed');expect(observed.edited).toBe('confirmed');expect(observed.epoch).toBe(1);expect(observed.retained).toEqual([{value:'Relato novo escrito offline depois do corte',state:'conflict'}]);
  await expect(page.getByText('Relato novo escrito offline depois do corte',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Copiar rascunho',exact:true})).toBeVisible();await page.getByRole('button',{name:'Excluir esta cópia local',exact:true}).click();await expect(page.getByRole('dialog',{name:'Confirmar exclusão'})).toBeVisible();await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByText('Relato novo escrito offline depois do corte',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Excluir esta cópia local',exact:true}).click();await page.getByRole('button',{name:'Excluir definitivamente',exact:true}).click();await expect(page.locator('#recovery')).toBeEmpty();await page.evaluate(()=>(window as any).client.close());
  expect((await ctx.admin.query("select body->>'texto' as value from um.entries where profile_id=$1",[profileId])).rows).toEqual([{value:'Resposta nova revisada'}]);
 }finally{await context.setOffline(false);await ctx.close();}
});
