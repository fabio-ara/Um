import type { Entry } from '../entries.ts';

export type Axis = 'all' | 'who' | 'where' | 'when' | 'other';
export type AxisKey = Exclude<Axis, 'all'>;
export type GraphMode = 'circles' | 'network';
export type Scope = 'local' | 'wide';

export const AXES: ReadonlyArray<{ key: Axis; label: string; icon: string }> = [
  { key: 'all', label: 'Todas', icon: 'graph' },
  { key: 'who', label: 'Quem', icon: 'account' },
  { key: 'where', label: 'Onde', icon: 'landmark' },
  { key: 'when', label: 'Quando', icon: 'history' },
  { key: 'other', label: 'O quê', icon: 'tags' },
];

export const AXIS_LABELS: Record<Axis, string> = {
  all: 'Todas as conexões',
  who: 'Quem',
  where: 'Onde',
  when: 'Quando',
  other: 'O quê',
};

export const AXIS_EMPTY: Record<Axis, string> = {
  all: 'Nenhuma ligação entre eventos carregados.',
  who: 'Nenhuma pessoa foi associada a estes eventos.',
  where: 'Nenhum lugar foi associado a estes eventos.',
  when: 'Nenhuma época foi associada a estes eventos.',
  other: 'Nenhuma obra, objeto ou ideia foi associado a estes eventos.',
};

const FICHA_AXIS: Record<string, AxisKey> = {
  quem: 'who',
  onde: 'where',
  quando: 'when',
  oque: 'other',
};

export type TargetRef = {
  alvoId: string;
  fichaId: string;
  papel: string;
  obra?: string;
  pontoDeVista?: string;
  forma?: string;
  preferencia?: { tipo: 'gosto' | 'interesse' | 'evito'; nota?: string };
  recorte?: string;
  eventId: string;
  viaMarkId?: string;
};

export type EventFichaRef = {
  fichaId: string;
  axis: AxisKey;
  name: string;
  targets: TargetRef[];
  roles: string[];
  forms: string[];
  viaLinks: string[];
};

export type Projection = {
  entries: Map<string, Entry>;
  events: Map<string, Entry>;
  fichas: Map<string, Entry>;
  marks: Entry[];
  links: Entry[];
  notes: Entry[];
  notesByEntry: Map<string, Entry[]>;
  marksByEvent: Map<string, Entry[]>;
  marksByFicha: Map<string, Entry[]>;
  linksByEntry: Map<string, Entry[]>;
  selfId: string | null;
};

export type SharedReason = {
  kind: 'shared';
  fichaId: string;
  fichaName: string;
  axis: AxisKey;
  rolesFrom: string[];
  rolesTo: string[];
  formsFrom: string[];
  formsTo: string[];
  targetIdsFrom: string[];
  targetIdsTo: string[];
};

export type DirectReason = {
  kind: 'direct';
  linkId: string;
  rel: string;
  label: string;
  from: string;
  to: string;
  qualifier?: string;
  status?: string;
  scope?: string;
  subFichaId?: string;
  subFichaName?: string;
};

export type GraphReason = SharedReason | DirectReason;

export type GraphNode = {
  id: string;
  entry: Entry;
  name: string;
  excerpt: string;
  axes: AxisKey[];
  refs: Map<string, EventFichaRef>;
};

export type GraphEdge = {
  id: string;
  a: string;
  b: string;
  kind: 'shared' | 'direct' | 'mixed';
  strength: number;
  direct: boolean;
  axes: AxisKey[];
  reasons: GraphReason[];
};

export type SharedGroupInfo = {
  fichaId: string;
  fichaName: string;
  axis: AxisKey;
  eventIds: string[];
  byEvent: Map<string, { roles: string[]; forms: string[]; targetIds: string[] }>;
};

export type Graph = {
  rootId: string;
  axis: Axis;
  scope: Scope;
  includeSelf: boolean;
  nodes: GraphNode[];
  nodeById: Map<string, GraphNode>;
  edges: GraphEdge[];
  edgeById: Map<string, GraphEdge>;
  sharedGroups: SharedGroupInfo[];
  groupsByEvent: Map<string, string[]>;
  reduced: boolean;
  truncated: boolean;
  totalKnownEvents: number;
};

export type EdgeRank = 0 | 1 | 2 | 3 | 4 | 5;

export type HighlightedEdge = {
  a: string;
  b: string;
  edgeId?: string;
  rank: EdgeRank;
  direct: boolean;
  virtual: boolean;
  edge?: GraphEdge;
};

export type GraphHighlight = {
  endpointA: string | null;
  endpointB: string | null;
  neighborsA: Set<string>;
  neighborsB: Set<string>;
  nodeRank: Map<string, 1 | 2 | 3>;
  edges: HighlightedEdge[];
};

export type ConnectionSummary = {
  otherId: string;
  direct: boolean;
  omitted: boolean;
  reasons: GraphReason[];
};

export type CirclePoint = {
  index: number;
  eventId: string;
  name: string;
  parent: CircleGroup;
  x: number;
  y: number;
  r: number;
  indirect: boolean;
  keys: string[];
};

export type CircleGroup = {
  key: string;
  id: string | null;
  title: string;
  subtitle: string;
  axis: Axis;
  parent: CircleGroup | null;
  children: CircleGroup[];
  points: CirclePoint[];
  depth: number;
  x: number;
  y: number;
  r: number;
  memberIds: Set<string>;
  fichaId?: string;
  eventId?: string;
};

export type CircleLayout = {
  root: CircleGroup;
  groups: CircleGroup[];
  groupsByKey: Map<string, CircleGroup>;
  points: CirclePoint[];
  outside: GraphNode[];
  uniqueCount: number;
  totalOccurrences: number;
  copies: boolean;
  reduced: boolean;
};

export type BranchView = {
  branch: CircleGroup;
  groups: CircleGroup[];
  points: CirclePoint[];
};

export type NetworkLayout = {
  positions: Map<string, { x: number; y: number }>;
  iterations: number;
};

export function normalizeText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateText(value: unknown, max = 80): string {
  const text = String(value ?? '').trim();
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  return `${chars.slice(0, Math.max(1, max - 1)).join('')}…`;
}

export function eventTitle(entry?: Entry | null): string {
  const body = entry?.body ?? {};
  const title = typeof body.titulo === 'string' ? body.titulo.trim() : '';
  if (title) return title;
  const text: string = typeof body.texto === 'string' ? body.texto : '';
  const first = text.split(/\r?\n/).map((line: string) => line.trim()).find(Boolean);
  return first ? truncateText(first, 64) : 'Evento sem título';
}

export function eventExcerpt(entry?: Entry | null, max = 180): string {
  const body = entry?.body ?? {};
  const source = typeof body.texto === 'string' && body.texto.trim()
    ? body.texto
    : typeof body.significado === 'string'
      ? body.significado
      : '';
  return truncateText(source.replace(/\s+/g, ' ').trim(), max);
}

export function fichaTitle(entry?: Entry | null): string {
  const body = entry?.body ?? {};
  const name = typeof body.nome === 'string' ? body.nome.trim() : '';
  if (name) return name;
  const aliases = Array.isArray(body.nomes)
    ? body.nomes.filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  return aliases[0]?.trim() || 'Ficha sem nome';
}

export function fichaAliases(entry?: Entry | null): string[] {
  const body = entry?.body ?? {};
  const aliases = new Set<string>();
  if (typeof body.nome === 'string' && body.nome.trim()) aliases.add(body.nome.trim());
  if (Array.isArray(body.nomes)) {
    for (const item of body.nomes) {
      if (typeof item === 'string' && item.trim()) aliases.add(item.trim());
    }
  }
  return [...aliases];
}

export function fichaAxis(entry?: Entry | null): AxisKey {
  const eixo = String(entry?.body?.eixo ?? '').trim();
  return FICHA_AXIS[eixo] ?? 'other';
}

export function fichaSubtitle(entry?: Entry | null): string {
  const body = entry?.body ?? {};
  const parts: string[] = [];
  const classeLabels: Record<string, string> = {
    periodo: 'Período',
    recorrencia: 'Recorrência',
    proposicao: 'Proposição',
    simbolo: 'Símbolo',
    pratica: 'Prática',
  };
  if (typeof body.classe === 'string' && body.classe.trim()) {
    const classe = body.classe.trim();
    parts.push(classeLabels[normalizeText(classe)] ?? classe.charAt(0).toLocaleUpperCase('pt-BR') + classe.slice(1));
  }
  if (body.tipo === true) parts.push('tipo');
  if (body.eu === true) parts.push('Eu');
  const brDate = (value: unknown) => {
    const match = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
    return match ? `${match[3]}/${match[2]}/${match[1]}` : typeof value === 'string' ? value : '';
  };
  if (typeof body.inicio === 'string' && body.inicio) parts.push(brDate(body.inicio));
  if (typeof body.fim === 'string' && body.fim) parts.push(`até ${brDate(body.fim)}`);
  else if (typeof body.ano === 'number') {
    parts.push(body.semestre ? `${body.ano}.${body.semestre}` : String(body.ano));
  }
  if (body.estimativa === true) parts.push('aproximada');
  return parts.join(' · ');
}

function linkIsAffirmed(link: Entry): boolean {
  const state = normalizeText(link.body?.estado);
  return !state || ['afirmado', 'confirmado', 'afirmacao'].includes(state);
}

export function relationLabel(rel: unknown): string {
  const raw = String(rel ?? '').trim();
  if (!raw) return 'Ligação';
  const normalized = normalizeText(raw);
  const known: Record<string, string> = {
    subtipo: 'É tipo de',
    exemplar: 'É exemplar de',
    dentro: 'Está dentro de',
    parte: 'Faz parte de',
    antes: 'Aconteceu antes de',
    depois: 'Aconteceu depois de',
    durante: 'Aconteceu durante',
    'mesma ocasiao': 'Na mesma ocasião de',
    lembrei: 'Lembrei a partir de',
    relacionado: 'Relacionado a',
    evoca: 'Evoca',
    onde: 'Onde',
    inspirou: 'Inspirou',
    inspira: 'Inspirou',
    contem: 'Contém',
    'contém': 'Contém',
    inclui: 'Inclui',
    tipo: 'É tipo de',
    'faz parte de': 'Faz parte de',
    'aconteceu antes de': 'Aconteceu antes de',
    'aconteceu depois de': 'Aconteceu depois de',
    'fica em': 'Fica em',
  };
  if (known[normalized]) return known[normalized];
  const plain = raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return plain ? plain.charAt(0).toLocaleUpperCase('pt-BR') + plain.slice(1) : 'Ligação';
}

export function projectEntries(entries: Iterable<Entry>): Projection {
  const unique = new Map<string, Entry>();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string') continue;
    const prior = unique.get(entry.id);
    if (!prior || entry.revision > prior.revision) unique.set(entry.id, entry);
  }
  const projection: Projection = {
    entries: unique,
    events: new Map(),
    fichas: new Map(),
    marks: [],
    links: [],
    notes: [],
    notesByEntry: new Map(),
    marksByEvent: new Map(),
    marksByFicha: new Map(),
    linksByEntry: new Map(),
    selfId: null,
  };
  const addTo = (map: Map<string, Entry[]>, key: string, entry: Entry) => {
    if (!key) return;
    const list = map.get(key);
    if (list) list.push(entry);
    else map.set(key, [entry]);
  };
  const selfCandidates: string[] = [];
  for (const entry of unique.values()) {
    const body = entry.body ?? {};
    if (entry.kind === 'evento') projection.events.set(entry.id, entry);
    else if (entry.kind === 'ficha') {
      projection.fichas.set(entry.id, entry);
      if (body.eu === true && typeof entry.id === 'string') selfCandidates.push(entry.id);
    } else if (entry.kind === 'marca') {
      projection.marks.push(entry);
      if (typeof body.evento === 'string') addTo(projection.marksByEvent, body.evento, entry);
      if (Array.isArray(body.alvos)) {
        for (const target of body.alvos) {
          if (target && typeof target.id === 'string') addTo(projection.marksByFicha, target.id, entry);
          if (target && typeof target.obra === 'string') addTo(projection.marksByFicha, target.obra, entry);
        }
      }
    } else if (entry.kind === 'ligacao') {
      projection.links.push(entry);
      for (const key of [body.de, body.para, body.escopo]) {
        if (typeof key === 'string' && key) addTo(projection.linksByEntry, key, entry);
      }
    } else if (entry.kind === 'nota') {
      projection.notes.push(entry);
      if (typeof body.em === 'string') addTo(projection.notesByEntry, body.em, entry);
    }
  }
  selfCandidates.sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  projection.selfId = selfCandidates[0] ?? null;
  for (const list of [...projection.marksByEvent.values(), ...projection.marksByFicha.values(), ...projection.linksByEntry.values(), ...projection.notesByEntry.values()]) {
    list.sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  }
  projection.marks.sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  projection.links.sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  projection.notes.sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  return projection;
}

function dedupePush(list: string[], value: string) {
  if (value && !list.includes(value)) list.push(value);
}

export function eventReferences(
  projection: Projection,
  eventId: string,
  options: { includeSelf?: boolean } = {},
): Map<string, EventFichaRef> {
  const includeSelf = options.includeSelf !== false;
  const refs = new Map<string, EventFichaRef>();
  const ensure = (fichaId: string): EventFichaRef | null => {
    const ficha = projection.fichas.get(fichaId);
    if (!ficha) return null;
    if (!includeSelf && ficha.body?.eu === true) return null;
    let ref = refs.get(fichaId);
    if (!ref) {
      ref = {
        fichaId,
        axis: fichaAxis(ficha),
        name: fichaTitle(ficha),
        targets: [],
        roles: [],
        forms: [],
        viaLinks: [],
      };
      refs.set(fichaId, ref);
    }
    return ref;
  };

  for (const mark of projection.marksByEvent.get(eventId) ?? []) {
    const body = mark.body ?? {};
    if (body.modo === 'duvida') continue;
    const recorte = typeof body.recorte?.trecho === 'string' ? body.recorte.trecho : undefined;
    if (!Array.isArray(body.alvos)) continue;
    for (const target of body.alvos) {
      if (!target || typeof target.id !== 'string') continue;
      const ref = ensure(target.id);
      if (!ref) continue;
      const forma = typeof target.forma === 'string' && target.forma.trim() ? target.forma.trim() : undefined;
      const papel = typeof target.papel === 'string' ? target.papel.trim() : '';
      const pref = target.preferencia && typeof target.preferencia === 'object'
        ? {
            tipo: target.preferencia.tipo,
            ...(typeof target.preferencia.nota === 'string' && target.preferencia.nota.trim()
              ? { nota: target.preferencia.nota.trim() }
              : {}),
          }
        : undefined;
      ref.targets.push({
        alvoId: typeof target.alvoId === 'string' ? target.alvoId : `${mark.id}:${target.id}`,
        fichaId: target.id,
        papel,
        ...(typeof target.obra === 'string' && target.obra ? { obra: target.obra } : {}),
        ...(typeof target.pontoDeVista === 'string' && target.pontoDeVista.trim()
          ? { pontoDeVista: target.pontoDeVista.trim() }
          : {}),
        ...(forma ? { forma } : {}),
        ...(pref ? { preferencia: pref } : {}),
        ...(recorte ? { recorte } : {}),
        eventId,
        viaMarkId: mark.id,
      });
      dedupePush(ref.roles, papel);
      dedupePush(ref.forms, forma ?? recorte ?? '');
      if (typeof target.obra === 'string' && target.obra && target.obra !== target.id) {
        const workRef = ensure(target.obra);
        if (workRef) {
          workRef.targets.push({
            alvoId: `${typeof target.alvoId === 'string' ? target.alvoId : `${mark.id}:${target.id}`}:obra`,
            fichaId: target.obra,
            papel: 'obra',
            eventId,
            viaMarkId: mark.id,
          });
          dedupePush(workRef.roles, 'obra');
        }
      }
    }
  }

  for (const link of projection.linksByEntry.get(eventId) ?? []) {
    const body = link.body ?? {};
    if (!linkIsAffirmed(link)) continue;
    const from = typeof body.de === 'string' ? body.de : '';
    const to = typeof body.para === 'string' ? body.para : '';
    const scope = typeof body.escopo === 'string' ? body.escopo : '';
    let fichaId = '';
    if (from === eventId && projection.fichas.has(to)) fichaId = to;
    else if (to === eventId && projection.fichas.has(from) && !projection.events.has(scope)) fichaId = from;
    if (!fichaId) continue;
    const ref = ensure(fichaId);
    if (!ref) continue;
    dedupePush(ref.roles, relationLabel(body.rel));
    dedupePush(ref.viaLinks, link.id);
    ref.targets.push({
      alvoId: link.id,
      fichaId,
      papel: relationLabel(body.rel),
      eventId,
    });
  }

  for (const ref of refs.values()) {
    ref.roles.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    ref.forms.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    ref.targets.sort((a, b) => a.alvoId.localeCompare(b.alvoId, 'pt-BR', { numeric: true }));
  }
  return refs;
}

function linkFitsAxis(link: Entry, axis: Axis, projection: Projection): boolean {
  if (axis === 'all') return true;
  const rel = normalizeText(link.body?.rel);
  if (axis === 'when') {
    return /(antes|depois|parte|faz parte|durante|precede|segue|contempor|evoca|ocorre|quando|tempo|epoca|inicio|fim|ocasi|lembrei)/.test(rel);
  }
  if (axis === 'where') return /(onde|fica|dentro|lugar|parte|perto|local|regiao|caminho)/.test(rel);
  if (axis === 'who') return /(quem|pessoa|particip|convers|encontr|inspir|personagem|autor|leitor)/.test(rel);
  return /(obra|assunto|sobre|evoca|inspir|tema|objeto|tipo|exemplar|conceito|ideia)/.test(rel);
}

function makeSharedReason(group: SharedGroupInfo, fromId: string, toId: string): SharedReason | null {
  const from = group.byEvent.get(fromId);
  const to = group.byEvent.get(toId);
  if (!from || !to) return null;
  return {
    kind: 'shared',
    fichaId: group.fichaId,
    fichaName: group.fichaName,
    axis: group.axis,
    rolesFrom: from.roles,
    rolesTo: to.roles,
    formsFrom: from.forms,
    formsTo: to.forms,
    targetIdsFrom: from.targetIds,
    targetIdsTo: to.targetIds,
  };
}

function directReason(link: Entry, from: string, to: string, projection: Projection): DirectReason {
  const body = link.body ?? {};
  const rel = typeof body.rel === 'string' ? body.rel.trim() : '';
  const subId = typeof body.de === 'string' && projection.fichas.has(body.de) && projection.events.has(body.para)
    ? body.de
    : undefined;
  const subFicha = subId ? projection.fichas.get(subId) : undefined;
  return {
    kind: 'direct',
    linkId: link.id,
    rel,
    label: relationLabel(rel),
    from,
    to,
    ...(typeof body.qualificador === 'string' && body.qualificador.trim()
      ? { qualifier: body.qualificador.trim() }
      : {}),
    ...(typeof body.estado === 'string' && body.estado.trim() ? { status: body.estado.trim() } : {}),
    ...(typeof body.escopo === 'string' && body.escopo ? { scope: body.escopo } : {}),
    ...(subId && subFicha ? { subFichaId: subId, subFichaName: fichaTitle(subFicha) } : {}),
  };
}

type DirectEventLink = { a: string; b: string; link: Entry; fits: boolean };

function eventEventLinks(projection: Projection, axis: Axis): DirectEventLink[] {
  const result: DirectEventLink[] = [];
  for (const link of projection.links) {
    const body = link.body ?? {};
    if (!linkIsAffirmed(link)) continue;
    const from = typeof body.de === 'string' ? body.de : '';
    const to = typeof body.para === 'string' ? body.para : '';
    const scope = typeof body.escopo === 'string' ? body.escopo : '';
    if (!from || !to || from === to) continue;
    if (projection.events.has(from) && projection.events.has(to)) {
      result.push({ a: from, b: to, link, fits: linkFitsAxis(link, axis, projection) });
      continue;
    }
    if (projection.fichas.has(from) && projection.events.has(to) && projection.events.has(scope)) {
      const ficha = projection.fichas.get(from)!;
      const fits = axis === 'all' || axis === 'when' || fichaAxis(ficha) === axis || linkFitsAxis(link, axis, projection);
      if (fits && scope !== to) result.push({ a: scope, b: to, link, fits });
    }
  }
  return result;
}

export function buildGraph(
  projection: Projection,
  rootId: string,
  options: { axis: Axis; scope: Scope; includeSelf?: boolean; maxNodes?: number },
): Graph {
  const axis = options.axis;
  const scope = options.scope;
  const includeSelf = options.includeSelf !== false;
  const root = projection.events.get(rootId);
  const empty: Graph = {
    rootId,
    axis,
    scope,
    includeSelf,
    nodes: [],
    nodeById: new Map(),
    edges: [],
    edgeById: new Map(),
    sharedGroups: [],
    groupsByEvent: new Map(),
    reduced: false,
    truncated: false,
    totalKnownEvents: projection.events.size,
  };
  if (!root) return empty;

  const refsByEvent = new Map<string, Map<string, EventFichaRef>>();
  for (const eventId of projection.events.keys()) {
    refsByEvent.set(eventId, eventReferences(projection, eventId, { includeSelf }));
  }
  const matchesAxis = (ref: EventFichaRef) => axis === 'all' || ref.axis === axis;
  const fichaEvents = new Map<string, Set<string>>();
  for (const [eventId, refs] of refsByEvent) {
    for (const ref of refs.values()) {
      if (!matchesAxis(ref)) continue;
      let set = fichaEvents.get(ref.fichaId);
      if (!set) {
        set = new Set();
        fichaEvents.set(ref.fichaId, set);
      }
      set.add(eventId);
    }
  }
  const allDirect = eventEventLinks(projection, axis).filter(item => item.fits);
  const directAdjacency = new Map<string, Set<string>>();
  for (const item of allDirect) {
    if (!directAdjacency.has(item.a)) directAdjacency.set(item.a, new Set());
    if (!directAdjacency.has(item.b)) directAdjacency.set(item.b, new Set());
    directAdjacency.get(item.a)!.add(item.b);
    directAdjacency.get(item.b)!.add(item.a);
  }

  const maxNodes = Math.max(1, options.maxNodes ?? (scope === 'wide' ? 320 : 180));
  const selected = new Set<string>();
  let truncated = false;
  const addSelected = (id: string): boolean => {
    if (selected.has(id)) return true;
    if (selected.size >= maxNodes) {
      truncated = true;
      return false;
    }
    selected.add(id);
    return true;
  };
  if (scope === 'wide') {
    addSelected(rootId);
    const others = [...projection.events.keys()]
      .filter(id => id !== rootId)
      .sort((a, b) => eventTitle(projection.events.get(a)).localeCompare(eventTitle(projection.events.get(b)), 'pt-BR') || a.localeCompare(b));
    for (const id of others) addSelected(id);
  } else {
    addSelected(rootId);
    const neighbors = (id: string): string[] => {
      const out = new Set<string>();
      for (const other of directAdjacency.get(id) ?? []) out.add(other);
      for (const ref of refsByEvent.get(id)?.values() ?? []) {
        if (!matchesAxis(ref)) continue;
        for (const other of fichaEvents.get(ref.fichaId) ?? []) if (other !== id) out.add(other);
      }
      return [...out].sort((a, b) => eventTitle(projection.events.get(a)).localeCompare(eventTitle(projection.events.get(b)), 'pt-BR') || a.localeCompare(b));
    };
    const depth1 = neighbors(rootId);
    for (const id of depth1) addSelected(id);
    const frontier = [...selected].filter(id => id !== rootId);
    for (const id of frontier) {
      if (selected.size >= maxNodes) {
        if (neighbors(id).some(other => !selected.has(other))) truncated = true;
        break;
      }
      for (const other of neighbors(id)) {
        if (other === rootId || selected.has(other)) continue;
        if (!addSelected(other)) break;
      }
    }
  }

  const nodes: GraphNode[] = [];
  const nodeById = new Map<string, GraphNode>();
  for (const id of selected) {
    const entry = projection.events.get(id)!;
    const refs = new Map<string, EventFichaRef>();
    for (const [fichaId, ref] of refsByEvent.get(id) ?? []) if (matchesAxis(ref)) refs.set(fichaId, ref);
    const axes = [...new Set([...refs.values()].map(ref => ref.axis))].sort();
    const node: GraphNode = {
      id,
      entry,
      name: eventTitle(entry),
      excerpt: eventExcerpt(entry),
      axes,
      refs,
    };
    nodes.push(node);
    nodeById.set(id, node);
  }
  nodes.sort((a, b) => Number(b.id === rootId) - Number(a.id === rootId) || a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id));

  const sharedGroups: SharedGroupInfo[] = [];
  const groupsByEvent = new Map<string, string[]>();
  const fichaCandidates = new Set<string>();
  for (const node of nodes) for (const fichaId of node.refs.keys()) if ((fichaEvents.get(fichaId)?.size ?? 0) >= 2) fichaCandidates.add(fichaId);
  for (const fichaId of [...fichaCandidates].sort((a, b) => fichaTitle(projection.fichas.get(a)).localeCompare(fichaTitle(projection.fichas.get(b)), 'pt-BR') || a.localeCompare(b))) {
    const eventIds = [...(fichaEvents.get(fichaId) ?? [])].filter(id => selected.has(id)).sort((a, b) => Number(b === rootId) - Number(a === rootId) || eventTitle(projection.events.get(a)).localeCompare(eventTitle(projection.events.get(b)), 'pt-BR') || a.localeCompare(b));
    if (eventIds.length < 2) continue;
    const ficha = projection.fichas.get(fichaId)!;
    const group: SharedGroupInfo = {
      fichaId,
      fichaName: fichaTitle(ficha),
      axis: fichaAxis(ficha),
      eventIds,
      byEvent: new Map(),
    };
    for (const eventId of eventIds) {
      const ref = refsByEvent.get(eventId)?.get(fichaId);
      if (!ref) continue;
      group.byEvent.set(eventId, {
        roles: [...ref.roles],
        forms: [...ref.forms],
        targetIds: [...new Set(ref.targets.map(target => target.alvoId))],
      });
      const list = groupsByEvent.get(eventId);
      if (list) list.push(fichaId);
      else groupsByEvent.set(eventId, [fichaId]);
    }
    sharedGroups.push(group);
  }

  const edgeMap = new Map<string, GraphEdge>();
  const ensureEdge = (x: string, y: string): GraphEdge => {
    const [a, b] = x < y ? [x, y] : [y, x];
    const key = `${a}|${b}`;
    let edge = edgeMap.get(key);
    if (!edge) {
      edge = { id: `edge:${key}`, a, b, kind: 'shared', strength: 0, direct: false, axes: [], reasons: [] };
      edgeMap.set(key, edge);
    }
    return edge;
  };
  let reduced = false;
  const CLIQUE_LIMIT = 28;
  for (const group of sharedGroups) {
    const ids = group.eventIds;
    const weight = 1 / Math.sqrt(Math.max(1, ids.length - 1));
    const addShared = (x: string, y: string) => {
      const edge = ensureEdge(x, y);
      const reason = makeSharedReason(group, edge.a, edge.b);
      if (!reason) return;
      if (!edge.reasons.some(item => item.kind === 'shared' && item.fichaId === group.fichaId)) edge.reasons.push(reason);
      edge.strength += weight;
      dedupePush(edge.axes, group.axis);
    };
    if (ids.length <= CLIQUE_LIMIT) {
      for (let i = 0; i < ids.length; i += 1) {
        for (let j = i + 1; j < ids.length; j += 1) addShared(ids[i], ids[j]);
      }
    } else {
      reduced = true;
      const hub = ids.includes(rootId) ? rootId : ids[0];
      for (const other of ids) if (other !== hub) addShared(hub, other);
    }
  }

  for (const item of allDirect) {
    if (!selected.has(item.a) || !selected.has(item.b)) continue;
    const edge = ensureEdge(item.a, item.b);
    const reason = directReason(item.link, item.a, item.b, projection);
    if (!edge.reasons.some(existing => existing.kind === 'direct' && existing.linkId === reason.linkId)) {
      edge.reasons.push(reason);
    }
    edge.direct = true;
    edge.strength += 1.5;
    const rel = normalizeText(reason.rel);
    if (/(quem|pessoa|particip|convers|encontr|inspir|personagem|autor|leitor)/.test(rel)) dedupePush(edge.axes, 'who');
    if (/(onde|fica|dentro|lugar|parte|perto|local|regiao|caminho)/.test(rel)) dedupePush(edge.axes, 'where');
    if (/(antes|depois|parte|faz parte|durante|precede|segue|contempor|evoca|ocorre|quando|tempo|epoca|ocasi|lembrei)/.test(rel)) dedupePush(edge.axes, 'when');
    if (/(obra|assunto|sobre|evoca|inspir|tema|objeto|tipo|exemplar|conceito|ideia)/.test(rel)) dedupePush(edge.axes, 'other');
  }

  const edges = [...edgeMap.values()];
  for (const edge of edges) {
    const kinds = new Set(edge.reasons.map(reason => reason.kind));
    edge.kind = edge.direct && kinds.has('shared') ? 'mixed' : edge.direct ? 'direct' : 'shared';
    edge.reasons.sort((a, b) => Number(b.kind === 'direct') - Number(a.kind === 'direct') || a.kind.localeCompare(b.kind));
  }
  edges.sort((a, b) => {
    const ar = a.a === rootId || a.b === rootId ? 0 : 1;
    const br = b.a === rootId || b.b === rootId ? 0 : 1;
    return ar - br || b.strength - a.strength || a.id.localeCompare(b.id);
  });
  const edgeById = new Map(edges.map(edge => [edge.id, edge]));
  return {
    rootId,
    axis,
    scope,
    includeSelf,
    nodes,
    nodeById,
    edges,
    edgeById,
    sharedGroups,
    groupsByEvent,
    reduced,
    truncated,
    totalKnownEvents: projection.events.size,
  };
}

export function neighborsOf(graph: Graph, nodeId: string): Set<string> {
  const neighbors = new Set<string>();
  if (!graph.nodeById.has(nodeId)) return neighbors;
  for (const edge of graph.edges) {
    if (edge.a === nodeId) neighbors.add(edge.b);
    else if (edge.b === nodeId) neighbors.add(edge.a);
  }
  const fichaIds = new Set(graph.groupsByEvent.get(nodeId) ?? []);
  if (fichaIds.size) {
    for (const group of graph.sharedGroups) {
      if (!fichaIds.has(group.fichaId) || !group.eventIds.includes(nodeId)) continue;
      for (const other of group.eventIds) if (other !== nodeId) neighbors.add(other);
    }
  }
  return neighbors;
}

export function highlightGraph(graph: Graph, selectedNodeId: string | null, selectedEdgeId: string | null): GraphHighlight {
  const selectedEdge = selectedEdgeId ? graph.edgeById.get(selectedEdgeId) ?? null : null;
  const endpointA = selectedEdge ? selectedEdge.a : selectedNodeId && graph.nodeById.has(selectedNodeId) ? selectedNodeId : null;
  const endpointB = selectedEdge ? selectedEdge.b : null;
  const highlight: GraphHighlight = {
    endpointA,
    endpointB,
    neighborsA: endpointA ? neighborsOf(graph, endpointA) : new Set(),
    neighborsB: endpointB ? neighborsOf(graph, endpointB) : new Set(),
    nodeRank: new Map(),
    edges: [],
  };
  if (!endpointA) {
    highlight.edges = graph.edges.map(edge => ({ a: edge.a, b: edge.b, edgeId: edge.id, rank: 0, direct: edge.direct, virtual: false, edge }));
    return highlight;
  }
  highlight.nodeRank.set(endpointA, 1);
  if (endpointB && endpointB !== endpointA) highlight.nodeRank.set(endpointB, 2);
  for (const id of highlight.neighborsA) {
    if (id === endpointA || id === endpointB) continue;
    const inB = endpointB && highlight.neighborsB.has(id);
    highlight.nodeRank.set(id, inB ? 3 : 1);
  }
  if (endpointB) {
    for (const id of highlight.neighborsB) {
      if (id === endpointA || id === endpointB || highlight.nodeRank.has(id)) continue;
      highlight.nodeRank.set(id, 2);
    }
  }
  const actualPairs = new Set<string>();
  const virtualPairs = new Set<string>();
  const addLine = (a: string, b: string, edge: GraphEdge | undefined, rank: EdgeRank, virtual: boolean) => {
    const [x, y] = a < b ? [a, b] : [b, a];
    const key = `${x}|${y}`;
    if (virtual && (actualPairs.has(key) || virtualPairs.has(key))) return;
    if (!virtual) actualPairs.add(key);
    else virtualPairs.add(key);
    highlight.edges.push({ a, b, edgeId: edge?.id, rank, direct: edge?.direct ?? false, virtual, edge });
  };
  for (const edge of graph.edges) {
    let rank: EdgeRank = 0;
    if (selectedEdge && edge.id === selectedEdge.id) rank = 4;
    else {
      const touchesA = edge.a === endpointA || edge.b === endpointA;
      const touchesB = !!endpointB && (edge.a === endpointB || edge.b === endpointB);
      if (touchesA) rank = 1;
      else if (touchesB) rank = 2;
      else {
        const touchesNeighborsA = highlight.neighborsA.has(edge.a) || highlight.neighborsA.has(edge.b);
        const touchesNeighborsB = !!endpointB && (highlight.neighborsB.has(edge.a) || highlight.neighborsB.has(edge.b));
        if (touchesNeighborsA || touchesNeighborsB) rank = 5;
      }
    }
    addLine(edge.a, edge.b, edge, rank, false);
  }
  for (const [endpoint, rank] of [[endpointA, 1], [endpointB, 2]] as Array<[string | null, EdgeRank]>) {
    if (!endpoint) continue;
    for (const group of graph.sharedGroups) {
      if (!group.eventIds.includes(endpoint)) continue;
      for (const other of group.eventIds) {
        if (other === endpoint) continue;
        const pair = endpoint < other ? `${endpoint}|${other}` : `${other}|${endpoint}`;
        if (actualPairs.has(pair)) continue;
        addLine(endpoint, other, undefined, rank, true);
      }
    }
  }
  highlight.edges.sort((a, b) => a.rank - b.rank);
  return highlight;
}

export function connectionSummaries(graph: Graph, nodeId: string): ConnectionSummary[] {
  const summaries = new Map<string, ConnectionSummary>();
  const ensure = (otherId: string, direct = false, omitted = false): ConnectionSummary => {
    let item = summaries.get(otherId);
    if (!item) {
      item = { otherId, direct, omitted, reasons: [] };
      summaries.set(otherId, item);
    }
    if (direct) item.direct = true;
    if (omitted) item.omitted = true;
    return item;
  };
  for (const edge of graph.edges) {
    if (edge.a !== nodeId && edge.b !== nodeId) continue;
    const otherId = edge.a === nodeId ? edge.b : edge.a;
    const item = ensure(otherId, edge.direct);
    for (const reason of edge.reasons) {
      if (reason.kind === 'shared') {
        item.reasons.push(edge.a === nodeId
          ? { ...reason }
          : {
              ...reason,
              rolesFrom: reason.rolesTo,
              rolesTo: reason.rolesFrom,
              formsFrom: reason.formsTo,
              formsTo: reason.formsFrom,
              targetIdsFrom: reason.targetIdsTo,
              targetIdsTo: reason.targetIdsFrom,
            });
      } else item.reasons.push({ ...reason });
    }
  }
  for (const group of graph.sharedGroups) {
    if (!group.eventIds.includes(nodeId)) continue;
    for (const otherId of group.eventIds) {
      if (otherId === nodeId) continue;
      const item = ensure(otherId, false, !graph.edges.some(edge => (edge.a === nodeId && edge.b === otherId) || (edge.b === nodeId && edge.a === otherId)));
      const reason = makeSharedReason(group, nodeId, otherId);
      if (reason && !item.reasons.some(existing => existing.kind === 'shared' && existing.fichaId === reason.fichaId)) item.reasons.push(reason);
    }
  }
  return [...summaries.values()]
    .map(item => ({
      ...item,
      reasons: item.reasons.sort((a, b) => Number(b.kind === 'direct') - Number(a.kind === 'direct') || (a.kind === 'shared' && b.kind === 'shared' ? a.fichaName.localeCompare(b.fichaName, 'pt-BR') : 0)),
    }))
    .sort((a, b) => Number(b.direct) - Number(a.direct) || eventTitle(graph.nodeById.get(a.otherId)?.entry).localeCompare(eventTitle(graph.nodeById.get(b.otherId)?.entry), 'pt-BR'));
}

const POINT_RADIUS = 18;
const PACK_GAP = 4;
const GROUP_PADDING = 6;

type PackItem = { x: number; y: number; r: number; key: string };

function packGreedy(items: PackItem[]) {
  const placed: PackItem[] = [];
  let outer = 0;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (i === 0) {
      item.x = 0;
      item.y = 0;
      placed.push(item);
      outer = item.r;
      continue;
    }
    const preferred = ((i * 2.399963229728653) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    let best: { angle: number; t: number; outer: number } | null = null;
    const angles = 48;
    for (let k = 0; k < angles; k += 1) {
      const angle = preferred + (k * Math.PI * 2) / angles;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let t = 0;
      for (const peer of placed) {
        const proj = peer.x * dx + peer.y * dy;
        const p2 = peer.x * peer.x + peer.y * peer.y;
        const perp2 = Math.max(0, p2 - proj * proj);
        const sum = peer.r + item.r + PACK_GAP;
        if (perp2 >= sum * sum) continue;
        t = Math.max(t, proj + Math.sqrt(Math.max(0, sum * sum - perp2)));
      }
      t = Math.max(0, t);
      for (let pass = 0; pass < 6; pass += 1) {
        let pushed = false;
        for (const peer of placed) {
          const ex = t * dx - peer.x;
          const ey = t * dy - peer.y;
          const need = peer.r + item.r + PACK_GAP;
          const distance = Math.hypot(ex, ey);
          if (distance < need - 1e-6) {
            t += need - distance + 0.01;
            pushed = true;
          }
        }
        if (!pushed) break;
      }
      const total = Math.max(outer, t + item.r);
      if (!best || total < best.outer - 1e-6 || (Math.abs(total - best.outer) <= 1e-6 && t < best.t)) {
        best = { angle, t, outer: total };
      }
    }
    const choice = best!;
    item.x = Math.cos(choice.angle) * choice.t;
    item.y = Math.sin(choice.angle) * choice.t;
    placed.push(item);
    outer = choice.outer;
  }
  return outer;
}

function packRings(items: PackItem[]) {
  const sorted = [...items].sort((a, b) => b.r - a.r || a.key.localeCompare(b.key));
  const maxR = sorted[0]?.r ?? 0;
  const step = 2 * maxR + PACK_GAP;
  let cursor = 0;
  let ring = 0;
  let outer = 0;
  while (cursor < sorted.length) {
    if (ring === 0) {
      const first = sorted[cursor++];
      first.x = 0;
      first.y = 0;
      outer = Math.max(outer, first.r);
      ring = 1;
      continue;
    }
    const radius = ring * step;
    const capacity = Math.max(1, Math.floor((Math.PI * 2 * radius) / Math.max(step, 0.001)));
    const count = Math.min(capacity, sorted.length - cursor);
    const offset = (ring % 2) * (Math.PI / Math.max(1, count));
    for (let i = 0; i < count; i += 1) {
      const item = sorted[cursor + i];
      const angle = offset + (i * Math.PI * 2) / count;
      item.x = Math.cos(angle) * radius;
      item.y = Math.sin(angle) * radius;
      outer = Math.max(outer, radius + item.r);
    }
    cursor += count;
    ring += 1;
  }
  return outer;
}

function packItems(items: PackItem[]): number {
  if (!items.length) return 0;
  if (items.length === 1) {
    items[0].x = 0;
    items[0].y = 0;
    return items[0].r;
  }
  if (items.length <= 32) return packGreedy(items);
  return packRings(items);
}

function layoutGroup(group: CircleGroup) {
  for (const child of group.children) layoutGroup(child);
  const items: Array<PackItem & { group?: CircleGroup; point?: CirclePoint }> = [];
  for (const child of group.children) {
    if (child.key === group.key && group.key !== '') continue;
    items.push({ x: 0, y: 0, r: child.r, key: `g:${child.key}`, group: child });
  }
  for (const point of group.points) {
    items.push({ x: 0, y: 0, r: point.r, key: `p:${point.index}:${point.eventId}`, point });
  }
  const bound = packItems(items);
  for (const item of items) {
    if (item.group) {
      item.group.x = item.x;
      item.group.y = item.y;
    } else if (item.point) {
      item.point.x = item.x;
      item.point.y = item.y;
    }
  }
  group.r = items.length ? bound + GROUP_PADDING : 22;
}

function absolutize(group: CircleGroup, ox: number, oy: number) {
  group.x += ox;
  group.y += oy;
  for (const child of group.children) absolutize(child, group.x, group.y);
  for (const point of group.points) {
    point.x += group.x;
    point.y += group.y;
  }
}

function computeMembers(group: CircleGroup): Set<string> {
  const members = new Set<string>();
  for (const point of group.points) members.add(point.eventId);
  for (const child of group.children) for (const id of computeMembers(child)) members.add(id);
  group.memberIds = members;
  return members;
}

function makeGroup(key: string, title: string, axis: Axis, parent: CircleGroup | null, depth: number, extra: Partial<CircleGroup> = {}): CircleGroup {
  return {
    key,
    id: null,
    title,
    subtitle: '',
    axis,
    parent,
    children: [],
    points: [],
    depth,
    x: 0,
    y: 0,
    r: 22,
    memberIds: new Set(),
    ...extra,
  };
}

function fichaParents(projection: Projection): Map<string, string> {
  const parents = new Map<string, string>();
  const links = [...projection.links].sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  for (const link of links) {
    const body = link.body ?? {};
    if (!linkIsAffirmed(link)) continue;
    const from = typeof body.de === 'string' ? body.de : '';
    const to = typeof body.para === 'string' ? body.para : '';
    if (!from || !to || from === to || !projection.fichas.has(from) || !projection.fichas.has(to)) continue;
    const rel = normalizeText(body.rel);
    if (['subtipo', 'exemplar', 'e um tipo de', 'e exemplar de', 'dentro', 'parte', 'mais amplo', 'broader', 'fica em', 'pertence a', 'subclasse de', 'especializacao de', 'faz parte de'].includes(rel)) {
      if (!parents.has(from)) parents.set(from, to);
    } else if (['tipo', 'inclui', 'contem', 'contém', 'engloba', 'classe de'].includes(rel)) {
      if (!parents.has(to)) parents.set(to, from);
    }
  }
  for (const [child, parent] of parents) {
    const seen = new Set([child]);
    let current: string | undefined = parent;
    while (current) {
      if (seen.has(current)) {
        parents.delete(child);
        break;
      }
      seen.add(current);
      current = parents.get(current);
    }
  }
  return parents;
}

export function buildCircles(graph: Graph, projection: Projection): CircleLayout {
  const root = makeGroup('', '', graph.axis, null, 0);
  const groupsByKey = new Map<string, CircleGroup>([['', root]]);
  const groups: CircleGroup[] = [];
  const points: CirclePoint[] = [];
  const outside: GraphNode[] = [];
  const nodesById = graph.nodeById;

  const attachPoint = (eventId: string, parent: CircleGroup, keys: string[], indirect = false) => {
    const node = nodesById.get(eventId);
    if (!node) return;
    const point: CirclePoint = {
      index: points.length,
      eventId,
      name: node.name,
      parent,
      x: 0,
      y: 0,
      r: POINT_RADIUS,
      indirect,
      keys: [...keys],
    };
    parent.points.push(point);
    points.push(point);
  };

  if (graph.axis === 'all') {
    const containers = new Map<string, string[]>();
    const addContainer = (part: string, whole: string) => {
      if (!nodesById.has(part) || !nodesById.has(whole) || part === whole) return;
      const list = containers.get(part);
      if (list) {
        if (!list.includes(whole)) list.push(whole);
      } else containers.set(part, [whole]);
    };
    for (const link of projection.links) {
      const body = link.body ?? {};
      const from = typeof body.de === 'string' ? body.de : '';
      const to = typeof body.para === 'string' ? body.para : '';
      if (!nodesById.has(from) || !nodesById.has(to)) continue;
      const rel = normalizeText(body.rel);
      if (['parte', 'faz parte de', 'componente de', 'inclui em'].includes(rel)) addContainer(from, to);
      else if (['contem', 'contém', 'inclui', 'composto por'].includes(rel)) addContainer(to, from);
    }
    for (const list of containers.values()) list.sort((a, b) => nodesById.get(a)!.name.localeCompare(nodesById.get(b)!.name, 'pt-BR') || a.localeCompare(b));
    const eventGroups = new Map<string, CircleGroup>();
    const creating = new Set<string>();
    const ensureEventGroup = (eventId: string): CircleGroup | null => {
      if (eventGroups.has(eventId)) return eventGroups.get(eventId)!;
      if (creating.has(eventId) || !nodesById.has(eventId)) return null;
      creating.add(eventId);
      const parentId = containers.get(eventId)?.[0];
      const parent = parentId ? ensureEventGroup(parentId) ?? root : root;
      const key = parent.key ? `${parent.key}.${eventId}` : eventId;
      const group = makeGroup(key, nodesById.get(eventId)!.name, graph.axis, parent, parent.depth + 1, { id: eventId, eventId });
      parent.children.push(group);
      groups.push(group);
      groupsByKey.set(key, group);
      eventGroups.set(eventId, group);
      creating.delete(eventId);
      return group;
    };
    const parentEvents = new Set<string>();
    for (const list of containers.values()) for (const whole of list) parentEvents.add(whole);
    for (const eventId of parentEvents) ensureEventGroup(eventId);
    for (const node of graph.nodes) {
      const parentId = containers.get(node.id)?.[0];
      const parent = parentId ? ensureEventGroup(parentId) ?? root : root;
      attachPoint(node.id, parent, [parentId ?? node.id]);
    }
  } else {
    const eventsByFicha = new Map<string, Set<string>>();
    for (const node of graph.nodes) {
      const matches = [...node.refs.values()].filter(ref => ref.axis === graph.axis);
      if (!matches.length) {
        outside.push(node);
        continue;
      }
      for (const ref of matches) {
        let set = eventsByFicha.get(ref.fichaId);
        if (!set) {
          set = new Set();
          eventsByFicha.set(ref.fichaId, set);
        }
        set.add(node.id);
      }
    }
    const parents = fichaParents(projection);
    const fichaGroups = new Map<string, CircleGroup>();
    const creating = new Set<string>();
    const ensureFichaGroup = (fichaId: string): CircleGroup | null => {
      if (fichaGroups.has(fichaId)) return fichaGroups.get(fichaId)!;
      if (creating.has(fichaId) || !projection.fichas.has(fichaId)) return null;
      creating.add(fichaId);
      const parentId = parents.get(fichaId);
      const parent = parentId ? ensureFichaGroup(parentId) ?? root : root;
      const key = parent.key ? `${parent.key}.${fichaId}` : fichaId;
      const ficha = projection.fichas.get(fichaId)!;
      const group = makeGroup(key, fichaTitle(ficha), graph.axis, parent, parent.depth + 1, {
        id: fichaId,
        fichaId,
        subtitle: fichaSubtitle(ficha),
      });
      parent.children.push(group);
      groups.push(group);
      groupsByKey.set(key, group);
      fichaGroups.set(fichaId, group);
      creating.delete(fichaId);
      return group;
    };
    for (const [fichaId, eventIds] of eventsByFicha) {
      const group = ensureFichaGroup(fichaId);
      if (!group) continue;
      for (const eventId of eventIds) attachPoint(eventId, group, [fichaId]);
    }
  }

  for (const group of [root, ...groups]) {
    group.children.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR') || a.key.localeCompare(b.key));
    group.points.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.eventId.localeCompare(b.eventId));
  }
  layoutGroup(root);
  root.x = 0;
  root.y = 0;
  for (const child of root.children) absolutize(child, 0, 0);
  for (const point of root.points) {
    point.x += root.x;
    point.y += root.y;
  }
  computeMembers(root);
  const uniqueCount = new Set(points.map(point => point.eventId)).size;
  return {
    root,
    groups,
    groupsByKey,
    points,
    outside,
    uniqueCount,
    totalOccurrences: points.length,
    copies: points.length > uniqueCount,
    reduced: graph.reduced,
  };
}

export function branchFor(layout: CircleLayout, key: string): CircleGroup {
  return layout.groupsByKey.get(key) ?? layout.root;
}

export function lineageOf(group: CircleGroup): CircleGroup[] {
  const chain: CircleGroup[] = [];
  for (let current: CircleGroup | null = group; current; current = current.parent) chain.unshift(current);
  return chain;
}

export function branchView(layout: CircleLayout, key: string): BranchView {
  const branch = branchFor(layout, key);
  const groups: CircleGroup[] = [];
  const points: CirclePoint[] = [];
  const stack: CircleGroup[] = [branch];
  while (stack.length) {
    const group = stack.pop()!;
    groups.push(group);
    points.push(...group.points);
    for (const child of group.children) stack.push(child);
  }
  groups.sort((a, b) => a.depth - b.depth || b.r - a.r);
  return { branch, groups, points };
}

function hashUnit(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

export function layoutNetwork(graph: Graph): NetworkLayout {
  const ids = graph.nodes.map(node => node.id).sort((a, b) => Number(b === graph.rootId) - Number(a === graph.rootId) || a.localeCompare(b));
  const n = ids.length;
  const positions = new Map<string, { x: number; y: number }>();
  if (!n) return { positions, iterations: 0 };
  const state = new Map<string, { x: number; y: number; dx: number; dy: number }>();
  for (let i = 0; i < n; i += 1) {
    const id = ids[i];
    if (id === graph.rootId) {
      state.set(id, { x: 0, y: 0, dx: 0, dy: 0 });
      continue;
    }
    const index = ids.indexOf(id);
    const radius = n <= 1 ? 0 : Math.sqrt(index / Math.max(1, n - 1)) * 0.86;
    const angle = index * 2.399963229728653 + hashUnit(id) * 0.25;
    state.set(id, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, dx: 0, dy: 0 });
  }
  const iterations = Math.max(12, Math.min(72, Math.round(1900 / Math.max(n, 8))));
  const edgeList = graph.edges.slice(0, 4500);
  for (let step = 0; step < iterations; step += 1) {
    for (const id of ids) {
      const node = state.get(id)!;
      node.dx = 0;
      node.dy = 0;
    }
    if (n <= 190) {
      for (let i = 0; i < n; i += 1) {
        const a = state.get(ids[i])!;
        for (let j = i + 1; j < n; j += 1) {
          const b = state.get(ids[j])!;
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1e-5) {
            dx = (hashUnit(ids[i] + ids[j]) - 0.5) * 0.01;
            dy = (hashUnit(ids[j] + ids[i]) - 0.5) * 0.01;
            d2 = dx * dx + dy * dy + 1e-5;
          }
          if (d2 > 4) continue;
          const force = 0.024 / (d2 + 0.012);
          a.dx += dx * force;
          a.dy += dy * force;
          b.dx -= dx * force;
          b.dy -= dy * force;
        }
      }
    } else {
      for (let i = 0; i < n; i += 1) {
        const a = state.get(ids[i])!;
        for (let k = 1; k <= 20; k += 1) {
          const j = (i + k * 37 + ((i * 17 + k * 13) % Math.max(1, n - 1))) % n;
          if (j === i) continue;
          const b = state.get(ids[j])!;
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          const d2 = dx * dx + dy * dy + 0.006;
          const force = 0.018 / d2;
          a.dx += dx * force;
          a.dy += dy * force;
        }
      }
    }
    for (const edge of edgeList) {
      const a = state.get(edge.a);
      const b = state.get(edge.b);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(0.012, Math.hypot(dx, dy));
      const target = 0.62 / Math.sqrt(Math.max(n, 2));
      const force = (dist - target) * 0.055 * Math.min(2.2, edge.strength + 0.35);
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.dx += fx;
      a.dy += fy;
      b.dx -= fx;
      b.dy -= fy;
    }
    const cooling = 0.17 * (1 - (step / iterations) * 0.58);
    for (const id of ids) {
      if (id === graph.rootId) continue;
      const node = state.get(id)!;
      node.dx -= node.x * 0.012;
      node.dy -= node.y * 0.012;
      const size = Math.hypot(node.dx, node.dy);
      if (size > 1e-9) {
        const scale = Math.min(cooling, size) / size;
        node.x += node.dx * scale;
        node.y += node.dy * scale;
      }
    }
  }
  let maxAbs = 0.001;
  for (const node of state.values()) maxAbs = Math.max(maxAbs, Math.abs(node.x), Math.abs(node.y));
  for (const id of ids) {
    const node = state.get(id)!;
    positions.set(id, { x: node.x / maxAbs, y: node.y / maxAbs });
  }
  return { positions, iterations };
}

export function matchNodes(graph: Graph, term: string): GraphNode[] {
  const query = normalizeText(term);
  if (!query) return [];
  const scored: Array<{ node: GraphNode; score: number }> = [];
  for (const node of graph.nodes) {
    const name = normalizeText(node.name);
    const haystack = normalizeText([
      node.name,
      node.excerpt,
      ...[...node.refs.values()].flatMap(ref => [ref.name, ...ref.forms, ...ref.roles]),
    ].join(' '));
    if (!haystack.includes(query)) continue;
    const score = name === query ? 0 : name.startsWith(query) ? 1 : name.includes(query) ? 2 : 3;
    scored.push({ node, score });
  }
  return scored.sort((a, b) => a.score - b.score || a.node.name.localeCompare(b.node.name, 'pt-BR')).map(item => item.node);
}

export function matchGroups(layout: CircleLayout, term: string): CircleGroup[] {
  const query = normalizeText(term);
  if (!query) return [];
  const scored: Array<{ group: CircleGroup; score: number }> = [];
  for (const group of layout.groups) {
    const title = normalizeText(group.title);
    const haystack = normalizeText(`${group.title} ${group.subtitle} ${lineageOf(group).map(item => item.title).join(' ')}`);
    if (!haystack.includes(query)) continue;
    const score = title === query ? 0 : title.startsWith(query) ? 1 : title.includes(query) ? 2 : 3;
    scored.push({ group, score });
  }
  return scored.sort((a, b) => a.score - b.score || a.group.title.localeCompare(b.group.title, 'pt-BR')).map(item => item.group);
}

export function groupForNode(layout: CircleLayout, layoutBranchKey: string, eventId: string): CircleGroup | null {
  const view = branchView(layout, layoutBranchKey);
  return view.points.find(point => point.eventId === eventId)?.parent ?? null;
}

export function branchPath(layout: CircleLayout, key: string): Array<{ key: string; title: string }> {
  return lineageOf(branchFor(layout, key))
    .filter(group => group.key !== '' && group.title)
    .map(group => ({ key: group.key, title: group.title }));
}
