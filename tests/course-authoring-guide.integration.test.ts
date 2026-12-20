import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {authoringGuideVersion} from '../src/course-authoring-guide.ts';
import {coursePromptTemplateRevision} from '../src/course-prompts.ts';
import {promptHash,defaultCoursePrompts} from '../src/course-prompts.ts';
import {consolidationPromptMarker,approvedEntriesPromptMarker} from '../src/course-prompt-responsibilities.ts';
const ctx=await localContext();after(ctx.close);
test('responsabilidades novas alcançam override e snapshot exato sem reescrever a publicação anterior',async()=>{
 const f=await courseFixture(await ctx.account());await f.publish();
 const old=(await f.call('course_draft_get',{draftId:f.draftId})).draft.prompts;
 await f.call('course_prompt_save',{operationId:uuid(),kind:'pedagogical',expectedRevision:0,text:defaultCoursePrompts.pedagogical.split(consolidationPromptMarker)[0]+'\nPreferência editorial sintética: explicar cada referente.'});
 const current=(await f.call('course_prompt_get',{})).current;assert.equal(current.pedagogical.revision,1);assert.ok(current.pedagogical.text.includes(consolidationPromptMarker));assert.ok(current.pedagogical.text.includes('Preferência editorial sintética'));assert.equal(current.pedagogical.hash,promptHash(current.pedagogical.text));
 const id=(await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,useCurrentPrompts:true,nextStep:'Conferir o snapshot atualizado.'})).result.draftId;
 const actual=(await f.call('course_draft_get',{draftId:id})).draft.prompts;assert.equal(actual.pedagogical.hash,current.pedagogical.hash);assert.equal(actual.editorial.hash,current.editorial.hash);
 const context=await f.call('course_context_get',{courseId:f.courseId,publicationRevision:1});assert.equal(context.prompts.pedagogical.hash,old.pedagogical.hash);assert.notEqual(context.prompts.pedagogical.hash,actual.pedagogical.hash);
});

test('perfil oferece referências opcionais sem criar respostas ou recusa; a omissão pode ser enviada de verdade',async()=>{
 const f=await courseFixture(await ctx.account());
 const context=await f.call('profile_context',{profileId:f.profileId});
 assert.equal(context.preparationGuide.version,authoringGuideVersion);
 assert.equal(context.preparationGuide.personalReferences.optional,true);
 assert.match(context.preparationGuide.concreteRepertoire.kinds,/rascunho nunca é aprovado/);
 assert.equal(context.submissions.length,0);
 const questionnaireId=uuid();
 await f.call('questionnaire_save',{operationId:uuid(),questionnaireId,profileId:f.profileId,courseId:null,expectedRevision:0,questions:[{id:'references',type:'text',prompt:context.preparationGuide.personalReferences.question,required:false}],purposeByQuestion:{references:'Obter contexto autorizado para exemplos; pular é permitido.'},planningReference:'Convite opcional sintético; nenhuma resposta inferida.',maxQuestions:1});
 await f.call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
 assert.equal((await f.call('profile_context',{profileId:f.profileId})).submissions.length,0);
 const form=await f.call('questionnaire_get',{questionnaireId});
 assert.equal(form.definition.questions[0].required,false);
 // Consolidation: the holder responds in Um; omission stays an empty response.
 await f.call('questionnaire_submit',{operationId:uuid(),questionnaireId,formRevision:1,answers:{},origin:'account_app'});
 const saved=(await f.call('profile_context',{profileId:f.profileId})).submissions;
 assert.equal(saved.length,1);assert.deepEqual(saved[0].answers,{});
});

test('orientação de revisão acompanha todas as páginas e retomadas sem substituir conteúdo ou recibos',async()=>{
 const f=await courseFixture(await ctx.account());
 const prompts=await f.call('course_prompt_get',{});
 assert.equal(prompts.current.pedagogical.templateRevision,coursePromptTemplateRevision);
 assert.ok(prompts.current.pedagogical.text.includes(approvedEntriesPromptMarker));
 assert.ok(prompts.current.editorial.text.includes(approvedEntriesPromptMarker));
 assert.equal(prompts.preparationGuide.version,authoringGuideVersion);
 await f.call('course_production_complete',{operationId:uuid(),draftId:f.draftId,expectedRevision:2});
 const args={operationId:uuid(),draftId:f.draftId,expectedRevision:2,offset:0,limit:1};
 const first=await f.call('course_review_read',args),replayed=await f.call('course_review_read',args);
 assert.deepEqual(replayed,first);
 assert.equal(first.items.length,1);assert.equal(first.reviewGuide.version,authoringGuideVersion);
 assert.ok(first.reviewGuide.screenAssessment.some((question:string)=>question.includes('Cada parágrafo')));
 assert.ok(first.reviewGuide.screenAssessment.some((question:string)=>question.includes('conhecer, decidir ou fazer')));
 assert.ok(first.reviewGuide.screenAssessment.some((question:string)=>question.includes('revisão aprovada')));
 await assert.rejects(f.call('course_inspect',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,report:f.report}),/Releia/);
 const last=await f.call('course_review_read',{...args,operationId:uuid(),offset:1});
 assert.equal(last.items.length,1);assert.deepEqual(last.reviewGuide,first.reviewGuide);
 const resumed=await f.call('course_draft_get',{draftId:f.draftId});assert.deepEqual(resumed.reviewGuide,first.reviewGuide);
 assert.equal(resumed.draft.prompts.pedagogical.templateRevision,coursePromptTemplateRevision);
});
