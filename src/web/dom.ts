import {renderUiIcon} from './icons.js';
export const escapeHtml=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function iconButton(name:string,label:string,action:string,extra=''){return `<button type="button" class="icon-button" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" data-action="${escapeHtml(action)}" ${extra}>${renderUiIcon(name)}</button>`;}
export function renderBody(text:string){return text.split(/\n\s*\n/).map(p=>`<p dir="auto">${escapeHtml(p).replaceAll('\n','<br>')}</p>`).join('');}
export function announce(text:string){const live=document.getElementById('live');if(live)live.textContent=text;}
export type StudyApi=(task:string,args:Record<string,unknown>)=>Promise<any>;
/** A real HTML dialog also works in the release Android WebView, which does
 * not install a native JavaScript-confirm handler. No mutation precedes consent. */
export function confirmRemoval(message:string,trigger:HTMLElement,signal?:AbortSignal,actionLabel='Excluir definitivamente',heading='Confirmar exclusão'):Promise<boolean>{
 if(signal?.aborted)return Promise.resolve(false);
 const dialog=document.createElement('dialog'),title='confirm-'+crypto.randomUUID();
 dialog.className='removal-confirmation';dialog.setAttribute('aria-labelledby',title);
 dialog.innerHTML=`<h2 id="${title}">${escapeHtml(heading)}</h2><p>${escapeHtml(message)}</p><form method="dialog"><button class="icon-button" aria-label="Cancelar" value="cancel" autofocus>${renderUiIcon('close')}</button><button class="icon-button" aria-label="${escapeHtml(actionLabel)}" value="remove">${renderUiIcon('trash')}</button></form>`;
 return new Promise(resolve=>{
  const abort=()=>dialog.close('cancel');
  dialog.addEventListener('close',()=>{const accepted=dialog.returnValue==='remove';signal?.removeEventListener('abort',abort);dialog.remove();if(trigger.isConnected)trigger.focus();resolve(accepted);},{once:true});
  signal?.addEventListener('abort',abort,{once:true});document.body.append(dialog);dialog.showModal();
 });
}
