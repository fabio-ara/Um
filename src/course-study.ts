import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {transaction,operation} from './db.ts';
import {ensure} from './errors.ts';
import {coursePackage,courseRow} from './courses.ts';
const event=z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('visited'),screenId:id}),
 z.strictObject({kind:z.literal('bookmark'),screenId:id,selected:z.boolean()}),
 z.strictObject({kind:z.literal('position'),screenId:id}),
 z.strictObject({kind:z.literal('attempt'),screenId:id,activityId:id,optionId:z.string().min(1).max(500),review:z.boolean()}),
]);
export const courseStudySchemas={
 course_study_get:z.strictObject({courseId:id}),
 course_study_event:z.strictObject({operationId:id,courseId:id,publicationRevision:revision,event}),
 course_attempts:z.strictObject({courseId:id,offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(100).default(30)}),
};
export const courseStudyReadTasks=new Set(['course_study_get','course_attempts']);
export async function courseStudyTask(identity:Identity,task:keyof typeof courseStudySchemas,input:unknown){
 const a=courseStudySchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  const c=await courseRow(db,a.courseId);
  if(task==='course_attempts')return {items:(await db.query('select id,screen_id,knowledge_id,activity_id,correct,review,created_at from um.course_attempts where course_id=$1 order by created_at,id limit $2 offset $3',[c.id,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit};
  if(task==='course_study_get'){const p=(await db.query('select revision,data from um.course_progress where course_id=$1',[c.id])).rows[0];return {profileId:c.profile_id,courseId:c.id,revision:p?.revision??0,data:p?.data??{}};}
  const pkg=await coursePackage(db,c.id,a.publicationRevision),screen=pkg.screens.find(s=>s.id===a.event.screenId);ensure(screen,'NOT_FOUND','Tela indisponível nesta revisão.',404);
  const receipt=await operation(db,identity,a.operationId,task,a,async()=>{
   await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`study:${c.id}`]);
   const row=(await db.query('select data from um.course_progress where course_id=$1 for update',[c.id])).rows[0];
   const data={visited:{},bookmarks:{},positions:{},review:{},responses:{},...(row?.data??{})} as any;
   if(a.event.kind==='visited')data.visited[`${screen.id}:${pkg.screenHashes[screen.id]}`]=true;
   if(a.event.kind==='bookmark')data.bookmarks[screen.id]=a.event.selected?{revision:pkg.revision,title:screen.title,topicId:screen.topicId}:null;
   if(a.event.kind==='position')data.positions[screen.topicId]={screenId:screen.id,revision:pkg.revision};
   if(a.event.kind==='attempt'){
    const q=a.event.review?(screen.reviewActivity??screen.activity):screen.activity;ensure(q&&q.id===a.event.activityId,'SCOPE','Atividade indisponível.');ensure(q.options.some(o=>o.id===a.event.optionId),'OPTION','Alternativa inexistente.');
    const correct=a.event.optionId===q.correctOptionId;
    data.responses[`${screen.id}:${pkg.screenHashes[screen.id]}:${q.id}`]={optionId:a.event.optionId,correct};
    await db.query('insert into um.course_attempts(id,course_id,profile_id,publication_revision,screen_id,knowledge_id,activity_id,activity_revision,option_id,correct,review,snapshot) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',[a.operationId,c.id,c.profile_id,pkg.revision,screen.id,q.knowledgeId,q.id,q.revision,a.event.optionId,correct,a.event.review,JSON.stringify(q)]);
    const pending=data.review[q.knowledgeId];
    // A delayed event from an old edition keeps its history but cannot replace
    // or resolve a newer pending attempt. Success resolves only this knowledge.
    if(!pending||pending.revision<=pkg.revision){
     if(!correct)data.review[q.knowledgeId]={screenId:screen.id,revision:pkg.revision,activityId:q.id};
     else delete data.review[q.knowledgeId];
    }
   }
   await db.query('insert into um.course_progress(course_id,profile_id,data) values($1,$2,$3) on conflict(course_id,profile_id) do update set data=excluded.data,revision=um.course_progress.revision+1',[c.id,c.profile_id,JSON.stringify(data)]);
   return {courseId:c.id,profileId:c.profile_id,event:a.event.kind,screenId:screen.id};
  });
  if(a.event.kind==='attempt'){const q=a.event.review?(screen.reviewActivity??screen.activity):screen.activity;return {...receipt,feedback:{correct:q!.correctOptionId===a.event.optionId,options:q!.options,correctOptionId:q!.correctOptionId}};}
  return receipt;
 });
}
