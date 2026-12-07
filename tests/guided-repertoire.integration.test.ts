import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {guidedBank,presentedQuestion} from '../src/guided-bank.ts';
import {courseFixture} from './course-fixture.ts';
import {transaction} from '../src/db.ts';
const ctx=await localContext();after(ctx.close);
test('a identidade guiada não pode ser acrescentada a uma resposta legada por UPDATE',async()=>{
 const f=await fixture();await f.save('RGC-001','Referência sintética');
 const itemId=uuid();await f.call('memory_save',{operationId:uuid(),profileId:f.profileId,itemId,expectedRevision:0,expectedEpoch:(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch,questionKey:'QFP-01',kind:'repertoire',state:'answered',value:'Relato legado preservado',privateOnly:false});
 await assert.rejects(transaction(f.owner,db=>db.query('update um.memory_items set guided_reference_id=$2 where id=$1',[itemId,f.ref])),/GUIDED_IDENTITY_IMMUTABLE/);
 const row=(await ctx.admin.query('select guided_reference_id,value,question_key from um.memory_items where id=$1',[itemId])).rows[0];
 assert.equal(row.guided_reference_id,null);assert.equal(row.question_key,'QFP-01');assert.equal(row.value,'Relato legado preservado');
});
async function fixture(){
 const owner=await ctx.account(),call=(task:any,args:any,channel:'app'|'mcp'='app')=>execute(task,args,owner,channel) as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Repertório guiado sintético'}})).result.profileId;
 const ref=uuid(),other=uuid(),ids=new Map<string,string>();
 const save=async(questionId:string,value:any,extra:any={})=>{
  const referenceId=extra.referenceId??ref,themeId=extra.themeId??'musica',existing=(await call('memory_list',{profileId,limit:50})).items;
  const old=existing.find((m:any)=>m.guided_reference_id===referenceId&&m.provenance.questionId===questionId);
  const answers=existing.map((m:any)=>({referenceId:m.guided_reference_id,questionId:m.provenance.questionId,questionVersion:m.provenance.questionVersion,state:m.semantic_state,value:m.value,variantId:m.provenance.variantId}));
  const key=referenceId+questionId;if(!ids.has(key))ids.set(key,uuid());
  const args={profileId,referenceId,itemId:ids.get(key),operationId:uuid(),expectedRevision:old?.revision??0,expectedEpoch:(await call('memory_epoch_get',{profileId})).epoch,bankId:guidedBank.bank_id,bankVersion:1,questionId,questionVersion:1,themeId,variantId:presentedQuestion(questionId,themeId,answers,referenceId).variantId,state:'answered',value,...extra};
  return {args,receipt:await call('guided_answer_save',args)};
 };
 return {owner,call,profileId,ref,other,save};
}
test('instâncias, tipos, no-op, snapshot exato, ramos e exclusão',async()=>{
 const f=await fixture();
 const a=await f.save('RGC-001','Minha playlist'),b=await f.save('RGC-001','Minha playlist',{referenceId:f.other});assert.notEqual(a.receipt.result.itemId,b.receipt.result.itemId);
 const first=await f.save('RGC-007',['sequencia','relacao']);await f.save('RGC-008','Organizo por álbum e depois por ordem.');
 const epoch=(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch;
 const noop=await f.save('RGC-007',['relacao','sequencia']);assert.equal(noop.receipt.result.unchanged,true);assert.equal(noop.receipt.result.epoch,epoch);
 const changed=await f.save('RGC-007',['nome_apenas']);
 const state=await f.call('guided_reference_get',{profileId:f.profileId,referenceId:f.ref});
 const detail=state.items.find((i:any)=>i.provenance.questionId==='RGC-008');assert.equal(detail.guided_active,false);assert.equal(detail.provenance.variantId,'sequencia');assert.match(detail.provenance.questionPrompt,/antes de/);assert.equal(state.history.length,1);
 await assert.rejects(f.save('RGC-008','Sem base.'),(e:any)=>e.code==='BRANCH');
 await assert.rejects(f.call('guided_answer_save',{...first.args,operationId:uuid()}),(e:any)=>['CONFLICT','MEMORY_EPOCH'].includes(e.code));
 await assert.rejects(f.save('RGC-007',['nome_apenas','situacao']),(e:any)=>e.code==='ANSWER');
 await assert.rejects(f.save('RGC-006',{referenceId:uuid(),level:'apenas_nome'}));
 await assert.rejects(f.save('RGC-006','sim',{bankVersion:2}),(e:any)=>e.code==='BANK_VERSION');
 await f.save('RGC-007',['relacao']);assert.equal((await f.call('guided_reference_get',{profileId:f.profileId,referenceId:f.ref})).items.find((i:any)=>i.id===detail.id).guided_active,false);
 await f.save('RGC-008','Agrupo músicas do mesmo álbum.');
 assert.equal((await f.call('guided_reference_get',{profileId:f.profileId,referenceId:f.ref})).items.find((i:any)=>i.id===detail.id).provenance.variantId,'relacao');
 await f.call('guided_reference_delete',{operationId:uuid(),profileId:f.profileId,referenceId:f.ref,expectedEpoch:(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch});
 const erased=await f.call('guided_reference_get',{profileId:f.profileId,referenceId:f.ref});assert.ok(erased.reference.deleted_at);assert.equal(erased.history.length,0);assert.ok(erased.items.every((i:any)=>i.value===null));
 assert.equal((await f.call('guided_reference_list',{profileId:f.profileId})).items.length,1);
 await assert.rejects(f.save('RGC-005',['prazer']),(e:any)=>e.code==='REFERENCE_DELETED');
});

test('colisão com referência de outro perfil é recusada sem expor ou alterar seu conteúdo',async()=>{
 const original=await fixture(),other=await fixture();await original.save('RGC-001','Referência privada de outra conta');
 await assert.rejects(other.save('RGC-001','Não gravar',{referenceId:original.ref}),(e:any)=>e.code==='CONFLICT'&&e.status===409);
 assert.equal((await other.call('guided_reference_list',{profileId:other.profileId})).items.length,0);
 assert.equal((await original.call('guided_reference_get',{profileId:original.profileId,referenceId:original.ref})).items[0].value,'Referência privada de outra conta');
});
test('MCP não responde; autorização explícita, ramo e preferência limitam contexto',async()=>{
 const f=await fixture(),saved=await f.save('RGC-001','Apelido sintético');
 await assert.rejects(f.call('guided_answer_save',saved.args,'mcp'),(e:any)=>e.code==='FORBIDDEN');
 const prep=(await f.call('preparation_create',{operationId:uuid(),profileId:f.profileId,title:'Bloco sintético',objective:{purpose:'personal_integration',goal:'Teste isolado'},nextStep:'Conferir contexto'})).result.preparationId;
 let p=await f.call('preparation_get',{preparationId:prep});
 await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:p.preparation.revision,authorAllowed:true,items:[{itemId:saved.receipt.result.itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,1);
 await f.save('RGC-007',['relacao']);assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,1,'resposta nova não expande grant');
 await f.save('RGC-006','nao');assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);
 const stranger=await ctx.account();await assert.rejects(execute('guided_reference_get',{profileId:f.profileId,referenceId:f.ref},stranger,'app'));
});

test('declaração mais recente do tema governa referências; recusa e exclusão não restauram história',async()=>{
 const f=await fixture(),c=uuid(),base={themeId:'cozinha'};
 await f.save('RCO-001',['receitas'],base);
 await f.save('RGC-001','Receita sintética',{...base,referenceId:f.other});
 await f.save('RCO-002','receita',{...base,referenceId:f.other});
 await f.save('RCO-010',['arquivo'],{...base,referenceId:f.other});
 await f.save('RCO-011','Pelo ingrediente',{...base,referenceId:f.other});
 await f.save('RCO-001',null,{...base,referenceId:c,state:'refused'});
 let r=await f.call('guided_reference_get',{profileId:f.profileId,referenceId:f.other});
 assert.equal(r.themeAnswers.find((a:any)=>a.provenance.questionId==='RCO-001').semantic_state,'refused');
 assert.equal(r.items.find((a:any)=>a.provenance.questionId==='RCO-011').guided_active,false);
 await assert.rejects(f.save('RCO-011','Outra pista',{...base,referenceId:f.other}),(e:any)=>e.code==='BRANCH');
 await f.call('guided_reference_delete',{operationId:uuid(),profileId:f.profileId,referenceId:c,expectedEpoch:r.epoch});
 r=await f.call('guided_reference_get',{profileId:f.profileId,referenceId:f.other});
 assert.equal(r.themeAnswers.find((a:any)=>a.provenance.questionId==='RCO-001').semantic_state,'deleted');
 assert.equal(r.items.find((a:any)=>a.provenance.questionId==='RCO-010').guided_active,false);
 assert.ok((await f.call('guided_reference_list',{profileId:f.profileId})).deletedReferenceIds.includes(c));
});

test('privacidade no-op, nome corrigido e resposta excluída respeitam autorizações e histórico',async()=>{
 const f=await fixture();await f.save('RGC-001','Nome inicial');await f.save('RGC-007',['relacao']);const detail=await f.save('RGC-008','Uma relação declarada');
 const prep=(await f.call('preparation_create',{operationId:uuid(),profileId:f.profileId,title:'Autoria sintética',objective:{purpose:'personal_integration',goal:'Conferir referência'},nextStep:'Teste'})).result.preparationId;
 const grant=async()=>{const p=await f.call('preparation_get',{preparationId:prep});return f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:p.preparation.revision,authorAllowed:true,items:[{itemId:detail.receipt.result.itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});};
 await grant();let epoch=(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch;
 const noOp=await f.call('guided_reference_privacy',{operationId:uuid(),profileId:f.profileId,referenceId:f.ref,expectedEpoch:epoch,privateOnly:false});assert.equal(noOp.result.unchanged,true);assert.equal(noOp.result.epoch,epoch);
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,1);
 await f.save('RGC-001','Nome corrigido');assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);
 await grant();epoch=(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch;
 await f.call('guided_reference_privacy',{operationId:uuid(),profileId:f.profileId,referenceId:f.ref,expectedEpoch:epoch,privateOnly:true});
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);await assert.rejects(grant());
 await f.save('RGC-008','Mudança privada');await f.save('RGC-008',null,{state:'deleted'});
 const r=await f.call('guided_reference_get',{profileId:f.profileId,referenceId:f.ref});assert.ok(!r.history.some((h:any)=>h.item_id===detail.receipt.result.itemId));
 await assert.rejects(f.save('RGC-008','Não restaurar'),(e:any)=>e.code==='ANSWER_DELETED');
});

test('no-op guiado preserva edição, progresso e grant; mudança retira só o derivado pertinente',async()=>{
 const f=await fixture();await f.save('RGC-001','Playlist sintética');const a=await f.save('RGC-007',['sequencia','relacao']);
 const prep=(await f.call('preparation_create',{operationId:uuid(),profileId:f.profileId,title:'Preservação de edição sintética',objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Conferir'})).result.preparationId;
 const p=await f.call('preparation_get',{preparationId:prep});await f.call('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:p.preparation.revision,authorAllowed:true,items:[{itemId:a.receipt.result.itemId,revision:1}],recipient:'chatgpt',understandsDisclosure:true});
 const course=await courseFixture(f.owner,true,{profileId:f.profileId,preparationId:prep,contextIds:[a.receipt.result.itemId]});await course.publish();
 const before=await f.call('course_get',{courseId:course.courseId}),epoch=(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch;
 await f.call('course_study_event',{operationId:uuid(),courseId:course.courseId,publicationRevision:1,event:{kind:'visited',screenId:course.screenId}});
 const studyBefore=await f.call('course_study_get',{courseId:course.courseId});assert.equal(Object.keys(studyBefore.data.visited).length,1);
 const unchanged=await f.save('RGC-007',['relacao','sequencia']);assert.equal(unchanged.receipt.result.unchanged,true);assert.equal(unchanged.receipt.result.revision,1);assert.equal(unchanged.receipt.result.epoch,epoch);
 const privacy=await f.call('guided_reference_privacy',{operationId:uuid(),profileId:f.profileId,referenceId:f.ref,expectedEpoch:epoch,privateOnly:false});assert.equal(privacy.result.unchanged,true);
 assert.deepEqual(await f.call('course_get',{courseId:course.courseId}),before);assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,1);
 assert.deepEqual(await f.call('course_study_get',{courseId:course.courseId}),studyBefore);
 await f.save('RGC-007',['nome_apenas']);await assert.rejects(f.call('course_get',{courseId:course.courseId}),(e:any)=>e.code==='CONTEXT_REVOKED');
 assert.equal((await f.call('preparation_context',{preparationId:prep},'mcp')).items.length,0);
});
