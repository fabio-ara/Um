import type {CourseActivity,CoursePackage} from './course-contracts.ts';
import {ensure} from './errors.ts';
export type ActivityAnswer={optionId?:string;optionIds?:string[]};
export function correctOptions(q:CourseActivity):string[]{return q.selection==='multiple'?q.correctOptionIds??[]:q.correctOptionId?[q.correctOptionId]:[];}
export function validateActivityAnswerKey(q:CourseActivity){
 const ids=q.options.map(o=>o.id),correct=correctOptions(q);
 ensure(new Set(ids).size===ids.length&&correct.length>0&&new Set(correct).size===correct.length&&correct.every(id=>ids.includes(id)),'ANSWER','Alternativas ou gabarito inválidos.');
}
export function gradeActivity(q:CourseActivity,answer:ActivityAnswer){
 const multiple=q.selection==='multiple';
 ensure(multiple?answer.optionId===undefined&&Array.isArray(answer.optionIds):typeof answer.optionId==='string'&&answer.optionIds===undefined,'OPTION','Use uma escolha única ou o conjunto solicitado pela atividade.');
 const selected=multiple?answer.optionIds!:[answer.optionId!],correct=correctOptions(q);
 ensure(selected.length>0&&new Set(selected).size===selected.length&&selected.every(id=>q.options.some(o=>o.id===id)),'OPTION','Selecione alternativas válidas, sem repetições.');
 return {correct:selected.length===correct.length&&selected.every(id=>correct.includes(id)),optionIds:[...selected].sort(),options:q.options,...(multiple?{correctOptionIds:correct,grading:'exact-set' as const}:{correctOptionId:q.correctOptionId})};
}
export function responseSelection(q:CourseActivity,answer:ActivityAnswer){return q.selection==='multiple'?{optionIds:answer.optionIds}:{optionId:answer.optionId};}
/** One reducer preserves answer and support semantics offline and on replay. */
export function applyActivityAnswer(data:any,pkg:CoursePackage,q:CourseActivity,event:ActivityAnswer&{screenId:string;support?:string}){
 const key=`${event.screenId}:${pkg.screenHashes[event.screenId]}:${q.id}`,graded=gradeActivity(q,event);
 const decision=data.retrievalDecisions?.[q.id];
 const helpExposed=decision?.action==='help'&&decision.screenId===event.screenId&&(decision.revision===undefined||decision.revision===pkg.revision)&&(decision.screenHash===undefined||decision.screenHash===pkg.screenHashes[event.screenId]);
 if(helpExposed){decision.revision??=pkg.revision;decision.screenHash??=pkg.screenHashes[event.screenId];}
 const support=data.responses?.[key]||helpExposed?'feedback_exposed':q.kind==='application'?'explanation_available':event.support??'independent';
 data.responses??={};data.review??={};data.responses[key]={...responseSelection(q,event),correct:graded.correct,support};
 const pending=data.review[q.knowledgeId];
 if(!pending||pending.revision<=pkg.revision){if(!graded.correct)data.review[q.knowledgeId]={screenId:event.screenId,revision:pkg.revision,activityId:q.id};else delete data.review[q.knowledgeId];}
 return {...graded,support};
}
