import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';

test('F45: recibo perdido de exclusão delimitada não alcança perfil e resposta criados depois do corte',async()=>{
 const ctx=await localContext(),owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner) as Promise<any>;
 try{
  const oldId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil anterior sintético'}})).result.profileId;
  const preservedId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil fora do manifesto'}})).result.profileId;
  const intent={operationId:uuid(),profileId:oldId,action:'delete'},manifest={profileIds:[oldId],cutoff:new Date().toISOString()};
  // Execute the persisted exact intent, then discard the transport response.
  await call('profile_control',intent);
  const newId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil posterior sintético'}})).result.profileId,itemId=uuid();
  await call('repertoire_apply',{operationId:uuid(),profileId:newId,dataEpochs:await call('data_epoch_get',{}),changes:[{id:itemId,kind:'relato',expectedRevision:0,body:{titulo:'Depois',texto:'Resposta nova sintética, posterior ao corte.'}}]});
  const recovered=await call('operation_get',{operationId:intent.operationId});assert.equal(recovered.status,'confirmed');
  assert.deepEqual(await call('profile_control',intent),recovered);
  assert.deepEqual(manifest.profileIds,[oldId],'retomar não amplia o manifesto por nome ou data atual');
  assert.equal((await ctx.admin.query('select id from um.profiles where id=$1',[oldId])).rowCount,0);
  assert.equal((await call('profile_get',{profileId:preservedId})).id,preservedId);
  assert.equal((await call('repertoire_list',{profileId:newId})).items[0].body.texto,'Resposta nova sintética, posterior ao corte.');
  const requested=await call('preparation_request',{operationId:uuid(),profileId:newId,title:'Novo estudo após a limpeza delimitada',objective:{purpose:'personal_integration',goal:'Relacionar referências opcionais, sem importar memória externa.'}});
  assert.equal((await call('preparation_get',{preparationId:requested.result.preparationId})).preparation.course_id,null);
  assert.equal((await ctx.admin.query('select id from auth.users where id=$1',[owner.id])).rowCount,1);
 }finally{await ctx.close();}
});
