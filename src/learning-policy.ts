/** Versioned product policy. A screen interval is not a scientific estimate of forgetting. */
export type RetrievalPolicy={version:number;distance:number;maxAtPoint:number};
export type RetrievalVariant={id:string;knowledgeId:string;prerequisiteScreenIds:string[]};
export type RetrievalState={editionId:string;traversed:string[];lastAttempt:Record<string,number>;usedVariantIds:string[];pointOffers:Record<string,string[]>};
export const initialRetrievalState=(editionId:string):RetrievalState=>({editionId,traversed:[],lastAttempt:{},usedVariantIds:[],pointOffers:{}});
export function traverseLogicalScreen(state:RetrievalState,editionId:string,screenId:string):RetrievalState{
 if(state.editionId!==editionId)throw Error('A tela pertence a outra edição.');
 return {...state,traversed:[...new Set([...state.traversed,screenId])]};
}
export function recordRetrievalAttempt(state:RetrievalState,knowledgeId:string,variantId?:string):RetrievalState{
 return {...state,lastAttempt:{...state.lastAttempt,[knowledgeId]:state.traversed.length},usedVariantIds:variantId?[...new Set([...state.usedVariantIds,variantId])]:[...state.usedVariantIds]};
}
export function offerRetrieval(state:RetrievalState,pointScreenId:string,variants:RetrievalVariant[],policy:RetrievalPolicy){
 if(!Number.isSafeInteger(policy.version)||policy.version<1||!Number.isSafeInteger(policy.distance)||policy.distance<1||policy.distance>1000||!Number.isSafeInteger(policy.maxAtPoint)||policy.maxAtPoint<1||policy.maxAtPoint>10)throw Error('Política de retomada inválida.');
 const used=new Set(state.usedVariantIds),seen=new Set(state.traversed),eligible=(knowledge:string)=>Object.hasOwn(state.lastAttempt,knowledge)&&seen.size-state.lastAttempt[knowledge]>=policy.distance;
 const candidates=variants.filter(v=>eligible(v.knowledgeId)&&v.prerequisiteScreenIds.every(id=>seen.has(id))).sort((a,b)=>a.knowledgeId<b.knowledgeId?-1:a.knowledgeId>b.knowledgeId?1:a.id<b.id?-1:a.id>b.id?1:0);
 const exhaustedKnowledgeIds=[...new Set(candidates.map(v=>v.knowledgeId))].filter(k=>!variants.some(v=>v.knowledgeId===k&&!used.has(v.id)));
 // Freeze the finite offer for this point; completing one does not refill it indefinitely.
 const prior=state.pointOffers[pointScreenId],knowledge=new Set<string>();
 const selected=prior??candidates.filter(v=>{if(used.has(v.id)||knowledge.has(v.knowledgeId))return false;knowledge.add(v.knowledgeId);return true;}).slice(0,policy.maxAtPoint).map(v=>v.id);
 return {state:{...state,pointOffers:{...state.pointOffers,[pointScreenId]:selected}},variantIds:selected.filter(id=>!used.has(id)),exhaustedKnowledgeIds};
}
export type SharedBlockPosition={curriculumVersionId:string;learningBlockId:string;editionId:string;sequence:number;observedAt:string;receivedAt:string;online:boolean;completedScreens:number;totalScreens:number;sequenceByEdition?:Record<string,number>};
function fresh(position:SharedBlockPosition,now:Date){const at=Date.parse(position.observedAt),age=now.getTime()-at;return position.online&&Number.isFinite(age)&&age>=-5000&&age<=60000;}
export function acceptBlockPosition(previous:SharedBlockPosition|null,incoming:SharedBlockPosition,now:Date):SharedBlockPosition{
 const observed=Date.parse(incoming.observedAt);if(!Number.isFinite(observed)||!Number.isFinite(now.getTime())||!Number.isSafeInteger(incoming.sequence)||incoming.sequence<1||!Number.isSafeInteger(incoming.completedScreens)||!Number.isSafeInteger(incoming.totalScreens)||incoming.completedScreens<0||incoming.totalScreens<1||incoming.completedScreens>incoming.totalScreens)throw Error('Posição de bloco inválida.');
 const watermarks={...previous?.sequenceByEdition,...(previous?{[previous.editionId]:previous.sequence}:{})};
 if(previous){const previousAt=Date.parse(previous.observedAt);if(incoming.sequence<=(watermarks[incoming.editionId]??0)||previousAt<=now.getTime()+5000&&observed<previousAt)return structuredClone(previous);}
 return {...incoming,receivedAt:now.toISOString(),online:fresh(incoming,now),sequenceByEdition:{...watermarks,[incoming.editionId]:incoming.sequence}};
}
export function blockCoincidence(a:SharedBlockPosition,b:SharedBlockPosition,now:Date):'same_block'|'different_block'|'incompatible'|'last_known'{
 if(a.curriculumVersionId!==b.curriculumVersionId)return 'incompatible';
 if(!fresh(a,now)||!fresh(b,now))return 'last_known';
 return a.learningBlockId===b.learningBlockId?'same_block':'different_block';
}
