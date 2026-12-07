import test from 'node:test';
import assert from 'node:assert/strict';
import {
  concreteBank,
  concreteCollection,
  normalizeConcreteDetails,
  normalizeConcreteInventory,
  validateConcreteBank,
  THEME_IDS,
  MAX_INVENTORY_ROWS,
  type ConcreteDetails,
} from '../src/concrete-bank.ts';

const emptyDetails = (): ConcreteDetails => ({
  selected: [],
  fields: {},
  common: {},
});

test('concreteBank carrega validado e tem 33 collections', () => {
  assert.equal(concreteBank.collections.length, 33);
  assert.equal(concreteBank.themes.length, 10);
  for (const c of concreteBank.collections) {
    assert.ok(c.aspects.length > 0, `collection ${c.id} sem aspects`);
  }
});

test('validateConcreteBank aceita o próprio banco', () => {
  const validated = validateConcreteBank(concreteBank);
  assert.equal(validated.bank_id, concreteBank.bank_id);
});

test('concreteCollection devolve a collection certa e erro para desconhecida', () => {
  const col = concreteCollection('coz_pratos');
  assert.equal(col.id, 'coz_pratos');
  assert.throws(() => concreteCollection('nao_existe'), /collection desconhecida/);
});

test('cada theme possui primary collection no seu theme', () => {
  for (const theme of THEME_IDS) {
    const id = concreteBank.primary_collection_by_theme[theme];
    const col = concreteCollection(id);
    assert.equal(col.theme_id, theme, `primary ${id} não pertence a ${theme}`);
  }
});

test('normalizeDetails: aspecto marcado vazio é válido', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.sabor'],
    fields: {},
    common: {},
  });
  assert.deepEqual(result.selected, ['coz_pratos.sabor']);
  assert.deepEqual(result.fields, {});
  assert.deepEqual(result.common, {});
});

test('normalizeDetails: selected único, ordem do banco', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.sabor', 'coz_pratos.componentes', 'coz_pratos.sabor'],
    fields: {},
    common: {},
  });
  assert.deepEqual(result.selected, ['coz_pratos.componentes', 'coz_pratos.sabor']);
});

test('normalizeDetails: name_list por vírgula permanece uma linha', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.componentes'],
    fields: { 'coz_pratos.componentes.nomes': 'farinha, açúcar, ovos' },
    common: {},
  });
  assert.deepEqual(result.fields['coz_pratos.componentes.nomes'], [
    'farinha, açúcar, ovos',
  ]);
});

test('normalizeDetails: name_list separa apenas por nova linha e trim', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.componentes'],
    fields: {
      'coz_pratos.componentes.nomes': '  farinha  \n\n  açúcar \n   ',
    },
    common: {},
  });
  assert.deepEqual(result.fields['coz_pratos.componentes.nomes'], [
    'farinha',
    'açúcar',
  ]);
});

test('normalizeDetails: nomes duplicados preservados (sem deduplicar)', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.componentes'],
    fields: { 'coz_pratos.componentes.nomes': ['farinha', 'farinha'] },
    common: {},
  });
  assert.deepEqual(result.fields['coz_pratos.componentes.nomes'], [
    'farinha',
    'farinha',
  ]);
});

test('normalizeDetails: campo de aspecto desmarcado é omitido', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: [],
    fields: {
      'coz_pratos.componentes.nomes': 'farinha',
      'coz_pratos.sabor.descricao': 'doce',
    },
    common: {},
  });
  assert.deepEqual(result.selected, []);
  assert.deepEqual(result.fields, {});
});

test('normalizeDetails: aspecto parcial (um marcado, outro não)', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.sabor'],
    fields: {
      'coz_pratos.componentes.nomes': 'farinha',
      'coz_pratos.sabor.descricao': '  doce e macio  ',
    },
    common: {},
  });
  assert.deepEqual(result.selected, ['coz_pratos.sabor']);
  assert.deepEqual(result.fields, {
    'coz_pratos.sabor.descricao': 'doce e macio',
  });
});

test('normalizeDetails: texto vazio omitido', () => {
  const result = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.sabor', 'coz_pratos.componentes'],
    fields: {
      'coz_pratos.sabor.descricao': '   ',
      'coz_pratos.componentes.nomes': '   \n  ',
    },
    common: {},
  });
  assert.deepEqual(result.fields, {});
});

test('normalizeDetails: não muta a entrada', () => {
  const value: ConcreteDetails = {
    selected: ['coz_pratos.sabor', 'coz_pratos.componentes'],
    fields: {
      'coz_pratos.componentes.nomes': '  farinha ',
      'coz_pratos.sabor.descricao': 'doce',
    },
    common: {},
  };
  const snapshot = JSON.parse(JSON.stringify(value));
  normalizeConcreteDetails('coz_pratos', value);
  assert.deepEqual(value, snapshot);
});

test('normalizeDetails: aspect de outra collection é rejeitado', () => {
  assert.throws(
    () =>
      normalizeConcreteDetails('coz_pratos', {
        selected: ['mus_faixas.som'],
        fields: {},
        common: {},
      }),
    /não pertence à collection/,
  );
});

test('normalizeDetails: field de outra collection é rejeitado', () => {
  assert.throws(
    () =>
      normalizeConcreteDetails('coz_pratos', {
        selected: ['coz_pratos.sabor'],
        fields: { 'mus_faixas.som.detalhe': 'algo' },
        common: {},
      }),
    /não pertence à collection/,
  );
});

test('normalizeDetails: common single aceita somente opção declarada', () => {
  const ok = normalizeConcreteDetails('coz_pratos', {
    selected: [],
    fields: {},
    common: { 'common.use_preference': 'yes' },
  });
  assert.deepEqual(ok.common, { 'common.use_preference': 'yes' });

  assert.throws(
    () =>
      normalizeConcreteDetails('coz_pratos', {
        selected: [],
        fields: {},
        common: { 'common.use_preference': 'talvez' },
      }),
    /não declarado/,
  );
});

test('normalizeDetails: common vazio omitido', () => {
  const ok = normalizeConcreteDetails('coz_pratos', {
    selected: [],
    fields: {},
    common: { 'common.use_preference': '   ', 'common.interest': '   ' },
  });
  assert.deepEqual(ok.common, {});
});

test('normalizeDetails: multi aceita apenas opções declaradas', () => {
  const ok = normalizeConcreteDetails('pes_experiencias', {
    selected: ['pes_experiencias.fonte'],
    fields: {
      'pes_experiencias.fonte.origem': ['vivi', 'contaram'],
    },
    common: {},
  });
  assert.deepEqual(ok.fields['pes_experiencias.fonte.origem'], [
    'vivi',
    'contaram',
  ]);

  assert.throws(
    () =>
      normalizeConcreteDetails('pes_experiencias', {
        selected: ['pes_experiencias.fonte'],
        fields: { 'pes_experiencias.fonte.origem': ['inventado'] },
        common: {},
      }),
    /não é opção declarada/,
  );
});

test('inventory: normaliza labels e preserva IDs; nomes iguais permitidos', () => {
  const rows = [
    { id: '11111111-1111-4111-8111-111111111111', label: '  Bolo  ' },
    { id: '22222222-2222-4222-8222-222222222222', label: 'Bolo' },
  ];
  const out = normalizeConcreteInventory(rows);
  assert.deepEqual(out, [
    { id: '11111111-1111-4111-8111-111111111111', label: 'Bolo' },
    { id: '22222222-2222-4222-8222-222222222222', label: 'Bolo' },
  ]);
});

test('inventory: inclui a última linha não vazia', () => {
  const out = normalizeConcreteInventory([
    { id: '11111111-1111-4111-8111-111111111111', label: 'a' },
    { id: '22222222-2222-4222-8222-222222222222', label: 'último' },
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[1].label, 'último');
});

test('inventory: linhas vazias não criam registros', () => {
  const out = normalizeConcreteInventory([
    { id: '11111111-1111-4111-8111-111111111111', label: '   ' },
  ]);
  assert.deepEqual(out, []);
});

test('inventory: ID repetido é rejeitado', () => {
  assert.throws(
    () =>
      normalizeConcreteInventory([
        { id: '11111111-1111-4111-8111-111111111111', label: 'a' },
        { id: '11111111-1111-4111-8111-111111111111', label: 'b' },
      ]),
    /id repetido/,
  );
});

test('inventory: ID precisa ser UUID válido', () => {
  assert.throws(
    () => normalizeConcreteInventory([{ id: 'not-a-uuid', label: 'x' }]),
    /UUID/,
  );
});

test('inventory: aceita zero e aceita exatamente o limite', () => {
  assert.deepEqual(normalizeConcreteInventory([]), []);
  const rows = Array.from({ length: MAX_INVENTORY_ROWS }, (_, i) => ({
    id: `${(i + 1).toString(16).padStart(8, '0')}-1111-4111-8111-111111111111`,
    label: `item ${i}`,
  }));
  assert.equal(normalizeConcreteInventory(rows).length, MAX_INVENTORY_ROWS);
});

test('inventory: rejeita acima do limite', () => {
  const rows = Array.from({ length: MAX_INVENTORY_ROWS + 1 }, (_, i) => ({
    id: `${(i + 1).toString(16).padStart(8, '0')}-1111-4111-8111-111111111111`,
    label: `item ${i}`,
  }));
  assert.throws(() => normalizeConcreteInventory(rows), /excede/);
});

test('validateConcreteBank: rejeita id repetido de aspect', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  clone.collections[1].aspects.push({ ...clone.collections[0].aspects[0] });
  assert.throws(() => validateConcreteBank(clone), /repetido/);
});

test('validateConcreteBank: rejeita aspect fora do path da collection', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  clone.collections[0].aspects[0].id = 'coz_pratos.sabor';
  clone.collections[0].aspects[1].id = 'coz_pratos.componentes';
  // reajustar field ids para o novo aspecto do path para isolar o teste
  for (const f of clone.collections[0].aspects[0].fields) {
    f.id = 'coz_pratos.sabor.' + f.id.split('.').slice(-1)[0];
  }
  for (const f of clone.collections[0].aspects[1].fields) {
    f.id = 'coz_pratos.componentes.' + f.id.split('.').slice(-1)[0];
  }
  clone.collections[0].aspects[0].id = 'mus_faixas.som';
  assert.throws(() => validateConcreteBank(clone), /path/);
});

test('validateConcreteBank: rejeita primary collection com theme mismatch', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  clone.primary_collection_by_theme.cozinha = 'mus_faixas';
  assert.throws(() => validateConcreteBank(clone), /theme/);
});

test('validateConcreteBank: rejeita required true em field', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  clone.collections[0].aspects[0].fields[0].required = true;
  assert.throws(() => validateConcreteBank(clone));
});

test('validateConcreteBank: rejeita >2 fields em aspecto', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  const aspect = clone.collections[0].aspects[0];
  const extra = JSON.parse(JSON.stringify(aspect.fields[0]));
  extra.id = aspect.id + '.extra';
  extra.required = false;
  aspect.fields.push(extra);
  aspect.fields.push({...extra,id:aspect.id+'.third'});
  assert.throws(() => validateConcreteBank(clone));
});

test('validateConcreteBank: rejeita IA/NLP habilitado', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  clone.policy.ai_between_questions = true;
  assert.throws(() => validateConcreteBank(clone));

  const clone2 = JSON.parse(JSON.stringify(concreteBank));
  clone2.policy.nlp_entity_extraction = true;
  assert.throws(() => validateConcreteBank(clone2));
});

test('validateConcreteBank: rejeita theme inexistente na collection', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  clone.collections[0].theme_id = 'nao_existe';
  assert.throws(() => validateConcreteBank(clone));
});

test('validateConcreteBank: rejeita initial_aspect_id inexistente', () => {
  const clone = JSON.parse(JSON.stringify(concreteBank));
  clone.collections[0].initial_aspect_ids.push('coz_pratos.nao_existe');
  assert.throws(() => validateConcreteBank(clone), /initial_aspect_id/);
});

test('isolamento: mesma selected em collections diferentes não vaza', () => {
  const a = normalizeConcreteDetails('coz_pratos', {
    selected: ['coz_pratos.sabor'],
    fields: {},
    common: {},
  });
  const b = normalizeConcreteDetails('coz_ingredientes', emptyDetails());
  assert.deepEqual(a.selected, ['coz_pratos.sabor']);
  assert.deepEqual(b.selected, []);
});
