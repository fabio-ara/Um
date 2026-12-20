import { z } from 'zod';
import { id } from './contracts.ts';

const SHORT_TEXT_MAX = 300;
const TEXT_MAX = 8_000;
const REFERENCE_MAX = 512;

const revision = z.number().int().nonnegative();
const positiveRevision = z.number().int().min(1);

const shortText = z.string().trim().min(1).max(SHORT_TEXT_MAX);
const text = z.string().trim().min(1).max(TEXT_MAX);
const reference = z.string().trim().min(1).max(REFERENCE_MAX);

const memoryOperationSchema = z.enum([
  'understand',
  'procedure',
  'distinguish',
  'exact_recall',
  'apply',
]);

const planContextSchema = z.strictObject({
  // `itemId` conserva o nome do contrato de preparação e recebe o UUID
  // estável da entrada aprovada em `src/entries.ts`; `revision` é a revisão
  // exata autorizada para a preparação.
  itemId: id,
  revision: positiveRevision,
});

const contextRefsSchema = z
  .array(planContextSchema)
  .max(100)
  .superRefine((refs, context) => {
    const seen = new Set<string>();

    for (const [index, ref] of refs.entries()) {
      if (seen.has(ref.itemId)) {
        context.addIssue({
          code: 'custom',
          path: [index, 'itemId'],
          message:
            'Cada entrada aprovada pode aparecer uma única vez no mesmo contexto.',
        });
      }
      seen.add(ref.itemId);
    }
  });

const strategySchema = z.union([
  z.strictObject({
    id: z.literal('contest-memory'),
    version: z.literal(1),
  }),
  z.strictObject({
    id: z.literal('contextual-understanding'),
    version: z.literal(1),
  }),
]);

const sourceSchema = z.strictObject({
  id: reference,
  title: shortText,
  url: z.url(),
  version: reference,
  verifiedAt: reference,
  state: z.enum(['verified', 'pending']),
});

const matrixItemSchema = z.strictObject({
  id: reference,
  programItem: shortText,
  objective: text,
  blockId: reference,
  operations: z.array(memoryOperationSchema).min(1),
  sourceIds: z.array(reference),
  status: z.enum(['planned', 'detailed', 'produced', 'reviewed']),
  gaps: z.array(text),
  verification: text,
});

const boardEvidenceSchema = z.strictObject({
  contest: shortText,
  role: shortText,
  year: z.number().int(),
  discipline: shortText,
  question: text,
  url: z.url(),
  finalAnswerUrl: z.url(),
  status: z.enum(['valid', 'annulled', 'changed']),
  comparability: z.enum([
    'same_role',
    'comparable_role',
    'other_purpose',
  ]),
  note: text,
});

const memoryPlanSchema = z
  .strictObject({
    purpose: z.enum(['contest', 'personal_integration']),
    discipline: shortText,
    strategy: strategySchema,
    scope: text,
    notice: text,
    sources: z.array(sourceSchema).max(500),
    matrix: z.array(matrixItemSchema).min(1).max(5000),
    boardEvidence: z.array(boardEvidenceSchema).max(500),
    limitations: z.array(text).max(100),
    nextStep: text,
    context: contextRefsSchema,
  })
  .superRefine((plan, context) => {
    const expected = strategyForPurpose(plan.purpose);

    if (
      plan.strategy.id !== expected.id ||
      plan.strategy.version !== expected.version
    ) {
      context.addIssue({
        code: 'custom',
        path: ['strategy'],
        message:
          `A estratégia "${plan.strategy.id}" não corresponde à finalidade ` +
          `"${plan.purpose}"; esperado "${expected.id}".`,
      });
    }
  });

const memoryTargetSchema = z.strictObject({
  id,
  expectedRevision: revision,
  programItemId: reference,
  blockId: reference,
  meaning: text,
  exactTarget: text,
  conditions: text,
  exceptions: text,
  operations: z.array(memoryOperationSchema).min(1),
  sourceIds: z.array(reference),
  sourceVersion: reference,
  changeKind: z.enum(['wording', 'factual']),
  reason: text,
  supportReason: text,
  sufficiency: z.enum([
    'usable',
    'brief_context',
    'detail_missing',
    'self_contained',
  ]),
  context: contextRefsSchema,
  activityIds: z.array(id),
  status: z.enum(['planned', 'detailed', 'produced', 'reviewed', 'superseded']),
});

// `feedback` permanece fora deste contrato até a integração do coordenador.
const memoryAssociationSchema = z.strictObject({
  id,
  expectedRevision: revision,
  targetIds: z.array(id).min(1).max(100),
  cue: text,
  meaning: text,
  distinguishingContext: text,
  nature: z.enum(['convention', 'comparison', 'explanation']),
  reason: text,
  limitations: text,
  conflictResolution: z.string().max(TEXT_MAX),
  context: contextRefsSchema,
  sourceIds: z.array(reference),
  status: z.enum(['proposed', 'presented', 'superseded']),
  screenIds: z.array(id),
  targetRevisions: z.record(id, positiveRevision),
  changeKind: z.enum(['wording', 'factual']).default('wording'),
});

const memoryPlanSaveSchema = z.strictObject({
  operationId: id,
  preparationId: id,
  expectedRevision: revision,
  plan: memoryPlanSchema,
});

const memoryPlanGetSchema = z.strictObject({
  preparationId: id,
  expectedRevision: revision.optional(),
});

const memoryPlanRecordsSchema = z.strictObject({
  preparationId: id,
  kind: z.enum(['target', 'association']),
  offset: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(100).default(50),
  expectedRevision: revision,
});

const memoryPlanRecordGetSchema = z.strictObject({
  preparationId: id,
  kind: z.enum(['target', 'association']),
  recordId: id,
  revision: positiveRevision.optional(),
});

const memoryPlanBatchSaveSchema = z.strictObject({
  operationId: id,
  preparationId: id,
  expectedRevision: revision,
  targets: z.array(memoryTargetSchema).max(100),
  associations: z.array(memoryAssociationSchema).max(100),
  nextStep: text,
});

export const memoryPlanSchemas = {
  revision,
  positiveRevision,
  memoryOperation: memoryOperationSchema,
  planContext: planContextSchema,
  planStrategy: strategySchema,
  source: sourceSchema,
  matrixItem: matrixItemSchema,
  boardEvidence: boardEvidenceSchema,
  plan: memoryPlanSchema,
  target: memoryTargetSchema,
  association: memoryAssociationSchema,
  memoryPlanSave: memoryPlanSaveSchema,
  memoryPlanGet: memoryPlanGetSchema,
  memoryPlanRecords: memoryPlanRecordsSchema,
  memoryPlanRecordGet: memoryPlanRecordGetSchema,
  memoryPlanBatchSave: memoryPlanBatchSaveSchema,
} as const;

export type MemoryPlanPurpose = z.infer<typeof memoryPlanSchema>['purpose'];
export type MemoryPlanStrategy = z.infer<typeof strategySchema>;
export type MemoryPlanContext = z.infer<typeof planContextSchema>;
export type MemoryPlanSource = z.infer<typeof sourceSchema>;
export type MemoryPlanMatrixItem = z.infer<typeof matrixItemSchema>;
export type MemoryPlanBoardEvidence = z.infer<typeof boardEvidenceSchema>;
export type MemoryPlan = z.infer<typeof memoryPlanSchema>;
export type MemoryTarget = z.infer<typeof memoryTargetSchema>;
export type MemoryAssociation = z.infer<typeof memoryAssociationSchema>;
export type MemoryPlanSave = z.infer<typeof memoryPlanSaveSchema>;
export type MemoryPlanGet = z.infer<typeof memoryPlanGetSchema>;
export type MemoryPlanRecords = z.infer<typeof memoryPlanRecordsSchema>;
export type MemoryPlanRecordGet = z.infer<typeof memoryPlanRecordGetSchema>;
export type MemoryPlanBatchSave = z.infer<typeof memoryPlanBatchSaveSchema>;

export function strategyForPurpose(
  purpose: MemoryPlanPurpose,
): MemoryPlanStrategy {
  if (purpose === 'contest') {
    return {
      id: 'contest-memory',
      version: 1,
    };
  }

  if (purpose === 'personal_integration') {
    return {
      id: 'contextual-understanding',
      version: 1,
    };
  }

  throw new Error(`Finalidade de plano desconhecida: ${String(purpose)}.`);
}

export function assertPlanStrategy(
  plan: Pick<MemoryPlan, 'purpose' | 'strategy'>,
): void {
  const expected = strategyForPurpose(plan.purpose);

  if (
    plan.strategy.id !== expected.id ||
    plan.strategy.version !== expected.version
  ) {
    throw new Error(
      `A estratégia "${plan.strategy.id}" não corresponde à finalidade ` +
        `"${plan.purpose}"; esperado "${expected.id}" versão ${expected.version}.`,
    );
  }
}

export interface CueConflict {
  readonly cue: string;
  readonly distinguishingContext: string;
  readonly targetIds: string[];
  readonly associationIds: string[];
}

type CueCandidate = Pick<
  MemoryAssociation,
  'id' | 'cue' | 'distinguishingContext' | 'targetIds'
>;

function normalizeCuePart(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .replace(/\s+/gu, ' ')
    .toLowerCase();
}

function canonicalTargetSet(targetIds: readonly string[]): string {
  return [...new Set(targetIds)]
    .sort((left, right) => left.localeCompare(right, 'pt-BR'))
    .join('\u0000');
}

export function findCueConflicts(
  associations: readonly CueCandidate[],
): CueConflict[] {
  const groups = new Map<
    string,
    {
      cue: string;
      distinguishingContext: string;
      associations: CueCandidate[];
    }
  >();

  for (const association of associations) {
    const cue = normalizeCuePart(association.cue);
    const distinguishingContext = normalizeCuePart(
      association.distinguishingContext,
    );
    const key = JSON.stringify([cue, distinguishingContext]);
    const group = groups.get(key);

    if (group) {
      group.associations.push(association);
    } else {
      groups.set(key, {
        cue,
        distinguishingContext,
        associations: [association],
      });
    }
  }

  const conflicts: CueConflict[] = [];

  for (const group of groups.values()) {
    if (group.associations.length < 2) {
      continue;
    }

    const distinctTargetSets = new Set(
      group.associations.map((association) =>
        canonicalTargetSet(association.targetIds),
      ),
    );

    if (distinctTargetSets.size < 2) {
      continue;
    }

    const targetIds = [
      ...new Set(
        group.associations.flatMap((association) => association.targetIds),
      ),
    ].sort((left, right) => left.localeCompare(right, 'pt-BR'));

    const associationIds = group.associations
      .map((association) => association.id)
      .sort((left, right) => left.localeCompare(right, 'pt-BR'));

    conflicts.push({
      cue: group.cue,
      distinguishingContext: group.distinguishingContext,
      targetIds,
      associationIds,
    });
  }

  return conflicts.sort((left, right) => {
    const cueComparison = left.cue.localeCompare(right.cue, 'pt-BR');

    if (cueComparison !== 0) {
      return cueComparison;
    }

    return left.distinguishingContext.localeCompare(
      right.distinguishingContext,
      'pt-BR',
    );
  });
}

export interface TargetChangeValidation {
  readonly valid: boolean;
  readonly issues: readonly string[];
}

const factualTargetFields = [
  'meaning',
  'conditions',
  'exceptions',
  'sourceVersion',
] as const;

function sameSourceIds(
  previous: readonly string[],
  next: readonly string[],
): boolean {
  const sortedPrevious = [...previous].sort((left, right) =>
    left.localeCompare(right, 'pt-BR'),
  );
  const sortedNext = [...next].sort((left, right) =>
    left.localeCompare(right, 'pt-BR'),
  );

  return (
    sortedPrevious.length === sortedNext.length &&
    sortedPrevious.every((value, index) => value === sortedNext[index])
  );
}

export function validateTargetChange(
  previous: MemoryTarget,
  next: MemoryTarget,
): TargetChangeValidation {
  const issues: string[] = [];

  if (previous.id !== next.id) {
    issues.push('A alteração deve preservar o id do target.');
  }

  const changedFactualFields = factualTargetFields.filter(
    (field) => previous[field] !== next[field],
  );

  if (changedFactualFields.length > 0 && next.changeKind !== 'factual') {
    issues.push(
      'Alterações em ' +
        changedFactualFields.join(', ') +
        ' exigem changeKind "factual".',
    );
  }

  if (
    next.changeKind === 'wording' &&
    !sameSourceIds(previous.sourceIds, next.sourceIds)
  ) {
    issues.push(
      'A alteração de redação deve preservar os mesmos sourceIds.',
    );
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
