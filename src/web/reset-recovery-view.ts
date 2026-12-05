import type {QueuedOperation} from '../contracts.ts';
import type {OfflineStore} from './offline.ts';
import {escapeHtml as esc,iconButton,announce,confirmRemoval} from './dom.ts';
import {memoryLabel,memoryValue} from './memory-display.ts';

function readable(value:unknown):string{
 if(value==null)return '';
 if(typeof value==='string')return /^[a-f0-9-]{36}$/i.test(value)?'Opção de uma pergunta anterior':value;
 if(typeof value!=='object')return String(value);
 if(Array.isArray(value))return value.map(readable).filter(Boolean).join('\n');
 return Object.values(value).map(readable).filter(Boolean).join('\n');
}
function description(op:QueuedOperation){
 const a=op.arguments;
 if(op.task==='memory_save'){
  const item={question_key:String(a.questionKey),value:a.value,revision:Number(a.expectedRevision)};
  return {title:memoryLabel(item),text:memoryValue(item)};
 }
 const titles:Record<string,string>={questionnaire_draft:'Rascunho de questionário',questionnaire_submit:'Respostas ao questionário',form_draft:'Rascunho de formulário',form_submit:'Respostas ao formulário',discourse_save:'Resposta escrita',note_save:'Anotação',course_study_event:'Registro de estudo'};
 return {title:titles[op.task]??'Alteração local',text:readable(a.answers??a.body??a.text??a.value)||'Este registro de estudo foi conservado. O conteúdo anterior não será restaurado automaticamente.'};
}
/** A rare recovery area, outside the first question/normal study path. No old
 * payload receives new permissions or an automatic replay from this view. */
export async function mountResetRecovery(root:HTMLElement,store:OfflineStore){
 let page=0;
 async function render(){
  const rows=(await store.operations()).filter(o=>o.retainedAfterReset);if(!root.isConnected)return;
  if(!rows.length){root.replaceChildren();return;}
  page=Math.min(page,Math.floor((rows.length-1)/5));
  root.innerHTML=`<section class="card"><h2>Rascunhos preservados neste aparelho</h2><p>Estas alterações locais ainda não tinham confirmação de envio e foram preservadas para evitar perda de respostas novas. Elas não serão reenviadas automaticamente. Confira suas respostas atuais antes de copiar um rascunho para uma resposta nova.</p>${rows.slice(page*5,page*5+5).map(op=>{const d=description(op);return `<article><h3>${esc(d.title)}</h3><p>${esc(new Date(op.createdAt).toLocaleString('pt-BR'))}</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(d.text)}</p><div class="toolbar">${iconButton('copy','Copiar rascunho','reset-copy',`data-reset-id="${esc(op.id)}"`)}${iconButton('trash','Excluir esta cópia local','reset-discard',`data-reset-id="${esc(op.id)}"`)}</div></article>`;}).join('')}${rows.length>5?`<div class="toolbar">${iconButton('arrow-left','Rascunhos anteriores','reset-previous',page?'':'disabled')}<span>${page*5+1}–${Math.min((page+1)*5,rows.length)} de ${rows.length}</span>${iconButton('arrow-right','Próximos rascunhos','reset-next',(page+1)*5<rows.length?'':'disabled')}</div>`:''}</section>`;
 }
 root.onclick=async event=>{
  const el=(event.target as HTMLElement).closest<HTMLElement>('[data-action]');if(!el)return;event.stopPropagation();
  const action=el.dataset.action;
  if(action==='reset-previous'||action==='reset-next'){page+=action==='reset-next'?1:-1;await render();return;}
  const op=(await store.operations()).find(o=>o.id===el.dataset.resetId&&o.retainedAfterReset);if(!op)return;
  if(action==='reset-copy')try{await navigator.clipboard.writeText(description(op).text);announce('Rascunho copiado. Confira onde deseja utilizá-lo.');}catch{announce('Não foi possível copiar automaticamente. O texto continua disponível para selecionar.');}
  if(action==='reset-discard'&&await confirmRemoval('Excluir somente esta cópia local? Ela não será enviada ao servidor.',el)){await store.discardRetained(op.id);await render();}
 };
 await render();
}
