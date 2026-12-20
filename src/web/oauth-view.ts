import type {Session} from '@supabase/supabase-js';
import {apiOrigin,consentAuth} from './api.ts';
import {loginFields} from './auth-view.ts';
import {escapeHtml as h,iconButton} from './dom.ts';
import {renderUiIcon} from './icons.js';

type RequestInfo={clientName:string;redirectUri:string;permission:'read'|'write'};
class ClosedRequest extends Error{}

function requester(info:RequestInfo){
 const address=new URL(info.redirectUri);
 return `<div class="consent-client">
  <span class="consent-symbol">${renderUiIcon('link')}</span>
  <h2><bdi>${h(info.clientName)}</bdi></h2>
  <details><summary aria-label="Endereço de retorno em ${h(address.origin)}"><bdi dir="ltr">${h(address.origin)}</bdi></summary>
   <p class="muted">Endereço de retorno</p><p dir="ltr">${h(info.redirectUri)}</p>
  </details>
 </div>`;
}

/** The session belongs only to this request. Never sign out the app's user. */
export function mountConsent(root:HTMLElement,requestId:string){
 const auth=consentAuth(),controller=new AbortController(),{signal}=controller;
 let info:RequestInfo|undefined,session:Session|null=null,busy=false,closed=false;
 const view=document.createElement('section');
 view.className='entry-card consent';
 root.replaceChildren(view);
 const title='<h1 tabindex="-1">Conectar ao Um</h1>';
 const deny=iconButton('remove-state','Negar conexão','consent-deny');
 function focusTitle(){view.querySelector('h1')?.focus({preventScroll:true});root.closest('.shell')?.scrollTo(0,0);}
 function status(text:string){
  const el=view.querySelector('[role=status]');
  if(el)el.textContent=text;
 }
 function release(){
  if(!session)return;
  session=null;
  return auth.signOut({scope:'local'}).catch(()=>{});
 }
 function finish(){
  closed=true;
  void release();
  const chat=!info||new URL(info.redirectUri).origin==='https://chatgpt.com';
  const focused=view.contains(document.activeElement);
  view.innerHTML=`<h1 tabindex="-1">Solicitação encerrada</h1>
   <p>Este pedido perdeu a validade. Para continuar, inicie uma nova conexão.</p>
   ${chat?`<p>No ChatGPT, abra <strong>Configurações → Conexões</strong>, escolha <strong>Um</strong> e selecione <strong>Reconectar</strong>.</p>
   <a class="icon-button icon-button--labeled" href="https://chatgpt.com/settings/plugins-settings" rel="noreferrer">${renderUiIcon('link')}<span class="icon-button__label">Abrir conexões do ChatGPT</span></a>`:
   `<p>Volte a <bdi>${h(info?.clientName)}</bdi> e peça para conectar ao Um novamente.</p>`}`;
  if(focused)focusTitle();
 }
 async function post(path:'request'|'consent',decision?:'allow'|'deny'){
  const allow=decision==='allow';
  const res=await fetch(apiOrigin+'/oauth/'+path,{method:'POST',signal,redirect:'error',
   headers:{'Content-Type':'application/json',...(allow?{Authorization:'Bearer '+session!.access_token}:{})},
   body:JSON.stringify({request:requestId,decision,...(allow?{refresh_token:session!.refresh_token}:{})})});
  const value=await res.json();
  if(!res.ok){
   if(value.error==='invalid_request')throw new ClosedRequest();
   throw Error(value.error_description||'Não foi possível concluir a conexão.');
  }
  return value;
 }
 function render(message=''){
  if(!info||signal.aborted||closed)return;
  const access=info.permission==='write'?'ler e alterar seus dados no Um':'somente ler seus dados no Um';
  view.innerHTML=title+requester(info)+`
   <p>O aplicativo poderá ${access}. O acesso ao seu repertório exige outra autorização.</p>
   ${session?`<p class="consent-account"><strong>Conta</strong><bdi>${h(session.user.email)}</bdi></p>
    <p class="muted">Você pode revogar o acesso em Conta → Autorizações.</p>
    <div class="submit-row">${iconButton('ready-state','Autorizar conexão','consent-allow')}${deny}</div>`:
   `<form id="consent-login">${loginFields}
    <div class="submit-row">${iconButton('sign-in','Entrar para autorizar','consent-login','',{submit:true})}${deny}</div>
   </form>`}
   <p role="status" class="error">${h(message)}</p>
   <p class="muted">O pedido vale por 10 minutos.${session?'':' Você confirma o acesso depois de entrar.'}</p>`;
  if(session||message)focusTitle();
 }
 async function check(){
  const current:RequestInfo=await post('request');
  if(info&&(info.redirectUri!==current.redirectUri||info.permission!==current.permission||info.clientName!==current.clientName))throw new ClosedRequest();
  info=current;
 }
 async function recheck(){
  if(document.hidden||!info||busy||closed)return;
  try{await check();}
  catch(e){if(e instanceof ClosedRequest&&!signal.aborted&&!busy&&!closed)finish();}
 }
 async function act(action:'load'|'login'|'allow'|'deny'){
  if(busy||closed||signal.aborted)return;
  busy=true;
  const buttons=view.querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  try{
   if(action==='load'){
    await check();
    render();
    return;
   }
   status('');
   if(action==='login'){
    const form=view.querySelector('form')!;
    const data=new FormData(form);
    // A tab can stay open past the one-time request's lifetime.
    await check();
    if(signal.aborted)return;
    const result=await auth.signInWithPassword({email:String(data.get('email')).trim(),password:String(data.get('password'))});
    if(result.error)throw Error(result.error.code==='invalid_credentials'?'Confira o e-mail e a senha.':result.error.message);
    session=result.data.session;
    if(signal.aborted){void release();return;}
    if(!session)throw Error('Confirme sua conta antes de conectar.');
    render();
    return;
   }
   if(!info||(action==='allow'&&!session))return;
   const result=await post('consent',action);
   const target=new URL(result.redirectUri),registered=new URL(info.redirectUri);
   if(target.origin!==registered.origin||target.pathname!==registered.pathname)throw new ClosedRequest();
   if(action==='deny')await release();
   session=null;
   if(!signal.aborted){closed=true;location.assign(target.href);}
  }catch(e){
   if(signal.aborted)return;
   if(e instanceof ClosedRequest){finish();return;}
   const message=e instanceof TypeError?'Confira sua conexão e tente novamente.':(e as Error).message;
   if(action==='load'){
    view.innerHTML=title+`<p role="alert" class="error">${h(message)}</p>`+iconButton('','Tentar novamente','consent-retry');
    focusTitle();
   }else if(action==='allow'){
    await release();
    render(message);
   }else status(message);
  }finally{
   busy=false;
   buttons.forEach(b=>b.disabled=false);
  }
 }
 view.addEventListener('submit',e=>{e.preventDefault();void act('login');},{signal});
 view.addEventListener('click',e=>{
  const action=(e.target as Element).closest<HTMLButtonElement>('button')?.dataset.action;
  if(action==='consent-allow')void act('allow');
  if(action==='consent-deny')void act('deny');
  if(action==='consent-retry')void act('load');
 },{signal});
 document.addEventListener('visibilitychange',recheck,{signal});
 const expiry=window.setTimeout(recheck,10*60*1000);
 view.innerHTML=title+'<p role="status">Conferindo solicitação…</p>';
 void act('load');
 return ()=>{controller.abort();clearTimeout(expiry);void release();auth.stopAutoRefresh();};
}
