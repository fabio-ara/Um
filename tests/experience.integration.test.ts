import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {experienceFixture} from './experience-fixture.ts';
import {pool} from '../src/db.ts';
import {execute} from '../src/service.ts';
import {presentRepertoireValue} from '../src/repertoire-display.ts';
after(()=>pool.end());
const removal=async(f:any,kind:string,recordId:string,restore=false)=>{const impact=await f.call('ficha_impact',{profileId:f.profileId,kind,recordId});return f.op('ficha_remove',{kind,recordId,expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true,restore,detachMilestones:true});};

test('21 registros anteriores: identidade única, narrativa complementar, prévia sem corpo e retirada isolada recuperável',async()=>{
 const f=await experienceFixture(8);try{
  const get=()=>f.call('ficha_get',{profileId:f.profileId,fichaId:f.legacyId});let data=await get();assert.equal(data.answers.length,21);assert.equal(data.label,'Pão de milho do bairro');assert.equal(data.answers.filter((a:any)=>a.questionId==='identity.label').length,1);
  const narrative=data.answers.find((a:any)=>a.questionId==='RGC-001');assert.ok(narrative);assert.match(narrative.value,/cozinha do centro/);
  const list=await f.call('repertoire_collection_list',{profileId:f.profileId});assert.ok(!JSON.stringify(list).includes('MEMORIA_RESERVADA_92'));assert.ok(!JSON.stringify(list).includes('Aprendi a fazer'));
  const search=await f.call('repertoire_collection_list',{profileId:f.profileId,search:'MEMORIA_RESERVADA_92'});assert.equal(search.items.length,2);assert.ok(search.items.every((i:any)=>i.matches.length));assert.ok(!JSON.stringify(search).includes('MEMORIA_RESERVADA_92'));
  const impact=await f.call('ficha_impact',{profileId:f.profileId,kind:'ficha',recordId:f.legacyId});assert.equal(impact.answers,21);
  await f.op('ficha_answer_save',{fichaId:f.legacyId,answerId:narrative.id,expectedRevision:narrative.revision,questionId:narrative.questionId,questionVersion:1,value:narrative.value+' Depois anotei.',legacy:narrative.legacy});
  // Reproduce a projection persisted by 0.11.1, whose old adapter called the
  // complementary RGC-001 an identity. No real data is touched by this fixture.
  await f.ctx.admin.query("update um.repertoire_answers set question_id='identity.label',question_snapshot=jsonb_set(question_snapshot,'{id}','\"identity.label\"') where profile_id=$1 and id=$2",[f.profileId,narrative.id]);
  data=await get();assert.equal(data.answers.filter((a:any)=>a.questionId==='identity.label').length,1);const restoredQuestion=data.answers.find((a:any)=>a.id===narrative.id);assert.equal(restoredQuestion.questionId,'RGC-001');
  await f.op('ficha_answer_save',{fichaId:f.legacyId,answerId:narrative.id,expectedRevision:restoredQuestion.revision,questionId:'RGC-001',questionVersion:1,value:restoredQuestion.value});
  data=await get();assert.equal(data.answers.length,21);assert.equal(data.label,'Pão de milho do bairro');assert.equal((await f.call('ficha_impact',{profileId:f.profileId,kind:'ficha',recordId:f.legacyId})).answers,21);
  await assert.rejects(f.op('ficha_remove',{kind:'ficha',recordId:f.legacyId,expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true}),{code:'CONFLICT'});
  await removal(f,'answer',narrative.id);assert.equal((await get()).answers.length,20);await removal(f,'answer',narrative.id,true);data=await get();assert.equal(data.answers.length,21);assert.equal(data.answers.find((a:any)=>a.id===narrative.id).original,narrative.original);
  const virtual=data.answers.find((a:any)=>a.questionId==='RGC-006');await removal(f,'answer',virtual.id);assert.equal((await get()).answers.length,20);await removal(f,'answer',virtual.id,true);assert.equal((await get()).answers.find((a:any)=>a.id===virtual.id).value,virtual.value);
  const choices=data.answers.find((a:any)=>a.questionId==='RCO-001');const display=presentRepertoireValue(choices.value,{provenance:choices.provenance});assert.ok(!display.text.includes('comer_fora'));
 }finally{await f.close();}
});

test('identificação não vira segunda resposta nem ocasião; edição mantém a mesma identidade',async()=>{
 const f=await experienceFixture(0);try{const ref=await f.create('pessoa','Uma vizinha fictícia');const get=()=>f.call('ficha_get',{profileId:f.profileId,fichaId:ref.fichaId});
  await assert.rejects(f.op('ficha_answer_save',{fichaId:ref.fichaId,answerId:uuid(),expectedRevision:0,questionId:'identity.label',questionVersion:1,value:'Outro nome'}),{code:'IDENTITY'});
  await assert.rejects(f.op('ficha_answer_save',{fichaId:ref.fichaId,answerId:ref.answerId,expectedRevision:1,questionId:'identity.label',questionVersion:1,value:'Outro nome',occasion:{id:uuid(),label:'Hoje'}}),{code:'IDENTITY'});
  await f.op('ficha_answer_save',{fichaId:ref.fichaId,answerId:ref.answerId,expectedRevision:1,questionId:'identity.label',questionVersion:1,value:'Vizinha do ensaio'});const data=await get();assert.equal(data.answers.length,1);assert.equal(data.answers[0].id,ref.answerId);assert.equal(data.label,'Vizinha do ensaio');
  await assert.rejects(removal(f,'answer',ref.answerId),{code:'IDENTITY'});
 }finally{await f.close();}
});

test('relação manual conserva direção, homônimos, revisão, privacidade e desfazer sem apagar referências',async()=>{
 const f=await experienceFixture(0);try{const a=await f.create('pessoa','Nome fictício igual'),b=await f.create('pessoa','Nome fictício igual');
  const relation={id:uuid(),fromReferenceId:a.fichaId,toReferenceId:b.fichaId,role:'aprendeu com',qualifier:'durante o projeto fictício',timeExpression:'naquela fase',nature:'reported',certainty:'aproximado',expectedRevision:0};const args={profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),relation};const first=await f.call('ficha_relation_save',args);assert.equal(first.result.revision,1);assert.equal((await f.call('ficha_relation_save',args)).result.relationId,relation.id);
  const read=(id:string)=>f.call('ficha_relation_list',{profileId:f.profileId,referenceId:id});const left=await read(a.fichaId),right=await read(b.fichaId);assert.equal(left.total,1);assert.deepEqual(left.items,right.items);assert.equal(left.items[0].fromReferenceId,a.fichaId);assert.equal(left.items[0].toReferenceId,b.fichaId);
  await assert.rejects(f.op('ficha_relation_save',{relation:{...relation,role:'conheceu'}}),{code:'CONFLICT'});
  await f.op('ficha_relation_save',{relation:{...relation,expectedRevision:1,retired:true}});assert.equal((await read(b.fichaId)).total,0);
  await f.op('ficha_relation_save',{relation:{...relation,expectedRevision:2,retired:false}});assert.equal((await read(a.fichaId)).total,1);assert.equal((await f.call('repertoire_collection_list',{profileId:f.profileId,filter:'people'})).total,2);
  await assert.rejects(execute('ficha_relation_list',{profileId:f.profileId,referenceId:a.fichaId},f.account.identity,'mcp'),{code:'FORBIDDEN'});
  const stranger=await f.ctx.account();await assert.rejects(execute('ficha_relation_list',{profileId:f.profileId,referenceId:a.fichaId},stranger,'app'),{code:'FORBIDDEN'});
  await assert.rejects(f.op('ficha_relation_save',{relation:{...relation,id:uuid(),expectedRevision:2}}),{code:'CONFLICT'});
 }finally{await f.close();}
});

test('fase cadastrada é marco tipado entre fichas; combina época/idade/frequência e recusa ciclos',async()=>{
 const f=await experienceFixture(0);try{const a=await f.create('fase','Fase fictícia A'),b=await f.create('fase','Fase fictícia B');const marks=await f.call('ficha_time_marks',{profileId:f.profileId});assert.ok(marks.items.some((m:any)=>m.id===b.fichaId&&m.kind==='phase'));
  const answerId=uuid(),time={expression:'aos oito, mais ou menos, nas tardes de domingo',milestoneId:b.fichaId,milestoneKind:'phase',relation:'before',ageStart:8,frequency:'domingos',approximate:true};await f.op('ficha_answer_save',{fichaId:a.fichaId,answerId,expectedRevision:0,questionId:'phase.when',questionVersion:1,value:time.expression,time});
  await assert.rejects(f.op('ficha_answer_save',{fichaId:b.fichaId,answerId:uuid(),expectedRevision:0,questionId:'phase.when',questionVersion:1,value:'depois',time:{expression:'depois',milestoneId:a.fichaId,milestoneKind:'phase',relation:'before'}}),{code:'CYCLE'});
  await assert.rejects(f.op('ficha_answer_save',{fichaId:b.fichaId,answerId:uuid(),expectedRevision:0,questionId:'phase.when',questionVersion:1,value:'antes',time:{expression:'antes',milestoneId:a.fichaId,milestoneKind:'occasion',relation:'before'}}),{code:'NOT_FOUND'});
  const impact=await f.call('ficha_impact',{profileId:f.profileId,kind:'ficha',recordId:b.fichaId});assert.equal(impact.dependencies.length,1);await removal(f,'ficha',b.fichaId);const kept=(await f.call('ficha_get',{profileId:f.profileId,fichaId:a.fichaId})).answers.find((v:any)=>v.id===answerId);assert.equal(kept.time.expression,time.expression);assert.equal(kept.time.frequency,'domingos');assert.equal(kept.time.milestoneId,undefined);assert.equal(kept.time.milestoneKind,undefined);
 }finally{await f.close();}
});

test('candidatos de autoria não carregam corpo na lista, só após abrir e nunca pelo MCP',async()=>{
 const f=await experienceFixture(0);try{
  const request=async(title:string)=>(await f.call('preparation_request',{operationId:uuid(),profileId:f.profileId,title,objective:{purpose:'personal_integration',goal:'Comparar contextos fictícios'}})).result.preparationId;
  const preparationId=await request('Curso fictício A'),other=await request('Curso fictício B');const itemId=uuid();await f.op('memory_save',{itemId,expectedRevision:0,questionKey:'QFP-01',kind:'repertoire',state:'answered',value:'CORPO_FICTICIO_SO_APOS_ABRIR'});
  const listed=await f.call('preparation_candidates',{preparationId});assert.equal(listed.items.length,1);assert.ok(!JSON.stringify(listed).includes('CORPO_FICTICIO_SO_APOS_ABRIR'));assert.equal(listed.items[0].value,undefined);
  const opened=await f.call('preparation_candidates',{preparationId,candidateId:itemId});assert.equal(opened.item.value,'CORPO_FICTICIO_SO_APOS_ABRIR');assert.equal((await f.call('preparation_candidates',{preparationId,search:'SO_APOS_ABRIR'})).total,1);
  const chosen=uuid();await f.ctx.admin.query(`insert into um.memory_items(id,profile_id,question_key,kind,semantic_state,value,provenance,private_only) values($1,$2,$3,'repertoire','answered',$4,$5,false)`,[chosen,f.profileId,`excerpt:${chosen}`,JSON.stringify('Versão fictícia de outro curso'),JSON.stringify({purpose:'chosen_excerpt',preparationId:other})]);
  assert.ok(!(await f.call('preparation_candidates',{preparationId})).items.some((i:any)=>i.id===chosen));await assert.rejects(f.call('preparation_candidates',{preparationId,candidateId:chosen}),{code:'NOT_FOUND'});
  await assert.rejects(execute('preparation_candidates',{preparationId},f.account.identity,'mcp'),{code:'FORBIDDEN'});const stranger=await f.ctx.account();await assert.rejects(execute('preparation_candidates',{preparationId},stranger,'app'));
  const preview=await f.call('preparation_preview',{preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:opened.item.revision}]});await f.call('preparation_authorize',{operationId:uuid(),preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:opened.item.revision}],previewHash:preview.previewHash,recipient:'chatgpt',understandsDisclosure:true});const delivered:any=await execute('preparation_context',{preparationId},f.account.identity,'mcp');assert.deepEqual(delivered.items,preview.items);
 }finally{await f.close();}
});
