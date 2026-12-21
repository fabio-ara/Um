import type {Change,Entry,Kind} from '../entries.ts';
import {entryKindLabel,fieldLabel,fichaClassLabel,noteClassLabel,perspectiveLabel,relationLabel,relationStateLabel,roleLabel} from '../entry-labels.ts';

import {escapeHtml as esc} from './dom.ts';

export type EntryProposal={before:Entry[];changes:Change[]};
const references=new Set(['id','pessoa','evento','obra','relato','em','para','destino','escopo']);
const axes=new Map([['quem','Quem'],['onde','Onde'],['quando','Quando'],['oque','O quê']]);
const preferences=new Map([['gosto','Gosto'],['interesse','Tenho interesse'],['evito','Evito']]);

/** A prévia distingue referências sem expor chaves ou buscar conteúdo fora da proposta. */
export function review(plan:EntryProposal){
 const names=new Map<string,string>();
 const before=new Map(plan.before.map(entry=>[entry.id,entry]));
 for(const entry of [...plan.before,...plan.changes]){
  const name=entry.body?.titulo||entry.body?.nome;
  if(name||!names.has(entry.id))names.set(entry.id,name||entryKindLabel(entry.kind)+' '+(names.size+1));
 }
 function describe(value:unknown,kind:Kind,key=''):string{
  if(value==null)return key==='body'?'Excluir':'Cena inteira';
  if(Array.isArray(value))return value.map(item=>'<div>'+describe(item,kind,key)+'</div>').join('')||'Nenhum';
  if(typeof value==='object'){
   const fields=value as Record<string,unknown>;
   const childKind=key==='alteracoes'?fields.kind as Kind:kind;
   return Object.entries(fields).filter(([k])=>k!=='alvoId').map(([k,v])=>{
    const label=describe(v,childKind,k);
    return label?'<div><strong>'+esc(fieldLabel(k))+'</strong> '+label+'</div>':'';
   }).join('');
  }
  if(typeof value==='boolean')return value?'Sim':'Não';
  if(typeof value==='number')return String(value);
  const text=String(value);
  if(references.has(key)||(key==='de'&&kind==='ligacao')){
   if(!names.has(text))names.set(text,'Referência '+(names.size+1));
   return esc(names.get(text));
  }
  switch(key){
   case 'kind':return esc(entryKindLabel(text));
   case 'classe':return esc(kind==='nota'?noteClassLabel(text):kind==='rascunho'?entryKindLabel(text):fichaClassLabel(text));
   case 'modo':return text==='duvida'?'Em dúvida':'Em conjunto';
   case 'papel':return esc(roleLabel(text));
   case 'eixo':return esc(axes.get(text));
   case 'tipo':return esc(preferences.get(text));
   case 'rel':return esc(relationLabel(text));
   case 'estado':return esc(relationStateLabel(text));
   case 'perspectiva':return esc(perspectiveLabel(text));
   default:return esc(text);
  }
 }
 return plan.changes.map(change=>{
  const old=before.get(change.id);
  const action=change.body?old?'Editar':'Criar':'Excluir';
  const body=change.body??old?.body;
  const title=body?.titulo||body?.nome||body?.texto;
  const detail=title?' · '+(title.length>60?title.slice(0,60)+'…':title):'';
  return '<details><summary>'+esc(action+' '+entryKindLabel(change.kind)+detail)+'</summary>'+
   (old?'<h4>Antes</h4>'+describe(old.body,old.kind):'')+
   (change.body?'<h4>Depois</h4>'+describe(change.body,change.kind):'<p>Exclusão definitiva, incluindo versões.</p>')+'</details>';
 }).join('');
}
