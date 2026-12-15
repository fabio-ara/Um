import {createHash} from 'node:crypto';
import type {PrivateInput} from './private-repertoire-input.ts';
/** Editorial grouping is explicit. Neither names nor proximity imply identity. */
export function privateStories(doc:PrivateInput,excluded:string[]=[]){
 const omitted=new Set(excluded),groups=new Map<string,any[]>();
 for(const r of doc.registros){if(r.acao!=='incorporar_privado'||omitted.has(r.id))continue;const key=r.historia??r.id;groups.set(key,[...groups.get(key)??[],r]);}
 return [...groups].map(([key,records])=>{
  const sources=records.map(r=>{const s=doc.fontes.find(f=>f.id===r.trecho.fonte)!;return {record:r,sourceKey:createHash('sha256').update(s.id+':'+s.sha256).digest('hex'),original:Array.from(s.texto).slice(r.trecho.de,r.trecho.ate).join('')};});
  const natures=[...new Set(records.map(r=>r.natureza??'unspecified'))];
  const phases=records.map(r=>doc.fases.find(f=>f.id===r.fase)).filter(Boolean);
  return {key,records,sources,title:records.find(r=>r.titulo)?.titulo??'',body:records.map(r=>r.leitura).join('\n\n'),original:sources.map(s=>s.original).join('\n\n'),nature:natures.length===1?natures[0]:'unspecified',timeExpression:[...new Set(phases.map(f=>f.expressao??f.rotulo??f.titulo??''))].filter(Boolean).join('; '),metadata:{phases,editorialInterpretations:records.map(r=>({record:r.id,reading:r.leitura,nature:r.natureza??'unspecified',uncertainty:r.incerteza??null})),readingGroups:doc.gruposDeLeitura.filter(g=>g.ordem.some((id:string)=>records.some(r=>r.id===id))).map(g=>({id:g.id,title:g.titulo,order:g.ordem}))}};
 });
}
