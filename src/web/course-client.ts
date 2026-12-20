import type {Entry,Change} from '../entries.ts';
import {applyActivityAnswer} from '../activity-answer.ts';
import {openOffline,type OfflineStore} from './offline.ts';
import type {CoursePackage} from '../course-contracts.ts';
import type {StudyApi} from './dom.ts';
import {AppError} from '../errors.ts';
import type {DataEpochs} from './data-epochs.ts';
import {applyRetrieval,retrievalVariants,studyActivity} from '../course-retrieval.ts';
type SyncResult={refreshed:Set<string>;invalidated:boolean};
const reads=new Set<string>(['repertoire_get','repertoire_history','repertoire_search','repertoire_list','preparation_candidates','course_list','course_context_get','course_get','course_source_get','course_study_get','course_attempts','questionnaire_list','questionnaire_get','preparation_list','preparation_get','memory_epoch_get','discourse_settings_get','discourse_responses','group_list','group_get']);
const writes=new Set<string>(['course_study_event','questionnaire_draft','questionnaire_submit','discourse_save','repertoire_apply']);
// Offline, show the same pending intentions the sync queue will submit. Never
// project a conflict or resurrect a record kept only for reset recovery.
async function pendingEntries(store:OfflineStore,task:string,args:Record<string,any>,cached:any){
 if(task!=='repertoire_list'&&task!=='repertoire_get'||args.revision||args.relatedId||args.text)return cached;
 const queued=(await store.operations()).filter(op=>op.task==='repertoire_apply'&&!op.retainedAfterReset&&['pending','uncertain'].includes(op.state));
 if(!queued.length)return cached;
 const rows=new Map<string,Entry>();
 if(task==='repertoire_list')for(const row of cached?.items??[])rows.set(row.id,row);
 else if(cached)rows.set(cached.id,cached);
 for(const op of queued){
  const changes=op.arguments.changes as Change[]|undefined;
  for(const c of changes??[]){
   if(args.kind&&args.kind!==c.kind||args.id&&args.id!==c.id||args.cursor&&args.cursor>=c.id||cached?.nextCursor&&c.id>cached.nextCursor)continue;
   if((rows.get(c.id)?.revision??0)>c.expectedRevision)continue;
   if(!c.body)rows.delete(c.id);
   else rows.set(c.id,{id:c.id,kind:c.kind,revision:c.expectedRevision+1,body:c.body} as Entry);
  }
 }
 if(task==='repertoire_get')return rows.get(args.id);
 if(!cached&&!rows.size)return undefined;
 return {items:[...rows.values()].sort((a,b)=>a.id.localeCompare(b.id)),nextCursor:cached?.nextCursor??null,pending:true};
}
export async function courseClient(accountId:string,profileId:string,send:StudyApi){
 const store=await openOffline(accountId,profileId);let closed=false,savedLibrary=false;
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
  if(task.startsWith('repertoire_')&&!reads.has(task)&&task!=='repertoire_preview'&&!args.operationId)args={...args,operationId:crypto.randomUUID()};
  if(task==='repertoire_apply'&&navigator.onLine){
    const receipt=await send(task,args);
    await store.invalidateMemory(receipt.result.epoch);
    return receipt;
  }
  const cacheKey=key(task,args);
  if(reads.has(task)){
   try{if(!navigator.onLine)throw new AppError('OFFLINE','Sem conexão.',503);await sync();const observedMemory=Number(await store.record('memory-epoch'));const result=await send(task,args);if(closed)throw Error('Perfil fechado.');
    if(task==='course_list'){savedLibrary=false;const previous=await store.record(cacheKey) as any;if(previous?.items?.some((p:any)=>!result.items.some((c:any)=>c.id===p.id))){await store.discardCourseReads();}}
    const restricted=task==='course_get'&&result.package&&!result.package.offlineAllowed||task==='course_source_get'&&!result.rights?.offlineAllowed;
    if(restricted)await store.discardCourseReads();else{
     if(!await store.putRecordAtMemoryEpoch(cacheKey,result,observedMemory))throw new AppError('DATA_EPOCH_CHANGED','O contexto mudou durante a consulta. Reabra o estudo.',409);
     if(task==='course_get'&&result.package){
      const pkg=result.package as CoursePackage;
      await store.putRecordAtMemoryEpoch(key('course_get',{courseId:pkg.courseId,publicationRevision:pkg.revision}),result,observedMemory);
      if(pkg.editionId)await store.putRecordAtMemoryEpoch(key('course_get',{courseId:pkg.courseId,publicationRevision:pkg.revision,editionId:pkg.editionId}),result,observedMemory);
     }
    }
    return result;
   }catch(e){const status=(e as any).status;if([401,403,404].includes(status)){if(status===401)await store.clear();else await store.discardCourseReads();throw e;}if(status&&status<500)throw e;const cached=await pendingEntries(store,task,args,await store.record(cacheKey));if(cached){if(task==='course_list')savedLibrary=true;return cached;}throw e;}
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
  }else if(task==='questionnaire_submit'||task==='questionnaire_draft'){
   const formKey=key('questionnaire_get',{questionnaireId:args.questionnaireId}),cached=await store.record(formKey) as any;
   if(cached)records[formKey]={...cached,...(task==='questionnaire_draft'?{draft:{revision:args.expectedRevision+1,answers:args.answers}}:{pendingSubmission:args})};
  }
  await store.enqueue(op,records);
  try{if(navigator.onLine){const synced=await sync();const observed=await store.record('data-epochs') as DataEpochs|null;if(Number(observed?.profiles[profileId]??0)!==Number(args.dataEpochs.profiles[profileId]??0))throw new AppError('DATA_EPOCH_CHANGED','Os dados foram reiniciados. Reabra o estudo; a alteração antiga foi descartada.',409);const receipt=await send('operation_get',{operationId:op.id});if(receipt){let invalidated=synced.invalidated;if(typeof receipt.result?.epoch==='number'&&await store.record('memory-epoch')!==receipt.result.epoch){await store.invalidateMemory(receipt.result.epoch);invalidated=true;}if(task==='questionnaire_submit'&&!invalidated&&!synced.refreshed.has(args.questionnaireId)){const result=await refreshQuestionnaire(args.questionnaireId,Number((await send('memory_epoch_get',{profileId})).epoch));if(result==='invalidated')invalidated=true;}return {...receipt,...(feedback?{feedback}:{})};}}}catch(e){if([401,403,404].includes((e as any).status)){if((e as any).status===401)await store.clear();else await store.discardCourseReads();throw e;}if((e as any).status&&((e as any).status<500))throw e;}
  const queued=(await store.operations()).find(o=>o.id===op.id);if(queued&&['conflict','error'].includes(queued.state))throw new AppError('CONFLICT',queued.error||'Confira a alteração pendente.',409);
  return {operationId:op.id,status:'pending',result:{draftRevision:args.expectedRevision+1},feedback};
 }
 return {api,store,sync,get savedLibrary(){return savedLibrary;},close(){closed=true;store.close();}};
}
