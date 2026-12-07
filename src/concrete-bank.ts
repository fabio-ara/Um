import { z } from 'zod';
import rawBank from './concrete-bank-data.json' with { type: 'json' };

export type ConcreteFieldType = 'short_text' | 'long_text' | 'name_list' | 'single' | 'multi';

export interface ConcreteOption {
  id: string;
  label: string;
}

export interface ConcreteField {
  id: string;
  prompt: string;
  type: ConcreteFieldType;
  required: false;
  options?: ConcreteOption[];
  target_kind?: string;
  relation_kind?: string;
  hint?: string;
  value_origin?: 'learner_statement';
  creates_linked_entity_automatically?: false;
  is_export_authorization?: false;
}

export interface ConcreteAspect {
  id: string;
  label: string;
  authoring_use: string;
  fields: ConcreteField[];
  selection_type: 'checkbox';
  selected_without_detail_is_valid: true;
}

export interface ConcreteCollection {
  id: string;
  theme_id: string;
  label: string;
  entity_kind: string;
  inventory_prompt: string;
  item_label: string;
  hint: string;
  detail_prompt: string;
  world_context: string;
  aspects: ConcreteAspect[];
  initial_aspect_ids: string[];
}

export interface ConcreteTheme {
  id: string;
  label: string;
}

export interface ConcreteBank {
  schema_version: 'um-concrete-repertoire-bank/2';
  bank_id: string;
  version: 2;
  language: 'pt-BR';
  themes: ConcreteTheme[];
  collections: ConcreteCollection[];
  primary_collection_by_theme: Record<string, string>;
  other_collection_id: string;
  inventory_contract: Record<string, unknown>;
  detail_contract: Record<string, unknown>;
  common_optional: { display: string; fields: ConcreteField[] };
  policy: Record<string, unknown>;
}

export type ConcreteDetails = {
  selected: string[];
  fields: Record<string, string | string[]>;
  common: Record<string, string>;
};

const MAX_FIELD_ID_LENGTH = 200;
const MAX_SHORT_TEXT = 4000;
const MAX_LONG_TEXT = 20000;
const MAX_NAME = 500;
const MAX_NAME_LIST = 200;

export const MAX_INVENTORY_ROWS = 100;

export const THEME_IDS = [
  'cozinha',
  'musica',
  'livros',
  'filmes',
  'jogos',
  'ideias',
  'atividades',
  'lugares',
  'pessoas',
  'estudos',
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const ALL_THEME_IDS = [...THEME_IDS, 'common'] as const;

export type AllThemeId = (typeof ALL_THEME_IDS)[number];

const idPattern = /^[a-z][a-z0-9_.]*$/;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const zId = z.string().regex(idPattern, 'id inválido').max(MAX_FIELD_ID_LENGTH);
const zNonEmpty = z.string().min(1);
const zNullEnabled = z.boolean().optional();

const zOption: z.ZodType<ConcreteOption> = z
  .object({
    id: zId,
    label: zNonEmpty,
  })
  .strict();

const zFieldBase = z
  .object({
    id: zId,
    prompt: zNonEmpty,
    type: z.enum(['short_text', 'long_text', 'name_list', 'single', 'multi']),
    required: z.literal(false),
    options: z.array(zOption).min(2).optional(),
    target_kind: zNonEmpty.optional(),
    relation_kind: zNonEmpty.optional(),
    hint: zNonEmpty.optional(),
    value_origin: z.literal('learner_statement').optional(),
    creates_linked_entity_automatically: z.literal(false).optional(),
    is_export_authorization: z.literal(false).optional(),
  })
  .strict();

const zField: z.ZodType<ConcreteField> = zFieldBase.superRefine((f, ctx) => {
  const multi = f.type === 'single' || f.type === 'multi';
  if (multi) {
    if (!f.options) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'options obrigatório para single/multi',
        path: ['options'],
      });
    }
  } else if (f.options) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'options não permitido para tipo textual',
      path: ['options'],
    });
  }
  if (f.options) {
    const ids = new Set<string>();
    for (const opt of f.options) {
      if (ids.has(opt.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'options.id duplicado dentro do campo',
          path: ['options'],
        });
      }
      ids.add(opt.id);
    }
  }
  if (f.required !== false) {
    // literal já rejeita; guard extra
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'required true proibido' });
  }
  zNullEnabled.parse(f.creates_linked_entity_automatically);
}) as unknown as z.ZodType<ConcreteField>;

const zAspect: z.ZodType<ConcreteAspect> = z
  .object({
    id: zId,
    label: zNonEmpty,
    authoring_use: zNonEmpty,
    fields: z.array(zField).min(1).max(2),
    selection_type: z.literal('checkbox'),
    selected_without_detail_is_valid: z.literal(true),
  })
  .strict();

const zCollection: z.ZodType<ConcreteCollection> = z
  .object({
    id: zId,
    theme_id: z.enum(ALL_THEME_IDS),
    label: zNonEmpty,
    entity_kind: zNonEmpty,
    inventory_prompt: zNonEmpty,
    item_label: zNonEmpty,
    hint: zNonEmpty,
    detail_prompt: z.string().regex(/\{name\}/),
    world_context: zNonEmpty,
    aspects: z.array(zAspect).min(1),
    initial_aspect_ids: z.array(zId).min(1).max(6),
  })
  .strict();

const zTheme: z.ZodType<ConcreteTheme> = z
  .object({
    id: z.enum(THEME_IDS),
    label: zNonEmpty,
  })
  .strict();

const zPrimary: z.ZodType<Record<ThemeId, string>> = z.object({
  cozinha: zId,
  musica: zId,
  livros: zId,
  filmes: zId,
  jogos: zId,
  ideias: zId,
  atividades: zId,
  lugares: zId,
  pessoas: zId,
  estudos: zId,
}).strict() as unknown as z.ZodType<Record<ThemeId, string>>;

const zInventoryContract = z
  .object({
    all_topics_optional: z.literal(true),
    identification_required_only_to_create_item: z.literal(true),
    accepted_identification: z.tuple([
      z.literal('name'),
      z.literal('nickname'),
      z.literal('short_description'),
    ]),
    minimum_items: z.literal(0),
    minimum_words: z.literal(0),
    manual_rows_only: z.literal(true),
    split_text_by_comma_or_ai: z.literal(false),
    continue_commits_nonempty_last_row: z.literal(true),
    plus_or_enter_required_before_continue: z.literal(false),
    blank_rows_create_records: z.literal(false),
    deduplicate_by_name_automatically: z.literal(false),
    type_source: z.literal('explicit_collection_context'),
    opening_collection_creates_preference: z.literal(false),
    after_save: z.literal(
      'Show saved references together; let the person choose one to enrich, add more, change collection or leave. Do not interview every item automatically.',
    ),
  })
  .strict();

const zDetailContract = z
  .object({
    one_reference_context_at_a_time: z.literal(true),
    checkboxes_can_coexist: z.literal(true),
    reveal_fields_next_to_checked_aspect: z.literal(true),
    separate_page_for_each_detail: z.literal(false),
    all_detail_fields_optional: z.literal(true),
    selected_without_detail_state: z.literal('selected_without_detail'),
    without_detail_means_concrete_context_known: z.literal(false),
    deselect_preserves_local_draft: z.literal(true),
    confirmed_deselection_removes_from_active_projection: z.literal(true),
    selection_does_not_confirm_or_navigate: z.literal(true),
    fields_start_empty: z.literal(true),
    examples_are_saved_as_answers: z.literal(false),
    new_children_receive_old_grants: z.literal(false),
    user_text_is_rendered_escaped: z.literal(true),
    identity_key: z.tuple([
      z.literal('profile_id'),
      z.literal('reference_instance_id'),
      z.literal('bank_version'),
      z.literal('collection_id'),
      z.literal('aspect_id'),
      z.literal('field_id'),
      z.literal('answer_revision'),
    ]),
    named_links_are_created_only_by_explicit_action: z.literal(true),
    untagged_ambiguity: z.literal(
      'Store wording and unknown context; never identify a work, person, character or entity type by inference during the questionnaire.',
    ),
  })
  .strict();

const zCommon = z
  .object({
    display: zNonEmpty,
    fields: z.array(zField).min(1),
  })
  .strict();

const zPolicy = z
  .object({
    ai_between_questions: z.literal(false),
    nlp_entity_extraction: z.literal(false),
    external_catalog_lookup: z.literal(false),
    autobiographical_truth_is_verified: z.literal(false),
    preference_is_mastery: z.literal(false),
    durability_score: z.literal(false),
    immutable_memories: z.literal(false),
    authoring_stage: z.literal(
      'Later, via MCP, only with confirmed and specifically authorized context.',
    ),
    academic_limit: z.literal(
      'A known food, person or story is not automatically an analogy for a technical concept. The later author checks the relation, its limits and sources.',
    ),
    story_worlds: z.literal(
      'Keep real-life experience, story content, narrator/character, artist/author and later hypothetical exercises distinct. Missing context stays unknown.',
    ),
    teaching_scope: z.literal(
      'Public-service-examination courses. These repertoire themes do not activate new teaching modules.',
    ),
  })
  .strict();

const zBank: z.ZodType<ConcreteBank> = z
  .object({
    schema_version: z.literal('um-concrete-repertoire-bank/2'),
    bank_id: zNonEmpty,
    version: z.literal(2),
    language: z.literal('pt-BR'),
    themes: z.array(zTheme).length(10),
    collections: z.array(zCollection).min(10),
    primary_collection_by_theme: zPrimary,
    other_collection_id: zId,
    inventory_contract: zInventoryContract,
    detail_contract: zDetailContract,
    common_optional: zCommon,
    policy: zPolicy,
  })
  .strict() as unknown as z.ZodType<ConcreteBank>;

export function validateConcreteBank(value: unknown): ConcreteBank {
  const parsed = zBank.parse(value);

  // Global ID uniqueness across everything we manage.
  const seen = new Set<string>();
  const register = (label: string, id: string) => {
    if (seen.has(id)) {
      throw new Error(`id ${label} repetido globalmente: ${id}`);
    }
    seen.add(id);
  };

  const themeIds = new Set<string>();
  for (const theme of parsed.themes) {
    if (themeIds.has(theme.id)) {
      throw new Error(`theme id repetido: ${theme.id}`);
    }
    themeIds.add(theme.id);
    register('theme', theme.id);
  }
  for (const expected of THEME_IDS) {
    if (!themeIds.has(expected)) {
      throw new Error(`theme ausente: ${expected}`);
    }
  }

  const collectionIds = new Set<string>();
  const globalFieldIds = new Set<string>();
  for (const col of parsed.collections) {
    if (collectionIds.has(col.id)) {
      throw new Error(`collection id repetido: ${col.id}`);
    }
    collectionIds.add(col.id);
    register('collection', col.id);

    if (col.theme_id !== 'common' && !themeIds.has(col.theme_id)) {
      throw new Error(`collection ${col.id}: theme inexistente ${col.theme_id}`);
    }

    const aspectIdsInCollection = new Set<string>();
    for (const aspect of col.aspects) {
      if (aspectIdsInCollection.has(aspect.id)) {
        throw new Error(`collection ${col.id}: aspect id repetido ${aspect.id}`);
      }
      aspectIdsInCollection.add(aspect.id);
      register('aspect', aspect.id);

      if (!aspect.id.startsWith(col.id + '.')) {
        throw new Error(
          `collection ${col.id}: aspect ${aspect.id} não pertence ao path da collection`,
        );
      }

      for (const field of aspect.fields) {
        if (globalFieldIds.has(field.id)) {
          throw new Error(`field id repetido globalmente: ${field.id}`);
        }
        globalFieldIds.add(field.id);
        register('field', field.id);

        if (!field.id.startsWith(aspect.id + '.')) {
          throw new Error(
            `collection ${col.id}: field ${field.id} não pertence ao path do aspect ${aspect.id}`,
          );
        }
      }
    }

    if(new Set(col.initial_aspect_ids).size!==col.initial_aspect_ids.length)throw new Error('initial_aspect_ids repetidos');
    for (const initial of col.initial_aspect_ids) {
      if (!aspectIdsInCollection.has(initial)) {
        throw new Error(
          `collection ${col.id}: initial_aspect_id inexistente ${initial}`,
        );
      }
    }
  }

  for (const themeId of THEME_IDS) {
    const primary = parsed.primary_collection_by_theme[themeId];
    const col = parsed.collections.find((c) => c.id === primary);
    if (!col) {
      throw new Error(`primary_collection_by_theme[${themeId}] inexistente: ${primary}`);
    }
    if (col.theme_id !== themeId) {
      throw new Error(
        `primary_collection_by_theme[${themeId}] tem theme ${col.theme_id}, esperado ${themeId}`,
      );
    }
  }

  if (!collectionIds.has(parsed.other_collection_id)) {
    throw new Error(
      `other_collection_id inexistente: ${parsed.other_collection_id}`,
    );
  }
  if(parsed.collections.find(c=>c.id===parsed.other_collection_id)?.theme_id!=='common')throw new Error('Outra referência deve usar o contexto common');

  // Common fields use the same field ID namespace but must remain in the common scope.
  for (const field of parsed.common_optional.fields) {
    register('field',field.id);
    if (globalFieldIds.has(field.id)) {
      throw new Error(`field id de common colide com field de collection: ${field.id}`);
    }
    if (!field.id.startsWith('common.')) {
      throw new Error(`common field fora do namespace common.: ${field.id}`);
    }
    globalFieldIds.add(field.id);
  }

  if (parsed.policy.ai_between_questions !== false) {
    throw new Error('policy.ai_between_questions deve ser false');
  }
  if (parsed.policy.nlp_entity_extraction !== false) {
    throw new Error('policy.nlp_entity_extraction deve ser false');
  }

  return parsed;
}

export const concreteBank: ConcreteBank = validateConcreteBank(rawBank);

const collectionById: Map<string, ConcreteCollection> = new Map(
  concreteBank.collections.map((c) => [c.id, c]),
);

const commonFieldIds = new Set<string>(
  concreteBank.common_optional.fields.map((f) => f.id),
);
const commonFieldById = new Map(
  concreteBank.common_optional.fields.map((f) => [f.id, f]),
);

export function concreteCollection(id: string): ConcreteCollection {
  const collection = collectionById.get(id);
  if (!collection) {
    throw new Error(`collection desconhecida: ${id}`);
  }
  return collection;
}

function trimText(value: string, max: number, context: string): string {
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new Error(`${context} excede ${max} caracteres`);
  }
  return trimmed;
}

function splitNameList(raw: string): string[] {
  const names: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_NAME) {
      throw new Error(`nome excede ${MAX_NAME} caracteres`);
    }
    names.push(trimmed);
    if (names.length > MAX_NAME_LIST) {
      throw new Error(`name_list excede ${MAX_NAME_LIST} itens`);
    }
  }
  return names;
}

function collectAspectFields(
  collection: ConcreteCollection,
): Map<string, { aspectId: string; field: ConcreteField }> {
  const map = new Map<string, { aspectId: string; field: ConcreteField }>();
  for (const aspect of collection.aspects) {
    for (const field of aspect.fields) {
      map.set(field.id, { aspectId: aspect.id, field });
    }
  }
  return map;
}

export function normalizeConcreteDetails(
  collectionId: string,
  value: ConcreteDetails,
): ConcreteDetails {
  const collection = concreteCollection(collectionId);
  const aspectById = new Map(collection.aspects.map((a) => [a.id, a]));
  const fieldInfoById = collectAspectFields(collection);

  if (!Array.isArray(value.selected)) {
    throw new Error('selected deve ser array');
  }

  const selectedSet = new Set<string>();
  for (const aspectId of value.selected) {
    if (typeof aspectId !== 'string') {
      throw new Error('selected deve conter strings');
    }
    const aspect = aspectById.get(aspectId);
    if (!aspect) {
      throw new Error(
        `aspect ${aspectId} não pertence à collection ${collectionId}`,
      );
    }
    selectedSet.add(aspectId);
  }

  const orderedSelected: string[] = [];
  for (const aspect of collection.aspects) {
    if (selectedSet.has(aspect.id)) {
      orderedSelected.push(aspect.id);
    }
  }

  if (!value.fields || typeof value.fields !== 'object' || Array.isArray(value.fields)) {
    throw new Error('fields deve ser objeto');
  }

  const fields: Record<string, string | string[]> = {};
  for (const [fieldId, rawValue] of Object.entries(value.fields)) {
    const info = fieldInfoById.get(fieldId);
    if (!info) {
      throw new Error(
        `field ${fieldId} não pertence à collection ${collectionId}`,
      );
    }
    if (!selectedSet.has(info.aspectId)) {
      // Aspecto desmarcado: campo não entra na projeção.
      continue;
    }

    const field = info.field;
    if (field.type === 'name_list') {
      if (typeof rawValue !== 'string' && !Array.isArray(rawValue)) {
        throw new Error(`field ${fieldId}: esperado string[] ou string`);
      }
      let names: string[];
      if (Array.isArray(rawValue)) {
        names = [];
        for (const entry of rawValue) {
          if (typeof entry !== 'string') {
            throw new Error(`field ${fieldId}: entries de name_list devem ser string`);
          }
          const trimmed = entry.trim();
          if (!trimmed) continue;
          if (trimmed.length > MAX_NAME) {
            throw new Error(`field ${fieldId}: nome excede ${MAX_NAME} caracteres`);
          }
          names.push(trimmed);
          if (names.length > MAX_NAME_LIST) {
            throw new Error(`field ${fieldId}: name_list excede ${MAX_NAME_LIST} itens`);
          }
        }
      } else {
        names = splitNameList(rawValue);
      }
      if (names.length === 0) {
        // campo vazio é omitido
        continue;
      }
      fields[fieldId] = names;
    } else if (field.type === 'short_text' || field.type === 'long_text') {
      if (typeof rawValue !== 'string') {
        throw new Error(`field ${fieldId}: esperado string`);
      }
      const max = field.type === 'short_text' ? MAX_SHORT_TEXT : MAX_LONG_TEXT;
      const trimmed = trimText(rawValue, max, `field ${fieldId}`);
      if (trimmed.length === 0) continue;
      fields[fieldId] = trimmed;
    } else if (field.type === 'single' || field.type === 'multi') {
      const options = field.options ?? [];
      const allowed = new Set(options.map((o) => o.id));

      if (field.type === 'single') {
        if (typeof rawValue !== 'string') {
          throw new Error(`field ${fieldId}: single espera string`);
        }
        const trimmed = rawValue.trim();
        if (!trimmed) continue;
        if (!allowed.has(trimmed)) {
          throw new Error(
            `field ${fieldId}: valor ${trimmed} não é opção declarada`,
          );
        }
        fields[fieldId] = trimmed;
      } else {
        if (!Array.isArray(rawValue)) {
          throw new Error(`field ${fieldId}: multi espera string[]`);
        }
        const picked: string[] = [];
        const seenValues = new Set<string>();
        for (const entry of rawValue) {
          if (typeof entry !== 'string') {
            throw new Error(`field ${fieldId}: multi entries devem ser string`);
          }
          const trimmed = entry.trim();
          if (!trimmed) continue;
          if (!allowed.has(trimmed)) {
            throw new Error(
              `field ${fieldId}: valor ${trimmed} não é opção declarada`,
            );
          }
          if (seenValues.has(trimmed)) continue;
          seenValues.add(trimmed);
          picked.push(trimmed);
        }
        if (picked.length === 0) continue;
        fields[fieldId] = picked;
      }
    } else {
      throw new Error(`field ${fieldId}: tipo desconhecido`);
    }
  }

  const commonSource =
    value.common && typeof value.common === 'object' && !Array.isArray(value.common)
      ? value.common
      : {};
  const common: Record<string, string> = {};
  for (const [fieldId, rawValue] of Object.entries(commonSource)) {
    if (!commonFieldIds.has(fieldId)) {
      throw new Error(`common field desconhecido: ${fieldId}`);
    }
    const field = commonFieldById.get(fieldId)!;
    if (typeof rawValue !== 'string') {
      throw new Error(`common field ${fieldId}: esperado string`);
    }
    if (field.type === 'single') {
      const trimmed = rawValue.trim();
      if (!trimmed) continue;
      const allowed = new Set((field.options ?? []).map((o) => o.id));
      if (!allowed.has(trimmed)) {
        throw new Error(`common field ${fieldId}: valor não declarado`);
      }
      common[fieldId] = trimmed;
    } else if (field.type === 'short_text' || field.type === 'long_text') {
      const max = field.type === 'short_text' ? MAX_SHORT_TEXT : MAX_LONG_TEXT;
      const trimmed = trimText(rawValue, max, `common ${fieldId}`);
      if (trimmed.length === 0) continue;
      common[fieldId] = trimmed;
    } else {
      throw new Error(`common field ${fieldId}: tipo não suportado em common`);
    }
  }

  return {
    selected: orderedSelected,
    fields,
    common,
  };
}

export interface ConcreteInventoryRow {
  id: string;
  label: string;
}

export function normalizeConcreteInventory(
  rows: Array<{ id: string; label: string }>,
): ConcreteInventoryRow[] {
  if (!Array.isArray(rows)) {
    throw new Error('inventory deve ser array');
  }
  if (rows.length > MAX_INVENTORY_ROWS) {
    throw new Error(`inventory excede ${MAX_INVENTORY_ROWS} linhas`);
  }

  const seenIds = new Set<string>();
  const out: ConcreteInventoryRow[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      throw new Error('linha de inventory inválida');
    }
    const { id, label } = row as { id: unknown; label: unknown };
    if (typeof id !== 'string' || !uuidPattern.test(id)) {
      throw new Error(`id de inventory deve ser UUID: ${String(id)}`);
    }
    const normalizedId = id.toLowerCase();
    if (seenIds.has(normalizedId)) {
      throw new Error(`id repetido no inventory: ${id}`);
    }
    seenIds.add(normalizedId);

    if (typeof label !== 'string') {
      throw new Error(`label deve ser string: ${id}`);
    }
    const trimmed = label.trim();
    if (trimmed.length === 0) {
      // linhas vazias não criam registros
      continue;
    }
    if (trimmed.length > MAX_NAME) {
      throw new Error(`label excede ${MAX_NAME} caracteres: ${id}`);
    }
    out.push({ id, label: trimmed });
  }
  return out;
}
