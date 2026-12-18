import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {repertoireType,questionFor} from '../src/repertoire-question-bank.ts';
const ctx=await localContext();after(ctx.close);
async function fixture(){
 const owner=await ctx.account(),call=(task:any,args:any={})=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{self:true,operationId:uuid(),fields:{name:'Perfil fictício da ficha'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const op=async(task:string,args:any)=>call(task,{profileId,operationId:uuid(),expectedEpoch:await epoch(),...args});
 const create=async(typeId='comida',label='Pão de milho do ensaio')=>{
  const t=repertoireType(typeId),fichaId=uuid(),answerId=uuid();
  await op('ficha_answer_save',{fichaId,typeId,answerId,expectedRevision:0,questionId:t.initial.id,questionVersion:1,value:label,newSubject:{id:fichaId,label,kind:t.kind,collectionId:t.collectionId}});
  return {fichaId,typeId};
 };
 return {owner,call,profileId,epoch,op,create};
}
test('piloto: três ocasiões, pergunta própria, edição isolada, repetição, retirada e restauração',async()=>{
 const f=await fixture(),s=await f.create(),ids=[uuid(),uuid(),uuid()],answers=[uuid(),uuid(),uuid()],refs=[uuid(),uuid(),uuid()];
 const values=['Uma pessoa fictícia preparava.','Eu fiz para uma amiga fictícia.','Comi no café inventado.'],roles=['preparou','destinatário','local'],times=['Na infância','Mais tarde',''];
 for(let i=0;i<3;i++)await f.op('ficha_answer_save',{...s,answerId:answers[i],expectedRevision:0,questionId:'occasion.what',questionVersion:1,value:values[i],occasion:{id:ids[i],time:{expression:times[i]}},occasionId:ids[i],references:[{id:refs[i],label:'Referência fictícia '+i,kind:i===2?'lugar':'pessoa',collectionId:i===2?'lugares.lugar':'pessoas.pessoa'}],links:{upsert:[{id:uuid(),referenceId:refs[i],role:roles[i]}]}});
 const first=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});assert.equal(first.answers.length,4);assert.equal(first.occasions.length,3);
 const projected=(x:any)=>x.answers.filter((a:any)=>a.occasionId).map((a:any)=>({id:a.id,ficha:s.fichaId,value:a.value,roles:a.links.map((l:any)=>l.role),time:x.occasions.find((o:any)=>o.id===a.occasionId).time.expression}));
 assert.deepEqual(projected(first).map((a:any)=>a.roles),roles.map(x=>[x]));
 const req={...s,profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),answerId:answers[1],expectedRevision:1,questionId:'occasion.what',questionVersion:1,value:'Texto corrigido só da segunda ocasião.',occasionId:ids[1]};
 const receipt=await f.call('ficha_answer_save',req);assert.deepEqual(await f.call('ficha_answer_save',req),receipt);
 const corrected=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});for(const i of [0,2])assert.deepEqual(projected(corrected)[i],projected(first)[i]);assert.equal(corrected.answers.find((a:any)=>a.id===answers[1]).original,values[1]);
 const questionId=uuid();await f.op('ficha_question_save',{...s,questionId,expectedRevision:0,prompt:'Qual era a cor do cenário?',scope:'ficha'});
 const repetitions=[uuid(),uuid()];for(let i=0;i<2;i++)await f.op('ficha_answer_save',{...s,answerId:repetitions[i],expectedRevision:0,questionId,questionVersion:1,value:i?'Verde':'Azul',occasionId:ids[i]});
 const repeated=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});const same=repeated.answers.filter((a:any)=>a.questionId===questionId);assert.deepEqual(same.map((a:any)=>a.value),['Azul','Verde']);assert.notEqual(same[0].id,same[1].id);assert.notEqual(same[0].occasionId,same[1].occasionId);
 await f.op('ficha_question_save',{...s,questionId,expectedRevision:1,prompt:'Que cor você recorda?',scope:'ficha'});
 assert.equal((await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId})).answers.find((a:any)=>a.id===repetitions[0]).prompt,'Qual era a cor do cenário?');
 const before=await f.call('ficha_impact',{profileId:f.profileId,kind:'answer',recordId:repetitions[1]});await f.op('ficha_remove',{kind:'answer',recordId:repetitions[1],expectedRevision:before.revision,impactHash:before.impactHash,confirmed:true});
 const impact=await f.call('ficha_impact',{profileId:f.profileId,kind:'occasion',recordId:ids[1]});await f.op('ficha_remove',{kind:'occasion',recordId:ids[1],expectedRevision:impact.revision,impactHash:impact.impactHash,confirmed:true});
 const removed=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});assert.equal(removed.occasions.length,2);for(const i of [0,2])assert.deepEqual(projected(removed).find((a:any)=>a.id===answers[i]),projected(first)[i]);
 const undo=await f.call('ficha_impact',{profileId:f.profileId,kind:'occasion',recordId:ids[1]});await f.op('ficha_remove',{kind:'occasion',recordId:ids[1],expectedRevision:undo.revision,impactHash:undo.impactHash,confirmed:true,restore:true});
 const restored=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});assert.ok(restored.answers.some((a:any)=>a.id===answers[1]));assert.ok(!restored.answers.some((a:any)=>a.id===repetitions[1]),'restaurar ocasião não revive resposta retirada antes');
 const collection=await f.call('repertoire_collection_list',{profileId:f.profileId,search:'segunda ocasião'});assert.equal(collection.total,1);assert.equal(collection.items[0].id,s.fichaId);
 const inverse=await f.call('ficha_get',{profileId:f.profileId,fichaId:refs[0]});assert.equal(inverse.incoming[0].answerId,answers[0]);
 const persisted=await ctx.admin.query('select id,value,occasion_id from um.repertoire_answers where profile_id=$1 and question_id=$2 order by created_at,id',[f.profileId,questionId]);assert.equal(persisted.rows.length,2);assert.deepEqual(persisted.rows.map(a=>a.value),['Azul','Verde']);
});
test('atomicidade, homônimos, papéis independentes e negativas de perfil/MCP',async()=>{
 const f=await fixture(),s=await f.create(),r=uuid(),answerId=uuid(),other=await ctx.account();
 await assert.rejects(f.op('ficha_answer_save',{...s,answerId,expectedRevision:0,questionId:'occasion.what',questionVersion:1,value:'Falha controlada.',references:[{id:r,label:'Sol',kind:'pessoa',collectionId:'pessoas.pessoa'}],links:{upsert:[{id:uuid(),referenceId:uuid(),role:'participou'}]}}));
 assert.equal((await ctx.admin.query('select id from um.guided_references where id=$1',[r])).rowCount,0);assert.equal((await ctx.admin.query('select id from um.repertoire_answers where id=$1',[answerId])).rowCount,0);
 const r2=uuid(),links=[uuid(),uuid()];await f.op('ficha_answer_save',{...s,answerId,expectedRevision:0,questionId:'occasion.what',questionVersion:1,value:'Cena sintética.',references:[r,r2].map(id=>({id,label:'Sol',kind:'pessoa',collectionId:'pessoas.pessoa'})),links:{upsert:[{id:links[0],referenceId:r,role:'aprendiz'},{id:links[1],referenceId:r,role:'instrutor'}]}});
 const first=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});assert.equal(first.answers.find((a:any)=>a.id===answerId).links.length,2);
 await f.op('ficha_answer_save',{...s,answerId,expectedRevision:1,questionId:'occasion.what',questionVersion:1,value:'Cena sintética.',links:{remove:[{id:links[0],expectedRevision:1}]}});
 const final=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});assert.equal(final.answers.find((a:any)=>a.id===answerId).links[0].role,'instrutor');assert.equal((await f.call('story_reference_list',{profileId:f.profileId,search:'Sol'})).total,2);
 await assert.rejects(execute('ficha_get',{profileId:f.profileId,fichaId:s.fichaId},other,'app'),{code:'FORBIDDEN'});await assert.rejects(execute('ficha_get',{profileId:f.profileId,fichaId:s.fichaId},f.owner,'mcp'),{code:'FORBIDDEN'});
});
test('tempo literal, incerteza e recusa de precedência circular',async()=>{
 const f=await fixture(),s=await f.create('fase','Na casa da serra'),a=uuid(),b=uuid();
 await f.op('ficha_occasion_save',{...s,occasion:{id:a,kind:'phase',time:{expression:'Dos cinco aos oito anos, talvez',kind:'age',ageStart:5,ageEnd:8,approximate:true}}});
 await f.op('ficha_occasion_save',{...s,occasion:{id:b,time:{expression:'Depois da mudança, durante uns meses',kind:'relative',milestoneId:a,relation:'after',duration:'uns meses'}}});
 await assert.rejects(f.op('ficha_occasion_save',{...s,occasion:{id:a,expectedRevision:1,time:{expression:'Depois',relation:'after',milestoneId:b}}}),{code:'CYCLE'});
 const row=await f.call('ficha_get',{profileId:f.profileId,fichaId:s.fichaId});assert.equal(row.occasions[0].time.expression,'Dos cinco aos oito anos, talvez');assert.equal(row.occasions[0].time.start,undefined);
});
test('recorte combina duas fontes, não expõe pergunta privada e invalida somente origens pertinentes',async()=>{
 const f=await fixture(),s=await f.create(),ids=[uuid(),uuid()];for(let i=0;i<2;i++)await f.op('ficha_answer_save',{...s,answerId:ids[i],expectedRevision:0,questionId:'occasion.what',questionVersion:1,value:'MARCADOR_PRIVADO_'+i});
 const preparationId=(await f.call('preparation_request',{profileId:f.profileId,operationId:uuid(),title:'Curso fictício sobre relações',objective:{purpose:'personal_integration',goal:'Distinguir pessoa de papel.'}})).result.preparationId;
 const itemId=uuid();await f.op('ficha_excerpt_save',{preparationId,itemId,expectedRevision:0,text:'RECORTE_PERMITIDO_711: fui aprendiz e depois ensinei.',sources:ids.map(id=>({kind:'answer',id,revision:1}))});
 const selection={preparationId,expectedRevision:1,authorAllowed:true,items:[{itemId,revision:1}]},preview=await f.call('preparation_preview',selection);
 await f.call('preparation_authorize',{...selection,operationId:uuid(),previewHash:preview.previewHash,recipient:'chatgpt',understandsDisclosure:true});
 const author=()=>execute('preparation_context',{preparationId},f.owner,'mcp') as Promise<any>;
 assert.deepEqual((await author()).items,preview.items);assert.ok(!JSON.stringify(await author()).includes('MARCADOR_PRIVADO'));
 await f.create('lugar','Lugar sem relação com o recorte');assert.deepEqual((await author()).items,preview.items);
 await f.op('ficha_answer_save',{...s,answerId:ids[1],expectedRevision:1,questionId:'occasion.what',questionVersion:1,value:'Segunda fonte corrigida.'});assert.deepEqual((await author()).items,[]);
 await assert.rejects(f.op('ficha_excerpt_save',{preparationId,itemId:uuid(),expectedRevision:0,text:'Versão desatualizada',sources:ids.map(id=>({kind:'answer',id,revision:1}))}),{code:'CONFLICT'});
});

test('resposta anterior ganha contexto sem perder identidade, original ou compatibilidade',async()=>{
 const f=await fixture(),referenceId=uuid();await f.op('story_reference_save',{reference:{id:referenceId,label:'Nome fictício original',kind:'pessoa',collectionId:'pessoas.pessoa'}});
 const before=await f.call('ficha_get',{profileId:f.profileId,fichaId:referenceId});const original=before.answers[0],target=uuid(),linkId=uuid();assert.equal(original.legacy.kind,'memory');
 await f.op('ficha_answer_save',{fichaId:referenceId,answerId:original.id,questionId:original.questionId,questionVersion:original.questionVersion,expectedRevision:original.revision,value:'Nome fictício corrigido',legacy:original.legacy,references:[{id:target,label:'Lugar inventado',kind:'lugar',collectionId:'lugares.lugar'}],links:{upsert:[{id:linkId,referenceId:target,role:'morava',time:{expression:'Na infância'}}]}});
 const first=await f.call('ficha_get',{profileId:f.profileId,fichaId:referenceId});assert.equal(first.answers.length,1);assert.equal(first.answers[0].id,original.id);assert.equal(first.answers[0].original,'Nome fictício original');assert.equal(first.answers[0].links[0].time.expression,'Na infância');
 const a=first.answers[0];await f.op('ficha_answer_save',{fichaId:referenceId,answerId:a.id,questionId:a.questionId,questionVersion:a.questionVersion,expectedRevision:a.revision,value:'Nome final fictício',links:{remove:[{id:linkId,expectedRevision:1}]}});
 const final=await f.call('ficha_get',{profileId:f.profileId,fichaId:referenceId});assert.equal(final.answers.length,1);assert.equal(final.answers[0].original,'Nome fictício original');assert.equal(final.answers[0].links.length,0);assert.ok(final.answers[0].history.length>=1);
 assert.equal((await f.call('story_reference_list',{profileId:f.profileId,referenceId})).items[0].label,'Nome final fictício');
});

test('história anterior conserva texto e período dos vínculos em edições por ambos os contratos',async()=>{
 const f=await fixture(),storyId=uuid(),referenceId=uuid(),linkId=uuid();await f.op('story_save',{storyId,expectedRevision:0,body:'Cena fictícia no pátio.',links:[]});
 await f.op('ficha_answer_save',{fichaId:storyId,origin:'story',answerId:storyId,expectedRevision:1,questionId:'occasion.what',questionVersion:1,value:'Cena fictícia no pátio.',legacy:{kind:'story',id:storyId},references:[{id:referenceId,label:'pátio',kind:'lugar',collectionId:'lugares.lugar'}],links:{upsert:[{id:linkId,referenceId,role:'local',direction:'to',time:{expression:'Antes da mudança'},anchor:{start:17,end:22,quote:'pátio',state:'linked'}}]}});
 const story=await f.call('story_get',{profileId:f.profileId,storyId});await f.op('story_save',{storyId,expectedRevision:story.story.revision,body:'Outra cena fictícia no pátio.',links:story.links.map((l:any)=>({id:l.id,referenceId:l.reference_id,role:l.role,expression:l.expression,anchor:l.anchor,state:l.state}))});
 const final=await f.call('ficha_get',{profileId:f.profileId,fichaId:storyId,origin:'story'});assert.equal(final.answers[0].original,'Cena fictícia no pátio.');assert.equal(final.answers[0].links[0].time.expression,'Antes da mudança');assert.equal(final.answers[0].links[0].direction,'to');
 const inverse=await f.call('ficha_get',{profileId:f.profileId,fichaId:referenceId});assert.equal(inverse.incoming[0].fichaId,storyId);
});

test('títulos antigos são privados, recuperáveis e não reescrevem o corpo',async()=>{
 const f=await fixture(),storyId=uuid();await f.op('story_save',{storyId,expectedRevision:0,body:'Corpo fictício reservado',links:[]});
 const before=await f.call('ficha_get',{profileId:f.profileId,fichaId:storyId,origin:'story'});
 const args={profileId:f.profileId,fichaId:storyId,origin:'story',operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:before.sourceRevision,title:'Pista neutra'};
 const saved=await f.call('ficha_title_save',args);assert.deepEqual(await f.call('ficha_title_save',args),saved);
 const after=await f.call('ficha_get',{profileId:f.profileId,fichaId:storyId,origin:'story'});assert.equal(after.label,'Pista neutra');assert.equal(after.answers[0].value,before.answers[0].value);assert.equal(after.answers[0].original,before.answers[0].original);assert.ok(after.answers[0].history.length);
 assert.equal((await f.call('repertoire_collection_list',{profileId:f.profileId,search:'Pista neutra'})).total,1);
 const collection=await f.call('repertoire_collection_list',{profileId:f.profileId});assert.ok(!JSON.stringify(collection).includes('Corpo fictício reservado'));
 await assert.rejects(execute('ficha_title_save',{...args,operationId:uuid()},f.owner,'mcp'),{code:'FORBIDDEN'});
 await assert.rejects(f.op('ficha_title_save',{fichaId:storyId,origin:'story',expectedRevision:before.sourceRevision,title:'Conflito'}),{code:'CONFLICT'});
 const memId=uuid();await ctx.admin.query("insert into um.memory_items(id,profile_id,question_key,kind,semantic_state,value,provenance,private_only) values($1,$2,'synthetic-title','repertoire','answered',$3,$4,true)",[memId,f.profileId,JSON.stringify('selected'),JSON.stringify({origin:'holder_app',fieldId:'literal.detail'})]);
 const mem=await f.call('ficha_get',{profileId:f.profileId,fichaId:memId,origin:'memory'});await f.op('ficha_title_save',{fichaId:memId,origin:'memory',expectedRevision:mem.sourceRevision,title:'Lembrete neutro'});
 const final=await f.call('ficha_get',{profileId:f.profileId,fichaId:memId,origin:'memory'});assert.equal(final.label,'Lembrete neutro');assert.equal(final.answers[0].value,'selected');assert.equal(final.answers[0].provenance.fieldId,'literal.detail');assert.ok(final.answers[0].history.some((h:any)=>h.snapshot.value==='selected'&&!h.snapshot.provenance?.collectionTitle));
});
