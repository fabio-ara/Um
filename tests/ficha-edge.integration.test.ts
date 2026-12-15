import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {repertoireType,questionFor} from '../src/repertoire-question-bank.ts';

const ctx=await localContext();
after(ctx.close);

async function fixture(){
 const owner=await ctx.account(),call=(task:any,args:any={})=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{self:true,operationId:uuid(),fields:{name:'Perfil fictício de borda'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const op=async(task:string,args:any)=>call(task,{profileId,operationId:uuid(),expectedEpoch:await epoch(),...args});
 const create=async(typeId='comida',label='Ficha sintética de borda')=>{
  const t=repertoireType(typeId),fichaId=uuid(),answerId=uuid();
  await op('ficha_answer_save',{fichaId,typeId,answerId,expectedRevision:0,questionId:t.initial.id,questionVersion:1,value:label,newSubject:{id:fichaId,label,kind:t.kind,collectionId:t.collectionId}});
  return {fichaId,typeId};
 };
 return {owner,call,profileId,epoch,op,create};
}

async function listAll(call:any,profileId:string,args:any={}){
 const first=await call('repertoire_collection_list',{profileId,limit:7,...args});
 const items=[...first.items];
 let offset=first.nextOffset;
 while(offset!==null){
  const page=await call('repertoire_collection_list',{profileId,limit:7,offset,epoch:first.epoch,...args});
  assert.equal(page.epoch,first.epoch,'o epoch precisa permanecer estável durante a paginação');
  items.push(...page.items);offset=page.nextOffset;
 }
 return {first,items};
}

test('coleção mista: padrões antigos mais fichas novas paginam sem duplicar, com busca estável e detalhe de resposta',async()=>{
 const f=await fixture();
 const seed=await f.create('comida','Doce de abóbora sintético');
 for(let n=0;n<24;n++)await f.call('story_save',{profileId:f.profileId,operationId:uuid(),storyId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:0,body:`Cena sintética número ${n}: borda de coleção mista.`,links:[]});
 for(const [kind,collectionId]of [['pessoa','pessoas.pessoa'],['personagem','livros.personagem']])await f.call('story_reference_save',{profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),reference:{id:uuid(),label:'Pessoa sintética homônima',aliases:['apelido sintético'],kind,collectionId}});
 await f.call('memory_save',{profileId:f.profileId,operationId:uuid(),itemId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:0,kind:'repertoire',questionKey:'QFP-01',state:'answered',value:'Gosto antigo de borda sintética.'});
 const {first,items}=await listAll(f.call,f.profileId);
 assert.equal(first.total,28,'24 cenas + 2 referências antigas + 1 resposta antiga + 1 ficha nova');
 assert.equal(items.length,28);
 assert.equal(new Set(items.map((i:any)=>i.key)).size,28,'paginação não pode repetir chaves');
 assert.equal(new Set(items.map((i:any)=>i.key)).size,first.total);
 const fichaItem=items.find((i:any)=>i.id===seed.fichaId);
 assert.ok(fichaItem,'ficha nova aparece na coleção');
 assert.equal(fichaItem.target,'ficha');
 const old=await f.call('repertoire_collection_list',{profileId:f.profileId,search:'borda sintética'});
 assert.equal(old.total,1);
 assert.equal(old.items[0].target,'response');
 await f.op('ficha_answer_save',{...seed,answerId:uuid(),expectedRevision:0,questionId:'occasion.what',questionVersion:1,value:'DETALHE_BUSCAVEL_SINTETICO_882'});
 assert.equal((await f.call('repertoire_collection_list',{profileId:f.profileId,search:'DETALHE_BUSCAVEL_SINTETICO_882'})).items[0].id,seed.fichaId);
 const detail=await f.call('ficha_get',{profileId:f.profileId,fichaId:seed.fichaId});
 assert.equal(detail.answers[0].value,'Doce de abóbora sintético');
 assert.equal(detail.answers[0].questionId,'identity.label');
 const search=await f.call('repertoire_collection_list',{profileId:f.profileId,search:'doce de abóbora'});
 assert.ok(search.items.some((i:any)=>i.id===seed.fichaId||i.target==='ficha'),'busca precisa alcançar o assunto da ficha nova');
 const besides=await f.call('repertoire_collection_list',{profileId:f.profileId,search:'Pessoa sintética homônima'});
 assert.equal(besides.total,2,'homônimos de tipos distintos permanecem dois registros');
 assert.equal(new Set(besides.items.map((i:any)=>i.key)).size,2);
 const other=await ctx.account();
 await assert.rejects(execute('repertoire_collection_list',{profileId:f.profileId},other,'app'),{code:'FORBIDDEN'});
 await assert.rejects(execute('repertoire_collection_list',{profileId:f.profileId},f.owner,'mcp'),{code:'FORBIDDEN'});
 await assert.rejects(execute('ficha_get',{profileId:f.profileId,fichaId:seed.fichaId},other,'app'),{code:'FORBIDDEN'});
 await f.call('story_save',{profileId:f.profileId,operationId:uuid(),storyId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:0,body:'Entrou uma cena depois.',links:[]});
 await assert.rejects(f.call('repertoire_collection_list',{profileId:f.profileId,offset:7,epoch:first.epoch}),{code:'COLLECTION_CHANGED'});
});

test('pergunta própria focada na ocasião: versão, opções e arquivamento preservam a resposta antiga',async()=>{
 const f=await fixture();const s=await f.create();
 const occA=uuid(),occB=uuid();
 for(const [id,label]of [[occA,'Ocasião sintética A'],[occB,'Ocasião sintética B']])
  await f.op('ficha_occasion_save',{...s,occasion:{id,label,kind:'event'}});
 const questionId=uuid(),options=[{id:'verde',label:'Verde'},{id:'azul',label:'Azul'}];
 await f.op('ficha_question_save',{...s,questionId,expectedRevision:0,prompt:'Qual era a cor do cenário?',type:'choices',options,scope:'focus',occasionId:occA});
 const scoped=await f.call('ficha_questions',{profileId:f.profileId,fichaId:s.fichaId,occasionId:occA});
 assert.ok(scoped.items.some((q:any)=>q.id===questionId),'pergunta de foco aparece na ocasião escolhida');
 const other=await f.call('ficha_questions',{profileId:f.profileId,fichaId:s.fichaId,occasionId:occB});
 assert.ok(!other.items.some((q:any)=>q.id===questionId),'pergunta de foco não vaza para outra ocasião');
 const answerId=uuid();
 await f.op('ficha_answer_save',{...s,answerId,expectedRevision:0,questionId,questionVersion:1,value:['verde'],occasionId:occA});
 const saved=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});
 const before=saved.answers.find((a:any)=>a.id===answerId);
 assert.deepEqual(before.value,['verde']);
 assert.equal(before.occasionId,occA);
 await assert.rejects(f.op('ficha_answer_save',{...s,answerId,expectedRevision:1,questionId,questionVersion:1,value:['roxo'],occasionId:occA}),{code:'VALUE'},'valor precisa pertencer às opções da versão');
 await f.op('ficha_question_save',{...s,questionId,expectedRevision:1,prompt:'Que cor você recorda?',type:'choices',options:[{id:'verde',label:'Verde'}],scope:'focus',occasionId:occA,archived:true});
 const after=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});
 const kept=after.answers.find((a:any)=>a.id===answerId);
 assert.equal(kept.prompt,'Qual era a cor do cenário?','enunciado da versão respondida é preservado');
 assert.deepEqual(kept.value,['verde']);
 assert.equal(kept.questionVersion,1);
 assert.equal(kept.revision,before.revision);
 const visible=await f.call('ficha_questions',{profileId:f.profileId,fichaId:s.fichaId,occasionId:occA});
 assert.ok(!visible.items.some((q:any)=>q.id===questionId),'arquivada fica fora da lista padrão');
 const archived=await f.call('ficha_questions',{profileId:f.profileId,fichaId:s.fichaId,occasionId:occA,includeArchived:true});
 assert.ok(archived.items.some((q:any)=>q.id===questionId&&q.archived));
});

test('ficha virtual antiga é retirada e restaurada sem perder respostas',async()=>{
 const f=await fixture();
 const memoryId=uuid();
 await f.call('memory_save',{profileId:f.profileId,operationId:uuid(),itemId:memoryId,expectedEpoch:await f.epoch(),expectedRevision:0,kind:'repertoire',questionKey:'QFP-03',state:'answered',value:'Resposta antiga sintética.'});
 const fresh=await f.call('ficha_get',{profileId:f.profileId,fichaId:memoryId,origin:'memory'});
 assert.equal(fresh.revision,0,'ficha virtual ainda não nasceu');
 assert.equal(fresh.answers.length,1);
 const impact=await f.call('ficha_impact',{profileId:f.profileId,kind:'ficha',recordId:memoryId,origin:'memory'});
 await f.op('ficha_remove',{origin:'memory',kind:'ficha',recordId:memoryId,expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true});
 await assert.rejects(f.call('ficha_get',{profileId:f.profileId,fichaId:memoryId,origin:'memory'}),{code:'NOT_FOUND'});
 const retired=await f.call('repertoire_collection_list',{profileId:f.profileId,search:'Resposta antiga sintética'});
 assert.equal(retired.total,0,'retirada não reaparece por um caminho anterior');
 const restore=await f.call('ficha_impact',{profileId:f.profileId,kind:'ficha',recordId:memoryId,origin:'memory'});
 await f.op('ficha_remove',{origin:'memory',kind:'ficha',recordId:memoryId,expectedRevision:restore.revision,impactHash:restore.impactHash,confirmed:true,restore:true});
 const back=await f.call('ficha_get',{profileId:f.profileId,fichaId:memoryId,origin:'memory'});
 assert.equal(back.answers.length,1);
 assert.equal(back.answers[0].value,'Resposta antiga sintética.');
 assert.equal(back.answers[0].legacy?.kind,'memory');
});

test('remover marco desliga vínculo e expressão, rejeita ciclo e exige confirmação de dependências',async()=>{
 const f=await fixture();const s=await f.create();
 const milestoneId=uuid(),referenceId=uuid();
 await f.op('ficha_occasion_save',{...s,occasion:{id:milestoneId,label:'Marco sintético',kind:'event'}});
 const answerId=uuid(),linkId=uuid();
 await f.op('ficha_answer_save',{...s,answerId,expectedRevision:0,questionId:'occasion.what',questionVersion:1,value:'Cena ligada ao marco.',references:[{id:referenceId,label:'Referência sintética',kind:'pessoa',collectionId:'pessoas.pessoa'}],links:{upsert:[{id:linkId,referenceId,role:'presente',time:{expression:'Depois do marco',relation:'after',milestoneId}}]},time:{expression:'Depois do marco',relation:'after',milestoneId}});
 const cycleTarget=uuid();
 await assert.rejects(f.op('ficha_occasion_save',{...s,occasion:{id:cycleTarget,label:'Retorno',kind:'event',time:{expression:'Antes do marco',relation:'before',milestoneId}}}).then(async()=>{
  await f.op('ficha_occasion_save',{...s,occasion:{id:milestoneId,expectedRevision:1,label:'Marco sintético',kind:'event',time:{expression:'Antes da volta',relation:'before',milestoneId:cycleTarget}}});
 }),{code:'CYCLE'},'marco que aponta de volta precisa ser recusado');
 const before=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});
 const milestoneView=before.occasions.find((o:any)=>o.id===milestoneId);
 assert.equal(milestoneView.time.relation,undefined);
 assert.equal(milestoneView.time.milestoneId,undefined,'a tentativa recusada não pode alterar o marco');
 const impact=await f.call('ficha_impact',{profileId:f.profileId,kind:'occasion',recordId:milestoneId});
 assert.ok(impact.dependencies.length>=2,'vínculo e resposta dependem do marco');
 await assert.rejects(f.op('ficha_remove',{kind:'occasion',recordId:milestoneId,expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true}),{code:'DEPENDENCIES'});
 await f.op('ficha_remove',{kind:'occasion',recordId:milestoneId,expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true,detachMilestones:true});
 const after=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});
 const answer=after.answers.find((a:any)=>a.id===answerId);
 assert.ok(answer,'resposta continua existindo depois de soltar o marco');
 assert.equal(answer.value,'Cena ligada ao marco.');
 assert.equal(answer.time.milestoneId,undefined);
 assert.equal(answer.time.relation,undefined);
 assert.equal(answer.time.expression,'Depois do marco','a expressão literal do período é preservada');
 assert.equal(answer.links.length,1);
 assert.equal(answer.links[0].time.milestoneId,undefined);
 assert.equal(answer.links[0].time.expression,'Depois do marco');
 assert.equal(answer.links[0].role,'presente');
 assert.ok(!after.occasions.some((o:any)=>o.id===milestoneId));
});

test('animal e grupo são tipos novos com ids, aliases e referências próprios',async()=>{
 const f=await fixture();
 const animal=repertoireType('animal'),group=repertoireType('grupo');
 assert.equal(animal.kind,'animal');assert.equal(group.kind,'grupo');
 assert.notEqual(animal.id,group.id);
 assert.equal(questionFor('animal','identity.label').prompt,animal.initial.prompt);
 assert.equal(questionFor('grupo','identity.label').prompt,group.initial.prompt);
 assert.notEqual(questionFor('animal','animal.relation').prompt,questionFor('grupo','group.relation').prompt);
 const a=await f.create('animal','Cachorro sintético de borda');
 const g=await f.create('grupo','Turma sintética de borda');
 assert.notEqual(a.fichaId,g.fichaId);
 const list=await f.call('repertoire_collection_list',{profileId:f.profileId,search:'de borda'});
 assert.equal(list.total,2);
 assert.equal(new Set(list.items.map((i:any)=>i.id)).size,2);
 const aDetail=await f.call('ficha_get',{profileId:f.profileId,fichaId:a.fichaId});
 const gDetail=await f.call('ficha_get',{profileId:f.profileId,fichaId:g.fichaId});
 assert.equal(aDetail.typeId,'animal');
 assert.equal(gDetail.typeId,'grupo');
 assert.ok(!aDetail.answers.some((x:any)=>x.questionId==='group.relation'));
 assert.ok(!gDetail.answers.some((x:any)=>x.questionId==='animal.relation'));
 const animalAnswer=uuid(),groupAnswer=uuid();
 await f.op('ficha_answer_save',{...a,answerId:animalAnswer,expectedRevision:0,questionId:'animal.relation',questionVersion:1,value:'animal de companhia fictício'});
 await f.op('ficha_answer_save',{...g,answerId:groupAnswer,expectedRevision:0,questionId:'group.relation',questionVersion:1,value:'grupo de amigos fictício'});
 await assert.rejects(f.op('ficha_answer_save',{...a,answerId:uuid(),expectedRevision:0,questionId:'group.relation',questionVersion:1,value:'cruzado'}),{code:'QUESTION'},'pergunta de grupo não vale para animal');
 const animalAnswerFromGroup=await f.call('ficha_questions',{profileId:f.profileId,fichaId:g.fichaId});
 assert.ok(!animalAnswerFromGroup.items.some((q:any)=>q.id==='animal.relation'));
 const finalA=await f.call('ficha_get',{profileId:f.profileId,fichaId:a.fichaId});
 const finalG=await f.call('ficha_get',{profileId:f.profileId,fichaId:g.fichaId});
 assert.equal(finalA.answers.find((x:any)=>x.id===animalAnswer).value,'animal de companhia fictício');
 assert.equal(finalG.answers.find((x:any)=>x.id===groupAnswer).value,'grupo de amigos fictício');
 const refs=await f.call('story_reference_list',{profileId:f.profileId,search:'de borda'});
 assert.equal(refs.total,2,'aliases não podem fundir animal e grupo');
});


test('IDs de outro perfil do mesmo titular não atravessam resposta, pergunta ou ocasião',async()=>{
 const f=await fixture(),a=await f.create(),questionId=uuid(),occasionId=uuid();await f.op('ficha_question_save',{...a,questionId,expectedRevision:0,prompt:'Pergunta só de A',scope:'profile'});await f.op('ficha_occasion_save',{...a,occasion:{id:occasionId}});
 const first=await f.call('ficha_get',{profileId:f.profileId,fichaId:a.fichaId}),profileId=(await f.call('profile_create',{operationId:uuid(),self:true,fields:{name:'Outro perfil sintético'}})).result.profileId, t=repertoireType('comida'),fichaId=uuid(),answerId=uuid();
 const op=async(task:any,args:any)=>f.call(task,{profileId,operationId:uuid(),expectedEpoch:(await f.call('memory_epoch_get',{profileId})).epoch,...args});
 await op('ficha_answer_save',{fichaId,typeId:'comida',answerId,expectedRevision:0,questionId:t.initial.id,questionVersion:1,value:'Outro prato',newSubject:{id:fichaId,label:'Outro prato',kind:t.kind,collectionId:t.collectionId}});
 await assert.rejects(op('ficha_question_save',{fichaId,questionId,expectedRevision:0,prompt:'Tentativa cruzada',scope:'profile'}),{code:'CONFLICT'});
 await assert.rejects(op('ficha_occasion_save',{fichaId,occasion:{id:occasionId}}),{code:'CONFLICT'});
 await assert.rejects(op('ficha_answer_save',{fichaId,answerId:first.answers[0].id,questionId:t.initial.id,questionVersion:1,expectedRevision:0,value:'Tentativa cruzada'}),{code:'CONFLICT'});
 assert.equal((await f.call('ficha_get',{profileId:f.profileId,fichaId:a.fichaId})).answers[0].value,first.answers[0].value);
});

test('alteração da referência explicitamente vinculada invalida recorte e mantém os IDs privados',async()=>{
 const f=await fixture(),s=await f.create(),referenceId=uuid(),answerId=uuid();
 await f.op('ficha_answer_save',{...s,answerId,questionId:'occasion.what',questionVersion:1,expectedRevision:0,value:'Relato fictício',references:[{id:referenceId,label:'SENTINELA_PRIVADA',kind:'pessoa',collectionId:'pessoas.pessoa'}],links:{upsert:[{id:uuid(),referenceId,role:'ensinou'}]}});
 const preparationId=(await f.call('preparation_request',{profileId:f.profileId,operationId:uuid(),title:'Ensaio',objective:{purpose:'personal_integration',goal:'Relacionar papéis'}})).result.preparationId,itemId=uuid();
 await f.op('ficha_excerpt_save',{preparationId,itemId,expectedRevision:0,text:'Aprendi com alguém',sources:[{kind:'answer',id:answerId,revision:1}]});
 const selection={preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:1}]},preview=await f.call('preparation_preview',selection);await f.call('preparation_authorize',{...selection,previewHash:preview.previewHash,operationId:uuid(),recipient:'chatgpt',understandsDisclosure:true});
 const raw=await execute('preparation_context',{preparationId},f.owner,'mcp') as any;assert.equal(raw.items[0].value,'Aprendi com alguém');assert.ok(!JSON.stringify(raw).includes(referenceId));assert.ok(!JSON.stringify(raw).includes('SENTINELA_PRIVADA'));
 await f.op('story_reference_save',{reference:{id:referenceId,expectedRevision:1,label:'Descrição corrigida',kind:'pessoa',collectionId:'pessoas.pessoa'}});
 assert.deepEqual((await execute('preparation_context',{preparationId},f.owner,'mcp') as any).items,[]);
});

test('retirada e restauração de resposta projetada conservam a compatibilidade anterior',async()=>{
 const f=await fixture(),itemId=uuid();await f.op('memory_save',{itemId,questionKey:'QFP-12',kind:'repertoire',state:'answered',expectedRevision:0,value:'Memória sintética inicial'});
 const before=await f.call('ficha_get',{profileId:f.profileId,fichaId:itemId,origin:'memory'}),answer=before.answers[0];
 await f.op('ficha_answer_save',{fichaId:itemId,origin:'memory',answerId:itemId,questionId:answer.questionId,questionVersion:answer.questionVersion,expectedRevision:answer.revision,value:'Memória sintética corrigida',legacy:answer.legacy});
 for(const restore of [false,true]){const impact=await f.call('ficha_impact',{profileId:f.profileId,kind:'answer',recordId:itemId});await f.op('ficha_remove',{kind:'answer',recordId:itemId,expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true,restore});assert.equal((await f.call('memory_list',{profileId:f.profileId})).items.find((m:any)=>m.id===itemId).semantic_state,restore?'answered':'deleted');}
 const final=await f.call('ficha_get',{profileId:f.profileId,fichaId:itemId,origin:'memory'});assert.equal(final.answers[0].original,'Memória sintética inicial');assert.equal(final.answers[0].value,'Memória sintética corrigida');
});

test('fila antiga é recusada após mudança de geração simulada somente no perfil fictício',async()=>{
 const f=await fixture(),s=await f.create(),before=await f.call('data_epoch_get',{}),a=(await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId})).answers[0];
 const stale={profileId:f.profileId,...s,answerId:a.id,questionId:a.questionId,questionVersion:a.questionVersion,expectedRevision:a.revision,value:'Fila anterior ao corte',operationId:uuid(),expectedEpoch:await f.epoch(),dataEpochs:before};
 await ctx.admin.query("insert into um.reset_epochs(scope,subject_id,epoch) values('profile',$1,1) on conflict(scope,subject_id) do update set epoch=um.reset_epochs.epoch+1",[f.profileId]);
 try{await assert.rejects(f.call('ficha_answer_save',stale),{code:'DATA_EPOCH_CHANGED'});assert.equal((await ctx.admin.query('select value from um.repertoire_answers where id=$1',[a.id])).rows[0].value,a.value);}finally{await ctx.admin.query("delete from um.reset_epochs where scope='profile' and subject_id=$1",[f.profileId]);}
});
