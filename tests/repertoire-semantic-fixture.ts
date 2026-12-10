import {randomUUID as uuid} from 'node:crypto';
import {concreteBank} from '../src/concrete-bank.ts';
import {guidedBank,presentedQuestion} from '../src/guided-bank.ts';
/** Entirely invented fixture. Never derive a fixture from a student's account. */
export async function semanticFixture(f:{profileId:string;call:(task:any,args:any)=>Promise<any>;epoch:()=>Promise<number>}){
 const bank={bankId:concreteBank.bank_id,bankVersion:concreteBank.version};
 const food=uuid(),music=uuid(),old=uuid();
 for(const [id,label,collectionId]of [[food,'Sopa da vila fictícia','coz_pratos'],[music,'Canção do jardim imaginário','mus_faixas']])await f.call('concrete_inventory_save',{profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),...bank,collectionId,rows:[{id,label,expectedRevision:0}]});
 const foodFields={
  'coz_pratos.componentes.nomes':['Abóbora','Ervilhas'],
  'coz_pratos.sabor.descricao':'Textura cremosa e sabor suave.',
  'coz_pratos.preparo.passos':'Cozinho os legumes e mexo devagar.',
  'coz_pratos.lugares.nomes':['Café da praça imaginária'],
  'coz_pratos.lugares.contexto':'O lugar me lembra conversas demoradas.',
  'coz_pratos.pessoas.nomes':['Minha vizinha de uma história inventada. Conversávamos enquanto a sopa ficava pronta.'],
  'coz_pratos.pessoas.ocasiao':'Preparamos o jantar juntos numa tarde chuvosa.',
  'coz_pratos.ocasiao.relato':'Naquela fase eu estava mudando de trabalho. Tinha medo de perder meus amigos. O jantar me ajudou a perceber que ainda podia encontrá-los.'
 };
 await f.call('concrete_details_save',{profileId:f.profileId,referenceId:food,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,...bank,collectionId:'coz_pratos',details:{selected:['coz_pratos.componentes','coz_pratos.sabor','coz_pratos.preparo','coz_pratos.lugares','coz_pratos.pessoas','coz_pratos.ocasiao'],fields:foodFields,common:{'common.interest':'Gosto do cuidado no preparo.','common.history':'Aprendi a receita numa oficina fictícia.','common.change':'Hoje preparo com menos frequência.','common.use_preference':'yes'}},privateFields:['coz_pratos.pessoas.nomes','coz_pratos.ocasiao.relato']});
 await f.call('concrete_details_save',{profileId:f.profileId,referenceId:music,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,...bank,collectionId:'mus_faixas',details:{selected:['mus_faixas.som','mus_faixas.letra','mus_faixas.escuta','mus_faixas.voz'],fields:{'mus_faixas.som.detalhe':'Um ritmo calmo.','mus_faixas.letra.ideia':'Para mim, fala de recomeçar.','mus_faixas.letra.sentido':'É uma interpretação pessoal, não uma afirmação do autor.','mus_faixas.escuta.situacao':'Escutava no caminho para uma oficina.','mus_faixas.escuta.companhia':'Uma colega inventada','mus_faixas.voz.nomes':['Uma viajante sem nome'],'mus_faixas.voz.situacao':'Conta que voltou à casa onde cresceu.'},common:{}},privateFields:['mus_faixas.escuta.companhia']});
 const answers:any[]=[];
 const guided=async(questionId:string,value:any)=>{const itemId=uuid(),q=presentedQuestion(questionId,'cozinha',answers,old);await f.call('guided_answer_save',{profileId:f.profileId,referenceId:old,itemId,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:0,bankId:guidedBank.bank_id,bankVersion:1,questionId,questionVersion:1,themeId:'cozinha',variantId:q.variantId,state:'answered',value,privateOnly:true});answers.push({referenceId:old,questionId,questionVersion:1,themeId:'cozinha',state:'answered',value,variantId:q.variantId});return itemId;};
 const oldLabel=await guided('RGC-001','Gosto de sopa da vila fictícia, que leva legumes.'),theme=await guided('RCO-001',['comer_fora','escolher']);
 return {food,music,old,oldLabel,theme,foodFields};
}
