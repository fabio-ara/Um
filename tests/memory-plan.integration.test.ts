import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
import {requireMemoryPlan} from '../src/memory-plan.ts';
const ctx=await localContext();after(ctx.close);
async function fixture(purpose:'contest'|'personal_integration'='contest'){
 const owner=await ctx.account(),call=(t:any,a:any,ch:'app'|'mcp'='mcp')=>execute(t,a,owner,ch) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio sintético de memória'}},'app')).result.profileId;
 const objective=purpose==='contest'?{purpose,contest:'Concurso sintético',role:'Teste',discipline:'Dados',noticeUrl:'',goal:''}:{purpose,goal:'Compreender um argumento'};
 const preparationId=(await call('preparation_request',{operationId:uuid(),profileId,objective},'app')).result.preparationId;
 await call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[],recipient:'chatgpt',understandsDisclosure:true},'app');
 const plan={purpose,discipline:'Dados',strategy:{id:purpose==='contest'?'contest-memory':'contextual-understanding',version:1},scope:'Corpus sintético de engenharia; não representa um edital real.',notice:'Escopo sintético',sources:[{id:'synthetic',title:'Fonte sintética de engenharia',url:'https://example.test/source',version:'1',verifiedAt:'2026-12-09',state:'verified'}],matrix:Array.from({length:10},(_,i)=>({id:'program-'+i,programItem:'Item sintético '+i,objective:'Recuperar a identificação sintética e distinguir seu contexto',blockId:'block-'+i,operations:['exact_recall'],sourceIds:['synthetic'],status:'planned',gaps:[],verification:'Comparação com corpus gerado'})),boardEvidence:[],limitations:['Não é evidência de aprendizagem nem análise de banca.'],nextStep:'Detalhar os alvos',context:[]};
 return {owner,profileId,preparationId,call,plan};
}
const target=(i:number)=>({id:uuid(),expectedRevision:0,programItemId:'program-'+i%10,blockId:'block-'+i%10,meaning:'Significado sintético '+i,exactTarget:'Valor sintético '+i,conditions:'Condição sintética '+i%7,exceptions:'Exceção sintética '+i%3,operations:['exact_recall'],sourceIds:['synthetic'],sourceVersion:'1',changeKind:'factual',reason:'Primeiro detalhamento',supportReason:'Agrupamento por contexto',sufficiency:'self_contained',context:[],activityIds:[],status:'detailed'});
test('plano: telas dependem de fontes, matriz completa e associações na versão corrente',async()=>{
 const f=await fixture(),t=target(0),screen={id:uuid(),knowledgeIds:[t.id]},gate=()=>transaction(f.owner,db=>requireMemoryPlan(db,{preparation_id:f.preparationId},[screen]));
 await assert.rejects(gate(),(e:any)=>e.code==='PLAN_REQUIRED');
 f.plan.matrix=f.plan.matrix.slice(0,2);await f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan});
 await f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,targets:[t],associations:[],nextStep:'Terminar matriz'});
 await assert.rejects(gate(),(e:any)=>e.code==='COVERAGE');
 f.plan.matrix=f.plan.matrix.slice(0,1);f.plan.sources.push({...f.plan.sources[0],id:'association-only'});
 await f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:2,plan:f.plan});
 const a={id:uuid(),expectedRevision:0,targetIds:[t.id],targetRevisions:{[t.id]:1},cue:'Pista sintética',meaning:'Convenção',distinguishingContext:'Teste',nature:'convention',reason:'Acesso isolado',limitations:'Sem explicação causal',conflictResolution:'',context:[],sourceIds:['association-only'],status:'proposed',screenIds:[screen.id]};
 await f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:3,targets:[],associations:[a],nextStep:'Telas'});await gate();
 f.plan.sources[1].version='2';await f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:4,plan:f.plan});await assert.rejects(gate(),(e:any)=>e.code==='SOURCE_REVISION');
 const save={operationId:uuid(),preparationId:f.preparationId,expectedRevision:5,targets:[],associations:[{...a,expectedRevision:1}],nextStep:'Conferir fonte'};
 await assert.rejects(f.call('memory_plan_batch_save',save),(e:any)=>e.code==='FACTUAL_REVISION');
 await f.call('memory_plan_batch_save',{...save,operationId:uuid(),associations:[{...a,expectedRevision:1,changeKind:'factual'}]});await gate();
 const exported=await f.call('profile_export',{profileId:f.profileId},'app');assert.equal(exported.sections.find((s:any)=>s.name==='memoryPlanRecords').total,2);const page=await f.call('profile_export_page',{profileId:f.profileId,section:'memoryPlanRecords'},'app');assert.deepEqual(new Set(page.items.map((r:any)=>r.record_id)),new Set([t.id,a.id]));
 f.plan.matrix=[{...f.plan.matrix[0],id:'replacement'}];await f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:6,plan:f.plan});await assert.rejects(gate(),(e:any)=>e.code==='COVERAGE');
});
test('MEM-01/02: plano antes de lotes, mil alvos, paginação, replay e retomada sem conversa',async()=>{
 const f=await fixture();const save={operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan};const receipt=await f.call('memory_plan_save',save);assert.deepEqual(await f.call('memory_plan_save',save),receipt);
 const corpus=Array.from({length:1000},(_,i)=>({...target(i),...(i%100===1?{meaning:'Significado sintético '+(i-1),exactTarget:'Valor sintético '+(i-1)}:{})}));let revision=1;
 for(let offset=0;offset<corpus.length;offset+=100){const args={operationId:uuid(),preparationId:f.preparationId,expectedRevision:revision,targets:corpus.slice(offset,offset+100),associations:[],nextStep:'Próximo lote '+(offset+100)};const got=await f.call('memory_plan_batch_save',args);revision=got.result.revision;if(offset===400)assert.deepEqual(await f.call('memory_plan_batch_save',args),got);}
 const got:any[]=[];for(let offset=0;offset<1000;offset+=100){const page=await f.call('memory_plan_records',{preparationId:f.preparationId,kind:'target',expectedRevision:revision,offset,limit:100});assert.equal(page.total,1000);got.push(...page.items);assert.equal(page.nextOffset,offset===900?null:offset+100);}
 assert.deepEqual(new Set(got.map(r=>r.id)),new Set(corpus.map(r=>r.id)));for(const input of corpus){const saved:any=got.find(r=>r.id===input.id);assert.equal(saved.body.conditions,input.conditions);assert.equal(saved.body.exceptions,input.exceptions);}
 const resumed=await execute('preparation_context',{preparationId:f.preparationId},{...f.owner},'mcp') as any;assert.equal(resumed.memoryPlan.revision,11);assert.equal(resumed.memoryPlan.counts[0].count,1000);
 await assert.rejects(f.call('memory_plan_records',{preparationId:f.preparationId,kind:'target',expectedRevision:1}),(e:any)=>e.code==='CONFLICT');
 const competing=await Promise.allSettled([0,1].map(i=>f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:revision,targets:[{...corpus[0],expectedRevision:1,reason:'Revisão concorrente '+i}],associations:[],nextStep:'Retomar após conflito'})));assert.equal(competing.filter(r=>r.status==='fulfilled').length,1);assert.equal((competing.find(r=>r.status==='rejected') as PromiseRejectedResult).reason.code,'CONFLICT');
});
test('MEM-07/08: conflito de pistas, reuso qualificado, revisão factual e história',async()=>{
 const f=await fixture();await f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan});const a=target(0),b=target(1);await f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,targets:[a,b],associations:[],nextStep:'Apoios'});
 const association=(t:any,context:string)=>({id:uuid(),expectedRevision:0,targetIds:[t.id],targetRevisions:{[t.id]:1},cue:'Porta',meaning:'Convenção sintética',distinguishingContext:context,nature:'convention',reason:'Acesso exato',limitations:'Não explica causa real',conflictResolution:'',context:[],sourceIds:['synthetic'],status:'proposed',screenIds:[]});
 const x=association(a,'Mesmo contexto'),y=association(b,'Mesmo contexto');const args={operationId:uuid(),preparationId:f.preparationId,expectedRevision:2,targets:[],associations:[x,y],nextStep:'Produzir'};
 await assert.rejects(f.call('memory_plan_batch_save',args),(e:any)=>e.code==='CUE_CONFLICT');
 await f.call('memory_plan_batch_save',{...args,operationId:uuid(),associations:[x,{...y,distinguishingContext:'Outro contexto'}]});
 await assert.rejects(f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:3,targets:[{...a,expectedRevision:1,sourceVersion:'2',changeKind:'wording'}],associations:[],nextStep:'Rever'}),(e:any)=>e.code==='FACTUAL_REVISION');
 const revised=await f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:3,targets:[{...a,expectedRevision:1,sourceVersion:'2',changeKind:'factual'}],associations:[],nextStep:'Rever dependentes'});assert.deepEqual(revised.result.changedTargets,[a.id]);
 assert.equal((await f.call('memory_plan_record_get',{preparationId:f.preparationId,kind:'target',recordId:a.id,revision:1})).record.body.sourceVersion,'1');
});
test('MEM-09/11: finalidade própria e privacidade entre preparações',async()=>{
 const f=await fixture('personal_integration');await assert.rejects(f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:{...f.plan,strategy:{id:'contest-memory',version:1}}}));
 await f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan});
 const other=await fixture();await assert.rejects(other.call('memory_plan_get',{preparationId:f.preparationId}),(e:any)=>e.code==='FORBIDDEN');
 const epoch=await f.call('memory_epoch_get',{profileId:f.profileId},'app'),itemId=uuid();await f.call('memory_save',{operationId:uuid(),profileId:f.profileId,itemId,expectedRevision:0,expectedEpoch:epoch.epoch,questionKey:'QFP-12',kind:'repertoire',state:'answered',value:'CANARIO_PRIVADO',privateOnly:true},'app');
 await assert.rejects(f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,targets:[{...target(0),context:[{itemId,revision:1}]}],associations:[],nextStep:'Nada'}),(e:any)=>e.code==='CONTEXT_REVOKED');
 assert.doesNotMatch(JSON.stringify(await f.call('memory_plan_get',{preparationId:f.preparationId})),/CANARIO_PRIVADO/);
});

test('MEM-09: dependências transitivas sobrevivem renovação e somem após retirada real',async()=>{
 const f=await fixture(),itemId=uuid(),epoch=(await f.call('memory_epoch_get',{profileId:f.profileId},'app')).epoch;
 await f.call('memory_save',{operationId:uuid(),profileId:f.profileId,itemId,expectedRevision:0,expectedEpoch:epoch,questionKey:'QFP-12',kind:'repertoire',state:'answered',value:'CANARIO_DEPENDENTE'},'app');
 let p=(await f.call('preparation_get',{preparationId:f.preparationId},'app')).preparation;
 const authorize=(items:any[],studyEvidenceAllowed=false)=>f.call('preparation_authorize',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:p.revision,authorAllowed:true,items,recipient:'chatgpt',understandsDisclosure:true,studyEvidenceAllowed},'app');
 await authorize([{itemId,revision:1}]);p=(await f.call('preparation_get',{preparationId:f.preparationId},'app')).preparation;
 await f.call('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan});
 const t={...target(0),context:[{itemId,revision:1}]};
 await f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,targets:[t],associations:[],nextStep:'Apoio'});
 const a={id:uuid(),expectedRevision:0,targetIds:[t.id],targetRevisions:{[t.id]:1},cue:'Pista sintética',meaning:'CANARIO_DEPENDENTE',distinguishingContext:'Contexto sintético',nature:'convention',reason:'Teste',limitations:'Sem inferência',conflictResolution:'',context:[],sourceIds:['synthetic'],status:'proposed',screenIds:[]};
 await f.call('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:2,targets:[],associations:[a],nextStep:'Verificar'});
 assert.deepEqual((await f.call('memory_plan_record_get',{preparationId:f.preparationId,kind:'association',recordId:a.id})).record.context,[{itemId,revision:1}]);
 await authorize([{itemId,revision:1}],true);p=(await f.call('preparation_get',{preparationId:f.preparationId},'app')).preparation;
 assert.equal((await f.call('memory_plan_record_get',{preparationId:f.preparationId,kind:'association',recordId:a.id})).record.body.meaning,'CANARIO_DEPENDENTE');
 await authorize([]);await assert.rejects(f.call('memory_plan_record_get',{preparationId:f.preparationId,kind:'association',recordId:a.id}),(e:any)=>e.code==='NOT_FOUND');
 const scrubbed=(await ctx.admin.query('select body from um.memory_plan_records where preparation_id=$1 and id=$2',[f.preparationId,a.id])).rows[0].body;assert.deepEqual(scrubbed,{withdrawn:true});
});

test('preferências: seleção própria, finalidade separada, sem grant herdado e revogação da origem',async()=>{
 const f=await fixture(),itemId=uuid(),epoch=async()=>(await f.call('memory_epoch_get',{profileId:f.profileId},'app')).epoch;
 await f.call('memory_save',{operationId:uuid(),profileId:f.profileId,itemId,expectedRevision:0,expectedEpoch:await epoch(),questionKey:'QFP-12',kind:'repertoire',state:'answered',value:'Trecho meu sintético'},'app');
 const save={operationId:uuid(),profileId:f.profileId,preparationId:f.preparationId,expectedEpoch:await epoch(),expectedRevision:0,preferences:'Prefiro exemplos antes do termo técnico.',sample:{kind:'existing',itemId,itemRevision:1,ownText:true},confirmedPurpose:'explanation_preferences'};
 await assert.rejects(f.call('explanation_preferences_save',save),(e:any)=>e.code==='FORBIDDEN');
 const result=await f.call('explanation_preferences_save',save,'app');assert.deepEqual(await f.call('explanation_preferences_save',save,'app'),result);
 assert.equal((await f.call('preparation_context',{preparationId:f.preparationId})).items.length,0);
 const stored=(await f.call('explanation_preferences_get',{profileId:f.profileId,preparationId:f.preparationId},'app')).item;assert.equal(stored.value.sample,'Trecho meu sintético');
 const p=(await f.call('preparation_get',{preparationId:f.preparationId},'app')).preparation;
 await f.call('preparation_authorize',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:p.revision,authorAllowed:true,items:[{itemId:stored.id,revision:1}],recipient:'chatgpt',understandsDisclosure:true},'app');
 assert.equal((await f.call('preparation_context',{preparationId:f.preparationId})).items[0].provenance.purpose,'explanation_preferences');
 await f.call('memory_save',{operationId:uuid(),profileId:f.profileId,itemId,expectedRevision:1,expectedEpoch:await epoch(),questionKey:'QFP-12',kind:'repertoire',state:'deleted',value:null},'app');
 assert.equal((await f.call('preparation_context',{preparationId:f.preparationId})).items.length,0);
 assert.equal((await f.call('explanation_preferences_get',{profileId:f.profileId,preparationId:f.preparationId},'app')).item.value,null);
});
