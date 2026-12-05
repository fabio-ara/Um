import {AppError} from '../errors.ts';
export type DataEpochs={account:number;profiles:Record<string,number>;resetCutoffs?:Record<string,string>};
const current=new Map<string,DataEpochs>();
/** Fresh intentions get the observed generation. Queued intentions keep theirs. */
export async function epochRequest(key:string,task:string,args:Record<string,unknown>,send:(task:string,args:Record<string,unknown>)=>Promise<any>){
 if(task==='data_epoch_get'){const value=await send(task,args);current.set(key,value);return value;}
 let payload=args;
 if(args.dataEpochs===undefined){
  let epochs=current.get(key);
  if(!epochs){epochs=await send('data_epoch_get',{});current.set(key,epochs!);}
  payload={...args,dataEpochs:epochs};
 }
 try{return await send(task,payload);}catch(error){
  if(error instanceof AppError&&['DATA_EPOCH_CHANGED','UNAUTHENTICATED'].includes(error.code))current.delete(key);
  // Never retry an old body with a newly obtained epoch.
  throw error;
 }
}
