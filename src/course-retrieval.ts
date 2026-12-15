import type {CoursePackage} from './course-contracts.ts';
import {initialRetrievalState,traverseLogicalScreen,recordRetrievalAttempt,offerRetrieval,type RetrievalState} from './learning-policy.ts';
import {ensure} from './errors.ts';
import {gradeActivity,responseSelection} from './activity-answer.ts';
export const retrievalVariants=(pkg:CoursePackage)=>pkg.screens.flatMap(s=>s.retrievalVariants??[]);
export function studyActivity(pkg:CoursePackage,event:any){const screen=pkg.screens.find(s=>s.id===event.screenId);return event.review?(retrievalVariants(pkg).find(v=>v.id===event.activityId)??screen?.reviewActivity??screen?.activity):screen?.activity;}
export function pendingRetrieval(data:any,pkg:CoursePackage,screenId:string){
 const state=data.retrieval as RetrievalState|undefined;
 return retrievalVariants(pkg).filter(v=>state?.pointOffers[screenId]?.includes(v.id)&&!state.usedVariantIds.includes(v.id));
}
/** Shared deterministic reducer for immediate offline behavior and server replay.
 * Only observed logical screens count. Position alone never increments distance. */
export function applyRetrieval(data:any,pkg:CoursePackage,event:any){
 if(event.kind==='attempt'&&event.review){const variant=retrievalVariants(pkg).find(v=>v.id===event.activityId);if(variant){const pending=data.review?.[variant.knowledgeId];ensure(pending?.activityId===variant.id&&pending.screenId===event.screenId,'RETRIEVAL_UNAVAILABLE','Esta variante não corresponde a uma pendência neste ponto.',409);}}
 if(!pkg.plan.retrievalPolicy){ensure(event.kind!=='retrieval','RETRIEVAL_UNAVAILABLE','Este curso não preparou esta retomada.',409);return;}
 let state:RetrievalState=data.retrieval??initialRetrievalState(pkg.editionId??pkg.courseId);
 if(event.kind==='visited')state=traverseLogicalScreen(state,pkg.editionId??pkg.courseId,event.screenId);
 if(event.kind==='position')state=offerRetrieval(state,event.screenId,retrievalVariants(pkg),pkg.plan.retrievalPolicy).state;
 if(event.kind==='attempt'){
  const activity=studyActivity(pkg,event);
  if(activity)state=recordRetrievalAttempt(state,activity.knowledgeId);
 }
 if(event.kind==='retrieval'){
  const variant=pendingRetrieval({...data,retrieval:state},pkg,event.screenId).find(v=>v.id===event.variantId);
  ensure(variant,'RETRIEVAL_UNAVAILABLE','Esta retomada não está disponível neste ponto.',409);
  const graded=event.action==='answer'?gradeActivity(variant,event):null;
  state=recordRetrievalAttempt(state,variant.knowledgeId,variant.id);
  data.retrievalDecisions={...data.retrievalDecisions,[variant.id]:{action:event.action,screenId:event.screenId,logicalDistance:state.traversed.length,revision:pkg.revision,screenHash:pkg.screenHashes[event.screenId],...(graded?{...responseSelection(variant,event),correct:graded.correct}:{})}};
 }
 data.retrieval=state;
}
