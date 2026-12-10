import type {Transaction} from './db.ts';
import {arrangeRepertoire,isIdentity,type ReadingReference,type ReadingItem,type ReadingLink} from './repertoire-presentation.ts';
import {naturalBank,naturalRoute,naturalCollections,naturalFields} from './natural-bank.ts';
import {guidedBank} from './guided-bank.ts';
export function readingReference(r:any):ReadingReference{
 const theme=naturalBank.themes.find(t=>t.id===r.theme_id);
 const route=r.bank_id===guidedBank.bank_id?{collectionId:theme?theme.id+'.'+theme.primary_recipe_id:'common.livre',variant:null}:naturalRoute(r.collection_id,r.theme_id);
 return {...r,origin_collection_id:r.collection_id,...route,collection_id:route.collectionId};
}
export async function readRepertoire(db:Transaction,profileId:string){
 const references=(await db.query('select * from um.guided_references where profile_id=$1 and deleted_at is null order by created_at,id',[profileId])).rows;
 const items:ReadingItem[]=(await db.query('select * from um.memory_items where profile_id=$1 order by created_at,id',[profileId])).rows;
 const links:ReadingLink[]=(await db.query('select * from um.repertoire_read_links where profile_id=$1',[profileId])).rows;
 const labels=new Map(items.filter(i=>isIdentity(i)&&i.semantic_state==='answered'&&i.guided_active!==false).map(i=>[i.guided_reference_id,i]));
 const shown=references.map(r=>readingReference({...r,label:String(labels.get(r.id)?.value??'Relato sem nome')})).filter(r=>naturalCollections.some(c=>c.id===r.collection_id));
 const reading=arrangeRepertoire(shown,items,links);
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
 const plain=fragments.find(i=>typeof i.value==='string');
 return plain?plain.value.replace(/\s+/gu,' ').slice(0,140):fragments.length?'Relato salvo':'';
}
