import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
const ctx=await localContext();after(ctx.close);
test('coleção unifica cenas, fichas e respostas; pagina sem lacunas e não cruza perfis ou MCP',async()=>{
 const owner=await ctx.account(),other=await ctx.account(),call=(n:any,a:any)=>execute(n,a,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Coleção sintética'}})).result.profileId;
 const epoch=async()=>(await call('memory_epoch_get',{profileId})).epoch;
 for(let n=0;n<23;n++)await call('story_save',{profileId,operationId:uuid(),storyId:uuid(),expectedEpoch:await epoch(),expectedRevision:0,body:`Cena sintética número ${n}: coleção de figurinhas.`,links:[]});
 for(const [kind,collectionId]of [['pessoa','pessoas.pessoa'],['personagem','livros.personagem'],['lugar','lugares.lugar']])await call('story_reference_save',{profileId,operationId:uuid(),expectedEpoch:await epoch(),reference:{id:uuid(),label:'Descrição sintética',aliases:['Apelido do ensaio'],kind,collectionId}});
 await call('memory_save',{profileId,operationId:uuid(),itemId:uuid(),expectedEpoch:await epoch(),expectedRevision:0,kind:'repertoire',questionKey:'QFP-01',state:'answered',value:'Gosto antigo de cozinhar.'});
 const first=await call('repertoire_collection_list',{profileId,limit:7}),all=[...first.items];let offset=first.nextOffset;
 while(offset!==null){const page=await call('repertoire_collection_list',{profileId,limit:7,offset,epoch:first.epoch});all.push(...page.items);offset=page.nextOffset;}
 assert.equal(all.length,27);assert.equal(new Set(all.map(i=>i.key)).size,27);assert.equal(first.total,27);
 assert.equal((await call('repertoire_collection_list',{profileId,filter:'people'})).total,2);
 assert.equal((await call('repertoire_collection_list',{profileId,filter:'places'})).total,1);
 assert.equal((await call('repertoire_collection_list',{profileId,search:'apelido'})).total,3);
 const old=await call('repertoire_collection_list',{profileId,search:'cozinhar'});assert.equal(old.total,1);assert.equal(old.items[0].target,'response');
 await assert.rejects(execute('repertoire_collection_list',{profileId},other,'app'),{code:'FORBIDDEN'});
 await assert.rejects(execute('repertoire_collection_list',{profileId},owner,'mcp'),{code:'FORBIDDEN'});
 await call('story_save',{profileId,operationId:uuid(),storyId:uuid(),expectedEpoch:await epoch(),expectedRevision:0,body:'Chegou outra cena.',links:[]});
 await assert.rejects(call('repertoire_collection_list',{profileId,offset:7,epoch:first.epoch}),{code:'COLLECTION_CHANGED'});
});
