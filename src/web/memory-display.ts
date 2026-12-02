import {profileBank} from '../profile-bank.ts';
type Item={question_key:string;value:unknown;provenance?:Record<string,any>;bank_version?:string;revision:number};
const fields:Record<string,string>={repertoire:'Repertório registrado anteriormente',context:'Contexto pessoal',knowledge:'Conhecimentos declarados',experience:'Experiência',education:'Formação',interests:'Interesses'};
const origins:Record<string,string>={holder_app:'Resposta do estudante no Um',holder_code:'Resposta do estudante pelo acesso de estudo',holder_declaration:'Declaração do titular',administrator_report:'Relato do administrador',inference:'Inferência registrada',legacy_unknown:'Registro anterior de origem não identificada',holder_legacy_form:'Resposta de formulário anterior',account_app:'Resposta no aplicativo',study_session:'Resposta pelo acesso de estudo',course_evaluation_response:'Resposta a uma atividade avaliativa'};
export function memoryLabel(item:Item){if(item.question_key.startsWith('QFP-14:'))return 'Declaração anterior de familiaridade';const field=item.provenance?.profileField;return profileBank.questions.find(q=>q.id===item.question_key)?.prompt??(field?fields[field]??field:item.provenance?.questionPrompt)??'Registro anterior';}
export function memoryValue(item:Item):string{
 const options=item.provenance?.questionOptions??[],label=(v:unknown)=>options.find((o:any)=>o.id===v)?.label??String(v);
 if(item.value==null)return '';
 if(Array.isArray(item.value))return item.value.map(v=>v&&typeof v==='object'?`${(v as any).name??''}${(v as any).description?' — '+(v as any).description:''}`:label(v)).join('; ');
 if(typeof item.value==='object'){const v=item.value as any;if(typeof v.referenceId==='string'&&typeof v.level==='string')return profileBank.questions.find(q=>q.id==='QFP-14')?.options?.find((o:any)=>o.id===v.level)?.label??'Declaração de familiaridade registrada';return JSON.stringify(item.value);}
 return label(item.value);
}
export function memoryOrigin(item:Item){return `${origins[item.provenance?.origin??'']??'Origem registrada: '+(item.provenance?.origin??'não identificada')} · revisão ${item.revision}${item.bank_version?' · formulário '+item.bank_version:''}`;}
