import {repertoireSubjectLabel as subjectLabel} from './repertoire-display.ts';
import type {Transaction} from './db.ts';
import type {Identity} from './contracts.ts';
import {ensure} from './errors.ts';
import {readRepertoire} from './repertoire-reading.ts';
import {isIdentity} from './repertoire-presentation.ts';
import {semanticField} from './repertoire-semantics.ts';
import {repertoireType} from './repertoire-question-bank.ts';

const fold=(v:string)=>v.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
const words=(v:unknown):string=>typeof v==='string'?v:typeof v==='number'?String(v):Array.isArray(v)?v.map(words).join(' '):v&&typeof v==='object'?Object.entries(v).filter(([k])=>k!=='id'&&!k.endsWith('Id')).map(([,x])=>words(x)).join(' '):'';
type Destination={answerId?:string;occasionId?:string|null;label:string};
type SearchPart={text:string;destination?:Destination};
type CollectionRow={key:string;id:string;target:string;label:string;preview:string;updated:string;parts:SearchPart[];[key:string]:any};
const activeItem=(i:any)=>!['chosen_excerpt','explanation_preferences'].includes(i.provenance?.purpose)&&i.semantic_state==='answered'&&i.guided_active!==false;

/** List projections carry names and authorized destinations, never body previews.
 * Searchable private values remain on the server, under the same profile scope. */
export async function repertoireCollection(db:Transaction,identity:Identity,a:any){
 ensure(a.offset===0||a.epoch!==undefined,'COLLECTION_CHANGED','Atualize a busca antes de continuar.',409);
 const epoch=Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch);
 ensure(a.epoch===undefined||a.epoch===epoch,'COLLECTION_CHANGED','A coleção mudou. Atualize a busca para ver a versão atual.',409);
 const r=await readRepertoire(db,a.profileId),rows:CollectionRow[]=[],covered=new Set<string>();
 const holder=!identity.study&&!identity.clientId&&identity.channel==='app'&&Boolean((await db.query('select um.private_repertoire_access($1) ok',[a.profileId])).rows[0].ok);
 const details=holder?(await db.query('select * from um.repertoire_reference_details where profile_id=$1',[a.profileId])).rows:[];
 const kind=(ref:any,d:any)=>d?.kind??({'pessoas.pessoa':'pessoa','livros.personagem':'personagem','filmes.personagem':'personagem','jogos.personagem':'personagem','lugares.lugar':'lugar'} as Record<string,string>)[ref.collection_id]??'referencia';
 const addReference=(ref:any,fragments:any[],id=ref.id)=>{
  const d=details.find(d=>d.reference_id===ref.primaryReferenceId||d.reference_id===ref.id),type=kind(ref,d),active=fragments.filter(activeItem);
  const updated=[ref.created_at,...active.map(i=>i.updated_at)].filter(Boolean).map(t=>new Date(t).toISOString()).sort().at(-1)??'';
  rows.push({key:'reference:'+id,id,target:d?'reference':'entry',referenceId:d?.reference_id??ref.primaryReferenceId??ref.id,collectionId:ref.collection_id,themeId:ref.theme_id,kind:type,label:subjectLabel(ref.label,type,!!d?.metadata?.chosenTitle),preview:'',updated,parts:[{text:[ref.label,words(d?.aliases),d?.description].join(' ')},...active.map((i,n)=>({text:words(i.value),destination:{answerId:i.id,occasionId:null,label:isIdentity(i)?'Identificação':`Informação ${n+1}`}}))]});
 };
 for(const g of r.groups){if(g.kind!=='item')continue;g.sourceIds.forEach(id=>covered.add(id));addReference(g.reference,g.fragments,g.reference.id);}
 for(const ref of r.references)if(!covered.has(ref.id)&&!r.groups.some(g=>g.kind==='earlier'&&g.sourceIds.includes(ref.id))){addReference(ref,r.items.filter(i=>i.guided_reference_id===ref.id));covered.add(ref.id);}
 for(const i of r.items){
  if(i.semantic_state==='deleted'||i.guided_active===false)continue;
  const semantic=semanticField(i);
  if(i.guided_reference_id&&semantic.scope!=='theme'){
   if(covered.has(i.guided_reference_id)||!isIdentity(i))continue;
   const ref=r.references.find(r=>r.id===i.guided_reference_id);if(ref){addReference(ref,[i]);covered.add(ref.id);}continue;
  }
  if(['chosen_excerpt','explanation_preferences'].includes(i.provenance?.purpose))continue;
  if(!i.guided_reference_id&&r.membership.some(m=>m.item_id===i.id&&r.groups.some(g=>g.kind==='item'&&g.reference.id===m.entry_id)))continue;
  rows.push({key:'response:'+i.id,id:i.id,target:'response',kind:'response',label:typeof i.provenance?.collectionTitle==='string'?i.provenance.collectionTitle:'Resposta guardada',preview:'',themeId:i.provenance?.themeId,updated:new Date(i.updated_at??i.created_at).toISOString(),parts:[{text:words(i.value),destination:{answerId:i.id,occasionId:null,label:'Resposta'}}]});
 }
 if(holder)for(const s of (await db.query('select * from um.repertoire_stories where profile_id=$1 and deleted_at is null',[a.profileId])).rows)rows.push({key:'story:'+s.id,id:s.id,target:'story',kind:'story',label:s.title||'Lembrança sem título',preview:'',updated:new Date(s.updated_at).toISOString(),parts:[{text:s.title??''},{text:[s.body,s.time_expression].join(' '),destination:{answerId:s.id,occasionId:null,label:'Lembrança'}}]});
 if(holder){
  const fichas=(await db.query('select * from um.repertoire_fichas where profile_id=$1',[a.profileId])).rows;
  const answers=(await db.query('select * from um.repertoire_answers where profile_id=$1 and deleted_at is null order by created_at,id',[a.profileId])).rows;
  const projections=(await db.query('select legacy_memory_id from um.repertoire_answers where profile_id=$1 and legacy_memory_id is not null',[a.profileId])).rows.map(v=>v.legacy_memory_id);
  const occasions=(await db.query('select * from um.repertoire_occasions where profile_id=$1 and deleted_at is null order by created_at,id',[a.profileId])).rows;
  const questions=(await db.query('select * from um.repertoire_questions where profile_id=$1 and not archived',[a.profileId])).rows;
  for(const f of fichas){
   const at=rows.findIndex(r=>f.origin==='reference'?(r.referenceId??r.id)===f.source_id:r.key===`${f.origin==='memory'?'response':f.origin}:${f.source_id}`);
   const old=at>=0?rows.splice(at,1)[0]:null;if(f.deleted_at)continue;
   const type=repertoireType(f.type_id),values=answers.filter(v=>v.ficha_id===f.id),moments=occasions.filter(v=>v.ficha_id===f.id),ownQuestions=questions.filter(q=>q.ficha_id===f.id);
   const latest=[f.updated_at,...values.map(v=>v.updated_at),...moments.map(v=>v.updated_at)].map(t=>new Date(t).toISOString()).sort().at(-1)??'';
   const parts:SearchPart[]=(old?.parts??[]).filter(part=>!part.destination?.answerId||!projections.includes(part.destination.answerId));
   for(const [n,v] of values.entries())parts.push({text:[words(v.value),v.question_snapshot.prompt,words(v.time)].join(' '),destination:{answerId:v.id,occasionId:v.occasion_id,label:v.question_id==='identity.label'?'Identificação':`Informação ${n+1}`}});
   for(const [n,v] of moments.entries())parts.push({text:[v.label,words(v.time)].join(' '),destination:{occasionId:v.id,label:`Momento ${n+1}`}});
   for(const q of ownQuestions)parts.push({text:q.prompt,destination:{occasionId:q.occasion_id,label:'Pergunta guardada'}});
   rows.push({...old,key:old?.key??(f.origin==='reference'?'reference:'+f.source_id:f.origin==='story'?'story:'+f.source_id:f.origin==='memory'?'response:'+f.source_id:'ficha:'+f.id),id:f.id,referenceId:f.id,target:'ficha',origin:f.origin,typeId:f.type_id,kind:old?.kind??type.kind,themeId:old?.themeId??type.collectionId.split('.')[0],label:old?.label??(f.origin==='self'?'Sobre mim':type.label),preview:'',updated:latest,parts});
  }
 }
 // Neutral distinctions never reuse a private answer as a collection preview.
 const grouped=new Map<string,CollectionRow[]>();for(const row of rows){const group=grouped.get(row.label)??[];group.push(row);grouped.set(row.label,group);row.parts.push({text:row.label});}
 for(const group of grouped.values())for(const [n,row] of group.sort((a,b)=>a.key.localeCompare(b.key)).entries())if(group.length>1||['Resposta guardada','Lembrança sem título'].includes(row.label))row.hint=`${new Date(row.updated).toLocaleDateString('pt-BR',{timeZone:'UTC'})} · Registro ${n+1}`;
 const query=fold(a.search),selected=rows.filter(r=>(a.filter==='all'||a.filter==='people'&&['pessoa','personagem','animal','grupo'].includes(r.kind)||a.filter==='places'&&r.kind==='lugar')&&(!a.themeId||r.themeId===a.themeId)&&(!query||r.parts.some(p=>fold(p.text).includes(query)))).sort((x,y)=>y.updated.localeCompare(x.updated)||x.key.localeCompare(y.key));
 ensure(Number((await db.query('select um.memory_epoch($1) epoch',[a.profileId])).rows[0].epoch)===epoch,'COLLECTION_CHANGED','A coleção mudou durante a leitura. Atualize a busca.',409);
 const items=selected.slice(a.offset,a.offset+a.limit).map(({parts,...row})=>{
  const matches=query?parts.filter(p=>p.destination&&fold(p.text).includes(query)).map(p=>p.destination!):[];
  const unique=matches.filter((m,n)=>matches.findIndex(x=>x.answerId===m.answerId&&x.occasionId===m.occasionId)===n);
  return {...row,matches:unique};
 });
 return {items,total:selected.length,epoch,nextOffset:a.offset+a.limit<selected.length?a.offset+a.limit:null,privateStories:holder};
}
