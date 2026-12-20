import {test} from 'node:test';
import {randomUUID as uuid} from 'node:crypto';
import assert from 'node:assert/strict';
import {connectLocalMcp} from '../scripts/local-mcp-client.ts';
import {localContext} from './local-context.ts';

test('MCP HTTP real · autoridade por cliente, prévia, replay, correção e revogação',async()=>{
 const ctx=await localContext();
 let clientId:string|undefined;
 try{
  const {session}=await ctx.accountSession();
  const client=await connectLocalMcp(session);clientId=client.proof.clientId;
  const app=async(name:string,args:any)=>{
   const r=await fetch('http://127.0.0.1:4417/api/'+name,{method:'POST',headers:{'X-Um-Version':'0.0.1',authorization:'Bearer '+session.access_token,'content-type':'application/json'},body:JSON.stringify(args)});
   const json=await r.json() as any;assert.ok(json.ok,json.error?.code);return json.data;
  };
  const profileId=(await app('profile_create',{self:true,fields:{name:'Ensaio'},operationId:uuid()})).result.profileId;
  const dataEpochs=await app('data_epoch_get',{}),base={profileId,dataEpochs};
  const mcp=(task:string,args={})=>client.call(task,{...base,...args});
  const grant=(permission:string)=>app('repertoire_grant',{...base,clientId,operationId:uuid(),permission});
  await assert.rejects(mcp('repertoire_list'),{code:'FORBIDDEN'});
  await grant('read');
  assert.equal((await mcp('repertoire_list')).items.length,0);
  const id=uuid(),raw='🐚 Vi o mar.\nVoltei cedo.',relato={id,kind:'relato',expectedRevision:0,body:{texto:raw,titulo:'Viagem'}};
  const save={operationId:uuid(),changes:[relato]};
  await assert.rejects(mcp('repertoire_apply',save),{code:'FORBIDDEN'});
  await grant('write');
  const receipt=await mcp('repertoire_apply',save);
  assert.deepEqual(await mcp('repertoire_apply',save),receipt);
  const a=await mcp('repertoire_read',{id,revision:1,offset:0,limit:5});
  const b=await mcp('repertoire_read',{id,revision:1,offset:a.nextOffset});
  assert.equal(a.texto+b.texto,raw);
  const event=uuid(),note=uuid(),changes=[
   {id:event,kind:'evento',expectedRevision:0,body:{titulo:'Mar',texto:'Vi o mar.',fontes:[{relato:id,revision:1,de:2,ate:11,trecho:'Vi o mar.'}]}},
   {id:note,kind:'nota',expectedRevision:0,body:{em:event,classe:'leitura',texto:'A confirmar.'}}
  ];
  const {seal}=await mcp('repertoire_preview',{changes});
  const intention={changes,seal,operationId:uuid()};
  await assert.rejects(mcp('repertoire_apply',intention),{code:'CONFLICT'});
  await app('repertoire_confirm',{...base,operationId:uuid(),seal});
  await mcp('repertoire_apply',intention);
  assert.equal((await app('repertoire_get',{...base,id:event})).body.texto,'Vi o mar.');
  await mcp('repertoire_undo',{targetOperationId:intention.operationId,operationId:uuid()});
  assert.deepEqual((await app('repertoire_list',base)).items.map((e:any)=>e.id),[id]);
  await mcp('repertoire_apply',{operationId:uuid(),changes:[{...relato,expectedRevision:1,body:{...relato.body,texto:'Uma nova passagem.'}}]});
  assert.equal((await mcp('repertoire_read',{id,revision:1,offset:0,limit:5})).texto,a.texto);
  await app('repertoire_grant',{...base,clientId,permission:'read',operationId:uuid(),sourceId:id,sourceRevision:2});
  assert.equal((await mcp('repertoire_read',{id,revision:2,offset:0})).texto,'Uma nova passagem.');
  await assert.rejects(mcp('repertoire_read',{id,revision:1,offset:0}),{code:'FORBIDDEN'});
  await assert.rejects(mcp('repertoire_list'),{code:'FORBIDDEN'});
  await assert.rejects(mcp('repertoire_get',{id}),{code:'FORBIDDEN'});
  await grant('revoke');
  await assert.rejects(mcp('repertoire_apply',save),{code:'FORBIDDEN'});
  assert.equal(await client.call('operation_get',{operationId:save.operationId}),null);
  await app('profile_control',{...base,operationId:uuid(),action:'delete'});
 }finally{
  if(clientId)await ctx.admin.query('delete from um.oauth_clients where id=$1',[clientId]);
  await ctx.close();
 }
});
