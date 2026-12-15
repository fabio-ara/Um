import {naturalBank} from '../natural-bank.ts';
import {profileBank} from '../profile-bank.ts';
type Item={id?:string;question_key:string;value:unknown;provenance?:Record<string,any>;bank_version?:string;revision:number};
const fields:Record<string,string>={repertoire:'Repertório registrado anteriormente',context:'Contexto pessoal',knowledge:'Conhecimentos declarados',experience:'Experiência',education:'Formação',interests:'Interesses'};
const origins:Record<string,string>={holder_app:'Resposta do estudante no Um',holder_code:'Resposta do estudante pelo acesso de estudo',holder_declaration:'Declaração do titular',administrator_report:'Relato do administrador',inference:'Inferência registrada',legacy_unknown:'Registro anterior de origem não identificada',holder_legacy_form:'Resposta de formulário anterior',account_app:'Resposta no aplicativo',study_session:'Resposta pelo acesso de estudo',course_evaluation_response:'Resposta a uma atividade avaliativa'};
export function memoryLabel(item:Item,references:readonly Item[]=[]):string{if(item.provenance?.purpose==='chosen_excerpt')return 'Versão escolhida para este curso';if(item.question_key.startsWith('reference:'))return (item.value as any)?.name??'Referência separada';if(item.question_key.startsWith('QFP-14:')){const value=item.value as any,ref=references.find(r=>r.id===(value?.referenceId??item.question_key.split(':')[1]));const name=ref?(value?.referenceIndex!==undefined&&Array.isArray(ref.value)?(ref.value[value.referenceIndex] as any)?.name:(ref.question_key.startsWith('QFP-14:')?'Referência':memoryLabel(ref))):undefined;return name?'Familiaridade — '+name:'Declaração de familiaridade';}const field=item.provenance?.profileField;return profileBank.questions.find(q=>q.id===item.question_key)?.prompt??(field?fields[field]??field:item.provenance?.questionPrompt)??'Registro anterior';}
export function memoryValue(item:Item):string{
 if(item.provenance?.bankId==='UM-REPERTORIO-CONCRETO-20261207'){
  if(item.value==='selected_without_detail')return 'Tema marcado, sem texto adicional';
  if(item.value==='selected')return 'Tema marcado; o texto aparece nas respostas seguintes';
 }
 const question=profileBank.questions.find(q=>q.id===item.question_key);
 const options=item.provenance?.questionOptions?.length?item.provenance.questionOptions:(question&&'options' in question?question.options:[]),label=(v:unknown)=>options.find((o:any)=>o.id===v)?.label??String(v);
 if(item.value==null)return '';
 if(item.question_key==='QFP-15')return Array.isArray(item.value)?`${item.value.length} itens que você escolheu manter somente para si.`:'Sua escolha de privacidade foi preservada.';
 if(item.provenance?.purpose==='explanation_preferences'){const v=item.value as any;return ['Preferências declaradas: '+(v.preferences||'Nenhuma'),v.sample?'Trecho próprio selecionado: '+v.sample:'Sem amostra de texto'].join('\n\n');}
 if(item.provenance?.naturalVersion===1&&typeof item.value==='object'&&!Array.isArray(item.value)){
  const v=item.value as Record<string,string>,field=naturalBank.recipes.flatMap(r=>[r.initial_detail,...r.facets,...r.local_actions.flatMap(a=>a.fields??[])]).find(f=>f.id===item.provenance?.fieldId) as any;
  if(field?.type==='row_list')return (field.columns??[]).map((c:any)=>v[c.key]?c.label+': '+v[c.key]:'').filter(Boolean).join(' — ');
  return [v.text,v.role?(field?.role_labels?.[v.role]??({performer:'Canta ou toca',composer:'Compõe',author:'Autoria',unspecified:'Ligação não informada'} as any)[v.role]??v.role):'',v.context].filter(Boolean).join(' — ');
 }

 if(Array.isArray(item.value))return item.value.map(v=>v&&typeof v==='object'?`${(v as any).name??''}${(v as any).description?' — '+(v as any).description:''}`:label(v)).join('; ');
 if(typeof item.value==='object'){const v=item.value as any;if(Array.isArray(v.choices)&&typeof v.custom==='string')return [...v.choices.map(label),v.custom].join('; ');if(typeof v.name==='string')return v.name+(v.description?' — '+v.description:'');if(typeof v.referenceId==='string'&&typeof v.level==='string')return profileBank.questions.find(q=>q.id==='QFP-14')?.options?.find((o:any)=>o.id===v.level)?.label??'Declaração de familiaridade registrada';return 'Registro disponível para consulta';}
 return label(item.value);
}
export function memoryOrigin(item:Item){return origins[item.provenance?.origin??'']??'Origem não identificada';}
