import { z } from 'zod';

const uuidSchema = z.string().uuid();
const knowledgeIdsSchema = z.array(uuidSchema).min(1).max(30);

const rubricCriterionSchema = z.strictObject({
  id: z.string().min(1).max(100),
  criterion: z.string().min(1).max(4000),
  indicators: z.array(z.string().min(1).max(4000)).min(1).max(10),
});

const rubricSchema = z.array(rubricCriterionSchema).min(1).max(20).superRefine((criteria, ctx) => {
  const seen = new Set<string>();
  for (const criterion of criteria) {
    if (seen.has(criterion.id)) {
      ctx.addIssue({ code: 'custom', message: `Critério de rubrica duplicado: ${criterion.id}` });
    }
    seen.add(criterion.id);
  }
});

const baseActivity = {
  id: uuidSchema,
  revision: z.number().int().positive(),
  prompt: z.string().min(1).max(12000),
  knowledgeIds: knowledgeIdsSchema,
};

export const discourseActivitySchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...baseActivity,
    kind: z.literal('reflection'),
  }),
  z.strictObject({
    ...baseActivity,
    kind: z.literal('evaluation'),
    rubric: rubricSchema,
  }),
]);

const judgmentSchema = z.enum(['supported', 'contradicted', 'insufficient_evidence']);

const evaluationCriterionSchema = z.strictObject({
  criterionId: z.string().min(1).max(100),
  judgment: judgmentSchema,
  quote: z.string().max(20000).nullable(),
  reason: z.string().min(1).max(4000),
});

export const discourseEvaluationSchema = z.strictObject({
  responseId: uuidSchema,
  responseRevision: z.number().int().positive(),
  rubricHash: z.string().regex(/^[a-f0-9]{64}$/),
  criteria: z.array(evaluationCriterionSchema).min(1).max(20),
  summary: z.string().min(1).max(8000),
  limits: z.string().min(1).max(4000),
  evaluatorLabel: z.string().min(1).max(200),
});

export type DiscourseActivity = z.infer<typeof discourseActivitySchema>;
export type DiscourseEvaluation = z.infer<typeof discourseEvaluationSchema>;

export interface DiscourseEvaluationResult {
  outcome: 'supported' | 'needs_revision' | 'insufficient_evidence';
  criteria: DiscourseEvaluation['criteria'];
  summary: string;
  limits: string;
  evaluatorLabel: string;
}

function assertExactCoverage(
  rubric: { id: string }[],
  criteria: DiscourseEvaluation['criteria'],
): void {
  const rubricIds = new Set(rubric.map((criterion) => criterion.id));
  const seen = new Set<string>();

  for (const item of criteria) {
    if (!rubricIds.has(item.criterionId)) {
      throw new Error(`Critério desconhecido na avaliação: ${item.criterionId}`);
    }
    if (seen.has(item.criterionId)) {
      throw new Error(`Critério avaliado mais de uma vez: ${item.criterionId}`);
    }
    seen.add(item.criterionId);
  }

  for (const id of rubricIds) {
    if (!seen.has(id)) {
      throw new Error(`Critério ausente na avaliação: ${id}`);
    }
  }

  if (criteria.length !== rubricIds.size) {
    throw new Error('A avaliação não cobre exatamente os critérios da rubrica.');
  }
}

function assertQuote(
  judgment: z.infer<typeof judgmentSchema>,
  quote: string | null,
  responseText: string,
): void {
  if (judgment === 'supported' || judgment === 'contradicted') {
    if (quote === null || quote.trim().length === 0) {
      throw new Error(`Julgamento '${judgment}' exige citação não vazia.`);
    }
    if (!responseText.includes(quote)) {
      throw new Error('A citação deve ser um trecho contíguo exato da resposta.');
    }
    return;
  }

  if (quote !== null && !responseText.includes(quote)) {
    throw new Error(
      "A citação de 'insufficient_evidence' deve ser nula ou um trecho contíguo exato da resposta.",
    );
  }
}

export function validateDiscourseEvaluation(
  activity: DiscourseActivity,
  responseText: string,
  evaluation: DiscourseEvaluation,
): DiscourseEvaluationResult {
  // Checks traceability, not semantic correctness or evaluator identity.
  if (activity.kind === 'reflection') {
    throw new Error('Atividade de reflexão não pode ser avaliada por rubrica.');
  }

  assertExactCoverage(activity.rubric, evaluation.criteria);

  let anyContradicted = false;
  let allSupported = true;

  for (const item of evaluation.criteria) {
    assertQuote(item.judgment, item.quote, responseText);
    if (item.judgment === 'contradicted') anyContradicted = true;
    if (item.judgment !== 'supported') allSupported = false;
  }

  const outcome = allSupported
    ? 'supported'
    : anyContradicted
      ? 'needs_revision'
      : 'insufficient_evidence';

  return {
    outcome,
    criteria: evaluation.criteria,
    summary: evaluation.summary,
    limits: evaluation.limits,
    evaluatorLabel: evaluation.evaluatorLabel,
  };
}
