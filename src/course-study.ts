import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {transaction,operation} from './db.ts';
import {ensure} from './errors.ts';
import {coursePackage,courseRow} from './courses.ts';
import {editionRow} from './course-editions.ts';
import {applyRetrieval,retrievalVariants,studyActivity} from './course-retrieval.ts';
import {gradeActivity,applyActivityAnswer} from './activity-answer.ts';
const answer={optionId:z.string().min(1).max(500).optional(),optionIds:z.array(z.string().min(1).max(500)).min(1).max(8).optional()};
const event=z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('visited'),screenId:id}),
 z.strictObject({kind:z.literal('bookmark'),screenId:id,selected:z.boolean()}),
 z.strictObject({kind:z.literal('position'),screenId:id}),
 z.strictObject({kind:z.literal('attempt'),screenId:id,activityId:id,...answer,review:z.boolean(),support:z.enum(['independent','feedback_exposed','explanation_available']).optional()}),
 z.strictObject({kind:z.literal('retrieval'),screenId:id,variantId:id,action:z.enum(['answer','help','continue']),...answer}),
]);
export const courseStudySchemas={
 course_study_get:z.strictObject({courseId:id,editionId:id.optional()}),
 course_study_event:z.strictObject({operationId:id,courseId:id,publicationRevision:revision,event}),
 course_attempts:z.strictObject({courseId:id,editionId:id.optional(),offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(100).default(30)}),
};
export const courseStudyReadTasks=new Set(['course_study_get','course_attempts']);
export async function courseStudyTask(identity:Identity,task:keyof typeof courseStudySchemas,input:unknown){
 const a=courseStudySchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  const c=await courseRow(db,a.courseId);
  ensure((await db.query('select um.course_evidence_access($1) as allowed',[c.id])).rows[0].allowed,'FORBIDDEN','O estudante ainda não autorizou o uso dos registros deste estudo nesta preparação.',403);
  if(task==='course_study_event')ensure((await db.query('select um.course_student($1) as allowed',[c.id])).rows[0].allowed,'FORBIDDEN','Somente o estudante registra atividades no Um.',403);
  if(task==='course_attempts')return {items:(await db.query('select id,edition_id,publication_revision,screen_id,knowledge_id,activity_id,activity_revision,option_ids,support,correct,review,created_at from um.course_attempts where course_id=$1 and ($4::uuid is null or edition_id=$4) order by created_at,id limit $2 offset $3',[c.id,a.limit,a.offset,a.editionId??null])).rows,offset:a.offset,limit:a.limit};
  if(task==='course_study_get'){const edition=await editionRow(db,c.id,a.editionId),p=(await db.query('select revision,data from um.course_edition_progress where edition_id=$1',[edition.id])).rows[0];return {profileId:c.profile_id,courseId:c.id,editionId:edition.id,revision:p?.revision??0,data:p?.data??{}};}
  const pkg=await coursePackage(db,c.id,a.publicationRevision),screen=pkg.screens.find(s=>s.id===a.event.screenId);ensure(screen,'NOT_FOUND','Tela indisponível nesta revisão.',404);
  const receipt=await operation(db,identity,a.operationId,task,a,async()=>{
   await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`study:${pkg.editionId}`]);
   const row=(await db.query('select data from um.course_edition_progress where edition_id=$1 for update',[pkg.editionId])).rows[0];
   const data={visited:{},bookmarks:{},positions:{},review:{},responses:{},...(row?.data??{})} as any;
   applyRetrieval(data,pkg,a.event);
   if(a.event.kind==='visited')data.visited[`${screen.id}:${pkg.screenHashes[screen.id]}`]=true;
   if(a.event.kind==='bookmark')data.bookmarks[screen.id]=a.event.selected?{revision:pkg.revision,title:screen.title,topicId:screen.topicId}:null;
   if(a.event.kind==='position')data.positions[screen.topicId]={screenId:screen.id,revision:pkg.revision};
   if(a.event.kind==='attempt'||a.event.kind==='retrieval'&&a.event.action==='answer'){
    const q=a.event.kind==='retrieval'?retrievalVariants(pkg).find(v=>v.id===a.event.variantId):studyActivity(pkg,a.event);ensure(q&&(a.event.kind==='retrieval'||q.id===a.event.activityId),'SCOPE','Atividade indisponível.');
    const graded=applyActivityAnswer(data,pkg,q,a.event),{correct,support}=graded;
    await db.query('insert into um.course_attempts(id,course_id,profile_id,publication_revision,screen_id,knowledge_id,activity_id,activity_revision,option_id,correct,review,snapshot,edition_id,option_ids,support) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)',[a.operationId,c.id,c.profile_id,pkg.revision,screen.id,q.knowledgeId,q.id,q.revision,a.event.optionId??null,correct,a.event.kind==='retrieval'||a.event.review,JSON.stringify(q),pkg.editionId,JSON.stringify(graded.optionIds),support]);

   }
   await db.query('insert into um.course_edition_progress(edition_id,course_id,profile_id,data) values($1,$2,$3,$4) on conflict(edition_id) do update set data=excluded.data,revision=um.course_edition_progress.revision+1',[pkg.editionId,c.id,c.profile_id,JSON.stringify(data)]);
   return {courseId:c.id,profileId:c.profile_id,editionId:pkg.editionId,event:a.event.kind,screenId:screen.id};
  });
  if(a.event.kind==='attempt'){const q=studyActivity(pkg,a.event)!;return {...receipt,feedback:gradeActivity(q,a.event)};}
  if(a.event.kind==='retrieval'&&a.event.action!=='continue'){const q=retrievalVariants(pkg).find(v=>v.id===a.event.variantId)!;return {...receipt,feedback:{...(a.event.action==='answer'?gradeActivity(q,a.event):{options:q.options,correctOptionId:q.correctOptionId,correctOptionIds:q.correctOptionIds}),condition:a.event.action}};}
  return receipt;
 });
}
