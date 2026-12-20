import {randomUUID as uuid} from 'node:crypto';
import assert from 'node:assert/strict';
import {localContext} from '../tests/local-context.ts';

const origin='http://127.0.0.1:4424';
const ctx=await localContext();
try{
 const {session}=await ctx.accountSession();
 const call=async(task:string,args:any,authenticated=true)=>{
  const response=await fetch(origin+'/api/'+task,{method:'POST',headers:{'X-Um-Version':'0.0.1','content-type':'application/json',...(authenticated?{authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify(args)});
  return {status:response.status,body:await response.json() as any};
 };
 const health=await fetch(origin+'/health').then(r=>r.json()) as any;
 assert.equal(health.version,'0.0.1');
 assert.equal((await call('capabilities',{})).status,200);
 const created=await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil de verificação local'}});
 assert.equal(created.status,200);
 const profileId=created.body.data.result.profileId;
 const id=uuid(),args={operationId:uuid(),profileId,dataEpochs:(await call('data_epoch_get',{})).body.data,changes:[{id,kind:'relato',expectedRevision:0,body:{titulo:'Ensaio',texto:'Uma tarde de leitura.'}}]};
 assert.equal((await call('repertoire_list',{profileId},false)).status,401);
 const write=await call('repertoire_apply',args);
 assert.equal(write.status,200);
 assert.deepEqual((await call('repertoire_apply',args)).body,write.body);
 assert.equal((await call('repertoire_apply',{...args,operationId:uuid()})).status,409);
 const saved=await call('repertoire_list',{profileId});
 assert.equal(saved.body.data.items.length,1);
 assert.equal(saved.body.data.items[0].id,id);
 console.log('Edge local passou em versão, autorização, recibo, leitura e conflito.');
}finally{await ctx.close();}
