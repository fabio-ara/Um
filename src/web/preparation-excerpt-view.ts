import {escapeHtml as esc} from './dom.ts';

/** Mostra exatamente o texto mínimo que o autor receberá na revisão aprovada. */
export function renderPreparationEntryBody(text:unknown){
 return `<pre class="memory-answer preparation-entry-body" aria-label="Texto exato da projeção aprovada">${esc(typeof text==='string'?text:'')}</pre>`;
}
