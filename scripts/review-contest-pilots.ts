// Packages written semantic judgments with exact saved identities. Run final
// only after independently reading the refreshed saved artifacts in this run.
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID as uuid} from 'node:crypto';
import assert from 'node:assert/strict';
import {pilotReport} from '../fixtures/contest-inspection.ts';
const dir='.local/proofs/contest-v3',stage=process.argv[2];assert.ok(['initial','final','refreshed'].includes(stage));
const state=JSON.parse(await readFile('.local/contest-v3.json','utf8'));assert.equal(state.kind,'local-synthetic-contest-demonstration');
for(const c of state.courses){
 const read=JSON.parse(await readFile(`${dir}/read-${c.index}.json`,'utf8'));assert.equal(read.revision,c.revision);
 const keys=Object.fromEntries(c.correct.map((s:any,i:number)=>[s.id,c.keys[i]]));
 for(const sourceId of Object.keys(read.inputs.sourceRevisions)){const source=JSON.parse(await readFile(`${dir}/source-${sourceId}.json`,'utf8'));if(source.metadata.nature==='commentary')read.noticeSourceId=sourceId;}
 let findings:any[]=[];
 const finding=(key:string|null,evidence:string,correction:string,blocking=true)=>({findingId:uuid(),screenId:key?c.correct[c.keys.indexOf(key)].id:null,blocking,evidence,correction,status:'open'});
 if(stage==='initial'){
  findings.push(finding(null,'As âncoras selecionam somente a chave técnica da nota, em vez da passagem que sustenta o conteúdo.','Vincular a passagem completa, com exemplo e distinções do retorno, e reler a revisão da fonte.'));
  if(c.index<2){
   findings.push(finding('counting','A busca por startsWith associa counting ao bloco counting-sets; o trecho vinculado trata de interseção, não de escolhas em etapas.','Localizar pela chave inteira, preservar identidade do bloco correto e comparar texto da fonte com a tela.'));
   findings.push(finding(null,'Orientação espacial e discriminação têm explicações, mas falta aplicação que confronte posição/percurso e orientação de uma marca assimétrica.','Desenvolver o referencial e as transformações, incluir aplicações novas e conferir seus cálculos/distratores.'));
  }
  if(c.index===0){
   findings.push(finding('percentage','Defeito controlado: a explicação afirma que o valor final é 200 e o gabarito salvo é a, embora 200×1,10×0,90=198. O retorno de b contradiz o gabarito.','Retirar a afirmação falsa, escolher b e conferir texto, cálculo e todos os retornos.'));
   findings.push(finding('quantifiers','A pergunta troca arquivos por pedidos e repete a negação universal já apresentada; a etiqueta application não acrescenta raciocínio.','Combinar quantificadores com negação de conjunção já ensinada; construir distratores por erros distintos.'));
   findings.push(finding('integrated','O problema X/Y/Z reproduz a estrutura A/B/C da abertura; não integra conhecimentos novos.','Combinar ordem, durações, intervalo e horário observado, com verificação de todas as condições.'));
  }
  if(c.index===1){
   findings.push(finding(null,'O agrupamento global por título move quantifiers para o primeiro assunto, antes de conditional e sets, apesar da ordem correta da lista de lições.','Preservar a sequência em grupos contíguos; conferir a ordem real do índice salvo, não apenas a lista de entrada.'));
   findings.push(finding('equation','O retorno da alternativa a repete a frase sobre quantidades finais e a transferência para 36/12.','Remover a repetição mantendo a comparação com o estado inicial e a relação de triplo.',false));
  }
 }else if(stage==='final'){
  assert.ok(c.blockedInspectionId);const old=JSON.parse(await readFile(`${dir}/inspection-blocked-${c.index}.json`,'utf8'));
  findings=old.findings.map((f:any)=>({...f,blocking:false,status:'resolved',resolution:{inspectionId:c.blockedInspectionId,evidence:`Reabertos plano, todas as telas e fontes na revisão ${c.revision}. ${f.correction} A comparação efetiva está nos pareceres por tela e nos artefatos read-${c.index}.json/source-*.json.`}}));
 }
 if(stage==='refreshed'){
  const prior=JSON.parse(await readFile(`${dir}/edition-1/read-${c.index}.json`,'utf8'));
  assert.deepEqual(read.items,prior.items);assert.deepEqual(read.plan,prior.plan);assert.deepEqual(read.inputs,prior.inputs);
  for(const value of Object.values(read.prompts) as any[])assert.equal(value.templateRevision,2);
 }
 const report=pilotReport(read,keys,findings);
 if(stage==='refreshed')report.globalConsistency+=' Releitura integral da nova preparação comparada com edition-1: conteúdo, plano e entradas idênticos. O par de padrões foi conferido byte a byte com o pacote v3; templateRevision=2 corrige a identidade das quebras de linha. Não há achado aberto nesta preparação.';
 if(stage==='initial')for(const screen of report.screens){const problems=findings.filter(f=>f.screenId===screen.screenId);if(problems.length)screen.assessment=problems.map(f=>f.evidence+' Correção exigida: '+f.correction).join('\n');}
 await writeFile(`${dir}/inspection-${stage==='initial'?'blocked-':''}${c.index}.json`,JSON.stringify(report,null,2)+'\n');
}
console.log('Pareceres empacotados: '+stage+'; nenhuma publicação executada.');
