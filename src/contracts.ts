import { z } from 'zod';

export const id = z.uuid();
export const revision = z.number().int().positive();
export const label = z.string().trim().min(1).max(500);
export type Identity = { id: string; sessionId: string; clientId?: string; permission: 'read' | 'write'; accessToken?: string; channel?:'app'|'mcp'; study?:{hash:string;profileId?:string}; dataEpochs?:{account:number;profiles:Record<string,number>} };
export type Profile = { id: string; creatorId: string; holderId: string | null; creatorAccess: boolean; visibility: 'private' | 'public'; fields: Record<string, string>; fieldEvidence?: Record<string,{kind:'context'|'declared_knowledge';origin:'holder_declaration'|'administrator_report'|'inference'|'legacy_unknown';authorId:string|null;recordedAt:string|null;reference?:string}>; revision: number };
export type SourceBlock = { id: string; kind: 'heading' | 'paragraph' | 'quote' | 'verse' | 'list' | 'table' | 'figure' | 'code' | 'equation' | 'note' | 'unknown' | 'navigation'; text: string; locator?: string; meta: Record<string, unknown> };
export const anchorSchema = z.strictObject({
  sourceId: id, sourceRevision: revision, elementId: label,
  start: z.number().int().nonnegative(), end: z.number().int().positive(), exact: z.string().min(1),
  prefix: z.string().default(''), suffix: z.string().default(''), locator: z.string().optional()
}).refine(a => a.end > a.start, {message: 'Intervalo vazio ou invertido.'});
export type Anchor = z.infer<typeof anchorSchema>;
export type Source = {
  id: string; revision: number; ownerId: string; workId: string | null; editionId: string | null;
  title: string; language: string; nature: 'original' | 'translation' | 'commentary' | 'bibliography';
  extent: 'full' | 'fragment' | 'reference'; authors: {name: string; role: 'author' | 'translator' | 'editor' | 'commentator'}[];
  rights: {status: 'public-domain' | 'licensed' | 'permission' | 'private-use'; statement: string; evidence: string; offlineAllowed: boolean};
  originalFile: string | null; bodyFile: string; /** Canonical revision bytes. */ sha256: string; /** Original acquisition bytes, used for deduplication. */ originalSha256: string; metadata: Record<string, unknown>;
};
export type Provenance = { kind: 'source' | 'translation' | 'interpretation' | 'controversy' | 'example' | 'reflection'; references: string[]; limitations: string[] };
export type DocumentLink = {id: string; from: Anchor[]; to: Anchor[]; relation: 'supports' | 'interprets' | 'contrasts' | 'illustrates'; provenance: Provenance};
export type Condition = {questionId: string; operator: 'equals' | 'in' | 'present'; values?: string[]};
export type Question = {id: string; type: 'single_choice' | 'multiple_choice' | 'text'; prompt: string; required: boolean; options?: {id: string; label: string}[]; showWhen?: Condition; familiarityReferences?: string[]};
export type Answers = Record<string, string | string[]>;
export type FormDefinition = {id: string; revision: number; profileId: string; questions: Question[]; purposeByQuestion: Record<string, string>; planningReference: string; maxQuestions: number};
export type OperationState = 'local' | 'pending' | 'confirmed' | 'error' | 'conflict' | 'uncertain';
export type Receipt<T = unknown> = {operationId: string; status: 'confirmed'; result: T; committedAt: string};
export type QueuedOperation = {id: string; accountId: string; profileId: string; task: string; arguments: Record<string, unknown>; state: OperationState; createdAt: string; error?: string; retainedAfterReset?:boolean};
