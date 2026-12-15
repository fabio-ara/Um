import type {Transaction} from './db.ts';
import type {Identity} from './contracts.ts';
import {ensure} from './errors.ts';
import {readRepertoire,readingPreview} from './repertoire-reading.ts';
import {concisePreview} from './repertoire-text.ts';
import {isIdentity} from './repertoire-presentation.ts';
import {semanticField} from './repertoire-semantics.ts';
import {repertoireType} from './repertoire-question-bank.ts';

const fold=(v:string)=>v.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
const plain=(v:unknown):string=>typeof v==='string'?v:Array.isArray(v)?v.map(plain).join(' '):v&&typeof v==='object'?Object.values(v).map(plain).join(' '):'';
/** A single authorized reading, before pagination. Never joins identities by name. */
export async function repertoireCollection(db:Transaction,identity:Identity,a:any){
 ensure(a.offset===0||a.epoch!==undefined,'COLLECTION_CHANGED','Atualize a busca antes de continuar.',409);
 const epoch=Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch);
 ensure(a.epoch===undefined||a.epoch===epoch,'COLLECTION_CHANGED','A coleção mudou. Atualize a busca para ver a versão atual.',409);
 const r=await readRepertoire(db,a.profileId),rows:any[]=[],covered=new Set<string>();
 const holder=!identity.study&&!identity.clientId&&identity.channel==='app'&&Boolean((await db.query('select um.private_repertoire_access($1) ok',[a.profileId])).rows[0].ok);
 const details=holder?(await db.query('select * from um.repertoire_reference_details where profile_id=$1',[a.profileId])).rows:[];
 const kind=(ref:any,d:any)=>d?.kind??({'pessoas.pessoa':'pessoa','livros.personagem':'personagem','filmes.personagem':'personagem','jogos.personagem':'personagem','lugares.lugar':'lugar'} as Record<string,string>)[ref.collection_id]??'referencia';
 const addReference=(ref:any,fragments:any[],id=ref.id)=>{
  const d=details.find(d=>d.reference_id===ref.primaryReferenceId||d.reference_id===ref.id),type=kind(ref,d);
  const active=fragments.filter(i=>!['chosen_excerpt','explanation_preferences'].includes(i.provenance?.purpose)&&i.semantic_state==='answered'&&i.guided_active!==false);
  const updated=[ref.created_at,...active.map(i=>i.updated_at)].filter(Boolean).map(t=>new Date(t).toISOString()).sort().at(-1)??'';
  rows.push({key:'reference:'+id,id,target:d?'reference':'entry',referenceId:d?.reference_id??ref.primaryReferenceId??ref.id,collectionId:ref.collection_id,themeId:ref.theme_id,kind:type,label:ref.label,preview:d?.description||readingPreview(active),updated,search:[ref.label,plain(d?.aliases),d?.description,...active.map(i=>plain(i.value))].join(' ')});
 };
 for(const g of r.groups){
  if(g.kind!=='item')continue;
  g.sourceIds.forEach(id=>covered.add(id));
  addReference(g.reference,g.fragments,g.reference.id);
 }
 // References created in the story editor are also available before any story exists.
 for(const ref of r.references)if(!covered.has(ref.id)&&!r.groups.some(g=>g.kind==='earlier'&&g.sourceIds.includes(ref.id))){addReference(ref,r.items.filter(i=>i.guided_reference_id===ref.id));covered.add(ref.id);}
 for(const i of r.items){
  if(i.semantic_state==='deleted'||i.guided_active===false)continue;
  const semantic=semanticField(i);
  if(i.guided_reference_id&&semantic.scope!=='theme'){
   if(covered.has(i.guided_reference_id)||!isIdentity(i))continue;
   const ref=r.references.find(r=>r.id===i.guided_reference_id);if(ref){addReference(ref,[i]);covered.add(ref.id);}continue;
  }
  // Course-specific projections and explanation settings are managed in preparation.
  if(['chosen_excerpt','explanation_preferences'].includes(i.provenance?.purpose))continue;
  if(!i.guided_reference_id&&r.membership.some(m=>m.item_id===i.id&&r.groups.some(g=>g.kind==='item'&&g.reference.id===m.entry_id)))continue;
  const text=plain(i.value);rows.push({key:'response:'+i.id,id:i.id,target:'response',kind:'response',label:text?concisePreview(text):i.provenance?.questionPrompt||'Resposta anterior',preview:'',themeId:i.provenance?.themeId,updated:new Date(i.updated_at??i.created_at).toISOString(),search:text});
 }
 if(holder)for(const s of (await db.query('select * from um.repertoire_stories where profile_id=$1 and deleted_at is null',[a.profileId])).rows)rows.push({key:'story:'+s.id,id:s.id,target:'story',kind:'story',label:s.title||concisePreview(s.body),preview:s.title?concisePreview(s.body):'',updated:new Date(s.updated_at).toISOString(),search:[s.title,s.body,s.time_expression].join(' ')});
 if(holder){
  const fichas=(await db.query('select * from um.repertoire_fichas where profile_id=$1',[a.profileId])).rows;
  const answers=(await db.query('select * from um.repertoire_answers where profile_id=$1 and deleted_at is null order by created_at,id',[a.profileId])).rows;
  const occasions=(await db.query('select * from um.repertoire_occasions where profile_id=$1 and deleted_at is null',[a.profileId])).rows;
  const questions=(await db.query('select * from um.repertoire_questions where profile_id=$1 and not archived',[a.profileId])).rows;
  for(const f of fichas){
   const at=rows.findIndex(r=>f.origin==='reference'?(r.referenceId??r.id)===f.source_id:r.key===`${f.origin==='memory'?'response':f.origin}:${f.source_id}`);
   const old=at>=0?rows.splice(at,1)[0]:null;if(f.deleted_at)continue;
   const type=repertoireType(f.type_id),values=answers.filter(v=>v.ficha_id===f.id),moments=occasions.filter(v=>v.ficha_id===f.id),ownQuestions=questions.filter(q=>q.ficha_id===f.id);
   const latest=[f.updated_at,...values.map(v=>v.updated_at),...moments.map(v=>v.updated_at)].map(t=>new Date(t).toISOString()).sort().at(-1)??'';
   rows.push({...old,key:'ficha:'+f.id,id:f.id,referenceId:f.id,target:'ficha',origin:f.origin,typeId:f.type_id,kind:old?.kind??type.kind,themeId:old?.themeId??type.collectionId.split('.')[0],label:old?.label??(f.origin==='self'?'Sobre mim':concisePreview(plain(values[0]?.value))||ownQuestions[0]?.prompt||type.label),preview:old?.preview??'',updated:latest,search:[old?.search??'',...values.map(v=>plain(v.value)+' '+v.question_snapshot.prompt+' '+plain(v.time)),...moments.map(v=>v.label+' '+plain(v.time)),...ownQuestions.map(q=>q.prompt)].join(' ')});
  }
 }
 const query=fold(a.search),selected=rows.filter(r=>(a.filter==='all'||a.filter==='people'&&['pessoa','personagem','animal','grupo'].includes(r.kind)||a.filter==='places'&&r.kind==='lugar')&&(!a.themeId||r.themeId===a.themeId)&&(!query||fold(r.search).includes(query))).sort((x,y)=>y.updated.localeCompare(x.updated)||x.key.localeCompare(y.key));
 ensure(Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)===epoch,'COLLECTION_CHANGED','A coleção mudou durante a leitura. Atualize a busca.',409);
 return {items:selected.slice(a.offset,a.offset+a.limit).map(({search,...r})=>r),total:selected.length,epoch,nextOffset:a.offset+a.limit<selected.length?a.offset+a.limit:null,privateStories:holder};
}
