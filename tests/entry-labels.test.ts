import {entryLabel} from '../src/projection-entries.ts';
import {review} from '../src/web/entry-preview.ts';
import {changes} from '../src/entries.ts';
import {isQuestionKey} from '../src/entry-category.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NOTE_CLASS,
  entryKindLabel,
  fichaClassLabel,
  fichaTypeLabel,
  fieldLabel,
  freeLabel,
  inverseRelationLabel,
  noteClassForSave,
  noteClassLabel,
  perspectiveLabel,
  relationLabel,
  relationStateLabel,
  roleLabel,
} from '../src/entry-labels.ts';

test('rótulos usam apenas o vocabulário atual e não vazam propriedades herdadas', () => {
  assert.equal(fieldLabel('titulo'), 'Título');
  assert.equal(fieldLabel('classe'), 'Categoria');
  assert.equal(fieldLabel('estado'), 'Situação');
  assert.equal(fieldLabel('desconhecido'), 'Informação adicional');
  assert.equal(fieldLabel('toString'), 'Informação adicional');
  assert.equal(fieldLabel('__proto__'), 'Informação adicional');
  assert.equal(entryKindLabel('evento'), 'Evento');
  assert.equal(entryKindLabel('constructor'), 'Registro');
  assert.equal(fichaTypeLabel(true), 'Tipo');
  assert.equal(fichaTypeLabel(false), 'Em particular');
  assert.equal(fichaClassLabel('pessoa'), 'Pessoa');
  assert.equal(fichaClassLabel('proposição'), 'Proposição');
  assert.equal(perspectiveLabel('lembranca'), 'Lembrança');
  assert.equal(perspectiveLabel('valor removido'), 'Outra perspectiva');
  assert.equal(perspectiveLabel('toString'), 'Outra perspectiva');
});

test('papéis e relações distinguem contexto confirmado de texto livre', () => {
  assert.equal(roleLabel('mencionada', 'quem'), 'Foi mencionado');
  assert.equal(roleLabel('mencionada', 'onde'), 'Só foi citado');
  assert.equal(roleLabel('mencionada', 'quando'), 'Época mencionada');
  assert.equal(roleLabel('participou', 'quem'), 'Participou');
  assert.equal(roleLabel('valor removido', 'quem'), 'Outro papel');
  assert.equal(roleLabel('toString'), 'Outro papel');
  assert.equal(relationLabel('antes'), 'Aconteceu antes de');
  assert.equal(relationLabel('faz parte de'), 'Faz parte de');
  assert.equal(inverseRelationLabel('antes'), 'Aconteceu depois de');
  assert.equal(inverseRelationLabel('parte'), 'Inclui');
  assert.equal(relationLabel('minha relação livre'), 'minha relação livre');
  assert.equal(inverseRelationLabel('minha relação livre'), 'minha relação livre');
  assert.equal(relationLabel('identificador_com_underlines'), 'identificador_com_underlines');
  assert.equal(relationLabel('e um tipo de'), 'e um tipo de');
  assert.equal(relationLabel('classe de'), 'classe de');
  assert.equal(relationStateLabel('afirmado'), 'Confirmada');
  assert.equal(relationStateLabel('hipotese'), 'Hipótese');
  assert.equal(relationStateLabel('valor removido'), 'Situação registrada');
  assert.equal(relationStateLabel('toString'), 'Situação registrada');
  assert.equal(freeLabel('  texto   livre  '), 'texto livre');
});

test('códigos pontuados de questionário não viram classe de nota ao exibir, editar ou salvar', () => {
  const legado = 'Mus_faixas.letra.sentido';
  assert.equal(isQuestionKey(legado), true);
  assert.equal(isQuestionKey('Mus_faixas.letra'), true);
  assert.equal(isQuestionKey('observacao'), false);
  assert.equal(isQuestionKey('versão 1.0'), false);
  assert.equal(noteClassLabel(legado), '');
  assert.equal(noteClassLabel(legado), '');
  assert.equal(noteClassForSave(''), DEFAULT_NOTE_CLASS);
  assert.equal(noteClassForSave(legado), DEFAULT_NOTE_CLASS);
  assert.equal(noteClassLabel('observacao'), '');
  assert.equal(noteClassLabel('significado'), '');
  assert.equal(noteClassLabel('descricao'), '');
  assert.equal(noteClassForSave('interpretacao'), DEFAULT_NOTE_CLASS);
  assert.equal(noteClassLabel('  lembrar   depois  '), 'lembrar depois');
  assert.equal(noteClassForSave('  lembrar   depois  '), 'lembrar depois');
});

test('o contrato de notas rejeita chaves também nas alterações de um rascunho', () => {
  const id = crypto.randomUUID();
  const nota = {id, kind:'nota', expectedRevision:0, body:{em:crypto.randomUUID(), texto:'Detalhe', classe:''}};
  const draft = {id:crypto.randomUUID(), kind:'rascunho', expectedRevision:0, body:{
    classe:'evento', titulo:'Título', texto:'Trecho', detalhes:{evento:nota.body.em, alteracoes:[nota]}
  }};
  for (const categoria of ['Mus_faixas.letra.sentido','common.use_preference','Node.js','1.0','Leitura']) {
    nota.body.classe = categoria;
    const valid = !categoria.includes('_');
    assert.equal(changes.safeParse([nota]).success, valid);
    assert.equal(changes.safeParse([draft]).success, valid);
    if (valid) assert.equal(noteClassLabel(categoria), categoria);
  }
});

test('o titular vê nomes, papéis e categorias humanas ao revisar uma proposta', () => {
  const id=crypto.randomUUID(), evento=crypto.randomUUID(), note=crypto.randomUUID();
  const antiga={classe:'Mus_faixas.letra.sentido',texto:'Caderno',em:evento};
  assert.equal(entryLabel('nota',antiga),'Nota');
  assert.equal(entryLabel('nota',{classe:'Viagens'}),'Nota · Viagens');
  const html=review({
    before:[{kind:'nota',id:note,revision:1,body:antiga}],
    changes:[
      {kind:'ficha',id,expectedRevision:0,body:{nome:'Bia',classe:'pessoa',eixo:'quem',tipo:false}},
      {kind:'marca',id:crypto.randomUUID(),expectedRevision:0,body:{evento,modo:'duvida',recorte:null,alvos:[{alvoId:crypto.randomUUID(),id,papel:'participou'}]}},
      {kind:'nota',id:note,expectedRevision:1,body:{...antiga,classe:'Viagens',texto:'Praia <br>'}},
    ]
  });
  assert.doesNotMatch(html,/Mus_faixas|alvoId|[0-9a-f]{8}-|>false|<br>|>classe/i);
  for(const label of ['Em dúvida','Participou','Bia','Categoria','Viagens','&lt;br&gt;','Caderno'])assert.ok(html.includes(label),label);
});
