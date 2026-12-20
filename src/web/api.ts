import {createClient} from '@supabase/supabase-js';
import {AppError} from '../errors.ts';
import {epochRequest} from './data-epochs.ts';
declare const __UM_API__:string;
export const apiOrigin=__UM_API__.replace(/\/$/,'');
const configKey='um-public-config:0.0.1:'+apiOrigin;
const settings=await fetch(apiOrigin+'/api/config',{signal:AbortSignal.timeout(8000)}).then(async r=>{if(!r.ok)throw Error('Serviço do Um indisponível.');const value=await r.json();if(value.version!=='0.0.1')throw new AppError('UPDATE_REQUIRED','Atualize o Um.',426);localStorage.setItem(configKey,JSON.stringify(value));return value;}).catch(error=>{if(error instanceof AppError)throw error;const cached=localStorage.getItem(configKey);if(cached)return JSON.parse(cached);throw error;});
export const mcpUrl:string=settings.mcpUrl;
export const appUrl:string=settings.appUrl||new URL('./',document.baseURI).href;
export const recoveryLink=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery'||new URLSearchParams(location.search).get('recovery')==='1';
export const auth=createClient(settings.supabaseUrl,settings.publishableKey,{auth:{storageKey:'um-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}).auth;
export const consentAuth=()=>createClient(settings.supabaseUrl,settings.publishableKey,{auth:{storageKey:'um-consent-transient',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}).auth;
export async function requireAccount(accountId:string){const {data:{session}}=await auth.getSession();if(session?.user.id!==accountId)throw new AppError('UNAUTHENTICATED','A conta mudou. Reabra o estudo na conta atual.',401);return session;}
async function rawRemote(task:string,args:Record<string,unknown>,accountId?:string){const session=accountId?await requireAccount(accountId):(await auth.getSession()).data.session;if(!session)throw new AppError('UNAUTHENTICATED','Entre na conta para continuar.',401);const r=await fetch(apiOrigin+'/api/'+encodeURIComponent(task),{method:'POST',headers:{'X-Um-Version':'0.0.1',Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify(args)});let out:any;try{out=await r.json();}catch{throw new AppError('TRANSPORT','Não foi possível confirmar a resposta.',503);}if(accountId)await requireAccount(accountId);if(!r.ok||!out.ok)throw new AppError(out.error?.code||'UNAVAILABLE',out.error?.message||'Serviço indisponível.',r.status,out.error?.details);return out.data;}
export async function fetchFile(path:string,accountId?:string){const session=accountId?await requireAccount(accountId):(await auth.getSession()).data.session;if(!session)throw new AppError('UNAUTHENTICATED','Entre na conta.',401);const r=await fetch(apiOrigin+'/api/file/'+path,{headers:{'X-Um-Version':'0.0.1',Authorization:`Bearer ${session.access_token}`}});if(!r.ok)throw new AppError('FILE_UNAVAILABLE','Arquivo indisponível.',r.status);const bytes=new Uint8Array(await r.arrayBuffer());if(accountId)await requireAccount(accountId);return bytes;}

export async function remote(task:string,args:Record<string,unknown>,accountId?:string){
 const session=accountId?await requireAccount(accountId):(await auth.getSession()).data.session;
 if(!session)throw new AppError('UNAUTHENTICATED','Entre na conta para continuar.',401);
 return epochRequest('account:'+session.user.id,task,args,(name,payload)=>rawRemote(name,payload,session.user.id));
}
