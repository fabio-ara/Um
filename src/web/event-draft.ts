import type {Change,DraftDetails,Entry} from '../entries.ts';
import type {EventDraft} from './records.ts';

export function eventDetails(d:EventDraft,changes:Change[]):DraftDetails|undefined {
 const evento=d.id||d.newId;
 const alteracoes=changes.filter(c=>c.kind!=='evento'&&c.kind!=='rascunho');
 const revisar=[];
 for(const m of d.marks){
  if(!m.review||m.deleted)continue;
  revisar.push({id:m.id,trecho:m.was||m.originalBody?.recorte?.trecho||''});
  if(!alteracoes.some(c=>c.id===m.id)){
   alteracoes.push({kind:'marca',id:m.id,expectedRevision:m.expectedRevision,
    body:{evento,alvos:m.alvos,modo:m.modo,recorte:null}});
  }
 }
 if(!d.perspective&&!d.originalBody?.perspectiva&&!alteracoes.length)return;
 return {evento,perspectiva:d.perspective,alteracoes,...(revisar.length?{revisar}:{})};
}

// Apply pending edits to the original version. Never promote an old edit to the latest revision.
export function restoreDetails(d:EventDraft,details:DraftDetails,
 lookup:(id:string)=>Entry|undefined,span:(text:string,r:any)=>{l:number;r:number}|null){
 d.newId=details.evento;
 d.perspective=details.perspectiva??d.perspective;
 for(const {id,kind,body,expectedRevision} of details.alteracoes){
  const entry=lookup(id);
  if((entry?.revision??0)!==expectedRevision)throw Error('Um detalhe mudou em outro aparelho. O rascunho está preservado. Confira o registro atual.');
  if(kind==='ficha'&&body){
   if(entry){d.fichaEdits.set(id,body);d.fichaOriginals.set(id,entry.body);}
   else d.newFichas.push({id,body});
  }
  if(kind==='ligacao'&&body)d.links.push({id,...body});
  if(kind==='nota'){
   const note=d.notes.find(n=>n.id===id);
   if(note){
    if(body)Object.assign(note,{texto:body.texto,classe:body.classe,dirty:true});
    else note.deleted=true;
   }else if(body)d.notes.push({id,expectedRevision,original:false,texto:body.texto,classe:body.classe,dirty:true});
  }
  if(kind==='marca'){
   const mark=d.marks.find(m=>m.id===id);
   if(!body){if(mark)mark.deleted=true;continue;}
   const review=details.revisar?.find(r=>r.id===id);
   const pos=span(d.text,body.recorte);
   const updated={modo:body.modo,alvos:body.alvos,l:pos?.l??-1,r:pos?.r??-1,review:!!review,was:review?.trecho,dirty:true};
   if(mark)Object.assign(mark,updated);
   else d.marks.push({...updated,id,expectedRevision,original:false});
  }
 }
}
