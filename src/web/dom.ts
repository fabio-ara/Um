import {renderUiIcon} from './icons.js';

export const escapeHtml=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export type IconButtonOptions={iconOnly?:boolean;visibleLabel?:string;submit?:boolean};

export function iconButton(
 name:string|null|undefined,
 label:string,
 action:string,
 extra='',
 {iconOnly=false,visibleLabel=label,submit=false}:IconButtonOptions={},
):string{
 const accessible=visibleLabel!==label&&!label.includes(visibleLabel)?`${visibleLabel}: ${label}`:label;
 const safeLabel=escapeHtml(accessible),safeAction=escapeHtml(action);
 const iconName=typeof name==='string'?name.trim():'';
 let icon='';
 if(iconName){
  try{icon=renderUiIcon(iconName);}catch{icon='';}
 }
 const labelText=visibleLabel??label;
 const symbolOnly=iconOnly&&icon.length>0;
 const className=symbolOnly?'icon-button icon-button--icon-only':'icon-button icon-button--labeled';
 const extraAttrs=extra.trim();
 const visible=symbolOnly?'':`<span class="icon-button__label">${escapeHtml(labelText)}</span>`;
 return `<button type="${submit?'submit':'button'}" class="${className}" aria-label="${safeLabel}" title="${safeLabel}" data-action="${safeAction}"${extraAttrs?` ${extraAttrs}`:''}>${icon}${visible}</button>`;
}

/** O título é o ponto de entrada do teclado. Confirmações usam as próprias ações. */
export function sheetHeader(title:string,id:string,closeButton=''){
 return `<header class="sheet-header"><h2 id="${escapeHtml(id)}" tabindex="-1">${escapeHtml(title)}</h2>${closeButton}</header>`;
}

/** O conteúdo cresce dentro do painel. A barra convencional ocupa parte da
 * margem direita. Barras sobrepostas, como as do Android, não ocupam espaço. */
export function fitSheet(dialog:HTMLDialogElement){
 dialog.style.setProperty('--scrollbar-space',(dialog.offsetWidth-dialog.clientWidth)+'px');
 dialog.style.removeProperty('height');
 dialog.style.height=dialog.getBoundingClientRect().height+'px';
}

export function showSheet(dialog:HTMLDialogElement,keepSize=false){
 const opening=!dialog.open;
 if(opening)dialog.showModal();
 if(opening||!keepSize)fitSheet(dialog);
 // Mudanças no tamanho de texto também exigem novo encaixe. Observar o
 // cabeçalho evita recalcular a moldura ao expandir o conteúdo abaixo dele.
 const heading=dialog.querySelector('.sheet-header');
 if(!heading)return;
 let height=heading.clientHeight;
 const resize=new ResizeObserver(()=>{
  if(!heading.isConnected||!dialog.open){resize.disconnect();return;}
  if(height===heading.clientHeight)return;
  height=heading.clientHeight;
  fitSheet(dialog);
 });
 resize.observe(heading);
}

export function renderBody(text:string){return text.split(/\n\s*\n/).map(p=>`<p dir="auto">${escapeHtml(p).replaceAll('\n','<br>')}</p>`).join('');}

export function announce(text:string){const live=document.getElementById('live');if(live)live.textContent=text;}

export type StudyApi=(task:string,args:Record<string,unknown>)=>Promise<any>;

/** A real HTML dialog also works in the release Android WebView, which does
 * not install a native JavaScript-confirm handler. No mutation precedes consent.
 * Only the explicit confirm control activates removal; Enter in the form is
 * blocked so an implicit submit can never delete. Cancel/Escape/Abort resolve
 * false and return focus to the trigger. */
export function confirmRemoval(message:string,trigger:HTMLElement,signal?:AbortSignal,actionLabel='Excluir definitivamente',heading='Confirmar exclusão'):Promise<boolean>{
 if(signal?.aborted)return Promise.resolve(false);
 const dialog=document.createElement('dialog'),title='confirm-'+crypto.randomUUID(),safeActionLabel=escapeHtml(actionLabel);
 dialog.className='removal-confirmation';dialog.setAttribute('aria-labelledby',title);
 dialog.innerHTML=`<h2 id="${title}">${escapeHtml(heading)}</h2><p>${escapeHtml(message)}</p><form method="dialog" novalidate><button type="button" data-confirm="cancel" class="icon-button icon-button--labeled" aria-label="Cancelar" title="Cancelar" autofocus>${renderUiIcon('close')}<span class="icon-button__label">Cancelar</span></button><button type="button" data-confirm="remove" class="icon-button icon-button--labeled" aria-label="${safeActionLabel}" title="${safeActionLabel}">${renderUiIcon('trash')}<span class="icon-button__label">${safeActionLabel}</span></button></form>`;
 return new Promise(resolve=>{
  let settled=false;
  const finish=(accepted:boolean)=>{
   if(settled)return;settled=true;
   signal?.removeEventListener('abort',abort);
   dialog.remove();
   if(trigger.isConnected)trigger.focus({preventScroll:true});
   resolve(accepted);
  };
  const abort=()=>{if(!dialog.open){finish(false);return;}try{dialog.close('cancel');}catch{finish(false);}};
  const form=dialog.querySelector('form');
  form?.addEventListener('submit',e=>{e.preventDefault();});
  dialog.addEventListener('click',e=>{
   const target=e.target instanceof Element?e.target.closest<HTMLButtonElement>('button[data-confirm]'):null;
   if(!target)return;
   e.preventDefault();
   const intent=target.dataset.confirm;
   if(intent==='remove'){dialog.close('remove');}else{dialog.close('cancel');}
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close('cancel');});
  dialog.addEventListener('close',()=>finish(dialog.returnValue==='remove'),{once:true});
  signal?.addEventListener('abort',abort,{once:true});
  document.body.append(dialog);
  showSheet(dialog);
 });
}
