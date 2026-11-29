import {randomUUID as uuid} from 'node:crypto';
import {execute as realExecute,type TaskName} from '../src/service.ts';
import type {Identity} from '../src/contracts.ts';

/** Synthetic contract fixtures only. These statements are not a pedagogical
 * review of a real course. Production authors must inspect the returned items. */
export async function reviewLegacyFixture(call:(task:any,args:any)=>Promise<any>,draftId:string,revision:number,inspection:any){
 await call('authoring_production_complete',{operationId:uuid(),draftId,expectedRevision:revision});
 const items:any[]=[];let offset:number|null=0;
 while(offset!==null){const page=await call('authoring_review_read',{operationId:uuid(),draftId,expectedRevision:revision,offset,limit:20});items.push(...page.items);offset=page.result.nextOffset;}
 const reviewReport={items:items.map(x=>({kind:x.kind,id:x.id,hash:x.hash,assessment:'Parecer sintético de contrato: '+x.kind,evidence:JSON.stringify(x.body).slice(0,1000)})),globalConsistency:'Fixture técnica isolada. Não certifica qualidade pedagógica ou cobertura de edital real.',corrections:[]};
 return call('authoring_save',{operationId:uuid(),draftId,expectedRevision:revision,nextStep:'Publicar fixture após verificar o contrato.',inspection,reviewReport});
}
const prepared=new Map<string,{draftId:string;expectedDraftRevision:number}>();
export const prepareLegacyFixture=(input:any,identity:Identity)=>execute('bundle_publish',input,identity,'app',true);
export async function execute(task:TaskName,input:any,identity:Identity,channel:'app'|'mcp'='app',prepareOnly=false):Promise<any>{
 if(task!=='bundle_publish'||input.draftId)return realExecute(task,input,identity,channel);
 const key=identity.id+':'+input.operationId,prior=prepared.get(key);
 if(prior)return prepareOnly?prior:realExecute(task,{...input,...prior},identity,channel);
 const call=(name:any,args:any)=>realExecute(name,args,identity,channel) as Promise<any>;
 let draftId:string|undefined;
 try{
  const b=input.bundle;
  draftId=(await call('authoring_create',{operationId:uuid(),projectId:b.projectId,profileId:b.profileId,expectedRevision:input.expectedRevision,baseRevision:b.baseRevision,nextStep:'Preparar fixture legada sob o novo portão.'})).result.draftId;
  const items:any[]=[];
  for(const [key,kind]of [['units','unit'],['resources','resource'],['choices','choice'],['coverage','coverage']]as const)b[key].forEach((body:any,position:number)=>items.push({kind,position,body}));
  (input.reasons??[]).forEach((body:any,position:number)=>items.push({kind:'reason',position,body}));
  let revision=1;
  for(let offset=0;offset<items.length;offset+=20)revision=(await call('authoring_save',{operationId:uuid(),draftId,expectedRevision:revision,nextStep:'Continuar fixture.',items:items.slice(offset,offset+20)})).result.revision;
  revision=(await reviewLegacyFixture(call,draftId!,revision,b.inspection)).result.revision;
  const proof={draftId:draftId!,expectedDraftRevision:revision};prepared.set(key,proof);
  if(prepareOnly)return proof;
  return await realExecute(task,{...input,...proof},identity,channel);
 }catch(error){
  if(draftId)try{const current=await call('authoring_get',{draftId});if(current.draft.status==='draft')await call('authoring_delete',{operationId:uuid(),draftId,expectedRevision:current.draft.revision});}catch{/* owned fixture cleanup remains with localContext */}
  prepared.delete(key);throw error;
 }
}
