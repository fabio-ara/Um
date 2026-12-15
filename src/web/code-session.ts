import {apiOrigin} from './api.ts';
import {AppError} from '../errors.ts';
import {epochRequest} from './data-epochs.ts';
export type CodeSession={token:string;profileId:string;sessionId:string;repertoireAccess?:boolean};
const key='um-study-session-v2';
const requestTimeoutMs=8000;
export function getCodeSession():CodeSession|null{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
export function clearCodeSession(){localStorage.removeItem(key);}
async function rawCodeRemote(task:string,args:Record<string,unknown>){
 const session=getCodeSession();if(!session)throw new AppError('UNAUTHENTICATED','Use seu código de acesso.',401);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),requestTimeoutMs);
 try{
  const r=await fetch(`${apiOrigin}/api/${encodeURIComponent(task)}`,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${session.token}`},body:JSON.stringify(args),signal:controller.signal});
  const out=await r.json();if(getCodeSession()?.sessionId!==session.sessionId)throw new AppError('UNAUTHENTICATED','A sessão mudou.',401);
  if(!r.ok||!out.ok)throw new AppError(out.error?.code||'UNAVAILABLE',out.error?.message||'Serviço indisponível.',r.status);
  if(task==='study_session_get')localStorage.setItem(key,JSON.stringify({...session,repertoireAccess:out.data.repertoireAccess===true}));
  return out.data;
 }catch(error){
  if(controller.signal.aborted)throw new AppError('TRANSPORT','Não foi possível confirmar a resposta com o serviço.',503);
  throw error;
 }finally{clearTimeout(timer);}
}
export async function codeRemote(task:string,args:Record<string,unknown>){
 const session=getCodeSession();if(!session)throw new AppError('UNAUTHENTICATED','Use seu código de acesso.',401);
 // Session validation does not read profile content or mutate data. Check it
 // directly so a slow generation probe cannot postpone revocation handling.
 if(task==='study_session_get')return rawCodeRemote(task,args);
 return epochRequest('code:'+session.sessionId,task,args,rawCodeRemote);
}
export async function enterCode(code:string){
 const r=await fetch(`${apiOrigin}/api/study_code_exchange`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code})}),out=await r.json();if(!r.ok||!out.ok)throw new AppError(out.error?.code||'UNAUTHENTICATED',out.error?.message||'Código inválido.',r.status);
 localStorage.setItem(key,JSON.stringify(out.data));return out.data as CodeSession;
}
