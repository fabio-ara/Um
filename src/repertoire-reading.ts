import {concisePreview} from './repertoire-text.ts';
import type {Transaction} from './db.ts';
import {isIdentity,isStory,selectCanonicalIdentity,type ReadingReference,type ReadingItem,type ReadingLink} from './repertoire-presentation.ts';
import {naturalBank,naturalRoute,naturalCollections,naturalFields} from './natural-bank.ts';
import {guidedBank} from './guided-bank.ts';
import {isOrdinaryFragment,semanticField} from './repertoire-semantics.ts';
import {applyContentCoverage} from './repertoire-coverage.ts';
export function readingReference(r:any):ReadingReference{
 const theme=naturalBank.themes.find(t=>t.id===r.theme_id);
 const route=r.bank_id===guidedBank.bank_id?{collectionId:theme?theme.id+'.'+theme.primary_recipe_id:'common.livre',variant:null}:naturalRoute(r.collection_id,r.theme_id);
 return {...r,origin_collection_id:r.collection_id,...route,variant:r.variant??route.variant,collection_id:route.collectionId};
}
export async function readRepertoire(db:Transaction,profileId:string){
 const references=(await db.query('select * from um.guided_references where profile_id=$1 and deleted_at is null order by created_at,id',[profileId])).rows;
 const items:ReadingItem[]=(await db.query('select * from um.memory_items where profile_id=$1 order by created_at,id',[profileId])).rows;
 const links:ReadingLink[]=(await db.query('select * from um.repertoire_read_links where profile_id=$1',[profileId])).rows;
 // One canonical label per reference, chosen by provenance (identity.label over
 // RGC-001) and temporal provenance (created_at then id). A materialized
 // identity never hides a distinct older narrative.
 const labels=new Map<string,ReadingItem>();
 for(const ref of references){
  const candidates=items.filter(i=>isIdentity(i)&&i.semantic_state==='answered'&&i.guided_active!==false&&i.guided_reference_id===ref.id);
  const chosen=selectCanonicalIdentity(candidates);
  if(chosen)labels.set(ref.id,chosen);
 }
 const shown=references.map(r=>readingReference({...r,label:String(labels.get(r.id)?.value??'Relato sem nome')})).filter(r=>naturalCollections.some(c=>c.id===r.collection_id));
 // Membership is physical and versioned. Reading never guesses or changes it.
 const entries=(await db.query('select * from um.repertoire_entries where profile_id=$1 order by created_at,id',[profileId])).rows;
 const sources=(await db.query('select * from um.repertoire_sources where profile_id=$1',[profileId])).rows;
 const membership=(await db.query('select * from um.repertoire_fragments where profile_id=$1',[profileId])).rows;
 const semanticById=new Map(membership.map(m=>[m.item_id,m.semantic]));
 for(const item of items)item.semantic=semanticById.get(item.id);
 // Only a visible identity or narrative can cover another narrative. Deleted
 // references, unsupported routes and old selection controls cannot replace it.
 applyContentCoverage(items.filter(i=>(!i.guided_reference_id||shown.some(r=>r.id===i.guided_reference_id))&&(isIdentity(i)||isStory(i)&&semanticField(i).scope==='item')),membership);
 const moves=(await db.query('select * from um.repertoire_moves where profile_id=$1 order by recorded_at,id',[profileId])).rows;
 const owner=new Map(membership.map(m=>[m.item_id,m.entry_id]));
 const attached=new Map<string,string>(),groups:{reference:ReadingReference;sourceIds:string[];fragments:ReadingItem[];ambiguousTargetIds:string[];kind:string}[]=[];
 for(const entry of entries){
  const sourceIds=sources.filter(s=>s.entry_id===entry.id).map(s=>s.source_reference_id),activeRefs=shown.filter(r=>sourceIds.includes(r.id));
  const primary=activeRefs.find(r=>r.id===entry.primary_reference_id)??activeRefs[0];if(!primary)continue;
  const reference={...primary,id:entry.id,primaryReferenceId:primary.id,entryKind:entry.kind};
  for(const sourceId of sourceIds)if(sourceId!==entry.id)attached.set(sourceId,entry.id);
  const fragments=items.filter(i=>owner.get(i.id)===entry.id&&(!i.guided_reference_id||activeRefs.some(r=>r.id===i.guided_reference_id))&&(isStory(i)||isIdentity(i)&&i.semantic_state==='answered'&&i.guided_active!==false&&(i.guided_reference_id!==primary.id||entry.kind==='earlier')));
  groups.push({reference,sourceIds,fragments,ambiguousTargetIds:[],kind:entry.kind});
 }
 const reading={groups,attached,labels,standalone:items.filter(i=>!i.guided_reference_id&&i.semantic_state!=='deleted'),moves,entries,membership};
 for(const group of reading.groups){
  const rank=(item:ReadingItem)=>{
   const ref=shown.find(r=>r.id===item.guided_reference_id),fields=ref?naturalFields(ref.collection_id):[];
   return [group.sourceIds.indexOf(item.guided_reference_id??''),item.provenance.naturalVersion===1?fields.findIndex(f=>f.id===item.provenance.fieldId)+1:0,item.provenance.position??0];
  };
  group.fragments.sort((a,b)=>{const x=rank(a),y=rank(b);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];});
 }
 return {...reading,references:shown,items,links};
}
export function readingPreview(fragments:ReadingItem[]){
 const plain=fragments.find(i=>isOrdinaryFragment(i)&&typeof i.value==='string');
 return plain?concisePreview(plain.value):fragments.length?'Relato salvo':'';
}
