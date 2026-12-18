/** Deterministic presenter shared by repertoire collection, readFicha and ficha-view.
 * Display only: never mutates, drops or reclassifies stored author content. */
import { questionFor, repertoireType } from './repertoire-question-bank.ts';
import { semanticField } from './repertoire-semantics.ts';
import { guidedQuestion } from './guided-bank.ts';
import { concreteCollection } from './concrete-bank.ts';
import type {FichaTime} from './repertoire-ficha-types.ts';

/** Show declared combinations without deriving dates or exposing target IDs. */
export function presentRepertoireTime(t:FichaTime):string {
  const parts=[t.expression,t.kind==='unknown'?'Não lembro quando':'',t.start?`Desde ${t.start}`:'',t.end?`Até ${t.end}`:'',t.ageStart!==undefined&&t.ageEnd!==undefined?`Dos ${t.ageStart} aos ${t.ageEnd} anos`:t.ageStart!==undefined?`A partir dos ${t.ageStart} anos`:t.ageEnd!==undefined?`Até os ${t.ageEnd} anos`:'',t.frequency,t.duration?`Duração: ${t.duration}`:'',t.approximate?'Aproximado':'',t.certainty];
  return [...new Set(parts.filter((v):v is string=>Boolean(v?.trim())))].join(' · ');
}

export type DisplayQuestion = {
  id?: string;
  prompt?: string;
  type?: string;
  options?: ({ id?: string; label?: string } | string)[];
  columns?: { key: string; label: string }[];
  roles?: Record<string, string>;
  defaultRole?: string;
  sourceFieldId?: string;
  private?: boolean;
  archived?: boolean;
};

export type DisplayContext = {
  question?: DisplayQuestion | null;
  provenance?: Record<string, any> | null;
  collectionId?: string | null;
  variant?: string | null;
  referenceLabel?: string | null;
  semantic?: { key?: string; label?: string; section?: string; scope?: string } | null;
};

export type DisplayIdentity = 'label' | 'question' | 'control' | 'unknown';

export type PresentedValue = {
  prompt: string;
  label: string;
  text: string;
  isControl: boolean;
  identity: DisplayIdentity;
};

export const NEUTRAL_PROMPT = 'O que você quer registrar?';
export const NEUTRAL_VALUE = 'Registro não exibido';

const CONTROL_MEANINGS: Record<string, string> = {
  selected: 'Selecionado',
  yes: 'Sim',
  no: 'Não',
  none: 'Não informado',
  not_informed: 'Não informado',
  unknown: 'Não sei',
  unchecked: 'Não selecionado',
  skipped: 'Não respondido',
};

export const identityQuestionIds = ['identity.label', 'RGC-001'];

export function declaredQuestionKey(context: DisplayContext): string {
  const p = context.provenance ?? {};
  const question = context.question;
  return String(
    question?.id ?? p.fieldId ?? p.questionId ?? p.entryMemory ?? context.semantic?.key ?? '',
  );
}

export function isIdentityValue(context: DisplayContext): boolean {
  return identityQuestionIds.includes(declaredQuestionKey(context));
}

type Resolved = { prompt: string; label: string; type?: string; options?: OptionMap; columns?: ColumnDef[]; roles?: RoleInfo; aspectLabel?: string };
type OptionMap = Map<string, string>;
type ColumnDef = { key: string; label: string };
type RoleInfo = { labels: Record<string, string>; fallback?: string };

function addOptions(map: OptionMap, options?: ({ id?: string; label?: string; value?: string } | string)[]) {
  for (const option of options ?? []) {
    if (typeof option === 'string') map.set(option, option);
    else if (option && typeof option.label === 'string') {
      map.set(String(option.id ?? option.value ?? option.label), option.label);
    }
  }
}

function resolveGuidedField(key: string): Resolved | null {
  let q: ReturnType<typeof guidedQuestion>;
  try {
    q = guidedQuestion(key);
  } catch {
    return null;
  }
  if (!q) return null;
  const options: OptionMap = new Map();
  addOptions(options, q.options as any);
  return { prompt: q.prompt, label: q.prompt, type: q.type, options };
}

function resolveConcreteField(key: string): Resolved | null {
  const fieldId = key;
  const collectionId = fieldId.split('.')[0];
  let collection: ReturnType<typeof concreteCollection>;
  try {
    collection = concreteCollection(collectionId);
  } catch {
    return null;
  }
  for (const aspect of collection.aspects) {
    for (const field of aspect.fields) {
      if (field.id === fieldId) {
        const options: OptionMap = new Map();
        addOptions(options, field.options as any);
        return { prompt: field.prompt, label: field.prompt, type: field.type, options, aspectLabel: aspect.label };
      }
    }
  }
  return null;
}

function resolveConcreteAspect(aspectId: string): Resolved | null {
  const collectionId = aspectId.split('.')[0];
  let collection: ReturnType<typeof concreteCollection>;
  try {
    collection = concreteCollection(collectionId);
  } catch {
    return null;
  }
  const aspect = collection.aspects.find(item => item.id === aspectId);
  if (!aspect) return null;
  return { prompt: aspect.label, label: aspect.label, aspectLabel: aspect.label };
}

function resolveNaturalField(context: DisplayContext, key: string): Resolved | null {
  const collectionId = context.collectionId;
  if (!collectionId) return null;
  let type: ReturnType<typeof repertoireType>;
  try {
    type = repertoireType(collectionId);
  } catch {
    return null;
  }
  void type;
  let question: ReturnType<typeof questionFor> | undefined;
  try {
    question = questionFor(collectionId, key, context.variant ?? undefined);
  } catch {
    return null;
  }
  if (!question) return null;
  const options: OptionMap = new Map();
  addOptions(options, question.options as any);
  const columns: ColumnDef[] | undefined = question.columns?.map(c => ({ key: c.key, label: c.label }));
  const roles: RoleInfo | undefined = question.roles
    ? { labels: { ...question.roles }, fallback: question.defaultRole }
    : undefined;
  return {
    prompt: question.prompt,
    label: question.prompt,
    type: question.type,
    options,
    columns,
    roles,
  };
}

function declaredField(context: DisplayContext): Resolved | null {
  const p = context.provenance ?? {};
  const key = String(p.fieldId ?? context.question?.sourceFieldId ?? p.questionId ?? context.question?.id ?? '');
  if (key) {
    const guided = resolveGuidedField(key);
    if (guided) return guided;
    const concrete = resolveConcreteField(key);
    if (concrete) return concrete;
    const natural = resolveNaturalField(context, key);
    if (natural) return natural;
  }
  const aspectId = String(p.aspectId ?? '');
  if (aspectId && !p.fieldId) {
    const concreteAspect = resolveConcreteAspect(aspectId);
    if (concreteAspect) return concreteAspect;
  }
  const semantic = context.semantic ?? null;
  if (context.question) return {prompt:context.question.prompt??'', label:context.question.prompt??'',type:context.question.type,columns:context.question.columns,roles:context.question.roles?{labels:context.question.roles}:undefined};
  if (semantic?.label) return { prompt: semantic.label, label: semantic.label };
  return null;
}

function interpolate(prompt: string, referenceLabel?: string | null): string {
  const name =
    typeof referenceLabel === 'string' && referenceLabel.trim() ? referenceLabel : 'esta referência';
  return prompt.split('{name}').join(name);
}

function fieldPrompt(context: DisplayContext, declared: Resolved | null): string {
  const raw =
    context.question?.prompt || declared?.prompt || context.semantic?.label || '';
  return raw ? context.question?.private?raw:interpolate(raw, context.referenceLabel) : NEUTRAL_PROMPT;
}

function fieldLabel(context: DisplayContext, declared: Resolved | null): string {
  const raw = context.question?.prompt || declared?.label || context.semantic?.label || '';
  return raw ? context.question?.private?raw:interpolate(raw, context.referenceLabel) : '';
}

function isAspectOnly(context: DisplayContext): boolean {
  const p = context.provenance ?? {};
  if (p.fieldId) return false;
  if (!p.aspectId) return false;
  if (context.semantic?.scope) return context.semantic.scope === 'control';
  return true;
}

function optionLookup(context: DisplayContext, declared: Resolved | null): OptionMap {
  const map: OptionMap = new Map();
  addOptions(map, context.question?.options as any);
  if (declared?.options) for (const [k, v] of declared.options) map.set(k, v);
  return map;
}

function roleLabels(context: DisplayContext, declared: Resolved | null): RoleInfo {
  const question = context.question;
  if (question?.roles && Object.keys(question.roles).length) {
    return { labels: { ...question.roles }, fallback: question.defaultRole };
  }
  if (declared?.roles) return declared.roles;
  return { labels: {} };
}

function presentControl(raw: unknown, context: DisplayContext, declared: Resolved | null): { text: string; known: boolean } {
  const p = context.provenance ?? {};
  if (p.aspectId && !p.fieldId && declared?.aspectLabel) {
    const marker = typeof raw === 'string' ? raw : raw === true ? 'yes' : raw === false ? 'no' : '';
    if (marker === 'selected' || marker === 'yes') {
      return { text: marker === 'selected' ? 'Selecionado' : 'Sim', known: true };
    }
    if (marker === 'unchecked' || marker === 'no') {
      return { text: 'Não selecionado', known: true };
    }
  }
  const marker = typeof raw === 'string' ? raw : raw === true ? 'yes' : raw === false ? 'no' : '';
  const meaning = marker && Object.hasOwn(CONTROL_MEANINGS, marker) ? CONTROL_MEANINGS[marker] : '';
  if (meaning) return { text: meaning, known: true };
  return { text: NEUTRAL_VALUE, known: false };
}

function isDeclaredChoice(type: string | undefined): boolean {
  return type === 'choices' || type === 'single' || type === 'multi' || type === 'explicit_multi_choice';
}

function isDeclaredYesNoType(type: string | undefined): boolean {
  return type === 'single' || type === 'multi' || type === 'choices';
}

function presentOption(code: unknown, lookup: OptionMap, declaredType: string | undefined): string {
  const key = String(code);
  if (lookup.has(key)) return lookup.get(key) as string;
  if (isDeclaredYesNoType(declaredType) && (key === 'yes' || key === 'no')) {
    return key === 'yes' ? 'Sim' : 'Não';
  }
  return NEUTRAL_VALUE;
}

function textOf(
  value: unknown,
  context: DisplayContext,
  declared: Resolved | null,
  lookup: OptionMap,
  roles: RoleInfo,
): string {
  if (typeof value === 'string') return isDeclaredChoice(declared?.type ?? context.question?.type) ? presentOption(value,lookup,declared?.type ?? context.question?.type) : value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    if (!value.length) return '';
    if (value.every(item => typeof item === 'string')) {
      const choiceField = isDeclaredChoice(declared?.type ?? context.question?.type);
      const items = value.map(item =>
        choiceField ? presentOption(item, lookup, declared?.type ?? context.question?.type) : item,
      );
      return items.map((item, index) => `${index + 1}. ${item}`).join('\n');
    }
    if (value.every(item => item && typeof item === 'object' && !Array.isArray(item))) {
      const rows = presentRows(value as Record<string, unknown>[], declared, roles);
      if (rows) return rows;
      return NEUTRAL_VALUE;
    }
    return NEUTRAL_VALUE;
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const custom = (value as any).custom;
    const choices = (value as any).choices;
    if (isDeclaredYesNoType(declared?.type ?? context.question?.type) || (Array.isArray(choices) && choices.length)) {
      const parts: string[] = [];
      if (Array.isArray(choices)) {
        for (const c of choices) parts.push(presentOption(c, lookup, declared?.type ?? context.question?.type));
      }
      if (typeof custom === 'string' && custom.trim()) parts.push(custom);
      return parts.join('\n');
    }
    return NEUTRAL_VALUE;
  }
  return NEUTRAL_VALUE;
}

function presentRows(
  rows: Record<string, unknown>[],
  declared: Resolved | null,
  roles: RoleInfo,
): string | null {
  const columns = declared?.columns;
  const lines: string[] = [];
  if (columns && columns.length) {
    for (const row of rows) {
      const cells: string[] = [];
      for (const column of columns) {
        const raw = row[column.key];
        if (typeof raw === 'string' && raw.trim()) cells.push(raw);
        else if (typeof raw === 'number' || typeof raw === 'boolean') cells.push(String(raw));
      }
      const roleKey = typeof row.role === 'string' ? row.role : '';
      if (roleKey && Object.hasOwn(roles.labels, roleKey)) cells.push(roles.labels[roleKey]);
      if (!cells.length) continue;
      lines.push(cells.join(' — '));
    }
    return lines.length ? lines.join('\n') : null;
  }
  for (const row of rows) {
    const cells: string[] = [];
    if (typeof row.text === 'string' && row.text.trim()) cells.push(row.text);
    const roleKey = typeof row.role === 'string' ? row.role : '';
    if (roleKey) {
      if (Object.hasOwn(roles.labels, roleKey)) cells.push(roles.labels[roleKey]);
    }
    if (typeof row.context === 'string' && row.context.trim()) cells.push(row.context);
    if (!cells.length) continue;
    lines.push(cells.join(' — '));
  }
  return lines.length ? lines.join('\n') : null;
}

export function presentRepertoireValue(value: unknown, context: DisplayContext = {}): PresentedValue {
  const identity: DisplayIdentity = isIdentityValue(context)
    ? 'label'
    : isAspectOnly(context)
      ? 'control'
      : 'question';
  const declared = declaredField(context);
  const prompt = fieldPrompt(context, declared);
  const label = fieldLabel(context, declared);
  const isControl = identity === 'control';
  const lookup = optionLookup(context, declared);
  const roles = roleLabels(context, declared);

  let text: string;
  if (isControl) {
    const presented = presentControl(value, context, declared);
    text = presented.text;
  } else {
    text = textOf(value, context, declared, lookup, roles);
  }
  return { prompt, label, text, isControl, identity };
}

/** Only a declared name or a neutral type label belongs in a collection. */
export function repertoireSubjectLabel(label:string,kind:string,chosen=false):string {
 if(label&&(!['rotina','experiencia','livre'].includes(kind)||chosen))return label;
 try{return repertoireType(kind).label;}catch{return 'Registro guardado';}
}
