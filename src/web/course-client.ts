import {fichaReadTasks,fichaWriteTasks} from '../repertoire-ficha-types.ts';
import {applyActivityAnswer} from '../activity-answer.ts';
import {openOffline,type OfflineStore} from './offline.ts';
import type {CoursePackage} from '../course-contracts.ts';
import type {StudyApi} from './dom.ts';
import {AppError} from '../errors.ts';
import type {DataEpochs} from './data-epochs.ts';
import {applyRetrieval,retrievalVariants,studyActivity} from '../course-retrieval.ts';
type SyncResult={refreshed:Set<string>;invalidated:boolean};
const reads=new Set<string>([...fichaReadTasks,'preparation_candidates','repertoire_collection_list','story_list','story_get','story_reference_list','course_list','course_context_get','course_get','course_source_get','course_study_get','course_attempts','questionnaire_list','questionnaire_get','preparation_list','preparation_get','repertoire_bank','memory_list','memory_epoch_get','discourse_settings_get','discourse_responses','group_list','group_get','guided_bank','guided_reference_list','guided_reference_get','concrete_bank','concrete_reference_list','concrete_reference_get','natural_bank','natural_reference_list','natural_reference_get','natural_earlier_list','natural_earlier_get','explanation_preferences_get']);
const writes=new Set<string>([...fichaWriteTasks,'story_save','story_reference_save','story_delete','course_study_event','questionnaire_draft','questionnaire_submit','memory_save','memory_reference_confirm','discourse_save','guided_answer_save','guided_reference_delete','guided_reference_privacy','concrete_inventory_save','concrete_details_save','natural_inventory_save','natural_details_save','natural_entry_save','natural_entry_privacy','natural_entry_delete','natural_theme_answer_save','natural_legacy_save','natural_presentation_save','explanation_preferences_save']);
export async function courseClient(accountId:string,profileId:string,send:StudyApi){
 const store=await openOffline(accountId,profileId);let closed=false;
 const key=(task:string,args:Record<string,unknown>)=>'course-cache:'+task+':'+JSON.stringify(args);
 const questionnaireKey=(questionnaireId:string)=>key('questionnaire_get',{questionnaireId});
 async function refreshQuestionnaire(questionnaireId:string,observedEpoch:number):Promise<'refreshed'|'invalidated'|'unavailable'>{
  try{
   const fresh=await send('questionnaire_get',{questionnaireId});
   if(closed)return 'unavailable';
   const epoch=Number((await send('memory_epoch_get',{profileId})).epoch);
   if(closed)return 'unavailable';
   if(epoch!==observedEpoch){await store.invalidateMemory(epoch);if(!closed)window.dispatchEvent(new CustomEvent('um-memory-invalidated',{detail:{profileId}}));return 'invalidated';}
   const saved=await store.putRecordAtMemoryEpoch(questionnaireKey(questionnaireId),fresh,observedEpoch);
   if(!saved&&!closed)window.dispatchEvent(new CustomEvent('um-memory-invalidated',{detail:{profileId}}));
   return saved?'refreshed':'invalidated';
  }catch(e){
   if(closed)return 'unavailable';
   const status=(e as any)?.status;await store.putRecord(questionnaireKey(questionnaireId),null);
   if(status===401)await store.clear();
   return [401,403,404].includes(status)?'invalidated':'unavailable';
  }
 }
 let syncing:Promise<SyncResult>|null=null;
 async function withPendingMemory(task:string,result:any){
  if(task!=='memory_list')return result;
  const pending=(await store.operations()).filter(o=>['local','pending','uncertain'].includes(o.state)&&o.arguments.profileId===profileId);
  const pendingSaves=pending.filter(o=>o.task==='memory_save').map(o=>o.arguments),pendingReferenceSplits=pending.filter(o=>o.task==='memory_reference_confirm').map(o=>o.arguments);
  return {...result,pendingSaves,pendingReferenceSplits};
 }
 async function sync():Promise<SyncResult>{if(closed||!navigator.onLine)return {refreshed:new Set(),invalidated:false};if(syncing)return syncing;syncing=(async()=>{
   const epochs=await send('data_epoch_get',{}) as DataEpochs,priorEpochs=await store.record('data-epochs') as DataEpochs|null;
   const reset=priorEpochs!==null&&Number(epochs.profiles[profileId]??0)!==Number(priorEpochs.profiles[profileId]??0);
   if(reset){await store.applyReset(epochs);window.dispatchEvent(new CustomEvent('um-memory-invalidated',{detail:{profileId,reason:'reset'}}));}
   await store.putRecord('data-epochs',epochs);
   // Resolve lost local receipts before treating an epoch jump as a revocation.
   if(!await store.recoverMemoryReceipts(id=>send('operation_get',{operationId:id})))return {refreshed:new Set<string>(),invalidated:false};
   const current=await send('memory_epoch_get',{profileId}),previous=await store.record('memory-epoch');
   let invalidated=reset;
   if(previous!==current.epoch){await store.invalidateMemory(current.epoch);invalidated=true;if(previous!==null)window.dispatchEvent(new CustomEvent('um-memory-invalidated',{detail:{profileId}}));}
   let committedEpoch=current.epoch;
   const observe=(receipt:any)=>{if(receipt?.status==='confirmed'&&typeof receipt.result?.epoch==='number')committedEpoch=Math.max(committedEpoch,receipt.result.epoch);return receipt;};
   const before=new Map((await store.operations()).filter(o=>o.task==='questionnaire_submit').map(o=>[o.id,o.state]));
   await store.sync(async op=>observe(await send(op.task,{...op.arguments,dataEpochs:op.arguments.dataEpochs??{account:0,profiles:{}}})),async id=>observe(await send('operation_get',{operationId:id})));
   if(committedEpoch>current.epoch){if(await store.record('memory-epoch')!==committedEpoch)await store.invalidateMemory(committedEpoch);invalidated=true;window.dispatchEvent(new CustomEvent('um-memory-invalidated',{detail:{profileId,reason:'local-memory-change'}}));}
   const refreshed=new Set<string>();
   if(!invalidated){
    const confirmed=(await store.operations()).filter(o=>o.task==='questionnaire_submit'&&o.state==='confirmed'&&before.get(o.id)!=='confirmed');
    for(const questionnaireId of new Set(confirmed.map(o=>String(o.arguments.questionnaireId)))){
     const result=await refreshQuestionnaire(questionnaireId,committedEpoch);
     if(result==='refreshed')refreshed.add(questionnaireId);
     if(result==='invalidated'){invalidated=true;break;}
    }
   }
   return {refreshed,invalidated};
  })().finally(()=>{syncing=null;});return syncing;}
 async function api(task:string,args:Record<string,any>):Promise<any>{
  if(closed)throw Error('Perfil fechado.');
  const cacheKey=key(task,args);
  if(reads.has(task)){
   try{if(!navigator.onLine)throw new AppError('OFFLINE','Sem conexão.',503);await sync();const observedMemory=Number(await store.record('memory-epoch'));const result=await send(task,args);if(closed)throw Error('Perfil fechado.');
    if(task==='course_list'){const previous=await store.record(cacheKey) as any;if(previous?.items?.some((p:any)=>!result.items.some((c:any)=>c.id===p.id))){await store.discardCourseReads();}}
    const restricted=task==='course_get'&&result.package&&!result.package.offlineAllowed||task==='course_source_get'&&!result.rights?.offlineAllowed;
    if(restricted)await store.discardCourseReads();else{
     if(!await store.putRecordAtMemoryEpoch(cacheKey,result,observedMemory))throw new AppError('DATA_EPOCH_CHANGED','O contexto mudou durante a consulta. Reabra o estudo.',409);
     if(task==='course_get'&&result.package){
      const pkg=result.package as CoursePackage;
      await store.putRecordAtMemoryEpoch(key('course_get',{courseId:pkg.courseId,publicationRevision:pkg.revision}),result,observedMemory);
      if(pkg.editionId)await store.putRecordAtMemoryEpoch(key('course_get',{courseId:pkg.courseId,publicationRevision:pkg.revision,editionId:pkg.editionId}),result,observedMemory);
     }
    }
    return withPendingMemory(task,result);
   }catch(e){const status=(e as any).status;if([401,403,404].includes(status)){if(status===401)await store.clear();else await store.discardCourseReads();throw e;}if(status&&status<500)throw e;const cached=await store.record(cacheKey);if(cached)return withPendingMemory(task,cached);throw e;}
  }
  if(!writes.has(task))return send(task,args);
  if(args.dataEpochs===undefined){
   const epochs=await store.record('data-epochs')??(navigator.onLine?await send('data_epoch_get',{}):{account:0,profiles:{}});
   args={...args,dataEpochs:epochs};
  }
  if(['questionnaire_draft','questionnaire_submit'].includes(task)&&args.expectedEpoch===undefined)args={...args,expectedEpoch:Number(await store.record('memory-epoch')??0)};
  const op={id:args.operationId,accountId,profileId,task,arguments:args,state:'pending' as const,createdAt:new Date().toISOString()};
  const records:Record<string,unknown>={};let feedback:any;
  if(task==='course_study_event'){
   const cached=(await store.record(key('course_get',{courseId:args.courseId,publicationRevision:args.publicationRevision}))??await store.record(key('course_get',{courseId:args.courseId}))) as any,pkg=cached?.package as CoursePackage|undefined;
   if(pkg&&pkg.revision===args.publicationRevision){
    const screen=pkg.screens.find(s=>s.id===args.event.screenId)!;const stateKey=key('course_study_get',{courseId:args.courseId,...(pkg.editionId?{editionId:pkg.editionId}:{})}),previous=await store.record(stateKey) as any;
    const data={visited:{},bookmarks:{},positions:{},review:{},responses:{},...previous?.data};const event=args.event;
    applyRetrieval(data,pkg,event);
    if(event.kind==='retrieval'&&event.action!=='continue'){const q=retrievalVariants(pkg).find(v=>v.id===event.variantId)!;feedback={...(event.action==='answer'?applyActivityAnswer(data,pkg,q,event):{options:q.options,correctOptionId:q.correctOptionId,correctOptionIds:q.correctOptionIds}),condition:event.action};}
    if(event.kind==='visited')data.visited[`${screen.id}:${pkg.screenHashes[screen.id]}`]=true;
    if(event.kind==='position')data.positions[screen.topicId]={screenId:screen.id,revision:pkg.revision};
    if(event.kind==='bookmark')data.bookmarks[screen.id]=event.selected?{revision:pkg.revision,title:screen.title,topicId:screen.topicId}:null;
    if(event.kind==='attempt'){const q=studyActivity(pkg,event)!;feedback=applyActivityAnswer(data,pkg,q,event);}
    records[stateKey]={...previous,data};
   }
  }else if(task==='discourse_save'){
   const cached=await store.record(key('course_get',{courseId:args.courseId,publicationRevision:args.publicationRevision})) as any;
   if(cached?.package){const responseKey=key('discourse_responses',{courseId:args.courseId,editionId:cached.package.editionId}),previous=await store.record(responseKey) as any;records[responseKey]={items:[...(previous?.items??[]).filter((r:any)=>r.id!==args.responseId),{id:args.responseId,screen_id:args.screenId,activity_id:args.activityId,revision:args.expectedRevision+1,body:args.body,state:args.state,status:'pending',pending:true,evaluations:[]}]};}
  }else if(!fichaWriteTasks.includes(task as any)&&!['story_save','story_reference_save','story_delete','memory_save','memory_reference_confirm','guided_answer_save','guided_reference_delete','guided_reference_privacy','concrete_inventory_save','concrete_details_save','natural_inventory_save','natural_details_save','natural_entry_save','natural_entry_privacy','natural_entry_delete','natural_theme_answer_save','natural_legacy_save','natural_presentation_save','explanation_preferences_save'].includes(task)){
   const formKey=key('questionnaire_get',{questionnaireId:args.questionnaireId}),cached=await store.record(formKey) as any;
   if(cached)records[formKey]={...cached,...(task==='questionnaire_draft'?{draft:{revision:args.expectedRevision+1,answers:args.answers}}:{pendingSubmission:args})};
  }
  await store.enqueue(op,records);
  try{if(navigator.onLine){const synced=await sync();const observed=await store.record('data-epochs') as DataEpochs|null;if(Number(observed?.profiles[profileId]??0)!==Number(args.dataEpochs.profiles[profileId]??0))throw new AppError('DATA_EPOCH_CHANGED','Os dados foram reiniciados. Reabra o estudo; a alteração antiga foi descartada.',409);const receipt=await send('operation_get',{operationId:op.id});if(receipt){let invalidated=synced.invalidated;if(typeof receipt.result?.epoch==='number'&&await store.record('memory-epoch')!==receipt.result.epoch){await store.invalidateMemory(receipt.result.epoch);invalidated=true;}if(task==='questionnaire_submit'&&!invalidated&&!synced.refreshed.has(args.questionnaireId)){const result=await refreshQuestionnaire(args.questionnaireId,Number((await send('memory_epoch_get',{profileId})).epoch));if(result==='invalidated')invalidated=true;}return {...receipt,...(feedback?{feedback}:{})};}}}catch(e){if([401,403,404].includes((e as any).status)){if((e as any).status===401)await store.clear();else await store.discardCourseReads();throw e;}if((e as any).status&&((e as any).status<500))throw e;}
  const queued=(await store.operations()).find(o=>o.id===op.id);if(queued&&['conflict','error'].includes(queued.state))throw new AppError('CONFLICT',queued.error||'Confira a alteração pendente.',409);
  return {operationId:op.id,status:'pending',result:{draftRevision:args.expectedRevision+1},feedback};
 }
 return {api,store,sync,close(){closed=true;store.close();}};
}
