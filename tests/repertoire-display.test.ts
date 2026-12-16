import assert from 'node:assert/strict';
import test from 'node:test';
import { presentRepertoireValue, presentRepertoireTime, NEUTRAL_PROMPT, NEUTRAL_VALUE } from '../src/repertoire-display.ts';

test('época mostra combinações declaradas sem calcular datas nem exibir IDs',()=>{
 const text=presentRepertoireTime({expression:'Antes da mudança',ageStart:5,ageEnd:8,frequency:'aos sábados',approximate:true,milestoneId:'private-id',milestoneKind:'phase',relation:'before'});
 assert.equal(text,'Antes da mudança · Dos 5 aos 8 anos · aos sábados · Aproximado');assert.ok(!text.includes('private-id'));
});
test('época desconhecida e intervalo aberto permanecem explícitos',()=>{
 assert.equal(presentRepertoireTime({expression:'',kind:'unknown',certainty:'talvez no inverno'}),'Não lembro quando · talvez no inverno');assert.equal(presentRepertoireTime({expression:'',start:'1990',duration:'alguns meses'}),'Desde 1990 · Duração: alguns meses');
});
test('pergunta escrita pela pessoa não interpreta uma variável literal',()=>{
 assert.equal(presentRepertoireValue('yes',{question:{id:'custom',prompt:'O que significa {name}?',private:true},referenceLabel:'Outro nome'}).prompt,'O que significa {name}?');
});

test('literal author text stays exact even when it looks like a control or has a placeholder', () => {
  const answer = presentRepertoireValue('yes', {
    question: { id: 'cultos.detail', prompt: 'O que você lembra?' },
    provenance: { fieldId: 'cultos.detail' },
    referenceLabel: 'Culto da família',
  });
  assert.equal(answer.text, 'yes');
  assert.equal(answer.isControl, false);

  const placeholder = presentRepertoireValue('{name}', {
    question: { id: 'cultos.detail', prompt: 'O que você lembra?' },
    referenceLabel: 'Culto da família',
  });
  assert.equal(placeholder.text, '{name}');
});

test('long string remains whole', () => {
  const long = 'a'.repeat(5000);
  const answer = presentRepertoireValue(long, { question: { id: 'x.detail', prompt: 'Relato' } });
  assert.equal(answer.text, long);
});

test('variant prompt interpolates reference name and falls back neutral', () => {
  const interpolated = presentRepertoireValue('', {
    collectionId: 'ideias.ideia',
    referenceLabel: 'Cuidado',
    provenance: { fieldId: 'ideia.detail' },
  });
  assert.equal(interpolated.prompt, 'O que você entende por Cuidado?');

  const fallback = presentRepertoireValue('', {
    collectionId: 'ideias.ideia',
    provenance: { fieldId: 'ideia.detail' },
  });
  assert.equal(fallback.prompt, 'O que você entende por esta referência?');

  const noDictionary = presentRepertoireValue('', { collectionId: 'desconhecida.x' });
  assert.equal(noDictionary.prompt, NEUTRAL_PROMPT);
});

test('known options map codes to labels, unknown marker stays neutral', () => {
  const lookup = {
    question: {
      id: 'experiencia.facet.origem',
      prompt: 'Como você conhece o que está contando?',
      type: 'choices',
      options: [
        { id: 'lived', label: 'Vivi ou participei' },
        { id: 'heard', label: 'Alguém contou' },
      ],
    },
    provenance: { fieldId: 'experiencia.facet.origem' },
  };
  const listed = presentRepertoireValue(['lived', 'heard'], lookup);
  assert.equal(listed.text, '1. Vivi ou participei\n2. Alguém contou');
  assert.equal(listed.isControl, false);

  const unknown = presentRepertoireValue(['lived', 'mystery'], lookup);
  assert.equal(unknown.text, `1. Vivi ou participei\n2. ${NEUTRAL_VALUE}`);
});

test('ordered name list preserves order and repetition (no dictionary)', () => {
  const answer = presentRepertoireValue(['primeiro', 'segundo', 'primeiro'], {
    question: { id: 'trajeto.detail', prompt: 'Quais pontos?', type: 'ordered' },
    provenance: { fieldId: 'trajeto.detail' },
  });
  assert.equal(answer.text, '1. primeiro\n2. segundo\n3. primeiro');
});

test('plain name list without declared choices is preserved literally, including duplicates', () => {
  const answer = presentRepertoireValue(['a', 'b', 'a'], {
    question: { id: 'x.name_list', prompt: 'Nomes', type: 'text' },
    provenance: { fieldId: 'x.name_list' },
  });
  assert.equal(answer.text, '1. a\n2. b\n3. a');
});

test('rows present only declared human columns, repeated rows kept', () => {
  const rows = [
    { id: '11111111-1111-4111-8111-111111111111', nome: 'Faca', uso: 'cortar' },
    { id: '22222222-2222-4222-8222-222222222222', nome: 'Faca', uso: 'cortar' },
  ];
  const answer = presentRepertoireValue(rows, {
    question: {
      id: 'preparo.action.utensilios.itens',
      prompt: 'Que utensílios?',
      type: 'rows',
      columns: [
        { key: 'nome', label: 'Utensílio' },
        { key: 'uso', label: 'Uso neste preparo' },
      ],
    },
    provenance: { fieldId: 'preparo.action.utensilios.itens' },
  });
  assert.equal(answer.text, 'Faca — cortar\nFaca — cortar');
  assert.ok(!answer.text.includes('11111111'));
});

test('relation rows without explicit columns show declared text/role/context', () => {
  const rows = [
    { id: '11111111-1111-4111-8111-111111111111', text: 'Minha irmã', role: 'sibling', context: 'infância' },
  ];
  const answer = presentRepertoireValue(rows, {
    question: {
      id: 'pessoa.relation',
      prompt: 'Quem?',
      type: 'reference',
      roles: { sibling: 'Irmã/irmão' },
    },
    provenance: { fieldId: 'pessoa.relation' },
  });
  assert.equal(answer.text, 'Minha irmã — Irmã/irmão — infância');
  assert.ok(!answer.text.includes('11111111'));
});

test('unknown supplied role is not replaced by an invented fallback role', () => {
  const rows = [
    { id: '11111111-1111-4111-8111-111111111111', text: 'Fulano', role: 'unknown_role' },
  ];
  const answer = presentRepertoireValue(rows, {
    question: {
      id: 'pessoa.relation',
      prompt: 'Quem?',
      type: 'reference',
      roles: { sibling: 'Irmã/irmão' },
      defaultRole: 'sibling',
    },
    provenance: { fieldId: 'pessoa.relation' },
  });
  assert.ok(!answer.text.includes('Irmã/irmão'));
  assert.ok(answer.text.includes('Fulano'));
});

test('unknown object structures get a neutral marker instead of JSON', () => {
  const answer = presentRepertoireValue({ nested: { a: [1, 2] } }, {
    question: { id: 'x.detail', prompt: 'Relato' },
  });
  assert.equal(answer.text, NEUTRAL_VALUE);
  assert.ok(!answer.text.includes('{'));
});

test('yes/no option maps only when provenance declares a question type', () => {
  const declared = presentRepertoireValue(['yes', 'no'], {
    question: { id: 'x.single', prompt: 'Sim ou não?', type: 'single' },
    provenance: { fieldId: 'x.single' },
  });
  assert.equal(declared.text, '1. Sim\n2. Não');

  const prose = presentRepertoireValue(['yes', 'no'], {
    question: { id: 'x.detail', prompt: 'Relato', type: 'text' },
    provenance: { fieldId: 'x.detail' },
  });
  assert.equal(prose.text, '1. yes\n2. no');
});

test('RCO-001 historical question resolves from guided bank', () => {
  const answer = presentRepertoireValue('', {
    provenance: { questionId: 'RCO-001' },
  });
  assert.ok(answer.prompt.length > 0);
  assert.notEqual(answer.prompt, NEUTRAL_PROMPT);
});

test('concrete aspect marker shows the aspect declared label, not generic selected', () => {
  const answer = presentRepertoireValue('selected', {
    provenance: { aspectId: 'coz_pratos.componentes' },
  });
  assert.equal(answer.isControl, true);
  assert.equal(answer.identity, 'control');
  assert.ok(answer.text.length > 0);
  assert.notEqual(answer.text, 'Selecionado');
  assert.notEqual(answer.text, NEUTRAL_VALUE);
});

test('unknown aspect marker is neutral and control-classified', () => {
  const answer = presentRepertoireValue('talvez', {
    provenance: { aspectId: 'coz_pratos.componentes' },
  });
  assert.equal(answer.isControl, true);
  assert.equal(answer.text, NEUTRAL_VALUE);
});

test('semantic reading label does not override editing question', () => {
  const answer = presentRepertoireValue('', {
    question: { id: 'x.detail', prompt: 'Pergunta de edição' },
    semantic: { key: 'x.detail', label: 'Leitura semântica diferenciada', scope: 'item' },
    provenance: { fieldId: 'x.detail' },
  });
  assert.equal(answer.prompt, 'Pergunta de edição');
});

test('identity classification uses declared question key only', () => {
  const identity = presentRepertoireValue('Nome do culto', {
    question: { id: 'identity.label', prompt: 'Nome' },
    provenance: { questionId: 'identity.label' },
  });
  assert.equal(identity.identity, 'label');

  const proseAboutIdentity = presentRepertoireValue('Meu nome é da família', {
    question: { id: 'cultos.detail', prompt: 'O que você lembra?' },
    provenance: { questionId: 'cultos.detail' },
  });
  assert.equal(proseAboutIdentity.identity, 'question');
});

test('missing dictionaries stay neutral and never throw', () => {
  const answer = presentRepertoireValue(['a', 'b'], {
    collectionId: 'nao.existe',
    provenance: { fieldId: 'nao.existe.campo' },
  });
  assert.equal(answer.prompt, NEUTRAL_PROMPT);
  assert.equal(answer.text, '1. a\n2. b');
});
