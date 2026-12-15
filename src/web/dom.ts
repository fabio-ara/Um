import {renderUiIcon} from './icons.js';

export const escapeHtml=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export type IconButtonOptions={iconOnly?:boolean;visibleLabel?:string};

export function iconButton(
 name:string|null|undefined,
 label:string,
 action:string,
 extra='',
 {iconOnly=false,visibleLabel=label}:IconButtonOptions={},
):string{
 const safeLabel=escapeHtml(label),safeAction=escapeHtml(action);
 const iconName=typeof name==='string'?name.trim():'';
 const icon=iconName?renderUiIcon(iconName):'';
 const symbolOnly=iconOnly&&icon.length>0;
 const extraAttrs=extra.trim();
 const className=symbolOnly?'icon-button icon-button--icon-only':'icon-button icon-button--labeled';
 return `<button type="button" class="${className}" aria-label="${safeLabel}" title="${safeLabel}" data-action="${safeAction}"${extraAttrs?` ${extraAttrs}`:''}>${icon}${symbolOnly?'':`<span class="icon-button__label">${escapeHtml(visibleLabel)}</span>`}</button>`;
}

export function renderBody(text:string){return text.split(/\n\s*\n/).map(p=>`<p dir="auto">${escapeHtml(p).replaceAll('\n','<br>')}</p>`).join('');}

export function announce(text:string){const live=document.getElementById('live');if(live)live.textContent=text;}

export type StudyApi=(task:string,args:Record<string,unknown>)=>Promise<any>;

/** A real HTML dialog also works in the release Android WebView, which does
 * not install a native JavaScript-confirm handler. No mutation precedes consent. */
export function confirmRemoval(message:string,trigger:HTMLElement,signal?:AbortSignal,actionLabel='Excluir definitivamente',heading='Confirmar exclusão'):Promise<boolean>{
 if(signal?.aborted)return Promise.resolve(false);
 const dialog=document.createElement('dialog'),title='confirm-'+crypto.randomUUID(),safeActionLabel=escapeHtml(actionLabel);
 dialog.className='removal-confirmation';dialog.setAttribute('aria-labelledby',title);
 dialog.innerHTML=`<h2 id="${title}">${escapeHtml(heading)}</h2><p>${escapeHtml(message)}</p><form method="dialog"><button type="submit" class="icon-button icon-button--labeled" aria-label="Cancelar" title="Cancelar" value="cancel" autofocus>${renderUiIcon('close')}<span class="icon-button__label">Cancelar</span></button><button type="submit" class="icon-button icon-button--labeled" aria-label="${safeActionLabel}" title="${safeActionLabel}" value="remove">${renderUiIcon('trash')}<span class="icon-button__label">${safeActionLabel}</span></button></form>`;
 return new Promise(resolve=>{
  const abort=()=>dialog.close('cancel');
  dialog.addEventListener('close',()=>{const accepted=dialog.returnValue==='remove';signal?.removeEventListener('abort',abort);dialog.remove();if(trigger.isConnected)trigger.focus();resolve(accepted);},{once:true});
  signal?.addEventListener('abort',abort,{once:true});document.body.append(dialog);dialog.showModal();
 });
}
