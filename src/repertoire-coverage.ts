/** A display consolidation never changes the original value or its permission.
 * It is valid only while every source stays active, at the reviewed revision,
 * in the same canonical item. A subsequent edit makes the original reappear. */
export type ContentCoverage={version:1;sourceRevision:number;method:'same_value'|'reviewed_overlap';by:{itemId:string;revision:number}[]};
export function applyContentCoverage(items:any[],membership:any[]){
 const byId=new Map(items.map(i=>[i.id,i])),members=new Map(membership.map(m=>[m.item_id,m]));
 const live=(item:any)=>item?.semantic_state==='answered'&&item.guided_active!==false;
 for(const item of items){
  delete item.readingCovered;
  const member=members.get(item.id),proof=member?.coverage as ContentCoverage|undefined;
  if(!proof||proof.version!==1||!['same_value','reviewed_overlap'].includes(proof.method)||!live(item)||proof.sourceRevision!==item.revision||!Array.isArray(proof.by)||!proof.by.length)continue;
  const valid=proof.by.every(part=>{
   if(!part||typeof part.itemId!=='string'||!Number.isSafeInteger(part.revision)||part.revision<1)return false;
   const target=byId.get(part.itemId),other=members.get(part.itemId);
   return part.itemId!==item.id&&live(target)&&target.revision===part.revision&&other?.profile_id===member.profile_id&&other?.entry_id===member.entry_id&&!other.coverage&&(proof.method!=='same_value'||JSON.stringify(target.value)===JSON.stringify(item.value));
  });
  if(valid)item.readingCovered=true;
 }
}
