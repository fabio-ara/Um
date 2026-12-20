import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  memoryPlanSchemas,
  strategyForPurpose,
  assertPlanStrategy,
  findCueConflicts,
  validateTargetChange,
  type MemoryPlan,
  type MemoryTarget,
} from '../src/memory-plan-contract.ts';

const OPERATION_ID = '11111111-1111-4111-8111-111111111111';
const PREPARATION_ID = '22222222-2222-4222-8222-222222222222';
const CONTEXT_ITEM_ID = '33333333-3333-4333-8333-333333333333';
const ACTIVITY_ID = '44444444-4444-4444-8444-444444444444';
const TARGET_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TARGET_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const TARGET_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const validPlan: MemoryPlan = {
  purpose: 'contest',
  discipline: 'Direito Administrativo',
  strategy: {
    id: 'contest-memory',
    version: 1,
  },
  scope: 'Concurso nacional, edição 2026.',
  notice: 'Plano estruturado para estudo e revisão.',
  sources: [
    {
      id: 'edital-principal',
      title: 'Edital principal',
      url: 'https://example.org/edital',
      version: '2026.1',
      verifiedAt: '2026-12-01',
      state: 'verified',
    },
  ],
  matrix: [
    {
      id: 'matriz-1',
      programItem: 'Atos administrativos',
      objective: 'Reconhecer atributos do ato administrativo.',
      blockId: 'bloco-1',
      operations: ['understand', 'exact_recall'],
      sourceIds: ['edital-principal'],
      status: 'planned',
      gaps: [],
      verification: 'Conferir aderência ao edital vigente.',
    },
  ],
  boardEvidence: [],
  limitations: [],
  nextStep: 'Detalhar o primeiro target.',
  context: [],
};

const baseTarget: MemoryTarget = {
  id: TARGET_A,
  expectedRevision: 1,
  programItemId: 'programa-1',
  blockId: 'bloco-1',
  meaning: 'Presunção de legitimidade dos atos administrativos.',
  exactTarget:
    'A presunção de legitimidade atribui ao ato administrativo aparência de conformidade com a lei.',
  conditions: 'Aplicável aos atos administrativos válidos até prova em contrário.',
  exceptions: 'Não elimina o dever de controle ou a possibilidade de invalidação.',
  operations: ['understand', 'exact_recall'],
  sourceIds: ['edital-principal'],
  sourceVersion: '2026.1',
  changeKind: 'wording',
  reason: 'Ajuste de clareza.',
  supportReason: 'O conceito está sustentado pela fonte principal.',
  sufficiency: 'usable',
  context: [
    {
      itemId: CONTEXT_ITEM_ID,
      revision: 1,
    },
  ],
  activityIds: [ACTIVITY_ID],
  status: 'detailed',
};

function targetWith(
  patch: Partial<MemoryTarget> = {},
): MemoryTarget {
  return {
    ...baseTarget,
    ...patch,
  };
}

test('cada finalidade usa sua estratégia versionada', () => {
  assert.deepEqual(strategyForPurpose('contest'), {
    id: 'contest-memory',
    version: 1,
  });

  assert.deepEqual(strategyForPurpose('personal_integration'), {
    id: 'contextual-understanding',
    version: 1,
  });

  assert.doesNotThrow(() => assertPlanStrategy(validPlan));

  assert.throws(
    () =>
      assertPlanStrategy({
        purpose: 'personal_integration',
        strategy: validPlan.strategy,
      }),
    /contextual-understanding/,
  );
});

test('o plano rejeita estratégia incompatível com a finalidade', () => {
  const mismatched = memoryPlanSchemas.plan.safeParse({
    ...validPlan,
    purpose: 'personal_integration',
  });

  assert.equal(mismatched.success, false);
});

test('o primeiro save aceita revisão zero e rejeita revisão negativa', () => {
  const request = {
    operationId: OPERATION_ID,
    preparationId: PREPARATION_ID,
    expectedRevision: 0,
    plan: validPlan,
  };

  assert.equal(
    memoryPlanSchemas.memoryPlanSave.safeParse(request).success,
    true,
  );

  assert.equal(
    memoryPlanSchemas.memoryPlanSave.safeParse({
      ...request,
      expectedRevision: -1,
    }).success,
    false,
  );
});

test('a listagem aplica offset zero e limite cinquenta por padrão', () => {
  const result = memoryPlanSchemas.memoryPlanRecords.safeParse({
    preparationId: PREPARATION_ID,
    kind: 'target',
    expectedRevision: 0,
  });

  assert.equal(result.success, true);

  if (!result.success) {
    return;
  }

  assert.equal(result.data.offset, 0);
  assert.equal(result.data.limit, 50);

  assert.equal(
    memoryPlanSchemas.memoryPlanRecords.safeParse({
      preparationId: PREPARATION_ID,
      kind: 'target',
      offset: 0,
      limit: 101,
      expectedRevision: 0,
    }).success,
    false,
  );
});

test('o plano e os registros não repetem a mesma entrada aprovada no contexto', () => {
  const ref = {
    itemId: CONTEXT_ITEM_ID,
    revision: 1,
  };

  assert.equal(
    memoryPlanSchemas.plan.safeParse({
      ...validPlan,
      context: [ref, ref],
    }).success,
    false,
  );

  assert.equal(
    memoryPlanSchemas.target.safeParse({
      ...baseTarget,
      context: [ref, { ...ref, revision: 2 }],
    }).success,
    false,
  );

  assert.equal(
    memoryPlanSchemas.association.safeParse({
      id: TARGET_C,
      expectedRevision: 0,
      targetIds: [TARGET_A],
      targetRevisions: { [TARGET_A]: 1 },
      cue: 'Pista sintética',
      meaning: 'Relação sintética',
      distinguishingContext: 'Contexto sintético',
      nature: 'convention',
      reason: 'Teste de unicidade',
      limitations: 'Sem generalização',
      conflictResolution: '',
      context: [ref, ref],
      sourceIds: ['edital-principal'],
      status: 'proposed',
      screenIds: [],
    }).success,
    false,
  );
});

test('a mesma cue e contexto com alvos diferentes produz conflito', () => {
  const conflicts = findCueConflicts([
    {
      id: TARGET_A,
      cue: ' Prescrição ',
      distinguishingContext: 'Quando o prazo é suspenso',
      targetIds: [TARGET_A],
    },
    {
      id: TARGET_B,
      cue: 'PRESCRIÇÃO',
      distinguishingContext: 'quando  o prazo é suspenso',
      targetIds: [TARGET_B],
    },
  ]);

  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0]?.targetIds, [TARGET_A, TARGET_B]);
});

test('a mesma cue em contextos distintos não produz conflito', () => {
  const conflicts = findCueConflicts([
    {
      id: TARGET_A,
      cue: 'Prescrição',
      distinguishingContext: 'Quando o prazo é suspenso',
      targetIds: [TARGET_A],
    },
    {
      id: TARGET_B,
      cue: 'prescrição',
      distinguishingContext: 'Quando o prazo é interrompido',
      targetIds: [TARGET_B],
    },
  ]);

  assert.deepEqual(conflicts, []);
});

test('uma única associação com múltiplos alvos não cria conflito consigo mesma', () => {
  const conflicts = findCueConflicts([
    {
      id: TARGET_A,
      cue: 'Prescrição',
      distinguishingContext: 'Mesmo contexto',
      targetIds: [TARGET_A, TARGET_B],
    },
  ]);

  assert.deepEqual(conflicts, []);
});

test('mudança factual exige changeKind factual', () => {
  const rewritten = targetWith({
    meaning: 'Novo significado conceitual.',
    changeKind: 'wording',
  });

  const rejected = validateTargetChange(baseTarget, rewritten);

  assert.equal(rejected.valid, false);
  assert.match(rejected.issues.join(' '), /factual/);

  const factual = validateTargetChange(
    baseTarget,
    targetWith({
      meaning: 'Novo significado conceitual.',
      changeKind: 'factual',
    }),
  );

  assert.equal(factual.valid, true);
});

test('mudança de redação preserva o id do target e os sourceIds', () => {
  const reworded = targetWith({
    exactTarget: 'Redação mais clara do mesmo alvo.',
    changeKind: 'wording',
  });

  assert.equal(validateTargetChange(baseTarget, reworded).valid, true);

  const changedId = validateTargetChange(
    baseTarget,
    targetWith({
      ...reworded,
      id: TARGET_B,
    }),
  );

  assert.equal(changedId.valid, false);
  assert.match(changedId.issues.join(' '), /id/);

  const changedSources = validateTargetChange(
    baseTarget,
    targetWith({
      ...reworded,
      sourceIds: ['outra-fonte'],
    }),
  );

  assert.equal(changedSources.valid, false);
  assert.match(changedSources.issues.join(' '), /sourceIds/);
});
