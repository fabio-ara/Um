import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {execute} from '../src/service.ts';
import {localContext} from './local-context.ts';
import {transaction} from '../src/db.ts';

test('Lote privado, Unicode, obra, conflito, autorização e apagamento da fonte',async()=>{
 const ctx=await localContext();
 try{
  const owner=await ctx.account(),other=await ctx.account();
  const profileId=(await execute('profile_create',{operationId:uuid(),fields:{name:'Teste'},self:true},owner) as any).result.profileId;
  const dataEpochs=await execute('data_epoch_get',{},owner);
  const call=(name:any,args:any={},user=owner)=>execute(name,{profileId,dataEpochs,...args},user) as Promise<any>;
  const list=()=>call('repertoire_list');
  assert.deepEqual((await list()).items,[]);
  const source=uuid(),event=uuid(),card=uuid(),mark=uuid(),work=uuid(),alvoId=uuid();
  const texto='📖 Vi Água.',recorte={de:5,ate:10,trecho:'Água'};
  const create=(id:string,kind:string,body:any)=>({id,kind,body,expectedRevision:0});
  const changes=[
   create(source,'relato',{titulo:'Origem',texto}),
   create(event,'evento',{titulo:'Leitura',texto,fontes:[{relato:source,revision:1,...recorte}]}),
   create(card,'ficha',{nome:'Água',nomes:['Rio doce'],tipo:false,classe:'personagem',eixo:'quem'}),
   create(work,'ficha',{nome:'Livro',tipo:false,classe:'obra',eixo:'oque'}),
   create(mark,'marca',{evento:event,recorte,alvos:[{id:card,papel:'personagem',obra:work,alvoId}],modo:'conjunto'})
  ];
  const preview=await call('repertoire_preview',{changes});
  const intention={changes,operationId:uuid(),seal:preview.seal};
  const result=await call('repertoire_apply',intention);
  assert.deepEqual(await call('repertoire_apply',intention),result);
  assert.equal((await list()).items.length,5);
  await assert.rejects(call('repertoire_get',{id:card},other),{code:'FORBIDDEN'});
  assert.equal(await transaction(other,async db=>(await db.query('select id from um.entries where profile_id=$1',[profileId])).rowCount),0);
  for(const text of ['agua','RIO DOCE','personagem','leitura']){
   const query={text,kind:'evento',limit:1};
   assert.deepEqual((await call('repertoire_list',query)).items.map((e:any)=>e.id),[event]);
   assert.deepEqual((await call('repertoire_list',{...query,cursor:event})).items,[]);
   assert.deepEqual((await call('repertoire_list',{...query,relatedId:work})).items,[]);
  }
  const find=(papel:string)=>call('repertoire_search',{query:{ficha:card,papel,obra:work}});
  assert.equal((await find('personagem')).items[0].id,event);
  assert.equal((await find('participante')).items.length,0);
  const edit=(texto:string)=>call('repertoire_apply',{operationId:uuid(),changes:[{...changes[0],expectedRevision:1,body:{titulo:'Revisão',texto}}]});
  const two=await Promise.allSettled([edit('Outro texto'),edit('Outra mudança')]);
  assert.equal(two.filter(x=>x.status==='fulfilled').length,1);
  assert.equal((two.find(x=>x.status==='rejected') as any).reason.code,'CONFLICT');
  assert.equal((await call('repertoire_get',{id:source,revision:1})).body.texto,texto);
  const prior=await call('repertoire_read',{id:source,revision:1,offset:5,limit:5});
  assert.equal(prior.texto,'Água');assert.equal(prior.nextOffset,10);
  await assert.rejects(call('repertoire_read',{id:source,revision:1,offset:0,limit:3},other),{code:'FORBIDDEN'});
  const remove=[{id:source,kind:'relato',expectedRevision:2,body:null}];
  const impact=await call('repertoire_preview',{changes:remove});
  assert.equal(impact.changes.length,2);
  await call('repertoire_apply',{operationId:uuid(),changes:remove,seal:impact.seal});
  assert.equal((await call('repertoire_get',{id:event})).body.fontes,undefined);
  assert.equal((await call('repertoire_history',{id:source})).items.length,0);
  assert.equal((await list()).items.length,4);
  const draftId=uuid(),futureId=uuid(),draftMark=uuid();
  const draft=(target:string)=>create(draftId,'rascunho',{classe:'evento',titulo:'',texto,
   detalhes:{evento:futureId,alteracoes:[create(draftMark,'marca',{evento:futureId,modo:'conjunto',
     recorte,alvos:[{alvoId:uuid(),id:target,papel:'personagem'}]})]}});
  const foreignProfile=(await execute('profile_create',{operationId:uuid(),fields:{name:'Segundo perfil'},self:true},other) as any).result.profileId;
  const foreignId=uuid();
  await execute('repertoire_apply',{profileId:foreignProfile,operationId:uuid(),dataEpochs:await execute('data_epoch_get',{},other),
    changes:[create(foreignId,'ficha',changes[2].body)]},other);
  await assert.rejects(call('repertoire_preview',{changes:[draft(foreignId)]}),{code:'FORBIDDEN'});
  const pending=draft(card);
  await call('repertoire_apply',{operationId:uuid(),changes:[pending]});
  assert.deepEqual((await call('repertoire_get',{id:draftId})).body,pending.body);
  const detach=[{id:card,kind:'ficha',expectedRevision:1,body:null}];
  const projection=await call('repertoire_preview',{changes:detach});
  assert.equal(projection.changes.find((c:any)=>c.id===draftId).body.texto,texto);
  await call('repertoire_apply',{operationId:uuid(),changes:detach,seal:projection.seal});
  assert.deepEqual((await call('repertoire_get',{id:draftId})).body.detalhes.alteracoes,[]);
 }finally{await ctx.close();}
});
