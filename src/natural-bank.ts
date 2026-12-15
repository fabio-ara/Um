import raw from './natural-bank-data.json' with {type:'json'};

export type NaturalRow={id:string;text?:string;referenceId?:string;role?:string;context?:string;[key:string]:string|undefined};
export type NaturalValue=string|string[]|NaturalRow[];
export type NaturalDetails={selected:string[];fields:Record<string,NaturalValue>;common:Record<string,string>};
export type NaturalField={id:string;key:string;label:string;prompt:string;type:string;relation_kind?:string;role_labels?:Record<string,string>;role_default?:string;columns?:{key:string;label:string}[];options?:({id?:string;value?:string;label:string}|string)[];variant_prompts?:Record<string,string>;variant_relation_kinds?:Record<string,string>};
export type NaturalRecipe={id:string;label:string;theme_ids:string[];entry_prompt:string;identity:{prompt:string};initial_detail:NaturalField;facets:NaturalField[];local_actions:{id:string;label:string;fields:NaturalField[];bind_facet?:string}[];recognition_cues:{label:string;hint:string}[];theme_presentations?:Record<string,any>;variants?:Record<string,{label:string;identity_prompt?:string}>};
export const naturalBank=raw as unknown as typeof raw&{recipes:NaturalRecipe[]};
export const naturalCollections=naturalBank.themes.flatMap(t=>t.recipe_ids.map(recipeId=>({id:t.id+'.'+recipeId,theme_id:t.id,recipeId}))).concat([{id:'common.livre',theme_id:'common',recipeId:'livre'}]);
export function naturalCollection(collectionId:string){
 const c=naturalCollections.find(c=>c.id===collectionId);if(!c)throw Error('Tipo de referência desconhecido.');
 const r=naturalBank.recipes.find(r=>r.id===c.recipeId)! as NaturalRecipe;
 const context=(r as any).context_ui?.[c.theme_id];
 return {...c,...r,id:c.id,recipeId:r.id,label:context?.label??r.label,inventory_prompt:context?.entry_prompt??r.entry_prompt,item_label:context?.identity_prompt??r.identity.prompt,hint:'Guarde nomes ou descrições. Os detalhes podem ficar para depois.'};
}
export function naturalRoute(collectionId:string,themeId:string){
 const old=naturalBank.legacy_collection_routes.find(r=>r.source_collection_id===collectionId);
 return old?{collectionId:(themeId==='common'?'common':themeId)+'.'+old.recipe_id,variant:old.variant}: {collectionId,variant:null};
}
export function naturalFields(collectionId:string){const c=naturalCollection(collectionId);return [c.initial_detail,...c.facets,...c.local_actions.flatMap(a=>a.fields)];}
export const naturalViewBank={...naturalBank,collections:naturalCollections.map(c=>naturalCollection(c.id)),primary_collection_by_theme:Object.fromEntries(naturalBank.themes.map(t=>[t.id,t.id+'.'+t.primary_recipe_id])),other_collection_id:'common.livre'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function normalizeNaturalDetails(collectionId:string,details:NaturalDetails):NaturalDetails{
 const fields:Record<string,NaturalValue>={},known=naturalFields(collectionId);
 for(const [key,value]of Object.entries(details.fields)){
  const f=known.find(f=>f.id===key);if(!f)throw Error('Campo não pertence a esta referência.');
  if(['short_text','long_text'].includes(f.type)){if(typeof value!=='string'||value.length>20000)throw Error('Relato deve ser texto de até 20.000 caracteres.');if(value.trim())fields[key]=value;continue;}
  if(!Array.isArray(value)||value.length>200)throw Error('Lista inválida. Use até 200 linhas por campo.');
  if(f.type==='explicit_multi_choice'||f.type==='ordered_name_list'){
   if(!value.every(v=>typeof v==='string'&&v.length<=20000))throw Error('Lista textual inválida.');
   if(f.type==='explicit_multi_choice'){const choices=(f.options??[]).map(v=>typeof v==='string'?v:v.id??v.value);if(!value.every(v=>choices.includes(v as string)))throw Error('Escolha não declarada.');}
   const list=(value as string[]).filter(v=>v.trim());if(list.length)fields[key]=list;continue;
  }
  const ids=new Set<string>(),rows:NaturalRow[]=[];
  for(const v of value){
   if(typeof v!=='object'||!v||!uuid.test(v.id)||ids.has(v.id))throw Error('Cada linha deve ter identidade própria.');ids.add(v.id);
   const allowed=f.type==='row_list'?['id',...(f.columns??[]).map(c=>c.key)]:['id','text','referenceId','role','context'];
   if(Object.entries(v).some(([k,x])=>!allowed.includes(k)||typeof x!=='string'||x.length>20000))throw Error('Linha inválida.');
   if(v.referenceId&&!uuid.test(v.referenceId))throw Error('Referência ligada inválida.');
   if(f.role_labels&&v.role&&!Object.hasOwn(f.role_labels,v.role))throw Error('Papel não declarado.');
   if(f.type==='relation_list'&&!v.text?.trim()&&!v.referenceId)continue;
   if(f.type==='row_list'&&!(f.columns??[]).some(c=>v[c.key]?.trim()))continue;
   rows.push({...v});
  }
  if(rows.length)fields[key]=rows;
 }
 return {selected:[],fields,common:{}};
}
export function normalizeNaturalInventory(rows:{id:string;label:string;details?:NaturalDetails}[]){
 if(rows.length>100||new Set(rows.map(r=>r.id.toLowerCase())).size!==rows.length)throw Error('Lista inválida ou identidades repetidas.');
 for(const r of rows)if(!uuid.test(r.id)||typeof r.label!=='string'||r.label.length>20000)throw Error('Identificação inválida. Use até 20.000 caracteres por referência.');
 return rows.filter(r=>r.label.trim()||Object.values(r.details?.fields??{}).some(v=>typeof v==='string'?v.trim():v.length)).map(r=>({...r,label:r.label}));
}
