import {escapeHtml as esc} from './dom.ts';

export const preparationEntryKindLabels:Record<string,string>={
 relato:'Relato',evento:'Evento',ficha:'Ficha',marca:'Marcação',ligacao:'Ligação',nota:'Nota',
};

/** Mostra exatamente o texto mínimo que o autor receberá na revisão aprovada. */
export function renderPreparationEntryBody(text:unknown){
 return `<pre class="memory-answer preparation-entry-body" aria-label="Texto exato da projeção aprovada">${esc(typeof text==='string'?text:String(text??''))}</pre>`;
}
