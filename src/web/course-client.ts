import {openOffline,type OfflineStore} from './offline.ts';
import type {CoursePackage} from '../course-contracts.ts';
import type {StudyApi} from './dom.ts';
import {AppError} from '../errors.ts';
const reads=new Set(['course_list','course_get','course_source_get','course_study_get','course_attempts','questionnaire_list','questionnaire_get']);
const writes=new Set(['course_study_event','questionnaire_draft','questionnaire_submit']);
export async function courseClient(accountId:string,profileId:string,send:StudyApi){
 const store=await openOffline(accountId,profileId);let closed=false;
 const key=(task:string,args:Record<string,unknown>)=>'course-cache:'+task+':'+JSON.stringify(args);
 async function sync(){if(closed||!navigator.onLine)return;await store.sync(op=>send(op.task,op.arguments),id=>send('operation_get',{operationId:id}));}
 async function api(task:string,args:Record<string,any>):Promise<any>{
  if(closed)throw Error('Perfil fechado.');
  const cacheKey=key(task,args);
  if(reads.has(task)){
   try{if(!navigator.onLine)throw new AppError('OFFLINE','Sem conexão.',503);await sync();const result=await send(task,args);if(closed)throw Error('Perfil fechado.');
    if(task==='course_list'){const previous=await store.record(cacheKey) as any;if(previous?.items?.some((p:any)=>!result.items.some((c:any)=>c.id===p.id))){await store.discardCourseReads();}}
    const restricted=task==='course_get'&&result.package&&!result.package.offlineAllowed||task==='course_source_get'&&!result.rights?.offlineAllowed;
    if(restricted)await store.discardCourseReads();else await store.putRecord(cacheKey,result);
    return result;
   }catch(e){const status=(e as any).status;if([401,403,404].includes(status)){if(status===401)await store.clear();else await store.discardCourseReads();throw e;}if(status&&status<500)throw e;const cached=await store.record(cacheKey);if(cached)return cached;throw e;}
  }
  if(!writes.has(task))return send(task,args);
  const op={id:args.operationId,accountId,profileId,task,arguments:args,state:'pending' as const,createdAt:new Date().toISOString()};
  const records:Record<string,unknown>={};let feedback:any;
  if(task==='course_study_event'){
   const cached=await store.record(key('course_get',{courseId:args.courseId})) as any,pkg=cached?.package as CoursePackage|undefined;
   if(pkg&&pkg.revision===args.publicationRevision){
    const screen=pkg.screens.find(s=>s.id===args.event.screenId)!;const stateKey=key('course_study_get',{courseId:args.courseId}),previous=await store.record(stateKey) as any;
    const data={visited:{},bookmarks:{},positions:{},review:{},responses:{},...previous?.data};const event=args.event;
    if(event.kind==='visited')data.visited[`${screen.id}:${pkg.screenHashes[screen.id]}`]=true;
    if(event.kind==='position')data.positions[screen.topicId]={screenId:screen.id,revision:pkg.revision};
    if(event.kind==='bookmark')data.bookmarks[screen.id]=event.selected?{revision:pkg.revision,title:screen.title,topicId:screen.topicId}:null;
    if(event.kind==='attempt'){const q=event.review?(screen.reviewActivity??screen.activity):screen.activity;feedback={correct:q!.correctOptionId===event.optionId,options:q!.options,correctOptionId:q!.correctOptionId};data.responses[`${screen.id}:${pkg.screenHashes[screen.id]}:${q!.id}`]={optionId:event.optionId,correct:feedback.correct};const pending=data.review[q!.knowledgeId];if(!pending||pending.revision<=pkg.revision){if(!feedback.correct)data.review[q!.knowledgeId]={screenId:screen.id,revision:pkg.revision,activityId:q!.id};else delete data.review[q!.knowledgeId];}}
    records[stateKey]={...previous,data};
   }
  }else{
   const formKey=key('questionnaire_get',{questionnaireId:args.questionnaireId}),cached=await store.record(formKey) as any;
   if(cached)records[formKey]={...cached,...(task==='questionnaire_draft'?{draft:{revision:args.expectedRevision+1,answers:args.answers}}:{pendingSubmission:args})};
  }
  await store.enqueue(op,records);
  try{if(navigator.onLine){await sync();const receipt=await send('operation_get',{operationId:op.id});if(receipt){if(task==='questionnaire_submit')await store.putRecord(key('questionnaire_get',{questionnaireId:args.questionnaireId}),null);return {...receipt,...(feedback?{feedback}:{})};}}}catch(e){if([401,403,404].includes((e as any).status)){if((e as any).status===401)await store.clear();else await store.discardCourseReads();throw e;}if((e as any).status&&((e as any).status<500))throw e;}
  const queued=(await store.operations()).find(o=>o.id===op.id);if(queued&&['conflict','error'].includes(queued.state))throw new AppError('CONFLICT',queued.error||'Confira a alteração pendente.',409);
  return {operationId:op.id,status:'pending',result:{draftRevision:args.expectedRevision+1},feedback};
 }
 return {api,store,sync,close(){closed=true;store.close();}};
}
