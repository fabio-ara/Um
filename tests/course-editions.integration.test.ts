import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {transaction} from '../src/db.ts';
const ctx=await localContext();after(ctx.close);

test('a primeira edição também respeita título e recorte explícitos, sem anunciar disciplina completa',async()=>{
 const f=await courseFixture(await ctx.account());
 await f.call('course_abandon',{operationId:uuid(),draftId:f.draftId,expectedRevision:2});
 await assert.rejects(f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:0,editionScope:'focused',nextStep:'Preparar um assunto delimitado.'}),(e:any)=>e.code==='SCOPE');
 const scope='Somente seleção e filtragem de registros; não cobre toda a disciplina.',title='Seleção de registros';
 const d=(await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:0,editionTitle:title,editionScope:'focused',scopeDescription:scope,nextStep:'Produzir o recorte anunciado.'})).result.draftId;
 await f.call('course_draft_save',{operationId:uuid(),draftId:d,expectedRevision:1,plan:f.plan,screens:f.screens,nextStep:'Reler todas as telas do assunto.'});await f.publish(2,d);
 const current=(await f.call('course_get',{courseId:f.courseId})).package;
 assert.equal(current.editionOrdinal,1);assert.equal(current.editionTitle,title);assert.equal(current.editionScope,'focused');
 const edition=(await f.call('course_list',{profileId:f.profileId})).items[0].editions[0];assert.equal(edition.scope_description,scope);
});

test('F26–F30: edições independentes, leitura histórica e correção editorial preservada',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner);await f.publish();
 const first=(await f.call('course_get',{courseId:f.courseId})).package;
 await f.call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'visited',screenId:f.screenId}});
 const start=await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,changeKind:'new_edition',editionTitle:'Outra explicação',nextStep:'Reelaborar com outra relação concreta.'});
 const editionId=start.result.editionId;assert.notEqual(editionId,first.editionId);
 // The old course stays available while the next edition is still being prepared.
 assert.equal((await f.call('course_get',{courseId:f.courseId})).package.revision,1);
 assert.equal((await f.call('course_get',{courseId:f.courseId,editionId})).package,null);
 assert.deepEqual((await f.call('course_study_get',{courseId:f.courseId,editionId})).data,{});
 await f.publish(1,start.result.draftId);
 const next=(await f.call('course_get',{courseId:f.courseId,editionId})).package;
 assert.equal(next.revision,2);assert.equal(next.editionOrdinal,2);
 assert.equal((await f.call('course_get',{courseId:f.courseId,publicationRevision:1})).package.revision,1);
 assert.equal(Object.keys((await f.call('course_study_get',{courseId:f.courseId,editionId:first.editionId})).data.visited).length,1);
 assert.deepEqual((await f.call('course_study_get',{courseId:f.courseId,editionId})).data,{});
 await assert.rejects(f.call('course_get',{courseId:f.courseId,publicationRevision:1,editionId}),/não pertence/);
 // A delayed event explicitly belongs to the old publication, not the active edition.
 await f.call('course_study_event',{operationId:uuid(),courseId:f.courseId,publicationRevision:1,event:{kind:'visited',screenId:f.recallId}});
 assert.deepEqual((await f.call('course_study_get',{courseId:f.courseId,editionId})).data,{});
 assert.equal(Object.keys((await f.call('course_study_get',{courseId:f.courseId,editionId:first.editionId})).data.visited).length,2);
 const editorial=(await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,editionId:first.editionId,expectedPublishedRevision:2,changeKind:'editorial',changeReason:'Ajustar a pontuação sem alterar conceitos, atividades, relações ou sequência.',nextStep:'Conferir a correção editorial.'})).result.draftId;
 await f.call('course_draft_save',{operationId:uuid(),draftId:editorial,expectedRevision:1,screens:[{...f.screens[0],blocks:f.screens[0].blocks.map(b=>b.type==='text'?{...b,text:b.text.replace('Para consultar apenas','Para consultar somente')}:b)}],nextStep:'Reler a versão exata corrigida.'});
 await f.publish(2,editorial);
 const corrected=(await f.call('course_get',{courseId:f.courseId,editionId:first.editionId})).package;
 assert.equal(corrected.revision,3);assert.equal(corrected.editionOrdinal,1);
 assert.equal(corrected.screenHashes[f.screenId],first.screenHashes[f.screenId]);
 assert.equal((await f.call('course_get',{courseId:f.courseId})).package.editionId,editionId,'correção da antiga não substitui a edição pessoal mais recente');
 const list=await f.call('course_list',{profileId:f.profileId});assert.equal(list.items[0].editions.length,2);
 const other=await ctx.account();await assert.rejects(f.call('course_get',{courseId:f.courseId,editionId},other));
 await transaction(other,async db=>assert.equal((await db.query('select * from um.course_edition_progress where edition_id=$1',[first.editionId])).rowCount,0));
});

test('F28–F29: declarar editorial não autoriza trocar gabarito nem atravessar a releitura',async()=>{
 const f=await courseFixture(await ctx.account());await f.publish();
 const d=(await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,changeKind:'editorial',changeReason:'Correção editorial declarada para testar um desvio de escopo bloqueado.',nextStep:'Testar rejeição de alteração conceitual.'})).result.draftId;
 const changed={...f.screens[1],activity:{...f.screens[1].activity!,correctOptionId:'select'}};
 await f.call('course_draft_save',{operationId:uuid(),draftId:d,expectedRevision:1,screens:[changed],nextStep:'Rever a atividade.'});
 await assert.rejects(f.call('course_publish',{operationId:uuid(),draftId:d,expectedRevision:2}),/Conclua/);
 await assert.rejects(f.publish(2,d),(e:any)=>e.code==='EDITORIAL_SCOPE');
 assert.equal((await f.call('course_get',{courseId:f.courseId})).package.revision,1);
 assert.equal((await f.call('course_get',{courseId:f.courseId})).package.screens.find((s:any)=>s.id===f.recallId).activity.correctOptionId,'where');
});
