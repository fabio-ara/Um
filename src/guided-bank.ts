import {z} from 'zod';
import {guidedBankData} from './guided-bank-data.ts';

export type Condition=null|{all:Condition[]}|{any:Condition[]}|{question_id:string;operator:'equals'|'includes'|'answered';value?:string};
const condition:z.ZodType<Condition>=z.lazy(()=>z.union([z.null(),z.strictObject({all:z.array(condition).min(1)}),z.strictObject({any:z.array(condition).min(1)}),z.strictObject({question_id:z.string(),operator:z.enum(['equals','includes','answered']),value:z.string().optional()})]));
const option=z.strictObject({id:z.string().min(1),label:z.string().min(1),exclusive:z.boolean().optional()});
const question=z.strictObject({id:z.string().min(1),version:z.number().int().positive().default(1),theme_id:z.string(),scope:z.enum(['reference','theme']),order:z.number().int(),stage:z.string(),type:z.enum(['short_text','long_text','single','multi']),prompt:z.string().min(1),required:z.literal(false),when:condition,memory_target:z.string(),authoring_use:z.string(),hint:z.string().optional(),options:z.array(option).optional(),allow_custom:z.boolean().optional()});
export type GuidedQuestion=z.infer<typeof question>;
export type GuidedValue=string|string[]|{choices:string[];custom:string};
export type GuidedAnswer={referenceId:string;questionId:string;questionVersion:number;state:string;value:unknown;variantId?:string|null;themeId?:string|null};
export type GuidedBank=Omit<typeof guidedBankData,'questions'>&{questions:GuidedQuestion[]};
const dependencies=(c:Condition):string[]=>!c?[]:'all' in c?c.all.flatMap(dependencies):'any' in c?c.any.flatMap(dependencies):[c.question_id];
const atoms=(c:Condition):Exclude<Condition,null|{all:Condition[]}|{any:Condition[]}>[]=>!c?[]:'all' in c?c.all.flatMap(atoms):'any' in c?c.any.flatMap(atoms):[c];

/** Validate editorial data before either client or server uses it. No executable expressions. */
export function validateGuidedBank(data:typeof guidedBankData):GuidedBank {
 const questions=data.questions.map(q=>question.parse(q)),map=new Map(questions.map(q=>[q.id,q]));
 if(map.size!==questions.length)throw Error('Pergunta duplicada no banco.');
 const themes=new Set(data.themes.map(t=>t.id));if(themes.size!==data.themes.length||data.themes.some(t=>!t.id||!t.label))throw Error('Tema inválido ou duplicado.');
 for(const q of questions){
  if(q.theme_id!=='common'&&!data.themes.some(t=>t.id===q.theme_id))throw Error('Tema inexistente.');
  if(['single','multi'].includes(q.type)?!q.options?.length:!!q.options||q.allow_custom)throw Error('Tipo e alternativas incompatíveis.');
  if(q.type==='single'&&q.allow_custom)throw Error('Alternativa própria exige a representação multi.');
  if(new Set(q.options?.map(o=>o.id)).size!==(q.options?.length??0))throw Error('Alternativa duplicada.');
  for(const a of atoms(q.when)){
   const source=map.get(a.question_id);if(!source)throw Error('Dependência inexistente.');
   if(q.scope==='theme'&&source.scope==='reference')throw Error('Uma condição temática não pode herdar outra instância de referência.');
   if(source.theme_id!=='common'&&source.theme_id!==q.theme_id)throw Error('Dependência de outro tema.');
   if(a.operator==='answered'){if(a.value!==undefined)throw Error('answered não recebe valor.');}
   else if(source.type!==(a.operator==='equals'?'single':'multi')||!source.options?.some(o=>o.id===a.value))throw Error('Condição incompatível com a pergunta.');
  }
 }
 const visited=new Set<string>(),stack=new Set<string>();
 const visit=(id:string)=>{if(stack.has(id))throw Error('Ciclo no banco.');if(visited.has(id))return;stack.add(id);for(const dep of dependencies(map.get(id)!.when))visit(dep);stack.delete(id);visited.add(id);};questions.forEach(q=>visit(q.id));
 const routes=data.recommended_routes,reachable=new Set<string>();
 const checkId=(id:string)=>{if(!map.has(id))throw Error('Pergunta inexistente em uma rota.');reachable.add(id);};
 const walk=(v:unknown,key='')=>{if(Array.isArray(v)){if(key.endsWith('_ids'))for(const id of v)checkId(String(id));else v.forEach(x=>walk(x));}else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))walk(x,k);else if(typeof v==='string'&&(key.endsWith('question_id')||['theme_entry_id','reference_kind_id'].includes(key)))checkId(v);};
 walk(routes);for(const [theme,id] of Object.entries(routes.opening_choice.question_by_theme)){if(!themes.has(theme)||!map.has(id)||map.get(id)!.theme_id!==theme)throw Error('Entrada de tema inválida.');checkId(id);}
 for(const block of routes.optional_blocks){
  const ids=[block.theme_entry_id,block.reference_kind_id,...block.familiarity_candidate_ids,...block.relation_candidate_ids,...block.detail_candidate_ids].filter((id):id is string=>id!==null);
  if(!themes.has(block.theme_id)||ids.some(id=>map.get(id)?.theme_id!==block.theme_id))throw Error('Aprofundamento pertence a outro tema.');
 }
 if(questions.some(q=>!reachable.has(q.id)))throw Error('Pergunta sem percurso disponível.');
 if(routes.core_reference.question_ids.length+1>5||routes.own_reference.question_ids.length>5||new Set(routes.core_reference.question_ids).size!==routes.core_reference.question_ids.length)throw Error('Núcleo inicial inválido.');
 const variants=routes.concrete_follow_up,source=map.get(variants.selection_question_id)!;
 if(new Set(variants.variant_priority).size!==variants.variant_priority.length||variants.variant_priority.some(id=>!source.options?.some(o=>o.id===id)||!variants.variant_prompts.some(v=>v.source_option_id===id)))throw Error('Variante concreta inválida.');
 return {...data,questions};
}
export const guidedBank=validateGuidedBank(guidedBankData);
export const guidedQuestion=(id:string,bank=guidedBank)=>bank.questions.find(q=>q.id===id);
export const guidedQuestionKey=(referenceId:string,questionId:string,version=1)=>`RG:${referenceId}:${questionId}:${version}`;
export function choicesOf(value:unknown):string[]{return Array.isArray(value)?value as string[]:value&&typeof value==='object'&&'choices' in value?(value as {choices:string[]}).choices:[];}

/** Exact, documented equality: choices are a set; text is trimmed, never interpreted. */
export function normalizeGuidedValue(q:GuidedQuestion,value:unknown):GuidedValue {
 if(q.type==='short_text'||q.type==='long_text'){
  if(typeof value!=='string'||!value.trim())throw Error('Escreva uma resposta ou use Outras opções para pular.');
  if(value.trim().length>(q.type==='short_text'?2000:20000))throw Error('O texto ultrapassou o tamanho disponível para este campo.');
  return value.trim();
 }
 if(q.type==='single'){
  const v=z.string().parse(value);if(!q.options?.some(o=>o.id===v))throw Error('Escolha uma das alternativas.');return v;
 }
 const v=Array.isArray(value)?{choices:z.array(z.string()).parse(value),custom:''}:z.strictObject({choices:z.array(z.string()),custom:z.string().trim().max(2000)}).parse(value);
 if(new Set(v.choices).size!==v.choices.length||v.choices.some(id=>!q.options?.some(o=>o.id===id)))throw Error('Alternativas inválidas.');
 if(v.custom&&!q.allow_custom)throw Error('Esta pergunta não admite alternativa própria.');
 if(!v.choices.length&&!v.custom)throw Error('Selecione uma alternativa, escreva a sua ou pule.');
 if(v.choices.some(id=>q.options?.some(o=>o.id===id&&o.exclusive))&&(v.choices.length!==1||v.custom))throw Error('A alternativa exclusiva não pode ser combinada.');
 const choices=[...v.choices].sort();return v.custom?{choices,custom:v.custom}:choices;
}

/** A branch only sees confirmed answers in this reference; historic descendants do not reopen it. */
export function guidedEligibility(referenceId:string,themeId:string|null,answers:readonly GuidedAnswer[],bank=guidedBank){
 // Resolve the latest declaration before checking its state. A newer absence
 // must suppress an older answer, rather than make that answer current again.
 const latest=new Map(answers.filter(a=>(a.referenceId===referenceId||guidedQuestion(a.questionId,bank)?.scope==='theme'&&a.themeId===themeId)&&a.questionVersion===guidedQuestion(a.questionId,bank)?.version).map(a=>[a.questionId,a]));
 const current=new Map([...latest].filter(([,a])=>a.state==='answered'));
 const memo=new Map<string,boolean>(),checking=new Set<string>();
 const evaluate=(c:Condition):boolean=>!c?true:'all' in c?c.all.every(evaluate):'any' in c?c.any.some(evaluate):(()=>{
  const a=current.get(c.question_id);if(!a||!eligible(c.question_id))return false;
  if(c.operator==='answered')return true;
  return c.operator==='equals'?a.value===c.value:choicesOf(a.value).includes(c.value!);
 })();
 const eligible=(id:string):boolean=>{
  if(memo.has(id))return memo.get(id)!;if(checking.has(id))return false;checking.add(id);
  const q=guidedQuestion(id,bank);let ok=!!q&&(q.theme_id==='common'||q.theme_id===themeId)&&evaluate(q.when);
  // RGC-008 variants are different prompts, not interchangeable old answers.
  const a=current.get(id);if(ok&&id==='RGC-008'&&a?.variantId){const v=bank.recommended_routes.concrete_follow_up.variant_priority.find(v=>choicesOf(current.get('RGC-007')?.value).includes(v));ok=v===a.variantId;}
  checking.delete(id);memo.set(id,ok);return ok;
 };
 return {eligible,effective:(id:string)=>eligible(id)?current.get(id):undefined};
}
export function presentedQuestion(id:string,themeId:string|null,answers:readonly GuidedAnswer[],referenceId:string,bank=guidedBank){
 const q=guidedQuestion(id,bank);if(!q)throw Error('Pergunta indisponível.');
 let prompt=q.prompt,hint=q.hint,variantId:string|null=null;
 if(id==='RGC-001'&&themeId){const named=bank.recommended_routes.named_reference;prompt=(named.prompt_by_theme as Record<string,string>)[themeId]??prompt;hint=(named.hint_by_theme as Record<string,string>)[themeId]??named.hint;variantId=themeId;}
 if(id==='RGC-008'){
  const routes=bank.recommended_routes.concrete_follow_up,a=guidedEligibility(referenceId,themeId,answers,bank).effective('RGC-007');
  const selected=routes.variant_priority.find(v=>choicesOf(a?.value).includes(v)),variant=routes.variant_prompts.find(v=>v.source_option_id===selected);
  if(variant){prompt=variant.prompt;hint=variant.hint;variantId=variant.source_option_id;}
 }
 return {...q,prompt,...(hint?{hint}:{}),variantId};
}
export function initialGuidedSession(themeId:string|null,answers:readonly GuidedAnswer[],referenceId:string){
 const opening=(guidedBank.recommended_routes.opening_choice.question_by_theme as Record<string,string>)[themeId??''];
 return [...(opening&&!guidedEligibility(referenceId,themeId,answers).effective(opening)?[opening]:[]),...guidedBank.recommended_routes.core_reference.question_ids];
}
