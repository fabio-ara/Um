import {randomUUID as uuid} from 'node:crypto';
import {execute} from '../src/service.ts';
import {repertoireType} from '../src/repertoire-question-bank.ts';
import {naturalBank} from '../src/natural-bank.ts';
import {concreteBank} from '../src/concrete-bank.ts';
import {guidedBank} from '../src/guided-bank.ts';
import {localContext} from './local-context.ts';

/** Explicitly synthetic, local-only material shared by before/after proofs. */
export async function experienceFixture(count=8) {
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 const call=(task:any,args:any)=>execute(task,args,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio de experiência'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const op=async(task:string,args:any)=>call(task,{profileId,operationId:uuid(),expectedEpoch:await epoch(),...args});
 const create=async(typeId:string,label:string)=>{
  const type=repertoireType(typeId),fichaId=uuid(),answerId=uuid();
  await op('ficha_answer_save',{fichaId,typeId,answerId,expectedRevision:0,questionId:type.initial.id,questionVersion:1,value:label,newSubject:{id:fichaId,label,kind:type.kind,collectionId:type.collectionId}});
  return {fichaId,typeId,answerId};
 };
 const refs:any[]=[];
 for(let n=0;n<Math.max(0,count-2);n++)refs.push(await create(n%3===0?'pessoa':n%3===1?'lugar':'comida',`Referência do ensaio ${String(n+1).padStart(2,'0')}`));
 let legacyId:string|undefined,storyId:string|undefined;
 if(count){
  legacyId=uuid();
  await op('story_reference_save',{reference:{id:legacyId,label:'Pão de milho do bairro',kind:'comida',collectionId:repertoireType('comida').collectionId}});
  const values:{questionId:string;value:any;prompt:string;aspectId?:string;fieldId?:string;bankId?:string;collectionId?:string}[]=[
   {questionId:'RGC-001',value:'Aprendi a fazer na cozinha do centro comunitário.',prompt:'O que você lembra desta referência?',bankId:guidedBank.bank_id},
   {questionId:'RCO-001',value:['comer_fora','escolher'],prompt:'O que faz parte do seu contato com comida?',bankId:guidedBank.bank_id},
   ...['preparo','sabor','componentes','pessoas','lugares','ocasiao'].map(k=>({questionId:`coz_pratos.${k}`,aspectId:`coz_pratos.${k}`,value:'selected',prompt:`Detalhes sobre ${k}`,bankId:concreteBank.bank_id,collectionId:'coz_pratos'})),
   {questionId:'RGC-002',value:'yes',prompt:'Você tem interesse em lembrar mais?',bankId:guidedBank.bank_id},
   {questionId:'coz_pratos.preparo.passos',fieldId:'coz_pratos.preparo.passos',aspectId:'coz_pratos.preparo',value:'A massa descansava perto da janela.',prompt:'Que parte do preparo você conhece?',bankId:concreteBank.bank_id,collectionId:'coz_pratos'},
   {questionId:'coz_pratos.sabor.descricao',fieldId:'coz_pratos.sabor.descricao',aspectId:'coz_pratos.sabor',value:'Casquinha fina.',prompt:'Como você descreveria o sabor?',bankId:concreteBank.bank_id,collectionId:'coz_pratos'},
   {questionId:'coz_pratos.componentes.nomes',fieldId:'coz_pratos.componentes.nomes',aspectId:'coz_pratos.componentes',value:['Farinha','Milho'],prompt:'Quais são os componentes?',bankId:concreteBank.bank_id,collectionId:'coz_pratos'},
   {questionId:'RGC-003',value:'Eu gostava da casca.',prompt:'O que reconhece em {name}?',bankId:guidedBank.bank_id},
   {questionId:'RGC-004',value:'Agora prefiro sem recheio.',prompt:'Como seu interesse por {name} mudou?',bankId:guidedBank.bank_id},
   {questionId:'RGC-005',value:'Por volta da mudança.',prompt:'Quando você encontrou {name}?',bankId:guidedBank.bank_id},
   {questionId:'RGC-006',value:'Na tampa estava escrito “yes” e no caderno aparecia {name}.',prompt:'O que mais quer lembrar sobre {name}?',bankId:guidedBank.bank_id},
   {questionId:'coz_pratos.pessoas.nomes',fieldId:'coz_pratos.pessoas.nomes',aspectId:'coz_pratos.pessoas',value:['Uma vizinha'],prompt:'Com quem?',bankId:concreteBank.bank_id,collectionId:'coz_pratos'},
   {questionId:'coz_pratos.lugares.nomes',fieldId:'coz_pratos.lugares.nomes',aspectId:'coz_pratos.lugares',value:['O salão ao lado da praça'],prompt:'Quais lugares?',bankId:concreteBank.bank_id,collectionId:'coz_pratos'},
   {questionId:'comida.detail',fieldId:'comida.detail',value:'MEMORIA_RESERVADA_92',prompt:'Seu relato'},
   {questionId:'comida.action.ocasiao.contexto',fieldId:'comida.action.ocasiao.contexto',value:'O cesto era de vime.',prompt:'Ocasião'},
  ];
  for(const [index,v] of values.entries())await ctx.admin.query(`insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance,private_only,guided_reference_id,guided_active)
   values($1,$2,$3,'1','repertoire','answered',$4,$5,true,$6,true)`,[uuid(),profileId,`EXPERIENCE:${legacyId}:${index}`,JSON.stringify(v.value),JSON.stringify({origin:'holder_app',themeId:'cozinha',referenceId:legacyId,collectionId:v.collectionId??repertoireType('comida').collectionId,bankId:v.bankId??naturalBank.bank_id,bankVersion:1,questionId:v.questionId,questionVersion:1,questionPrompt:v.prompt,...(v.fieldId?{fieldId:v.fieldId}:{}),...(v.aspectId?{aspectId:v.aspectId}:{})}),legacyId]);
  storyId=uuid();await op('story_save',{storyId,expectedRevision:0,body:'MEMORIA_RESERVADA_92: uma cena fictícia longa que não deve virar a prévia da coleção.',links:[]});
 }
 return {ctx,account,profileId,call,op,epoch,create,refs,legacyId,storyId,close:ctx.close};
}
