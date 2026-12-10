/** Student-only reading arrangement. Never creates declarations, grants or author context. */
export type ReadingReference={id:string;profile_id:string;collection_id:string;theme_id:string;bank_id:string;label:string;[key:string]:any};
export type ReadingItem={id:string;guided_reference_id:string|null;profile_id:string;revision:number;value:any;semantic_state:string;guided_active?:boolean;provenance:Record<string,any>;[key:string]:any};
export type ReadingLink={source_item_id:string;target_reference_id:string|null;source_revision:number;target_label_id:string|null;target_label_revision:number|null;decision:'together'|'separate';revision:number};
const normalized=(text:string)=>text.normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('pt-BR');
export const isIdentity=(item:ReadingItem)=>['identity.label','RGC-001'].includes(item.provenance.questionId);
export const isStory=(item:ReadingItem)=>item.semantic_state==='answered'&&item.guided_active!==false&&!isIdentity(item)&&(!item.provenance.aspectId||Boolean(item.provenance.fieldId));

/** Only this narrow, explicit old food declaration supports automatic attachment.
 * A name match by itself never merges homonyms. No splitting, accent removal,
 * culture/role inference or matching across profiles, themes or object kinds.
 */
export function explicitFoodName(text:string):string|null{
 if(/[\r\n]/u.test(text))return null;
 const match=normalized(text).match(/^(?:eu )?gosto (?:de|do|da)\s+(.+?)(?:[.!]?|,\s+que\s+(?:é|e|leva|tem|contém|contem)\s+.+)$/u);
 if(!match)return null;
 const name=match[1].trim();
 return name&&!/[;,\n.!?]/u.test(name)&&! /\b(?:e|ou|mas|não|nao|prefiro)\b/u.test(name)?name:null;
}

export function arrangeRepertoire(references:ReadingReference[],items:ReadingItem[],links:ReadingLink[]=[]){
 const byId=new Map(references.map(r=>[r.id,r]));
 items=items.filter(i=>!i.guided_reference_id||byId.get(i.guided_reference_id)?.profile_id===i.profile_id);
 const identities=items.filter(i=>isIdentity(i)&&i.semantic_state==='answered'&&i.guided_active!==false);
 const identityCounts=new Map<string,number>();for(const i of identities)identityCounts.set(i.guided_reference_id!,(identityCounts.get(i.guided_reference_id!)??0)+1);
 // More than one live identity is uncertain, even when their text is equal.
 const labels=new Map(identities.filter(i=>identityCounts.get(i.guided_reference_id!)===1).map(i=>[i.guided_reference_id!,i]));
 const itemById=new Map(items.map(i=>[i.id,i]));
 const decisions=new Map(links.map(l=>[l.source_item_id,l]));
 const attached=new Map<string,string>();
 const reasons=new Map<string,'explicit-food-statement'|'student-choice'>();
 const ambiguous=new Map<string,string[]>();
 for(const source of references){
  const label=labels.get(source.id);if(!label)continue;
  const decision=decisions.get(label.id);
  if(decision){
   if(decision.decision==='separate')continue;
   const target=byId.get(decision.target_reference_id??''),targetLabel=labels.get(target?.id??'');
   if(target&&target.profile_id===source.profile_id&&target.id!==source.id&&label.revision===decision.source_revision&&targetLabel?.id===decision.target_label_id&&targetLabel.revision===decision.target_label_revision){attached.set(source.id,target.id);reasons.set(source.id,'student-choice');}
   // An outdated choice never silently becomes an automatic new choice.
   continue;
  }
  if(source.bank_id!=='UM-REPERTORIO-GUIADO-20261207'||source.theme_id!=='cozinha'||source.collection_id!=='cozinha.comida')continue;
  const name=explicitFoodName(source.label);if(!name)continue;
  const candidates=references.filter(target=>target.id!==source.id&&target.profile_id===source.profile_id&&target.theme_id===source.theme_id&&target.collection_id===source.collection_id&&target.bank_id!=='UM-REPERTORIO-GUIADO-20261207'&&labels.has(target.id)&&normalized(target.label)===name);
  if(candidates.length===1){attached.set(source.id,candidates[0].id);reasons.set(source.id,'explicit-food-statement');}
  else if(candidates.length>1)ambiguous.set(source.id,candidates.map(r=>r.id));
 }
 // No chains or cycles: every displayed group has a real, visible canonical card.
 for(const [source,target] of [...attached])if(attached.has(target)){attached.delete(source);reasons.delete(source);}
 const groups=references.filter(r=>!attached.has(r.id)).map(reference=>{
  const sourceIds=[reference.id,...[...attached].filter(([,target])=>target===reference.id).map(([source])=>source)];
  const sourceSet=new Set(sourceIds);
  const fragments=items.filter(i=>i.profile_id===reference.profile_id&&sourceSet.has(i.guided_reference_id??'')&&(isStory(i)||i.guided_reference_id!==reference.id&&isIdentity(i)&&i.semantic_state==='answered'&&i.guided_active!==false));
  // A narrative used as an old title is still a saved statement, including when unpaired.
  const title=labels.get(reference.id);
  if(title&&reference.bank_id==='UM-REPERTORIO-GUIADO-20261207'&&explicitFoodName(reference.label)&&!fragments.some(i=>i.id===title.id))fragments.unshift(title);
  return {reference,sourceIds,fragments,ambiguousTargetIds:ambiguous.get(reference.id)??[]};
 });
 const standalone=items.filter(i=>!i.guided_reference_id&&i.semantic_state!=='deleted');
 const looseAttachments=links.filter(l=>l.decision==='together'&&l.target_reference_id&&byId.has(l.target_reference_id)&&!attached.has(l.target_reference_id)).filter(l=>{
  const source=itemById.get(l.source_item_id),label=labels.get(l.target_reference_id!);
  return source&&!source.guided_reference_id&&source.semantic_state==='answered'&&source.revision===l.source_revision&&label?.id===l.target_label_id&&label.revision===l.target_label_revision&&source.profile_id===byId.get(l.target_reference_id!)?.profile_id;
 });
 for(const link of looseAttachments)groups.find(g=>g.reference.id===link.target_reference_id)!.fragments.push(itemById.get(link.source_item_id)!);
 return {groups,attached,reasons,ambiguous,labels,standalone,looseAttachments};
}
