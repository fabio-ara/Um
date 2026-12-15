import {readFile} from 'node:fs/promises';
import {validatePrivateInput} from '../src/private-repertoire-input.ts';
import {privateStories} from '../src/private-repertoire-plan.ts';
// Local-only validation. Never log the document, labels, excerpts or file path.
try{
 const path=process.argv[2];if(!path)throw Error('missing');
 const doc=validatePrivateInput(JSON.parse(await readFile(path,'utf8')));
 console.log(JSON.stringify({valid:true,sources:doc.fontes.length,segments:doc.registros.length,stories:privateStories(doc).length,context:doc.registros.filter(r=>r.acao==='somente_contexto').length,references:doc.referencias.length,relations:doc.relacoes.length,grants:0,written:0}));
}catch{console.error('Entrada inválida. Confira estrutura, integridade e cobertura em área privada. Nenhum registro foi gravado.');process.exitCode=1;}
