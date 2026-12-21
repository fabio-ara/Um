import type {QueuedOperation} from '../contracts.ts';
import type {OfflineStore} from './offline.ts';
import {escapeHtml as esc,iconButton,announce,confirmRemoval} from './dom.ts';

function readable(value:unknown):string{
 if(value==null)return '';
 if(typeof value==='string')return /^[a-f0-9-]{36}$/i.test(value)?'Opção de uma pergunta anterior':value;
 if(typeof value!=='object')return String(value);
 if(Array.isArray(value))return value.map(readable).filter(Boolean).join('\n');
 return Object.values(value).map(readable).filter(Boolean).join('\n');
}
function preservedParts(op:QueuedOperation):string[]{
 const a=op.arguments;
 if(op.task==='repertoire_apply'&&Array.isArray(a.changes))return a.changes.flatMap(change=>{
  const b=change?.body;
  return b?[b.titulo,b.nome,b.texto,b.significado,b.pista,b.recorte?.trecho,b.qualificador,b.fonte].filter(Boolean):[];
 });
 if(op.task==='questionnaire_draft'||op.task==='questionnaire_submit')return [readable(a.answers)].filter(Boolean);
 if(op.task==='discourse_save')return [readable(a.body)].filter(Boolean);
 return [];
}
/** A rare recovery area, outside the first question/normal study path. No old
 * payload receives new permissions or an automatic replay from this view. */
export async function mountResetRecovery(root:HTMLElement,store:OfflineStore){
 let page=0;
 async function render(){
  const rows=(await store.operations()).filter(o=>o.retainedAfterReset);if(!root.isConnected)return;
  if(!rows.length){root.replaceChildren();return;}
  page=Math.min(page,Math.floor((rows.length-1)/5));
  root.innerHTML=`<section class="card"><h2>Rascunhos preservados neste aparelho</h2><p>Confira suas respostas antes de copiar. Estes rascunhos não serão reenviados automaticamente.</p>${rows.slice(page*5,page*5+5).map(op=>{const parts=preservedParts(op);return `<article><p>${esc(new Date(op.createdAt).toLocaleString('pt-BR'))}</p>${parts.map(t=>`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(t)}</p>`).join('')}<div class="toolbar">${parts.length?iconButton('copy','Copiar rascunho','reset-copy',`data-reset-id="${esc(op.id)}"`):''}${iconButton('trash','Excluir esta cópia local','reset-discard',`data-reset-id="${esc(op.id)}"`)}</div></article>`;}).join('')}${rows.length>5?`<div class="toolbar">${iconButton('arrow-left','Rascunhos anteriores','reset-previous',page?'':'disabled')}<span>${page*5+1}–${Math.min((page+1)*5,rows.length)} de ${rows.length}</span>${iconButton('arrow-right','Próximos rascunhos','reset-next',(page+1)*5<rows.length?'':'disabled')}</div>`:''}</section>`;
 }
 root.onclick=async event=>{
  const el=(event.target as HTMLElement).closest<HTMLElement>('[data-action]');if(!el)return;event.stopPropagation();
  const action=el.dataset.action;
  if(action==='reset-previous'||action==='reset-next'){page+=action==='reset-next'?1:-1;await render();return;}
  const op=(await store.operations()).find(o=>o.id===el.dataset.resetId&&o.retainedAfterReset);if(!op)return;
  if(action==='reset-copy'){const text=preservedParts(op).join('\n');if(!text)return;try{await navigator.clipboard.writeText(text);announce('Rascunho copiado. Confira onde deseja utilizá-lo.');}catch{announce('Não foi possível copiar automaticamente. O texto continua disponível para selecionar.');}}
  if(action==='reset-discard'&&await confirmRemoval('Excluir somente esta cópia local? Ela não será enviada ao servidor.',el)){await store.discardRetained(op.id);await render();}
 };
 await render();
}
