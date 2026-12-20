import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
import {requireMemoryPlan} from '../src/memory-plan.ts';
const ctx=await localContext();after(ctx.close);

type Ref={itemId:string;revision:number};
async function fixture(purpose:'contest'|'personal_integration'='contest'){
 const owner=await ctx.account();
 const app=(task:any,args:any={})=>execute(task,args,owner,'app') as Promise<any>;
 const mcp=(task:any,args:any={})=>execute(task,args,owner,'mcp') as Promise<any>;
 const profileId=(await app('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio sintético de memória'}})).result.profileId;
 const objective=purpose==='contest'?{purpose,contest:'Concurso sintético',role:'Teste',discipline:'Dados',noticeUrl:'',goal:''}:{purpose,goal:'Compreender um argumento'};
 const preparationId=(await app('preparation_request',{operationId:uuid(),profileId,title:'Plano sintético',objective})).result.preparationId;
 const initialPlan={
  purpose,discipline:'Dados',strategy:{id:purpose==='contest'?'contest-memory':'contextual-understanding',version:1},
  scope:'Corpus sintético de engenharia; não representa um edital real.',notice:'Escopo sintético',
  sources:[{id:'synthetic',title:'Fonte sintética de engenharia',url:'https://example.test/source',version:'1',verifiedAt:'2026-12-09',state:'verified'}],
  matrix:Array.from({length:10},(_,i)=>({id:'program-'+i,programItem:'Item sintético '+i,objective:'Recuperar a identificação sintética e distinguir seu contexto',blockId:'block-'+i,operations:['exact_recall'],sourceIds:['synthetic'],status:'planned',gaps:[],verification:'Comparação com corpus gerado'})),
  boardEvidence:[],limitations:['Não é evidência de aprendizagem nem análise de banca.'],nextStep:'Detalhar os alvos',context:[] as Ref[]
 };
 let current=(await app('preparation_get',{preparationId})).preparation;
 const emptyPreview=await app('preparation_preview',{preparationId,expectedRevision:current.revision,authorAllowed:true,items:[]});
 await app('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:current.revision,authorAllowed:true,items:[],previewHash:emptyPreview.previewHash,recipient:'chatgpt',understandsDisclosure:true});
 async function authorize(items:Ref[],studyEvidenceAllowed=false){
  const p=(await app('preparation_get',{preparationId})).preparation;
  const selection={preparationId,expectedRevision:p.revision,authorAllowed:true,items};
  const preview=await app('preparation_preview',selection);
  return app('preparation_authorize',{...selection,operationId:uuid(),studyEvidenceAllowed,previewHash:preview.previewHash,recipient:'chatgpt',understandsDisclosure:true});
 }
 async function entry(kind:string,body:any){
  const id=uuid(),changes=[{id,kind,expectedRevision:0,body}];
  const dataEpochs=await app('data_epoch_get',{});
  const preview=await app('repertoire_preview',{profileId,changes,dataEpochs});
  assert.equal(preview.status,'ok','A prévia sintética do repertório pediu esclarecimento.');
  const result=await app('repertoire_apply',{profileId,operationId:uuid(),changes:preview.changes,seal:preview.seal,dataEpochs:await app('data_epoch_get',{})});
  assert.equal(result.status,'confirmed');
  return {id,kind,revision:1,body};
 }
 return {owner,profileId,preparationId,app,mcp,authorize,entry,plan:initialPlan};
}
const target=(i:number)=>({id:uuid(),expectedRevision:0,programItemId:'program-'+i%10,blockId:'block-'+i%10,meaning:'Significado sintético '+i,exactTarget:'Valor sintético '+i,conditions:'Condição sintética '+i%7,exceptions:'Exceção sintética '+i%3,operations:['exact_recall'],sourceIds:['synthetic'],sourceVersion:'1',changeKind:'factual',reason:'Primeiro detalhamento',supportReason:'Agrupamento por contexto',sufficiency:'self_contained',context:[] as Ref[],activityIds:[] as string[],status:'detailed'});

test('plano: telas dependem de fontes, matriz completa e contextos aprovados',async()=>{
 const f=await fixture(),source=await f.entry('relato',{titulo:'Apoio sintético',texto:'Relato sintético aprovado para esta preparação.'}),ref={itemId:source.id,revision:1};
 await f.authorize([ref]);
 const t={...target(0),context:[ref]},screen={id:uuid(),knowledgeIds:[t.id]},gate=()=>transaction(f.owner,db=>requireMemoryPlan(db,{preparation_id:f.preparationId},[screen]));
 await assert.rejects(gate(),(e:any)=>e.code==='PLAN_REQUIRED');
 f.plan.matrix=f.plan.matrix.slice(0,2);f.plan.context=[ref];
 await f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan});
 await f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,targets:[t],associations:[],nextStep:'Terminar matriz'});
 await assert.rejects(gate(),(e:any)=>e.code==='COVERAGE');
 f.plan.matrix=f.plan.matrix.slice(0,1);f.plan.sources.push({...f.plan.sources[0],id:'association-only'});
 await f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:2,plan:f.plan});
 const a={id:uuid(),expectedRevision:0,targetIds:[t.id],targetRevisions:{[t.id]:1},cue:'Pista sintética',meaning:'Convenção',distinguishingContext:'Teste',nature:'convention',reason:'Acesso isolado',limitations:'Sem explicação causal',conflictResolution:'',context:[ref],sourceIds:['association-only'],status:'proposed',screenIds:[screen.id],changeKind:'factual'};
 await f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:3,targets:[],associations:[a],nextStep:'Telas'});await gate();
 f.plan.sources[1].version='2';await f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:4,plan:f.plan});
 await assert.rejects(gate(),(e:any)=>e.code==='SOURCE_REVISION');
 const save={operationId:uuid(),preparationId:f.preparationId,expectedRevision:5,targets:[],associations:[{...a,expectedRevision:1,changeKind:'wording'}],nextStep:'Conferir fonte'};
 await assert.rejects(f.mcp('memory_plan_batch_save',save),(e:any)=>e.code==='FACTUAL_REVISION');
 await f.mcp('memory_plan_batch_save',{...save,operationId:uuid(),associations:[{...a,expectedRevision:1,changeKind:'factual'}]});await gate();
 const exported=await f.app('profile_export',{profileId:f.profileId});
 assert.equal(exported.sections.find((s:any)=>s.name==='memoryPlanRecords').total,2);
 const page=await f.app('profile_export_page',{profileId:f.profileId,section:'memoryPlanRecords'});
 assert.deepEqual(new Set(page.items.map((r:any)=>r.record_id)),new Set([t.id,a.id]));
 f.plan.matrix=[{...f.plan.matrix[0],id:'replacement'}];
 await f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:6,plan:f.plan});
 await assert.rejects(gate(),(e:any)=>e.code==='COVERAGE');
});

test('MEM-01/02: plano antes de lotes, mil alvos, paginação, replay e retomada sem conversa',async()=>{
 const f=await fixture();
 const save={operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan},receipt=await f.mcp('memory_plan_save',save);
 assert.deepEqual(await f.mcp('memory_plan_save',save),receipt);
 const corpus=Array.from({length:1000},(_,i)=>({...target(i),...(i%100===1?{meaning:'Significado sintético '+(i-1),exactTarget:'Valor sintético '+(i-1)}:{})}));
 let revision=1;
 for(let offset=0;offset<corpus.length;offset+=100){
  const args={operationId:uuid(),preparationId:f.preparationId,expectedRevision:revision,targets:corpus.slice(offset,offset+100),associations:[],nextStep:'Próximo lote '+(offset+100)};
  const got=await f.mcp('memory_plan_batch_save',args);revision=got.result.revision;
  if(offset===400)assert.deepEqual(await f.mcp('memory_plan_batch_save',args),got);
 }
 const got:any[]=[];
 for(let offset=0;offset<1000;offset+=100){
  const page=await f.mcp('memory_plan_records',{preparationId:f.preparationId,kind:'target',expectedRevision:revision,offset,limit:100});
  assert.equal(page.total,1000);got.push(...page.items);assert.equal(page.nextOffset,offset===900?null:offset+100);
 }
 assert.deepEqual(new Set(got.map(r=>r.id)),new Set(corpus.map(r=>r.id)));
 for(const input of corpus){const saved:any=got.find(r=>r.id===input.id);assert.equal(saved.body.conditions,input.conditions);assert.equal(saved.body.exceptions,input.exceptions);}
 const resumed=await f.mcp('preparation_context',{preparationId:f.preparationId});
 assert.equal(resumed.memoryPlan.revision,11);assert.equal(resumed.memoryPlan.counts[0].count,1000);
 await assert.rejects(f.mcp('memory_plan_records',{preparationId:f.preparationId,kind:'target',expectedRevision:1}),(e:any)=>e.code==='CONFLICT');
 const competing=await Promise.allSettled([0,1].map(i=>f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:revision,targets:[{...corpus[0],expectedRevision:1,reason:'Revisão concorrente '+i}],associations:[],nextStep:'Retomar após conflito'})));
 assert.equal(competing.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((competing.find(r=>r.status==='rejected') as PromiseRejectedResult).reason.code,'CONFLICT');
});

test('MEM-07/08: conflito de pistas, reuso qualificado, revisão factual e história',async()=>{
 const f=await fixture();
 await f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan});
 const a=target(0),b=target(1);
 await f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,targets:[a,b],associations:[],nextStep:'Apoios'});
 const association=(t:any,context:string)=>({id:uuid(),expectedRevision:0,targetIds:[t.id],targetRevisions:{[t.id]:1},cue:'Porta',meaning:'Convenção sintética',distinguishingContext:context,nature:'convention',reason:'Acesso exato',limitations:'Não explica causa real',conflictResolution:'',context:[] as Ref[],sourceIds:['synthetic'],status:'proposed',screenIds:[]});
 const x=association(a,'Mesmo contexto'),y=association(b,'Mesmo contexto');
 const args={operationId:uuid(),preparationId:f.preparationId,expectedRevision:2,targets:[],associations:[x,y],nextStep:'Produzir'};
 await assert.rejects(f.mcp('memory_plan_batch_save',args),(e:any)=>e.code==='CUE_CONFLICT');
 await f.mcp('memory_plan_batch_save',{...args,operationId:uuid(),associations:[x,{...y,distinguishingContext:'Outro contexto'}]});
 await assert.rejects(f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:3,targets:[{...a,expectedRevision:1,sourceVersion:'2',changeKind:'wording'}],associations:[],nextStep:'Rever'}),(e:any)=>e.code==='FACTUAL_REVISION');
 const revised=await f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:3,targets:[{...a,expectedRevision:1,sourceVersion:'2',changeKind:'factual'}],associations:[],nextStep:'Rever dependentes'});
 assert.deepEqual(revised.result.changedTargets,[a.id]);
 assert.equal((await f.mcp('memory_plan_record_get',{preparationId:f.preparationId,kind:'target',recordId:a.id,revision:1})).record.body.sourceVersion,'1');
});

test('MEM-09/11: finalidade própria e contexto acessível apenas nas revisões aprovadas',async()=>{
 const f=await fixture('personal_integration');
 await assert.rejects(f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:{...f.plan,strategy:{id:'contest-memory',version:1}}}));
 await f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:f.plan});
 const other=await fixture();
 await assert.rejects(other.mcp('memory_plan_get',{preparationId:f.preparationId}),(e:any)=>e.code==='FORBIDDEN');
 const relato=await f.entry('relato',{titulo:'Não aprovado',texto:'CANARIO_NAO_APROVADO_4531'});const ref={itemId:relato.id,revision:1};
 await assert.rejects(f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,plan:{...f.plan,context:[ref]}}),(e:any)=>e.code==='CONTEXT_REVOKED');
 assert.doesNotMatch(JSON.stringify(await f.mcp('memory_plan_get',{preparationId:f.preparationId})),/CANARIO_NAO_APROVADO_4531/);
 const draft=await f.entry('rascunho',{titulo:'Rascunho sintético',texto:'CANARIO_RASCUNHO_8452',classe:'relato'});
 const p=(await f.app('preparation_get',{preparationId:f.preparationId})).preparation;
 const preview=await f.app('preparation_preview',{preparationId:f.preparationId,expectedRevision:p.revision,authorAllowed:true,items:[{itemId:draft.id,revision:1}]});
 assert.ok(!preview.items.some((item:any)=>item.id===draft.id));
 await assert.rejects(f.app('preparation_authorize',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:p.revision,authorAllowed:true,items:[{itemId:draft.id,revision:1}],previewHash:preview.previewHash,recipient:'chatgpt',understandsDisclosure:true}),(e:any)=>['CONSENT','CONTEXT_REVOKED'].includes(e.code));
});

test('MEM-09: dependências transitivas somem da leitura e do armazenamento após revogação',async()=>{
 const f=await fixture(),relato=await f.entry('relato',{titulo:'Dependência',texto:'CANARIO_DEPENDENTE_7729'}),ref={itemId:relato.id,revision:1};
 await f.authorize([ref]);
 await f.mcp('memory_plan_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:0,plan:{...f.plan,matrix:f.plan.matrix.slice(0,1),context:[ref]}});
 const t={...target(0),context:[ref]};
 await f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:1,targets:[t],associations:[],nextStep:'Apoio'});
 const a={id:uuid(),expectedRevision:0,targetIds:[t.id],targetRevisions:{[t.id]:1},cue:'Pista sintética',meaning:'CANARIO_DEPENDENTE_7729',distinguishingContext:'Contexto sintético',nature:'convention',reason:'Teste',limitations:'Sem inferência',conflictResolution:'',context:[ref],sourceIds:['synthetic'],status:'proposed',screenIds:[],changeKind:'factual'};
 await f.mcp('memory_plan_batch_save',{operationId:uuid(),preparationId:f.preparationId,expectedRevision:2,targets:[],associations:[a],nextStep:'Verificar'});
 const before=await f.mcp('memory_plan_record_get',{preparationId:f.preparationId,kind:'association',recordId:a.id});
 assert.equal(before.record.body.meaning,'CANARIO_DEPENDENTE_7729');
 assert.deepEqual(before.record.context,[ref]);
 await f.authorize([]);
 assert.equal((await f.mcp('preparation_context',{preparationId:f.preparationId})).items.length,0);
 await assert.rejects(f.mcp('memory_plan_get',{preparationId:f.preparationId}),(e:any)=>e.code==='NOT_FOUND');
 await assert.rejects(f.mcp('memory_plan_record_get',{preparationId:f.preparationId,kind:'association',recordId:a.id}),(e:any)=>e.code==='NOT_FOUND');
 const stored=await ctx.admin.query("select body from um.memory_plan_records where preparation_id=$1 and id=any($2::uuid[]) union all select body from um.memory_plan_record_history where preparation_id=$1 and id=any($2::uuid[])",[f.preparationId,[t.id,a.id]]);
 assert.ok(stored.rows.every((row:any)=>!JSON.stringify(row.body).includes('CANARIO_DEPENDENTE_7729')));
});
