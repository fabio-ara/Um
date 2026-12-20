import {openOffline} from './offline.ts';
import {remote,requireAccount} from './api.ts';
import {AppError} from '../errors.ts';

export async function studyClient(accountId:string,profileId:string){
 const store=await openOffline(accountId,profileId);
 async function api(task:string,args:Record<string,unknown>){
  await requireAccount(accountId);
  const key=task+':'+JSON.stringify(args);
  if(task!=='profile_list'&&task!=='profile_get')throw Error('Consulta de conta inválida.');
  try{
   if(!navigator.onLine)throw new AppError('OFFLINE','Sem conexão.',503);
   const data=await remote(task,args,accountId);
   await store.putRecord(key,data);
   return data;
  }catch(e){
   if(e instanceof AppError&&e.status<500){await store.clear();throw e;}
   const cached=await store.record(key);
   if(cached==null)throw e;
   await requireAccount(accountId);return cached;
  }
 }
 return {api,store,close:()=>store.close()};
}
