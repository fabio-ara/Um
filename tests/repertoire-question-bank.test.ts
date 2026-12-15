import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  findRepertoireTypes,
  questionFor,
  questionsFor,
  repertoireFamilies,
  repertoireType,
  repertoireTypes,
} from '../src/repertoire-question-bank.ts';
import { naturalBank, naturalCollections, naturalFields } from '../src/natural-bank.ts';

test('expõe todas as combinações tema/recipe e variantes', () => {
  const combinations = naturalCollections.map(c=>({themeId:c.theme_id,recipeId:c.recipeId}));
  assert.equal(combinations.length, 33);

  for (const { themeId, recipeId } of combinations) {
    const type = repertoireType(`${themeId}.${recipeId}`);
    assert.equal(type.kind, recipeId, `${themeId}.${recipeId} deve resolver para ${recipeId}`);
    assert.ok(type.initial, `${themeId}.${recipeId} deve ter pergunta inicial`);

    const recipe = naturalBank.recipes.find(item => item.id === recipeId)!;
    const variants = Object.keys(recipe.variants ?? {});
    for (const variant of variants) {
      assert.ok(type.variants?.some(item => item.id === variant), `${recipeId} deve expor variante ${variant}`);
      const questions = questionsFor(`${themeId}.${recipeId}`, variant);
      assert.ok(questions.length > 0, `${themeId}.${recipeId}:${variant} deve produzir perguntas`);
      assert.ok(
        questions.every(question => question.id !== 'identity.label' || question.prompt.length > 0),
        `${themeId}.${recipeId}:${variant} deve ter prompt de identidade`,
      );
    }
  }
});

test('cobre todos os field IDs naturais, incluindo columns, options e roles', () => {
  for (const collection of naturalCollections) {
    const type = repertoireType(collection.id);
    const questionIds = new Set(questionsFor(collection.id).map(question => question.id));
    for (const field of naturalFields(collection.id)) {
      assert.ok(
        questionIds.has(field.id) || type.initial.sourceFieldId === field.id,
        `${collection.id} deve manter o campo ${field.id}`,
      );
      if (!questionIds.has(field.id)) continue;
      const question = questionFor(collection.id, field.id);
      if (field.type === 'row_list') {
        assert.ok(question.columns && question.columns.length > 0, `${field.id} deve expor columns`);
      }
      if (field.type === 'explicit_multi_choice') {
        assert.ok(question.options && question.options.length > 0, `${field.id} deve expor options`);
      }
      if (field.role_labels) {
        assert.deepEqual(question.roles, field.role_labels, `${field.id} deve expor roles`);
      }
      if (field.role_default) {
        assert.equal(question.defaultRole, field.role_default, `${field.id} deve expor defaultRole`);
      }
    }
  }
});

test('busca ignora acentos e caixa', () => {
  const accented = findRepertoireTypes('experiência');
  const plain = findRepertoireTypes('experiencia');
  assert.deepEqual(
    accented.map(type => type.id),
    plain.map(type => type.id),
  );
  assert.ok(plain.length > 0);

  const upper = findRepertoireTypes('MÚSICA');
  const lower = findRepertoireTypes('musica');
  assert.deepEqual(
    upper.map(type => type.id),
    lower.map(type => type.id),
  );
});

test('mantém contrato de famílias e tipos únicos', () => {
  assert.ok(repertoireFamilies.length > 0);
  const ids = repertoireTypes.map(type => type.id);
  assert.equal(new Set(ids).size, ids.length, 'IDs de tipos devem ser únicos');
  assert.ok(repertoireTypes.some(type => type.self), 'deve existir tipo com self');
});
