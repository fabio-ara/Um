/** Original declaration types shared by canonical reading; authorization remains on each value. */
export type ReadingReference={id:string;profile_id:string;collection_id:string;theme_id:string;bank_id:string;label:string;[key:string]:any};
export type ReadingItem={id:string;guided_reference_id:string|null;profile_id:string;revision:number;value:any;semantic_state:string;guided_active?:boolean;provenance:Record<string,any>;[key:string]:any};
export type ReadingLink={source_item_id:string;target_reference_id:string|null;source_revision:number;target_label_id:string|null;target_label_revision:number|null;decision:'together'|'separate';revision:number};
export const isIdentity=(item:ReadingItem)=>['identity.label','RGC-001'].includes(item.provenance.questionId);
export const isStory=(item:ReadingItem)=>item.semantic_state==='answered'&&item.guided_active!==false&&!isIdentity(item)&&(!item.provenance.aspectId||Boolean(item.provenance.fieldId));
/** Provenance, not label text or row count, decides which stored answer is the
 *  canonical identification. identity.label always wins; RGC-001 stays as a
 *  complementary historical answer when both exist. */
export const isCanonicalIdentity=(item:ReadingItem)=>item.provenance.questionId==='identity.label';
/** Chooses the single canonical identification among live identity rows.
 *  Temporal provenance (created_at, then id) is authoritative, never the lowest
 *  uuid on its own. Shared by the list and ficha readers. */
export function selectCanonicalIdentity(items:ReadingItem[]):ReadingItem|undefined{
 const live=items.filter(i=>isIdentity(i)&&i.semantic_state==='answered'&&i.guided_active!==false);
 const pool=live.filter(isCanonicalIdentity);
 return (pool.length?pool:live).slice().sort((a,b)=>String(a.created_at??'').localeCompare(String(b.created_at??''))||String(a.id).localeCompare(String(b.id)))[0];
}
