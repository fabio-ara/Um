// tests/course-navigation.test.ts
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  parsePageInput,
  reconcileTab,
  type NavigationPackage,
  type ReaderTab,
} from '../src/web/course-navigation.ts';

function makePackage(
  options: {
    revision?: number;
    courseId?: string;
    topicTitle?: string;
    screenIds?: string[];
  } = {},
): NavigationPackage {
  const screenIds = options.screenIds ?? ['screen-a', 'screen-b', 'screen-c'];

  return {
    courseId: options.courseId ?? 'course-1',
    revision: options.revision ?? 3,
    plan: {
      topics: [
        {
          id: 'topic-1',
          title: options.topicTitle ?? 'Fundamentos',
          screenIds,
        },
      ],
      requirements: [],
      prerequisites: [],
    },
  };
}

function makeTopicTab(overrides: Partial<ReaderTab> = {}): ReaderTab {
  return {
    id: 'tab-1',
    kind: 'topic',
    courseId: 'course-1',
    topicId: 'topic-1',
    screenId: 'screen-a',
    revision: 3,
    title: 'Título antigo',
    scroll: 100,
    ...overrides,
  };
}

test('parsePageInput aceita páginas inteiras de 1 a N e zeros iniciais', () => {
  assert.equal(parsePageInput('1', 4), 0);
  assert.equal(parsePageInput('0002', 4), 1);
  assert.equal(parsePageInput('4', 4), 3);
});

test('parsePageInput rejeita formatos inválidos e números não seguros', () => {
  const invalidInputs = [
    '',
    ' ',
    ' 1',
    '1 ',
    '+1',
    '-1',
    '0',
    '00',
    '1.0',
    '1,0',
    '1e2',
    '2E0',
    '4',
    '0x10',
    '1_0',
    '01a',
    '١',
  ];

  for (const raw of invalidInputs) {
    assert.equal(parsePageInput(raw, 3), null, raw);
  }

  assert.equal(
    parsePageInput('9007199254740992', Number.MAX_SAFE_INTEGER),
    null,
  );
  assert.equal(parsePageInput('1', 0), null);
  assert.equal(parsePageInput('1', -3), null);
  assert.equal(parsePageInput('1', 2.5), null);
});

test('reconcilia duas instâncias do mesmo tópico sem misturar IDs ou estado', () => {
  const pkg = makePackage();
  const first = makeTopicTab({
    id: 'tab-alpha',
    screenId: 'screen-b',
    scroll: 140,
  });
  const second = makeTopicTab({
    id: 'tab-beta',
    screenId: 'screen-c',
    scroll: 30,
  });

  const firstResult = reconcileTab(first, pkg);
  const secondResult = reconcileTab(second, pkg);

  assert.ok(firstResult);
  assert.ok(secondResult);

  assert.equal(firstResult.id, 'tab-alpha');
  assert.equal(secondResult.id, 'tab-beta');
  assert.notStrictEqual(firstResult.id, secondResult.id);
  assert.notStrictEqual(firstResult, secondResult);

  assert.equal(firstResult.screenId, 'screen-b');
  assert.equal(secondResult.screenId, 'screen-c');
  assert.equal(firstResult.pageIndex, 1);
  assert.equal(secondResult.pageIndex, 2);

  assert.equal(firstResult.scroll, 140);
  assert.equal(secondResult.scroll, 30);

  assert.equal(firstResult.title, 'Fundamentos');
  assert.equal(secondResult.title, 'Fundamentos');

  assert.equal(first.screenId, 'screen-b');
  assert.equal(second.screenId, 'screen-c');
});

test('atualiza título e revisão e reinicia o scroll quando a revisão muda', () => {
  const pkg = makePackage({
    revision: 8,
    topicTitle: 'Cálculo diferencial',
  });
  const tab = makeTopicTab({
    id: 'tab-edited',
    revision: 7,
    screenId: 'screen-b',
    scroll: 99,
    title: 'Cálculo',
  });

  const result = reconcileTab(tab, pkg);

  assert.ok(result);
  assert.equal(result.id, 'tab-edited');
  assert.equal(result.title, 'Cálculo diferencial');
  assert.equal(result.revision, 8);
  assert.equal(result.screenId, 'screen-b');
  assert.equal(result.pageIndex, 1);
  assert.equal(result.scroll, 0);
});

test('página removida usa pageIndex limitado ou a primeira página', () => {
  const pkg = makePackage({
    revision: 5,
    screenIds: ['screen-a', 'screen-c'],
  });

  const middle = makeTopicTab({
    id: 'tab-middle',
    revision: 4,
    screenId: 'screen-b',
    pageIndex: 1,
    scroll: 300,
  });

  const middleResult = reconcileTab(middle, pkg);

  assert.ok(middleResult);
  assert.equal(middleResult.screenId, 'screen-c');
  assert.equal(middleResult.pageIndex, 1);
  assert.equal(middleResult.scroll, 0);
  assert.equal(middleResult.revision, 5);

  const tooFar = makeTopicTab({
    id: 'tab-too-far',
    revision: 4,
    screenId: 'screen-b',
    pageIndex: 99,
    scroll: 80,
  });

  const tooFarResult = reconcileTab(tooFar, pkg);

  assert.ok(tooFarResult);
  assert.equal(tooFarResult.screenId, 'screen-c');
  assert.equal(tooFarResult.pageIndex, 1);
  assert.equal(tooFarResult.scroll, 0);

  const withoutHint: ReaderTab = {
    id: 'tab-first',
    kind: 'topic',
    courseId: 'course-1',
    topicId: 'topic-1',
    screenId: 'screen-b',
    revision: 4,
    title: 'Título antigo',
    scroll: 50,
  };

  const firstResult = reconcileTab(withoutHint, pkg);

  assert.ok(firstResult);
  assert.equal(firstResult.screenId, 'screen-a');
  assert.equal(firstResult.pageIndex, 0);
  assert.equal(firstResult.scroll, 0);
});

test('fonte sem topicId preserva revisão histórica, conteúdo e progresso', () => {
  const pkg = makePackage({
    revision: 12,
    topicTitle: 'Tópico atualizado',
  });

  const source: ReaderTab = {
    id: 'source-tab',
    kind: 'source',
    courseId: 'course-1',
    sourceId: 'source-99',
    sourceOffset: 37,
    revision: 1,
    title: 'Publicação histórica',
    scroll: 412,
    review: true,
    feedback: {
      q2: { optionId: 'c', correct: false },
    },
  };

  const result = reconcileTab(source, pkg);

  assert.deepStrictEqual(result, source);
});

test('retorna null para curso diferente, assunto vazio, tópico ausente ou sem páginas', () => {
  const pkg = makePackage();
  const tab = makeTopicTab();

  assert.equal(reconcileTab({ ...tab, courseId: 'course-2' }, pkg), null);
  assert.equal(reconcileTab({ ...tab, topicId: '' }, pkg), null);
  assert.equal(reconcileTab({ ...tab, topicId: '   ' }, pkg), null);
  assert.equal(reconcileTab({ ...tab, topicId: undefined }, pkg), null);
  assert.equal(reconcileTab({ ...tab, topicId: 'topic-missing' }, pkg), null);

  const emptyTopic = makePackage({ screenIds: [] });
  assert.equal(reconcileTab(tab, emptyTopic), null);
});

