import type { Entry } from '../entries.ts';
import { renderUiIcon as icon } from './icons.js';
import { escapeHtml as esc, announce } from './dom.ts';
import {
  AXES,
  AXIS_EMPTY,
  AXIS_LABELS,
  branchFor,
  branchView,
  buildCircles,
  buildGraph,
  connectionSummaries,
  eventTitle,
  eventReferences,
  fichaTitle,
  highlightGraph,
  layoutNetwork,
  lineageOf,
  matchGroups,
  matchNodes,
  projectEntries,
  relationLabel,
  truncateText,
  type Axis,
  type CircleGroup,
  type CircleLayout,
  type ConnectionSummary,
  type Graph,
  type GraphHighlight,
  type GraphMode,
  type GraphNode,
  type GraphReason,
  type Projection,
  type Scope,
  type SharedReason,
} from './connections-model.ts';
import { ConnectionsStore, type StructuredQuery } from './connections-data.ts';
import {
  drawScene,
  hitTest,
  paletteFor,
  type HitIndex,
  type SceneHit,
  type SceneHover,
} from './connections-draw.ts';
import './connections.css';

export type ConnectionMountOptions = {
  profileId: string;
  api: (name: string, args: any) => Promise<any>;
  onBack: () => void;
  open: (entry: Entry) => void;
};

type Camera = { zoom: number; panX: number; panY: number };
type TrailState = {
  axis: Axis;
  mode: GraphMode;
  scope: Scope;
  branchKey: string;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  camera: Camera;
};
type PageState = { cursor: string | null; done: boolean; pages: number };

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 8;
const PICKER_PAGE = 20;
const CONTEXT_PAGE = 90;
const WIDE_PAGE = 24;
const INITIAL_FICHA_LIMIT = 6;
const MORE_FICHA_LIMIT = 8;
const EVENTS_PER_FICHA_STEP = 14;
const CONTEXT_BATCH = 12;
const MAX_QUEUED_CONTEXTS = 420;

const KIND_LABELS: Record<string, string> = {
  relato: 'Relato',
  evento: 'Evento',
  ficha: 'Ficha',
  marca: 'Marcação',
  ligacao: 'Ligação',
  nota: 'Nota',
  rascunho: 'Rascunho',
};

const PERSPECTIVE_LABELS: Record<string, string> = {
  lembranca: 'Lembrança',
  relato: 'Relato de outra pessoa',
  interpretacao: 'Interpretação',
  hipotese: 'Hipótese',
  ficcao: 'Ficção',
};

function capitalizeLabel(value: string): string {
  return value ? value.charAt(0).toLocaleUpperCase('pt-BR') + value.slice(1) : value;
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return 'Não foi possível carregar as conexões.';
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function lowerFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLocaleLowerCase('pt-BR') + value.slice(1);
}

function entryTitle(entry: Entry): string {
  const body = entry.body ?? {};
  if (entry.kind === 'evento') return eventTitle(entry);
  if (entry.kind === 'ficha') return fichaTitle(entry);
  if (typeof body.titulo === 'string' && body.titulo.trim()) return body.titulo.trim();
  if (typeof body.nome === 'string' && body.nome.trim()) return body.nome.trim();
  if (typeof body.texto === 'string' && body.texto.trim()) return truncateText(body.texto.replace(/\s+/g, ' '), 90);
  if (entry.kind === 'ligacao') return `${entryTitleById(body.de)} — ${body.rel ?? 'ligação'} → ${entryTitleById(body.para)}`;
  return KIND_LABELS[entry.kind] ?? entry.kind;
}

let lookupEntries: ((id: string) => Entry | undefined) | null = null;
function entryTitleById(id: unknown): string {
  const entry = typeof id === 'string' ? lookupEntries?.(id) : undefined;
  return entry ? entryTitle(entry) : typeof id === 'string' ? 'registro' : 'registro';
}

const styles = (): string => `
    <header class="connections-head">
      <button type="button" class="icon-button icon-button--labeled" data-conn="back" aria-label="Voltar" title="Voltar">${icon('arrow-left')}<span class="icon-button__label">Voltar</span></button>
      <div class="connections-title">
        <h1>Conexões</h1>
        <p class="connections-subtitle" data-conn="subtitle">Escolha um evento para abrir suas conexões.</p>
      </div>
      <details class="connections-help">
        <summary>Como ler</summary>
        <div class="connections-help-body">
          <p><b>Pontos e círculos.</b> Cada ponto é um evento. Quando um evento se refere a mais de uma ficha, ele pode aparecer em mais de um círculo; o total de eventos continua único.</p>
          <p><b>Quem, Onde, Quando e O quê.</b> Cada aba reúne apenas as fichas daquele eixo. “Todas” também mostra as relações registradas diretamente entre eventos.</p>
          <p><b>Linhas e realce.</b> Linhas contínuas indicam uma ficha em comum; linhas tracejadas indicam uma relação registrada. Com uma ligação selecionada, verde e laranja reúnem todas as conexões de cada extremidade; roxo compartilhado aparece nas que pertencem às duas.</p>
          <p><b>Leitura sob demanda.</b> Listas e redes chegam por páginas. “Vizinhos” amplia o evento central e seus próximos passos; “Rede inteira” cresce somente com as páginas que você pedir.</p>
        </div>
      </details>
    </header>
    <p class="connections-error" role="alert" data-conn="error" hidden></p>

    <div class="connections-picker" data-conn="picker">
      <div class="connections-picker-search">
        <label class="field"><span>Buscar eventos</span><input type="search" data-conn="event-search" placeholder="Título ou trecho do evento" autocomplete="off" aria-label="Buscar eventos por título ou trecho"></label>
        <button type="button" class="icon-button icon-button--labeled" data-conn="clear-event-search" aria-label="Limpar busca de eventos" hidden>${icon('close')}<span class="icon-button__label">Limpar busca</span></button>
      </div>
      <p class="connections-status" role="status" data-conn="picker-status">Carregando eventos…</p>
      <p class="connections-error" role="alert" data-conn="picker-error" hidden></p>
      <div class="connections-result-list" data-conn="picker-results"></div>
      <div class="connections-pager" data-conn="picker-pager"></div>

      <details class="connections-structured">
        <summary>Busca estruturada</summary>
        <form class="connections-structured-form" data-conn="structured-form">
          <p class="connections-muted">Combine os campos que quiser. A busca usa o mesmo contrato de consulta do aplicativo e do MCP.</p>
          <div class="connections-form-grid">
            <label class="field">Nome ou expressão<input name="nome" autocomplete="off" placeholder="Ex.: meu tio"></label>
            <label class="field">Papel<input name="papel" autocomplete="off" placeholder="Ex.: participou"></label>
            <label class="field">Ficha (UUID)<input name="ficha" autocomplete="off" spellcheck="false"></label>
            <label class="field">Obra (UUID)<input name="obra" autocomplete="off" spellcheck="false"></label>
            <label class="field">Texto<input name="texto" autocomplete="off"></label>
            <label class="field">Relação<input name="rel" autocomplete="off" placeholder="Ex.: parte"></label>
            <label class="field">Estado<input name="estado" autocomplete="off"></label>
            <label class="field">Ponto de vista<input name="pontoDeVista" autocomplete="off"></label>
            <label class="field">Perspectiva<input name="perspectiva" autocomplete="off"></label>
            <label class="field">Eixo<select name="eixo"><option value="">Todos</option><option value="quem">Quem</option><option value="onde">Onde</option><option value="quando">Quando</option><option value="oque">O quê</option></select></label>
          </div>
          <div class="connections-checks">
            <label class="connections-check"><input type="checkbox" name="incertas"> Incluir incertas</label>
            <label class="connections-check"><input type="checkbox" name="descendentes"> Incluir descendentes</label>
            <label class="connections-check"><input type="checkbox" name="contidos"> Incluir contidos</label>
            <label class="connections-check"><input type="checkbox" name="herdar"> Herdar contexto</label>
          </div>
          <div class="connections-form-actions"><button type="submit" class="icon-button icon-button--labeled" aria-label="Executar busca estruturada">${icon('search')}<span class="icon-button__label">Buscar</span></button></div>
        </form>
        <p class="connections-status" role="status" data-conn="structured-status" hidden></p>
        <p class="connections-error" role="alert" data-conn="structured-error" hidden></p>
        <div class="connections-result-list" data-conn="structured-results"></div>
        <div class="connections-pager" data-conn="structured-pager"></div>
      </details>
    </div>

    <div class="connections-map" data-conn="map" id="conn-graph-panel" role="tabpanel" aria-labelledby="conn-tab-all" hidden>
      <div class="connections-tabs" role="tablist" aria-label="Eixos das conexões">
        ${AXES.map((tab, index) => `<button type="button" role="tab" class="connections-tab" data-conn="axis" data-axis="${tab.key}" id="conn-tab-${tab.key}" aria-controls="conn-graph-panel" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${icon(tab.icon)}<span>${esc(tab.label)}</span></button>`).join('')}
      </div>
      <div class="connections-toolbar">
        <label class="connections-map-search"><span class="sr-only">Buscar no grafo</span><input type="search" data-conn="graph-search" placeholder="Buscar no grafo" autocomplete="off" aria-label="Buscar no grafo"></label>
        <div class="connections-segment" role="group" aria-label="Modo de visualização">
          <button type="button" data-conn="mode" data-mode="circles" aria-pressed="false">Círculos</button>
          <button type="button" data-conn="mode" data-mode="network" aria-pressed="true">Rede</button>
        </div>
        <div class="connections-segment" role="group" aria-label="Abrangência">
          <button type="button" data-conn="scope" data-scope="local" aria-pressed="true">Vizinhos</button>
          <button type="button" data-conn="scope" data-scope="wide" aria-pressed="false">Rede inteira</button>
        </div>
        <button type="button" class="icon-button icon-button--labeled connections-change" data-conn="change-event" aria-label="Trocar evento">${icon('list')}<span class="icon-button__label">Trocar evento</span></button>
      </div>
      <p class="connections-status" role="status" data-conn="map-status" hidden></p>
      <div class="connections-search-results" data-conn="graph-results" hidden></div>
      <nav class="connections-trail" aria-label="Caminho no mapa" data-conn="trail"></nav>
      <div class="connections-canvas-wrap">
        <canvas class="connections-canvas" data-conn="canvas" tabindex="0" aria-label="Grafo de conexões"></canvas>
        <div class="connections-canvas-bar">
          <span class="connections-count" data-conn="count" aria-live="polite"></span>
          <span class="connections-zoom" data-conn="zoom">100%</span>
          <div class="connections-zoom-controls" role="group" aria-label="Zoom e enquadramento">
            <button type="button" data-conn="zoom-out" aria-label="Diminuir zoom" title="Diminuir zoom">−</button>
            <button type="button" data-conn="fit" aria-label="Enquadrar grafo" title="Enquadrar grafo">⤢</button>
            <button type="button" data-conn="zoom-in" aria-label="Aumentar zoom" title="Aumentar zoom">+</button>
          </div>
        </div>
      </div>
      <div class="connections-loadmore" data-conn="loadmore"></div>
      <div class="connections-panel" data-conn="panel" tabindex="-1" aria-live="polite"></div>
      <label class="connections-self" data-conn="self-wrap" hidden><input type="checkbox" data-conn="self" checked><span>Incluir “Eu” nas conexões</span></label>
      <details class="connections-list"><summary>Lista de eventos e ligações</summary><div data-conn="node-list"></div></details>
      <details class="connections-legend">
        <summary>Como interpretar os modos</summary>
        <p>Em <b>Círculos</b>, cada círculo reúne os eventos que usam a mesma ficha; um evento pode aparecer em mais de um círculo. Use os círculos para entrar e o caminho acima para voltar.</p>
        <p>Em <b>Rede</b>, pontos são eventos e linhas tracejadas são relações registradas. Ao selecionar uma ligação, verde e laranja distinguem todas as conexões de cada extremidade; roxo compartilhado aparece nas que pertencem às duas.</p>
        <p>Os dados são carregados por páginas. “Vizinhos” traz o evento central e até dois passos de conexão; “Rede inteira” amplia somente o que já foi carregado. Use “Carregar mais” para continuar.</p>
        <p>O toque e o ponteiro permitem arrastar; a pinça e a roda ampliam. Com o foco no mapa, setas deslocam, <b>+</b> e <b>−</b> ampliam e <b>0</b> reenquadra.</p>
      </details>
    </div>`;

export function mountConnections(root: HTMLElement, options: ConnectionMountOptions): () => void {
  const store = new ConnectionsStore({ profileId: options.profileId, api: options.api });
  const lookup = (id: string) => store.get(id);
  lookupEntries = lookup;
  const section = document.createElement('section');
  section.className = 'connections-view';
  section.innerHTML = styles().trim();
  root.replaceChildren(section);
  const controller = new AbortController();
  const signal = controller.signal;
  const requestFrame = typeof window.requestAnimationFrame === 'function'
    ? window.requestAnimationFrame.bind(window)
    : (callback: FrameRequestCallback) => window.setTimeout(() => callback(Date.now()), 16);
  const cancelFrame = typeof window.cancelAnimationFrame === 'function'
    ? window.cancelAnimationFrame.bind(window)
    : (handle: number) => window.clearTimeout(handle);
  const $ = <T extends HTMLElement>(name: string) => section.querySelector<T>(`[data-conn="${name}"]`)!;
  const refs = {
    subtitle: $<HTMLElement>('subtitle'),
    error: $<HTMLElement>('error'),
    picker: $<HTMLElement>('picker'),
    eventSearch: $<HTMLInputElement>('event-search'),
    clearEventSearch: $<HTMLButtonElement>('clear-event-search'),
    pickerStatus: $<HTMLElement>('picker-status'),
    pickerError: $<HTMLElement>('picker-error'),
    pickerResults: $<HTMLElement>('picker-results'),
    pickerPager: $<HTMLElement>('picker-pager'),
    structuredForm: $<HTMLFormElement>('structured-form'),
    structuredStatus: $<HTMLElement>('structured-status'),
    structuredError: $<HTMLElement>('structured-error'),
    structuredResults: $<HTMLElement>('structured-results'),
    structuredPager: $<HTMLElement>('structured-pager'),
    map: $<HTMLElement>('map'),
    graphSearch: $<HTMLInputElement>('graph-search'),
    graphResults: $<HTMLElement>('graph-results'),
    mapStatus: $<HTMLElement>('map-status'),
    trail: $<HTMLElement>('trail'),
    canvas: $<HTMLCanvasElement>('canvas'),
    count: $<HTMLElement>('count'),
    zoom: $<HTMLElement>('zoom'),
    loadmore: $<HTMLElement>('loadmore'),
    panel: $<HTMLElement>('panel'),
    selfWrap: $<HTMLElement>('self-wrap'),
    selfInput: $<HTMLInputElement>('self'),
    nodeList: $<HTMLElement>('node-list'),
  };

  let disposed = false;
  let view: 'picker' | 'map' = 'picker';
  let axis: Axis = 'all';
  const modesByAxis: Record<Axis, GraphMode> = { all: 'network', who: 'network', where: 'circles', when: 'circles', other: 'network' };
  let mode: GraphMode = modesByAxis[axis];
  let scope: Scope = 'local';
  let includeSelf = true;
  let centeredId: string | null = null;
  let selectedNodeId: string | null = null;
  let selectedEdgeId: string | null = null;
  let branchKey = '';
  let camera: Camera = { zoom: 1, panX: 0, panY: 0 };
  let history: TrailState[] = [];
  let panelLimit = 12;
  let hover: SceneHover = null;
  let graph: Graph | null = null;
  let circles: CircleLayout | null = null;
  let networkPositions = new Map<string, { x: number; y: number }>();
  let highlight: GraphHighlight | null = null;
  let projection: Projection = projectEntries([]);
  let hitIndex: HitIndex | null = null;
  let showSelfControl = false;
  let mapGeneration = 0;
  let loadingCount = 0;
  let error = '';
  let softMessage = '';
  let panelFocus = false;
  let drawFrame: number | null = null;
  let drawWidth = 0;
  let drawHeight = 0;

  // Picker state.
  let pickerTimer: number | null = null;
  let pickerToken = 0;
  let pickerCursor: string | null = null;
  let pickerLoading = false;
  let pickerError = '';
  let pickerQuery = '';
  let pickerList: Entry[] = [];

  // Structured search state.
  let structuredToken = 0;
  let structuredQuery: StructuredQuery | null = null;
  let structuredCursor: string | null = null;
  let structuredLoading = false;
  let structuredError = '';
  let structuredItems: Entry[] = [];

  // Graph search state.
  let graphSearchTerm = '';
  let serverSearchTerm = '';
  let serverSearchCursor: string | null = null;
  let serverSearchItems: Entry[] = [];
  let serverSearchLoading = false;
  let serverSearchError = '';
  let serverSearchToken = 0;

  // On-demand loading state.
  const contextStates = new Map<string, PageState>();
  const contextPending = new Map<string, Promise<boolean>>();
  const fichaStates = new Map<string, PageState>();
  const fichaPending = new Map<string, Promise<boolean>>();
  const fichaLinkStates = new Map<string, PageState>();
  const fichaLinkPending = new Map<string, Promise<boolean>>();
  const queuedFichaHierarchy = new Set<string>();
  const pendingFichaEvents = new Map<string, string[]>();
  const fichaStarted = new Set<string>();
  const queuedContexts = new Set<string>();
  let wideStarted = false;
  let wideDone = false;
  let wideCursor: string | null = null;
  let widePending: Promise<boolean> | null = null;

  const contextKey = (id: string, kind?: string) => `${id}:${kind ?? '*'}`;
  const queueFichaHierarchy = (fichaId: string) => {
    if (fichaId && !fichaLinkStates.get(fichaId)?.done && queuedFichaHierarchy.size < MAX_QUEUED_CONTEXTS) queuedFichaHierarchy.add(fichaId);
  };
  const enqueueFichaEvent = (fichaId: string, eventId: string) => {
    if (!fichaId || !eventId || eventId === centeredId) return;
    const existing = store.get(eventId);
    if (existing) {
      if (existing.kind === 'evento' && !contextStates.get(contextKey(eventId))?.done && queuedContexts.size < MAX_QUEUED_CONTEXTS) queuedContexts.add(eventId);
      return;
    }
    let queue = pendingFichaEvents.get(fichaId);
    if (!queue) {
      queue = [];
      pendingFichaEvents.set(fichaId, queue);
    }
    if (!queue.includes(eventId)) queue.push(eventId);
  };
  const defaultCamera = (): Camera => ({ zoom: 1, panX: 0, panY: 0 });
  const currentRoot = () => (centeredId ? store.get(centeredId) : undefined);

  function showError(value: unknown) {
    error = messageOf(value);
    renderMessages();
  }

  function softError(value: unknown) {
    if (softMessage) return;
    softMessage = `Alguns registros não puderam ser carregados: ${messageOf(value)}`;
    renderMapStatus();
  }

  function renderMessages() {
    refs.error.hidden = !error;
    refs.error.textContent = error;
    renderPicker();
    renderStructured();
    renderMapStatus();
  }

  function beginLoading() {
    loadingCount += 1;
    renderMapStatus();
    renderLoadMore();
  }

  function endLoading() {
    loadingCount = Math.max(0, loadingCount - 1);
    renderMapStatus();
    renderLoadMore();
  }

  function renderMapStatus() {
    const text = view === 'map' ? softMessage || (loadingCount > 0 ? 'Carregando conexões…' : '') : '';
    refs.mapStatus.hidden = !text;
    refs.mapStatus.textContent = text;
  }

  function renderHeader() {
    refs.picker.hidden = view !== 'picker';
    refs.map.hidden = view !== 'map';
    refs.map.dataset.mode = mode;
    const rootEntry = currentRoot();
    refs.subtitle.textContent = view === 'picker'
      ? 'Escolha um evento para abrir suas conexões.'
      : rootEntry
        ? `${eventTitle(rootEntry)} · ${AXIS_LABELS[axis]}`
        : 'Abrindo conexões…';
    section.querySelectorAll<HTMLButtonElement>('[data-conn="axis"]').forEach(button => {
      const active = button.dataset.axis === axis;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    revealActiveTab();
    const panel = section.querySelector<HTMLElement>('#conn-graph-panel');
    if (panel) panel.setAttribute('aria-labelledby', `conn-tab-${axis}`);
    section.querySelectorAll<HTMLButtonElement>('[data-conn="mode"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    });
    section.querySelectorAll<HTMLButtonElement>('[data-conn="scope"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.scope === scope));
    });
    refs.selfWrap.hidden = !showSelfControl;
    refs.selfInput.checked = includeSelf;
  }

  function revealActiveTab() {
    if (view !== 'map') return;
    const tabStrip = section.querySelector<HTMLElement>('.connections-tabs');
    const activeTab = tabStrip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!tabStrip || !activeTab) return;
    const stripRect = tabStrip.getBoundingClientRect();
    const activeRect = activeTab.getBoundingClientRect();
    if (stripRect.width <= 0 || activeRect.width <= 0) return;
    const margin = 6;
    if (activeRect.left < stripRect.left + margin) tabStrip.scrollLeft -= stripRect.left + margin - activeRect.left;
    else if (activeRect.right > stripRect.right - margin) tabStrip.scrollLeft += activeRect.right - (stripRect.right - margin);
  }

  // Picker -----------------------------------------------------------------

  function renderPicker() {
    refs.clearEventSearch.hidden = !pickerQuery;
    refs.pickerError.hidden = !pickerError;
    refs.pickerError.textContent = pickerError;
    const count = pickerList.length;
    refs.pickerStatus.textContent = pickerLoading
      ? (pickerList.length ? `Buscando mais eventos… ${count} carregado(s).` : 'Carregando eventos…')
      : pickerError
        ? ''
        : pickerQuery
          ? count ? `${count} evento(s) encontrado(s)${pickerCursor ? ' · há mais páginas' : ''}.` : 'Nenhum evento corresponde à busca.'
          : count ? `${count} evento(s) carregado(s)${pickerCursor ? ' · há mais páginas' : ''}.` : 'Nenhum evento ainda. Crie um evento no repertório para vê-lo aqui.';
    refs.pickerResults.innerHTML = pickerList.map(entry => {
      const title = eventTitle(entry);
      const excerpt = truncateText(String(entry.body?.texto ?? '').replace(/\s+/g, ' ').trim(), 160);
      return `<article class="connections-event-row"><button type="button" class="connections-event-open" data-conn="pick-event" data-id="${esc(entry.id)}" aria-label="Abrir conexões de ${esc(title)}"><span class="connections-event-title">${esc(title)}</span>${excerpt ? `<span class="connections-event-excerpt">${esc(excerpt)}</span>` : ''}</button></article>`;
    }).join('');
    refs.pickerPager.innerHTML = pickerCursor
      ? `<button type="button" class="icon-button icon-button--labeled" data-conn="picker-more" aria-label="Carregar mais eventos" ${pickerLoading ? 'disabled' : ''}>${icon('arrow-down')}<span class="icon-button__label">${pickerLoading ? 'Carregando…' : 'Carregar mais eventos'}</span></button>`
      : '';
  }

  async function loadPickerPage(reset: boolean) {
    const token = reset ? ++pickerToken : pickerToken;
    if (!reset && pickerLoading) return;
    if (reset) {
      pickerCursor = null;
      pickerList = [];
      pickerError = '';
    }
    pickerLoading = true;
    renderPicker();
    try {
      const page = await store.listEvents({ text: pickerQuery, cursor: pickerCursor, limit: PICKER_PAGE });
      if (disposed || token !== pickerToken) return;
      const known = new Set(pickerList.map(item => item.id));
      for (const item of page.items) if (!known.has(item.id)) pickerList.push(item);
      pickerCursor = page.nextCursor;
      pickerError = '';
    } catch (failure) {
      if (token === pickerToken) pickerError = messageOf(failure);
    } finally {
      if (!disposed && token === pickerToken) {
        pickerLoading = false;
        renderPicker();
      }
    }
  }

  function schedulePickerSearch() {
    if (pickerTimer !== null) window.clearTimeout(pickerTimer);
    pickerTimer = window.setTimeout(() => {
      pickerTimer = null;
      void loadPickerPage(true);
    }, 280);
  }

  function clearPickerSearch() {
    if (pickerTimer !== null) {
      window.clearTimeout(pickerTimer);
      pickerTimer = null;
    }
    refs.eventSearch.value = '';
    pickerQuery = '';
    void loadPickerPage(true);
  }

  // Structured search ------------------------------------------------------

  function structuredQueryFromForm(): StructuredQuery {
    const data = new FormData(refs.structuredForm);
    const query: StructuredQuery = {};
    const strings: Array<keyof Pick<StructuredQuery, 'ficha' | 'obra' | 'papel' | 'nome' | 'pontoDeVista' | 'perspectiva' | 'texto' | 'rel' | 'estado' | 'eixo'>> = ['ficha', 'obra', 'papel', 'nome', 'pontoDeVista', 'perspectiva', 'texto', 'rel', 'estado', 'eixo'];
    for (const key of strings) {
      const value = String(data.get(key) ?? '').trim();
      if (value) (query as Record<string, unknown>)[key] = value;
    }
    for (const key of ['incertas', 'descendentes', 'contidos', 'herdar'] as const) {
      if (data.get(key) === 'on') query[key] = true;
    }
    return query;
  }

  function renderStructured() {
    refs.structuredError.hidden = !structuredError;
    refs.structuredError.textContent = structuredError;
    refs.structuredStatus.hidden = !structuredLoading && !structuredItems.length;
    refs.structuredStatus.textContent = structuredLoading
      ? 'Buscando registros…'
      : structuredItems.length
        ? `${structuredItems.length} registro(s) carregado(s)${structuredCursor ? ' · há mais páginas' : ''}.`
        : '';
    refs.structuredResults.innerHTML = structuredItems.map(entry => {
      const title = entryTitle(entry);
      const kind = KIND_LABELS[entry.kind] ?? entry.kind;
      const excerpt = typeof entry.body?.texto === 'string' && entry.kind !== 'evento'
        ? truncateText(entry.body.texto.replace(/\s+/g, ' '), 100)
        : '';
      let primary = '';
      if (entry.kind === 'evento') {
        primary = `<button type="button" class="connections-event-open" data-conn="pick-event" data-id="${esc(entry.id)}" aria-label="Abrir conexões de ${esc(title)}"><span class="connections-event-title">${esc(title)}</span><span class="connections-kind">${esc(kind)}</span>${excerpt ? `<span class="connections-event-excerpt">${esc(excerpt)}</span>` : ''}</button>`;
      } else if (entry.kind === 'ficha') {
        primary = `<button type="button" class="connections-event-open" data-conn="structured-ficha" data-id="${esc(entry.id)}" aria-label="Buscar eventos ligados à ficha ${esc(title)}"><span class="connections-event-title">${esc(title)}</span><span class="connections-kind">${esc(kind)}</span><span class="connections-event-excerpt">Buscar eventos ligados a esta ficha</span></button>`;
      } else {
        primary = `<button type="button" class="connections-event-open" data-conn="open-entry" data-id="${esc(entry.id)}" aria-label="Abrir ${esc(title)}"><span class="connections-event-title">${esc(title)}</span><span class="connections-kind">${esc(kind)}</span>${excerpt ? `<span class="connections-event-excerpt">${esc(excerpt)}</span>` : ''}</button>`;
      }
      const secondary = entry.kind === 'evento' || entry.kind === 'ficha'
        ? `<button type="button" class="connections-small-action" data-conn="open-entry" data-id="${esc(entry.id)}" aria-label="Abrir registro ${esc(title)}">Abrir registro</button>`
        : '';
      return `<article class="connections-event-row"><div class="connections-structured-row">${primary}${secondary}</div></article>`;
    }).join('');
    refs.structuredPager.innerHTML = structuredCursor
      ? `<button type="button" class="icon-button icon-button--labeled" data-conn="structured-more" aria-label="Carregar mais resultados estruturados" ${structuredLoading ? 'disabled' : ''}>${icon('arrow-down')}<span class="icon-button__label">${structuredLoading ? 'Buscando…' : 'Mais resultados'}</span></button>`
      : '';
  }

  async function runStructured(reset: boolean) {
    if (!structuredQuery) return;
    const token = reset ? ++structuredToken : structuredToken;
    if (!reset && structuredLoading) return;
    if (reset) {
      structuredCursor = null;
      structuredItems = [];
      structuredError = '';
    }
    structuredLoading = true;
    renderStructured();
    try {
      const page = await store.search(structuredQuery, { cursor: structuredCursor, limit: 20 });
      if (disposed || token !== structuredToken) return;
      structuredItems.push(...page.items);
      structuredCursor = page.nextCursor;
      structuredError = '';
    } catch (failure) {
      if (token === structuredToken) structuredError = messageOf(failure);
    } finally {
      if (!disposed && token === structuredToken) {
        structuredLoading = false;
        renderStructured();
      }
    }
  }

  // Data loading -----------------------------------------------------------

  async function loadEventContext(eventId: string, pages = 1, kind?: string): Promise<boolean> {
    const key = contextKey(eventId, kind);
    const pending = contextPending.get(key);
    if (pending) return pending;
    const state = contextStates.get(key) ?? { cursor: null, done: false, pages: 0 };
    contextStates.set(key, state);
    if (state.done) return false;
    const request = (async () => {
      let changed = false;
      for (let pageIndex = 0; pageIndex < pages && !state.done; pageIndex += 1) {
        const page = await store.related(eventId, {
          ...(kind ? { kind: kind as any } : {}),
          cursor: state.cursor,
          limit: CONTEXT_PAGE,
        });
        state.cursor = page.nextCursor;
        state.done = !page.nextCursor;
        state.pages += 1;
        if (page.items.length) changed = true;
        const needed = new Set<string>();
        const eventEndpoints = new Set<string>();
        for (const item of page.items) {
          const body = item.body ?? {};
          if (item.kind === 'marca' && Array.isArray(body.alvos)) {
            for (const target of body.alvos) {
              if (typeof target?.id === 'string') needed.add(target.id);
              if (typeof target?.obra === 'string') needed.add(target.obra);
            }
          } else if (item.kind === 'ligacao') {
            for (const endpoint of [body.de, body.para, body.escopo]) {
              if (typeof endpoint !== 'string') continue;
              needed.add(endpoint);
              if (endpoint !== eventId) eventEndpoints.add(endpoint);
            }
          }
        }
        if (needed.size) {
          const fetched = await store.ensureMany(needed, (_id, failure) => softError(failure));
          if (fetched.length) changed = true;
          for (const id of needed) if (store.get(id)?.kind === 'ficha') queueFichaHierarchy(id);
        }
        for (const endpoint of eventEndpoints) {
          if (store.get(endpoint)?.kind === 'evento' && !contextStates.get(contextKey(endpoint))?.done && queuedContexts.size < MAX_QUEUED_CONTEXTS) queuedContexts.add(endpoint);
        }
      }
      return changed;
    })();
    contextPending.set(key, request);
    try {
      return await request;
    } finally {
      contextPending.delete(key);
    }
  }

  async function expandFicha(fichaId: string): Promise<boolean> {
    const pending = fichaPending.get(fichaId);
    if (pending) return pending;
    const state = fichaStates.get(fichaId) ?? { cursor: null, done: false, pages: 0 };
    fichaStates.set(fichaId, state);
    fichaStarted.add(fichaId);
    if (state.done) return false;
    const request = (async () => {
      const page = await store.related(fichaId, { kind: 'marca', cursor: state.cursor, limit: CONTEXT_PAGE });
      state.cursor = page.nextCursor;
      state.done = !page.nextCursor;
      state.pages += 1;
      const needed = new Set<string>();
      for (const mark of page.items) {
        const body = mark.body ?? {};
        if (Array.isArray(body.alvos)) {
          for (const target of body.alvos) {
            if (typeof target?.id === 'string') needed.add(target.id);
            if (typeof target?.obra === 'string') needed.add(target.obra);
          }
        }
      }
      if (needed.size) await store.ensureMany(needed, (_id, failure) => softError(failure));
      for (const id of needed) if (store.get(id)?.kind === 'ficha') queueFichaHierarchy(id);
      return true;
    })();
    fichaPending.set(fichaId, request);
    try {
      return await request;
    } finally {
      fichaPending.delete(fichaId);
    }
  }

  async function loadFichaHierarchy(fichaId: string): Promise<boolean> {
    const pending = fichaLinkPending.get(fichaId);
    if (pending) return pending;
    const state = fichaLinkStates.get(fichaId) ?? { cursor: null, done: false, pages: 0 };
    fichaLinkStates.set(fichaId, state);
    if (state.done) return false;
    const request = (async () => {
      const page = await store.related(fichaId, { kind: 'ligacao', cursor: state.cursor, limit: 80 });
      state.cursor = page.nextCursor;
      state.done = !page.nextCursor;
      state.pages += 1;
      const needed = new Set<string>();
      for (const link of page.items) {
        for (const endpoint of [link.body?.de, link.body?.para, link.body?.escopo]) {
          if (typeof endpoint === 'string' && endpoint) needed.add(endpoint);
        }
      }
      if (needed.size) {
        await store.ensureMany(needed, (_id, failure) => softError(failure));
        for (const id of needed) if (store.get(id)?.kind === 'ficha') queueFichaHierarchy(id);
      }
      return page.items.length > 0;
    })();
    fichaLinkPending.set(fichaId, request);
    try {
      return await request;
    } finally {
      fichaLinkPending.delete(fichaId);
    }
  }

  async function drainFichaHierarchy(limit = 12) {
    const ids = [...queuedFichaHierarchy].slice(0, limit);
    for (const id of ids) queuedFichaHierarchy.delete(id);
    for (let index = 0; index < ids.length; index += 4) {
      await Promise.allSettled(ids.slice(index, index + 4).map(id => loadFichaHierarchy(id).catch(failure => {
        softError(failure);
        return false;
      })));
    }
    return ids.length > 0;
  }

  async function drainContextQueue(limit = CONTEXT_BATCH) {
    const ids = [...queuedContexts].filter(id => id !== centeredId).slice(0, limit);
    for (const id of ids) queuedContexts.delete(id);
    for (let index = 0; index < ids.length; index += 4) {
      await Promise.allSettled(ids.slice(index, index + 4).map(id => loadEventContext(id, 1).catch(failure => {
        softError(failure);
        return false;
      })));
    }
    return ids.length > 0;
  }

  async function processPendingFichaEvents(step = EVENTS_PER_FICHA_STEP, maxFichas = 8) {
    let processed = 0;
    for (const [fichaId, queue] of pendingFichaEvents) {
      if (!queue.length) continue;
      const batch = queue.splice(0, step);
      if (!batch.length) continue;
      const fetched = await store.ensureMany(batch, (_id, failure) => softError(failure));
      for (const entry of fetched) {
        if (entry.kind === 'evento' && !contextStates.get(contextKey(entry.id))?.done && queuedContexts.size < MAX_QUEUED_CONTEXTS) queuedContexts.add(entry.id);
      }
      for (const id of batch) {
        if (store.get(id)?.kind === 'evento' && !contextStates.get(contextKey(id))?.done && queuedContexts.size < MAX_QUEUED_CONTEXTS) queuedContexts.add(id);
      }
      processed += 1;
      if (processed >= maxFichas) break;
    }
  }

  function rootFichaIds(): string[] {
    if (!centeredId) return [];
    const refs = eventReferences(projectEntries(store.values()), centeredId, { includeSelf });
    return [...refs.values()]
      .filter(ref => axis === 'all' || ref.axis === axis)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.fichaId.localeCompare(b.fichaId))
      .map(ref => ref.fichaId);
  }

  async function loadWidePage(): Promise<boolean> {
    if (widePending) return widePending;
    if (wideDone) return false;
    widePending = (async () => {
      beginLoading();
      try {
        const page = await store.listEvents({ cursor: wideCursor, limit: WIDE_PAGE });
        wideStarted = true;
        wideCursor = page.nextCursor;
        wideDone = !page.nextCursor;
        for (const entry of page.items) {
          if (entry.id !== centeredId && !contextStates.get(contextKey(entry.id))?.done && queuedContexts.size < MAX_QUEUED_CONTEXTS) queuedContexts.add(entry.id);
        }
        await drainContextQueue(Math.min(WIDE_PAGE, 18));
        return true;
      } finally {
        endLoading();
        widePending = null;
      }
    })();
    return widePending;
  }

  function canLoadMoreLocal(): boolean {
    if (!centeredId) return false;
    if (rootFichaIds().some(id => !fichaStarted.has(id))) return true;
    for (const queue of pendingFichaEvents.values()) if (queue.length) return true;
    for (const id of fichaStarted) if (fichaStates.get(id)?.cursor) return true;
    if (queuedFichaHierarchy.size > 0) return true;
    for (const state of fichaLinkStates.values()) if (state.cursor) return true;
    if (contextStates.get(contextKey(centeredId))?.cursor) return true;
    return queuedContexts.size > 0;
  }

  async function expandRoot(initial: boolean) {
    if (!centeredId) return;
    const refs = rootFichaIds();
    const fresh = refs.filter(id => !fichaStarted.has(id));
    const take = fresh.slice(0, initial ? INITIAL_FICHA_LIMIT : MORE_FICHA_LIMIT);
    for (const id of take) await expandFicha(id);
    const pendingBefore = [...pendingFichaEvents.values()].some(queue => queue.length > 0);
    if (!initial && !take.length && !pendingBefore) {
      const continuations = [...fichaStarted].filter(id => fichaStates.get(id)?.cursor).slice(0, 4);
      for (const id of continuations) await expandFicha(id);
      if (!continuations.length && contextStates.get(contextKey(centeredId))?.cursor) {
        await loadEventContext(centeredId, 1);
      }
      const linkContinuations = [...fichaLinkStates.entries()].filter(([, state]) => !!state.cursor).slice(0, 4).map(([id]) => id);
      for (const id of linkContinuations) await loadFichaHierarchy(id);
    }
    const snapshot = projectEntries(store.values());
    for (const fichaId of refs) {
      for (const mark of snapshot.marksByFicha.get(fichaId) ?? []) {
        if (typeof mark.body?.evento === 'string') enqueueFichaEvent(fichaId, mark.body.evento);
      }
    }
    await processPendingFichaEvents(EVENTS_PER_FICHA_STEP, initial ? 4 : 6);
    await drainFichaHierarchy(initial ? 12 : 16);
    await drainContextQueue(initial ? 14 : 16);
    if (queuedFichaHierarchy.size) await drainFichaHierarchy(initial ? 8 : 12);
  }

  async function openMap(entry: Entry) {
    if (!entry || entry.kind !== 'evento') return;
    view = 'map';
    const generation = ++mapGeneration;
    centeredId = entry.id;
    axis = 'all';
    mode = modesByAxis[axis];
    scope = 'local';
    includeSelf = true;
    selectedNodeId = null;
    selectedEdgeId = null;
    branchKey = '';
    camera = defaultCamera();
    history = [];
    panelLimit = 12;
    hover = null;
    error = '';
    softMessage = '';
    wideStarted = false;
    wideDone = false;
    wideCursor = null;
    widePending = null;
    queuedContexts.clear();
    queuedFichaHierarchy.clear();
    pendingFichaEvents.clear();
    graph = null;
    circles = null;
    highlight = null;
    networkPositions = new Map();
    clearGraphSearch(true);
    store.ingest([entry]);
    renderHeader();
    renderTrail();
    renderLoadMore();
    renderPanel();
    renderMessages();
    beginLoading();
    try {
      await store.ensure(entry.id);
      if (disposed || generation !== mapGeneration || centeredId !== entry.id) return;
      await loadEventContext(entry.id, 1);
      if (disposed || generation !== mapGeneration || centeredId !== entry.id) return;
      await drainFichaHierarchy(12);
      if (disposed || generation !== mapGeneration || centeredId !== entry.id) return;
      rebuild();
      await expandRoot(true);
      if (disposed || generation !== mapGeneration || centeredId !== entry.id) return;
      rebuild();
    } catch (failure) {
      if (!disposed && generation === mapGeneration) showError(failure);
    } finally {
      endLoading();
    }
  }

  async function focusEvent(eventId: string) {
    const entry = store.get(eventId);
    if (entry?.kind === 'evento') {
      await openMap(entry);
      return;
    }
    try {
      beginLoading();
      const fetched = await store.ensure(eventId);
      if (fetched.kind === 'evento') {
        endLoading();
        await openMap(fetched);
      } else {
        options.open(fetched);
        endLoading();
      }
    } catch (failure) {
      showError(failure);
      endLoading();
    }
  }

  function showPicker() {
    view = 'picker';
    mapGeneration += 1;
    hover = null;
    error = '';
    renderHeader();
    renderMessages();
    if (!pickerList.length && !pickerLoading) void loadPickerPage(true);
  }

  // Graph rebuild ----------------------------------------------------------

  function rebuild() {
    if (disposed) return;
    projection = projectEntries(store.values());
    const rootEntry = centeredId ? projection.entries.get(centeredId) : undefined;
    if (!rootEntry || rootEntry.kind !== 'evento') {
      graph = null;
      circles = null;
      highlight = null;
      networkPositions = new Map();
      renderHeader();
      renderTrail();
      renderPanel();
      renderA11yList();
      renderLoadMore();
      scheduleDraw();
      return;
    }
    graph = buildGraph(projection, rootEntry.id, {
      axis,
      scope,
      includeSelf,
      maxNodes: scope === 'wide' ? 360 : 200,
    });
    if (selectedNodeId && !graph.nodeById.has(selectedNodeId)) selectedNodeId = null;
    if (selectedEdgeId && !graph.edgeById.has(selectedEdgeId)) selectedEdgeId = null;
    circles = mode === 'circles' ? buildCircles(graph, projection) : null;
    if (circles && branchKey && !circles.groupsByKey.has(branchKey)) branchKey = '';
    networkPositions = mode === 'network' ? layoutNetwork(graph).positions : new Map();
    highlight = highlightGraph(graph, selectedNodeId, selectedEdgeId);
    showSelfControl = !!projection.selfId && projection.marks.some(mark => Array.isArray(mark.body?.alvos) && mark.body.alvos.some((target: any) => target?.id === projection.selfId));
    renderHeader();
    renderTrail();
    renderPanel();
    renderA11yList();
    renderLoadMore();
    renderGraphSearch();
    updateCanvasLabel();
    updateCount();
    scheduleDraw();
  }

  function updateCount() {
    if (!graph) {
      refs.count.textContent = '';
      return;
    }
    refs.count.textContent = mode === 'circles' && circles
      ? `${circles.uniqueCount} evento(s)${circles.copies ? ` · ${circles.totalOccurrences} ocorrência(s)` : ''}`
      : `${graph.nodes.length} evento(s) · ${graph.edges.length} ligação(ões)`;
    refs.zoom.textContent = `${Math.round(camera.zoom * 100)}%`;
  }

  function updateCanvasLabel() {
    const rootEntry = currentRoot();
    const rootName = rootEntry ? eventTitle(rootEntry) : 'evento';
    refs.canvas.setAttribute('aria-label', `Grafo de conexões de ${rootName}, ${AXIS_LABELS[axis]}, modo ${mode === 'circles' ? 'círculos' : 'rede'}. Use as setas para deslocar, mais e menos para ampliar e zero para reenquadrar. Os eventos e ligações também estão disponíveis no painel e na lista.`);
  }

  // Trail and selection ----------------------------------------------------

  function currentTrailState(): TrailState {
    return { axis, mode, scope, branchKey, selectedNodeId, selectedEdgeId, camera: { ...camera } };
  }

  function pushHistory() {
    history.push(currentTrailState());
    if (history.length > 48) history.shift();
  }

  function restoreTrail(state: TrailState) {
    axis = state.axis;
    mode = state.mode;
    scope = state.scope;
    modesByAxis[axis] = mode;
    branchKey = state.branchKey;
    selectedNodeId = state.selectedNodeId;
    selectedEdgeId = state.selectedEdgeId;
    camera = { ...state.camera };
    clearGraphSearch(true);
    rebuild();
  }

  function trailBack() {
    const previous = history.pop();
    if (!previous) return;
    restoreTrail(previous);
  }

  function trailHome() {
    history = [];
    branchKey = '';
    selectedNodeId = null;
    selectedEdgeId = null;
    camera = defaultCamera();
    panelLimit = 12;
    clearGraphSearch(true);
    rebuild();
  }

  function selectNode(nodeId: string, push = true) {
    if (!graph?.nodeById.has(nodeId)) return;
    if (push) pushHistory();
    selectedNodeId = nodeId;
    selectedEdgeId = null;
    panelLimit = 12;
    clearGraphSearch(true);
    rebuild();
  }

  function selectEdge(edgeId: string, push = true) {
    if (!graph?.edgeById.has(edgeId)) return;
    if (push) pushHistory();
    selectedEdgeId = edgeId;
    selectedNodeId = null;
    panelLimit = 12;
    clearGraphSearch(true);
    rebuild();
  }

  function enterGroup(key: string, push = true) {
    if (!circles?.groupsByKey.has(key)) return;
    if (push) pushHistory();
    branchKey = key;
    selectedNodeId = null;
    selectedEdgeId = null;
    camera = defaultCamera();
    panelLimit = 12;
    clearGraphSearch(true);
    rebuild();
  }

  function clearSelection() {
    if (!selectedNodeId && !selectedEdgeId) return;
    pushHistory();
    selectedNodeId = null;
    selectedEdgeId = null;
    panelLimit = 12;
    rebuild();
  }

  function setAxis(next: Axis) {
    if (next === axis) return;
    axis = next;
    mode = modesByAxis[axis];
    selectedNodeId = null;
    selectedEdgeId = null;
    branchKey = '';
    history = [];
    panelLimit = 12;
    camera = defaultCamera();
    hover = null;
    pendingFichaEvents.clear();
    clearGraphSearch(true);
    renderHeader();
    rebuild();
    void continueAxisLoad();
  }

  async function continueAxisLoad() {
    if (!centeredId) return;
    const generation = mapGeneration;
    beginLoading();
    try {
      if (scope === 'wide' && !wideStarted) await loadWidePage();
      if (disposed || generation !== mapGeneration) return;
      await expandRoot(false);
      if (disposed || generation !== mapGeneration) return;
      rebuild();
    } catch (failure) {
      if (!disposed && generation === mapGeneration) showError(failure);
    } finally {
      endLoading();
    }
  }

  function setMode(next: GraphMode) {
    if (next === mode) return;
    modesByAxis[axis] = next;
    mode = next;
    selectedNodeId = null;
    selectedEdgeId = null;
    branchKey = '';
    history = [];
    panelLimit = 12;
    camera = defaultCamera();
    hover = null;
    rebuild();
  }

  function setScope(next: Scope) {
    if (next === scope) return;
    scope = next;
    selectedNodeId = null;
    selectedEdgeId = null;
    branchKey = '';
    history = [];
    panelLimit = 12;
    camera = defaultCamera();
    hover = null;
    renderHeader();
    rebuild();
    if (scope === 'wide' && !wideStarted) {
      const generation = mapGeneration;
      void loadWidePage().then(() => {
        if (!disposed && generation === mapGeneration) rebuild();
      }).catch(failure => {
        if (!disposed && generation === mapGeneration) showError(failure);
      });
    }
  }

  // Rendering: trail, load more, panel, a11y --------------------------------

  function renderTrail() {
    if (view !== 'map') {
      refs.trail.innerHTML = '';
      return;
    }
    const parts: string[] = [];
    if (history.length) parts.push(`<button type="button" class="connections-trail-button" data-conn="trail-back" aria-label="Voltar no mapa">${icon('arrow-left')}<span>Voltar</span></button>`);
    parts.push('<button type="button" class="connections-trail-button" data-conn="trail-home" aria-label="Início do mapa">Início</button>');
    if (mode === 'circles' && circles) {
      const chain = lineageOf(branchFor(circles, branchKey));
      for (let index = 1; index < chain.length; index += 1) {
        const group = chain[index];
        parts.push('<span class="connections-crumb-sep" aria-hidden="true">›</span>');
        if (index === chain.length - 1) parts.push(`<b title="${esc(group.title)}">${esc(truncateText(group.title, 38))}</b>`);
        else parts.push(`<button type="button" class="connections-trail-button" data-conn="enter-group" data-key="${esc(group.key)}" title="${esc(group.title)}">${esc(truncateText(group.title, 32))}</button>`);
      }
    } else if (mode === 'network') {
      parts.push('<span class="connections-crumb-sep" aria-hidden="true">›</span><b>Rede</b>');
    }
    if (selectedEdgeId && graph?.edgeById.has(selectedEdgeId)) {
      const edge = graph.edgeById.get(selectedEdgeId)!;
      const a = graph.nodeById.get(edge.a)?.name ?? 'Evento';
      const b = graph.nodeById.get(edge.b)?.name ?? 'Evento';
      parts.push(`<span class="connections-crumb-sep" aria-hidden="true">↔</span><button type="button" class="connections-trail-button" data-conn="select-node" data-node="${esc(edge.a)}" title="${esc(a)}">${esc(truncateText(a, 22))}</button><span aria-hidden="true">–</span><button type="button" class="connections-trail-button" data-conn="select-node" data-node="${esc(edge.b)}" title="${esc(b)}">${esc(truncateText(b, 22))}</button>`);
    } else if (selectedNodeId && graph?.nodeById.has(selectedNodeId)) {
      const node = graph.nodeById.get(selectedNodeId)!;
      parts.push(`<span class="connections-crumb-sep" aria-hidden="true">›</span><b title="${esc(node.name)}">${esc(truncateText(node.name, 38))}</b>`);
    }
    refs.trail.innerHTML = parts.join('');
  }

  function renderLoadMore() {
    if (view !== 'map' || !centeredId) {
      refs.loadmore.innerHTML = '';
      return;
    }
    const busy = loadingCount > 0;
    let html = '';
    if (scope === 'wide') {
      if (!wideDone) {
        html = `<button type="button" class="icon-button icon-button--labeled" data-conn="load-more" aria-label="Carregar mais eventos" ${busy ? 'disabled' : ''}>${icon('arrow-down')}<span class="icon-button__label">${busy ? 'Carregando…' : 'Carregar mais eventos'}</span></button>`;
      } else {
        html = `<p class="connections-muted">${graph?.nodes.length ?? 0} evento(s) carregado(s) na rede inteira.</p>`;
      }
    } else if (canLoadMoreLocal()) {
      html = `<button type="button" class="icon-button icon-button--labeled" data-conn="load-more" aria-label="Carregar mais conexões" ${busy ? 'disabled' : ''}>${icon('arrow-down')}<span class="icon-button__label">${busy ? 'Carregando…' : 'Carregar mais conexões'}</span></button>`;
    } else if (graph) {
      html = '<p class="connections-muted">Conexões carregadas sob demanda neste eixo.</p>';
    }
    if (graph?.truncated) html += '<p class="connections-muted">O limite de desenho foi atingido; a lista e a busca continuam sob demanda.</p>';
    if (graph?.reduced) html += '<p class="connections-muted">Há grupos muito grandes: a rede reduz linhas secundárias, mas o painel mantém todas as conexões do evento selecionado.</p>';
    refs.loadmore.innerHTML = html;
  }

  function axisBadge(value: Axis): string {
    return `<span class="connections-badge connections-axis-${value}">${esc(AXIS_LABELS[value])}</span>`;
  }

  function entryName(id: string): string {
    const node = graph?.nodeById.get(id);
    if (node) return node.name;
    const entry = store.get(id);
    if (entry) return entry.kind === 'evento' ? eventTitle(entry) : entryTitle(entry);
    return 'registro';
  }

  function directReasonSentence(reason: Extract<GraphReason, { kind: 'direct' }>): string {
    const from = entryName(reason.from);
    const to = entryName(reason.to);
    const extras: string[] = [];
    if (reason.subFichaName) extras.push(`por ${reason.subFichaName}`);
    if (reason.qualifier) extras.push(reason.qualifier);
    if (reason.status) extras.push(`estado: ${reason.status}`);
    if (reason.scope) extras.push(`ocasião: ${entryName(reason.scope)}`);
    return `“${from}” ${lowerFirst(reason.label)} “${to}”${extras.length ? ` (${extras.join(' · ')})` : ''}`;
  }

  function sharedReasonSentence(reason: SharedReason): string {
    const pieces: string[] = [`${reason.fichaName} em comum`];
    const fromBits = [reason.rolesFrom.join(', '), reason.formsFrom.map(item => `“${item}”`).join(', ')].filter(Boolean).join(' · ');
    const toBits = [reason.rolesTo.join(', '), reason.formsTo.map(item => `“${item}”`).join(', ')].filter(Boolean).join(' · ');
    if (fromBits || toBits) pieces.push(`${fromBits || 'presente'} / ${toBits || 'presente'}`);
    return pieces.join(' · ');
  }

  function reasonSentence(reason: GraphReason): string {
    return reason.kind === 'direct' ? directReasonSentence(reason) : sharedReasonSentence(reason);
  }

  function summaryText(summary: ConnectionSummary): string {
    const reasons = summary.reasons.slice(0, 2).map(reason => {
      if (reason.kind === 'shared') return reason.fichaName;
      return relationLabel(reason.rel);
    });
    if (summary.reasons.length > 2) reasons.push(`+${summary.reasons.length - 2}`);
    return `${reasons.join(' · ')}${summary.omitted ? ' · linha reduzida na rede' : ''}`;
  }

  function referencesHtml(node: GraphNode): string {
    if (!node.refs.size) return '';
    const chips: string[] = [];
    for (const ref of node.refs.values()) {
      const ficha = store.get(ref.fichaId);
      const details: string[] = [];
      const roles = [...new Set(ref.targets.map(target => target.papel).filter(Boolean))];
      if (roles.length) details.push(roles.map(capitalizeLabel).join(', '));
      const forms = [...new Set(ref.targets.map(target => target.forma).filter((value): value is string => !!value))];
      if (forms.length) details.push(forms.slice(0, 2).map(value => `“${truncateText(value, 26)}”`).join(', '));
      const preferences = ref.targets.map(target => target.preferencia).filter((value): value is NonNullable<typeof value> => !!value);
      if (preferences.length) {
        const pref = preferences[0];
        const label = pref.tipo === 'gosto' ? 'gosto' : pref.tipo === 'interesse' ? 'interesse' : 'evito';
        details.push(pref.nota ? `${label}: ${truncateText(pref.nota, 32)}` : label);
      }
      const title = details.length ? `${ref.name} · ${details.join(' · ')}` : ref.name;
      if (ficha) chips.push(`<button type="button" class="connections-chip connections-chip-button connections-axis-${ref.axis}" data-conn="open-entry" data-id="${esc(ref.fichaId)}" title="${esc(title)}" aria-label="Abrir ficha ${esc(title)}">${esc(ref.name)}<span>${esc(details.slice(0, 1).join(''))}</span></button>`);
      else chips.push(`<span class="connections-chip connections-axis-${ref.axis}" title="${esc(title)}">${esc(ref.name)}</span>`);
    }
    return `<div class="connections-chips" aria-label="Fichas referenciadas">${chips.join('')}</div>`;
  }

  function notesHtml(entryId: string): string {
    const notes = projection.notesByEntry.get(entryId) ?? [];
    if (!notes.length) return '';
    return `<div class="connections-notes">${notes.slice(0, 6).map(note => `<p class="connections-note"><b>${esc(note.body?.classe ?? 'Nota')}</b> ${esc(truncateText(note.body?.texto ?? '', 220))}</p>`).join('')}</div>`;
  }

  function nodeCardHtml(node: GraphNode, extra = '', actions = true): string {
    const selected = selectedNodeId === node.id;
    const buttons: string[] = [];
    if (actions) {
      if (!selected) buttons.push(`<button type="button" class="connections-small-action" data-conn="select-node" data-node="${esc(node.id)}" aria-label="Selecionar ${esc(node.name)} no mapa">Ver no mapa</button>`);
      if (node.id !== centeredId) buttons.push(`<button type="button" class="connections-small-action" data-conn="center-event" data-event="${esc(node.id)}" aria-label="Centrar conexões em ${esc(node.name)}">Centrar conexões</button>`);
    }
    return `<article class="connections-card${selected ? ' connections-card-selected' : ''}">
      <button type="button" class="connections-card-open" data-conn="open-event" data-id="${esc(node.id)}" aria-label="Abrir evento ${esc(node.name)}">${esc(node.name)}</button>
      <p class="connections-card-excerpt">${esc(node.excerpt || 'Sem texto adicional.')}</p>
      ${typeof node.entry.body?.significado === 'string' && node.entry.body.significado.trim() ? `<p class="connections-card-context"><b>Significado:</b> ${esc(truncateText(node.entry.body.significado, 220))}</p>` : ''}
      ${typeof node.entry.body?.perspectiva === 'string' && node.entry.body.perspectiva.trim() ? `<p class="connections-card-context"><b>Perspectiva:</b> ${esc(PERSPECTIVE_LABELS[node.entry.body.perspectiva.trim()] ?? truncateText(node.entry.body.perspectiva, 140))}</p>` : ''}
      ${extra}
      ${referencesHtml(node)}
      ${notesHtml(node.id)}
      ${buttons.length ? `<div class="connections-card-actions">${buttons.join('')}</div>` : ''}
    </article>`;
  }

  function edgeReasonListHtml(reasons: GraphReason[]): string {
    return `<ul class="connections-reason-list">${reasons.map(reason => `<li>${reason.kind === 'direct' ? `<span class="connections-reason-mark connections-reason-direct"></span>` : axisBadge(reason.axis as Axis)}<span>${esc(reasonSentence(reason))}</span></li>`).join('')}</ul>`;
  }

  function connectionsListHtml(nodeId: string, excludeId?: string): string {
    const summaries = connectionSummaries(graph!, nodeId).filter(summary => summary.otherId !== excludeId);
    if (!summaries.length) return '<p class="connections-muted">Sem outras conexões carregadas.</p>';
    const rows = summaries.slice(0, panelLimit).map(summary => {
      const other = graph!.nodeById.get(summary.otherId);
      if (!other) return '';
      return `<li><button type="button" class="connections-connection-row" data-conn="select-node" data-node="${esc(other.id)}"><span>${esc(other.name)}</span><small>${esc(summaryText(summary))}</small></button></li>`;
    }).join('');
    const more = summaries.length > panelLimit
      ? `<button type="button" class="connections-small-action" data-conn="more-connections" data-node="${esc(nodeId)}" aria-label="Mostrar mais conexões de ${esc(entryName(nodeId))}">Mostrar mais conexões (${summaries.length})</button>`
      : '';
    return `<ul class="connections-connection-list">${rows}</ul>${more}`;
  }

  function groupEvents(branch: CircleGroup): GraphNode[] {
    const ids = new Set<string>();
    const view = branchView(circles!, branch.key);
    for (const point of view.points) ids.add(point.eventId);
    for (const id of branch.memberIds) ids.add(id);
    return [...ids].map(id => graph!.nodeById.get(id)).filter((node): node is GraphNode => !!node).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  function subgroupsHtml(branch: CircleGroup): string {
    if (!branch.children.length) return '';
    return `<div class="connections-subgroups">${branch.children.map(child => `<button type="button" class="connections-subgroup-button" data-conn="enter-group" data-key="${esc(child.key)}"><span>${esc(child.title)}</span><small>${child.memberIds.size} evento(s)</small></button>`).join('')}</div>`;
  }

  function renderPanel() {
    const focusInside = refs.panel.contains(document.activeElement);
    const shouldFocus = panelFocus;
    panelFocus = false;
    const rootEntry = currentRoot();
    if (!centeredId || !rootEntry) {
      refs.panel.innerHTML = '<p class="connections-muted">Escolha um evento para abrir suas conexões.</p>';
      return;
    }
    if (!graph || !highlight) {
      refs.panel.innerHTML = '<p class="connections-muted" role="status">Carregando conexões…</p>';
      return;
    }
    let html = '';
    if (selectedEdgeId && graph.edgeById.has(selectedEdgeId)) {
      const edge = graph.edgeById.get(selectedEdgeId)!;
      const a = graph.nodeById.get(edge.a);
      const b = graph.nodeById.get(edge.b);
      if (a && b) {
        html += `<h2 class="connections-panel-heading" data-panel-focus tabindex="-1">Ligação entre “${esc(a.name)}” e “${esc(b.name)}”</h2>`;
        html += `<section class="connections-card connections-edge-reasons"><b>Por que estão ligados</b>${edgeReasonListHtml(edge.reasons)}</section>`;
        html += `<div class="connections-endpoint-label"><span class="connections-dot connections-dot-select1"></span>Extremidade A · conexões em verde</div>`;
        html += nodeCardHtml(a, '', false);
        html += `<h3 class="connections-subheading">Outras conexões de “${esc(a.name)}”</h3>${connectionsListHtml(a.id, b.id)}`;
        html += `<div class="connections-endpoint-label"><span class="connections-dot connections-dot-select2"></span>Extremidade B · conexões em laranja</div>`;
        html += nodeCardHtml(b, '', false);
        html += `<h3 class="connections-subheading">Outras conexões de “${esc(b.name)}”</h3>${connectionsListHtml(b.id, a.id)}`;
      }
    } else if (selectedNodeId && graph.nodeById.has(selectedNodeId)) {
      const node = graph.nodeById.get(selectedNodeId)!;
      let extra = '';
      if (mode === 'circles' && circles) {
        const view = branchView(circles, branchKey);
        const occurrences = view.points.filter(point => point.eventId === node.id);
        if (occurrences.length) {
          const paths = [...new Set(occurrences.map(point => lineageOf(point.parent).slice(1).map(group => group.title).join(' › ')))];
          extra = `<p class="connections-card-context">${occurrences.length > 1 ? `Aparece em ${occurrences.length} círculos: ` : ''}${esc(paths.slice(0, 3).join(' / '))}</p>`;
        }
      }
      html += `<h2 class="connections-panel-heading" data-panel-focus tabindex="-1">Evento selecionado</h2>`;
      html += nodeCardHtml(node, extra);
      const summaries = connectionSummaries(graph, node.id);
      html += `<h3 class="connections-subheading">Conexões (${summaries.length})</h3>${connectionsListHtml(node.id)}`;
      if (!summaries.length) html += `<p class="connections-muted">${esc(AXIS_EMPTY[axis])}</p>`;
    } else if (mode === 'circles' && circles && branchKey) {
      const branch = branchFor(circles, branchKey);
      const chain = lineageOf(branch);
      const events = groupEvents(branch);
      const ficha = branch.fichaId ? store.get(branch.fichaId) : undefined;
      html += `<section class="connections-card connections-group-card">`;
      html += `<h2 class="connections-panel-heading" data-panel-focus tabindex="-1">${esc(branch.title || 'Círculo')}</h2>`;
      html += `<p class="connections-muted">${esc([branch.subtitle, `${branch.memberIds.size} evento(s)`].filter(Boolean).join(' · '))}</p>`;
      if (chain.length > 2) html += `<div class="connections-path-row">${chain.slice(1).map((group, index) => `${index ? '<span aria-hidden="true">›</span>' : ''}${group.key === branch.key ? `<b>${esc(group.title)}</b>` : `<button type="button" class="connections-small-action" data-conn="enter-group" data-key="${esc(group.key)}">${esc(group.title)}</button>`}`).join('')}</div>`;
      if (ficha) html += `<div class="connections-card-actions"><button type="button" class="connections-small-action" data-conn="open-entry" data-id="${esc(ficha.id)}">Abrir ficha</button></div>`;
      if (branch.children.length) html += `<h3 class="connections-subheading">Dentro deste círculo</h3>${subgroupsHtml(branch)}`;
      html += `</section>`;
      html += `<h3 class="connections-subheading">Eventos neste círculo (${events.length})</h3>`;
      html += events.slice(0, panelLimit).map(node => nodeCardHtml(node)).join('') || `<p class="connections-muted">${esc(AXIS_EMPTY[axis])}</p>`;
      if (events.length > panelLimit) html += `<button type="button" class="icon-button icon-button--labeled" data-conn="panel-more" aria-label="Mostrar mais eventos deste círculo">${icon('arrow-down')}<span class="icon-button__label">Mostrar mais eventos</span></button>`;
    } else {
      const rootName = eventTitle(rootEntry);
      let nodes: GraphNode[];
      if (mode === 'circles' && circles) {
        const view = branchView(circles, branchKey);
        const ids = new Set(view.points.map(point => point.eventId));
        nodes = [...ids].map(id => graph!.nodeById.get(id)).filter((node): node is GraphNode => !!node);
      } else {
        nodes = graph.nodes.slice();
      }
      nodes.sort((a, b) => Number(b.id === centeredId) - Number(a.id === centeredId) || a.name.localeCompare(b.name, 'pt-BR'));
      html += `<h2 class="connections-panel-heading" data-panel-focus tabindex="-1">Conexões de “${esc(rootName)}”</h2>`;
      const stats = [`${graph.nodes.length} evento(s)`, `${graph.edges.length} ligação(ões)`];
      if (circles?.copies) stats.push(`${circles.totalOccurrences} ocorrência(s) nos círculos`);
      if (circles?.outside.length) stats.push(`${circles.outside.length} fora deste eixo`);
      html += `<p class="connections-muted">${esc(stats.join(' · '))}</p>`;
      if (mode === 'circles' && circles) {
        const branch = branchFor(circles, branchKey);
        if (branch.children.length) html += `<h3 class="connections-subheading">Círculos neste ramo</h3>${subgroupsHtml(branch)}`;
      }
      if (graph.edges.length === 0) html += `<p class="connections-muted">${esc(AXIS_EMPTY[axis])}</p>`;
      html += nodes.slice(0, panelLimit).map(node => nodeCardHtml(node)).join('');
      if (nodes.length > panelLimit) html += `<button type="button" class="icon-button icon-button--labeled" data-conn="panel-more" aria-label="Mostrar mais eventos">${icon('arrow-down')}<span class="icon-button__label">Mostrar mais eventos</span></button>`;
    }
    refs.panel.innerHTML = html;
    if (shouldFocus || focusInside) {
      const target = refs.panel.querySelector<HTMLElement>('[data-panel-focus]') ?? refs.panel;
      target.focus({ preventScroll: true });
    }
  }

  function renderA11yList() {
    if (!graph) {
      refs.nodeList.innerHTML = '';
      return;
    }
    const nodes = graph.nodes.slice(0, 120);
    const rows = nodes.map(node => {
      const summaries = connectionSummaries(graph!, node.id);
      const links = summaries.slice(0, 6).map(summary => entryName(summary.otherId)).join(', ');
      return `<article class="connections-list-row"><button type="button" data-conn="select-node" data-node="${esc(node.id)}" class="connections-list-name">${esc(node.name)}</button><small>${links ? `Ligado a: ${esc(links)}${summaries.length > 6 ? ` e mais ${summaries.length - 6}` : ''}` : 'Sem outras conexões carregadas.'}</small><button type="button" class="connections-small-action" data-conn="open-event" data-id="${esc(node.id)}">Abrir evento</button></article>`;
    }).join('');
    const extra = graph.nodes.length > nodes.length ? `<p class="connections-muted">Mostrando ${nodes.length} de ${graph.nodes.length} eventos carregados. Use a busca ou os cartões para os demais.</p>` : '';
    const edgeNodes = graph.edges.slice(0, 80);
    const edgeRows = edgeNodes.map(edge => {
      const a = graph!.nodeById.get(edge.a)?.name ?? 'Evento';
      const b = graph!.nodeById.get(edge.b)?.name ?? 'Evento';
      const reasons = edge.reasons.slice(0, 2).map(reason => reason.kind === 'shared' ? reason.fichaName : reason.label).join(' · ');
      return `<article class="connections-list-row"><button type="button" class="connections-list-name" data-conn="select-edge" data-edge="${esc(edge.id)}" aria-label="Selecionar ligação entre ${esc(a)} e ${esc(b)}">${esc(a)} ↔ ${esc(b)}</button><small>${esc(reasons || (edge.direct ? 'Relação registrada' : 'Ficha em comum'))}</small></article>`;
    }).join('');
    const edgeExtra = graph.edges.length > edgeNodes.length ? `<p class="connections-muted">Mostrando ${edgeNodes.length} de ${graph.edges.length} ligações carregadas.</p>` : '';
    refs.nodeList.innerHTML = rows + extra + `<h3 class="connections-subheading">Ligações (${graph.edges.length})</h3>${edgeRows || '<p class="connections-muted">Nenhuma ligação carregada neste eixo.</p>'}${edgeExtra}`;
  }

  // Graph search -----------------------------------------------------------

  function clearGraphSearch(clearInput: boolean) {
    graphSearchTerm = '';
    serverSearchTerm = '';
    serverSearchCursor = null;
    serverSearchItems = [];
    serverSearchError = '';
    serverSearchLoading = false;
    serverSearchToken += 1;
    if (clearInput) refs.graphSearch.value = '';
    renderGraphSearch();
  }

  function renderGraphSearch() {
    if (view !== 'map' || !graph) {
      refs.graphResults.hidden = true;
      refs.graphResults.innerHTML = '';
      return;
    }
    const term = graphSearchTerm.trim();
    const showServer = !!serverSearchTerm || !!serverSearchLoading || serverSearchItems.length > 0 || !!serverSearchError;
    if (!term && !showServer) {
      refs.graphResults.hidden = true;
      refs.graphResults.innerHTML = '';
      return;
    }
    const parts: string[] = [];
    if (term) {
      const nodes = matchNodes(graph, term).slice(0, 6);
      const groups = circles ? matchGroups(circles, term).slice(0, 6) : [];
      for (const group of groups) {
        parts.push(`<button type="button" class="connections-search-row" data-conn="search-group" data-key="${esc(group.key)}"><span>${esc(group.title)}</span><small>${esc(`${group.memberIds.size} evento(s) · ${lineageOf(group).slice(1).map(item => item.title).join(' › ')}`)}</small></button>`);
      }
      for (const node of nodes) {
        parts.push(`<button type="button" class="connections-search-row" data-conn="select-node" data-node="${esc(node.id)}"><span>${esc(node.name)}</span><small>${esc(node.excerpt || 'Evento')}</small></button>`);
      }
      if (!nodes.length && !groups.length) parts.push('<p class="connections-muted">Nenhum evento ou grupo carregado corresponde à busca.</p>');
      parts.push(`<button type="button" class="connections-small-action" data-conn="server-search" aria-label="Buscar no acervo por ${esc(term)}">Buscar “${esc(truncateText(term, 42))}” no acervo</button>`);
    }
    if (showServer) {
      parts.push('<div class="connections-server-search">');
      if (serverSearchLoading) parts.push('<p class="connections-muted" role="status">Buscando no acervo…</p>');
      if (serverSearchError) parts.push(`<p class="connections-error" role="alert">${esc(serverSearchError)}</p>`);
      if (serverSearchItems.length) {
        parts.push(...serverSearchItems.map(entry => `<button type="button" class="connections-search-row" data-conn="open-map-event" data-id="${esc(entry.id)}"><span>${esc(eventTitle(entry))}</span><small>${esc(truncateText(String(entry.body?.texto ?? '').replace(/\s+/g, ' '), 110))}</small></button>`));
      } else if (!serverSearchLoading && serverSearchTerm && !serverSearchError) parts.push('<p class="connections-muted">Nenhum evento encontrado no acervo.</p>');
      if (serverSearchCursor) parts.push(`<button type="button" class="connections-small-action" data-conn="server-more" ${serverSearchLoading ? 'disabled' : ''}>Mais resultados do acervo</button>`);
      parts.push('</div>');
    }
    refs.graphResults.innerHTML = parts.join('');
    refs.graphResults.hidden = !parts.length;
  }

  async function runServerSearch(reset: boolean) {
    if (!graphSearchTerm.trim() && reset) return;
    const token = ++serverSearchToken;
    if (reset) {
      serverSearchTerm = graphSearchTerm.trim();
      serverSearchCursor = null;
      serverSearchItems = [];
      serverSearchError = '';
    }
    if (!serverSearchTerm) return;
    serverSearchLoading = true;
    renderGraphSearch();
    try {
      const page = await store.listEvents({ text: serverSearchTerm, cursor: serverSearchCursor, limit: 20 });
      if (disposed || token !== serverSearchToken) return;
      serverSearchItems.push(...page.items);
      serverSearchCursor = page.nextCursor;
      serverSearchError = '';
    } catch (failure) {
      if (token === serverSearchToken) serverSearchError = messageOf(failure);
    } finally {
      if (!disposed && token === serverSearchToken) {
        serverSearchLoading = false;
        renderGraphSearch();
      }
    }
  }

  // Canvas -----------------------------------------------------------------

  function colorMode(): 'light' | 'dark' {
    return document.documentElement.dataset.colorMode === 'dark' ? 'dark' : 'light';
  }

  function ensureCanvasSize(): { width: number; height: number; dpr: number } | null {
    const rect = refs.canvas.getBoundingClientRect();
    const width = Math.max(0, Math.round(rect.width || refs.canvas.clientWidth));
    const height = Math.max(0, Math.round(rect.height || refs.canvas.clientHeight));
    if (!width || !height) return null;
    const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (refs.canvas.width !== pixelWidth) refs.canvas.width = pixelWidth;
    if (refs.canvas.height !== pixelHeight) refs.canvas.height = pixelHeight;
    drawWidth = width;
    drawHeight = height;
    return { width, height, dpr };
  }

  function drawNow() {
    drawFrame = null;
    if (disposed || view !== 'map' || !graph || !highlight) return;
    const size = ensureCanvasSize();
    if (!size) return;
    updateCount();
    const getContext = refs.canvas.getContext?.bind(refs.canvas);
    const ctx = typeof getContext === 'function' ? getContext('2d') : null;
    if (!ctx) {
      refs.canvas.setAttribute('aria-label', 'Visualização gráfica indisponível neste aparelho. Use a lista de eventos e ligações.');
      return;
    }
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    const emptyText = graph.edges.length === 0 ? AXIS_EMPTY[axis] : undefined;
    hitIndex = drawScene(ctx, {
      width: size.width,
      height: size.height,
      mode,
      graph,
      circles,
      branchKey,
      networkPositions,
      highlight,
      selectedNodeId,
      selectedEdgeId,
      hover,
      zoom: camera.zoom,
      panX: camera.panX,
      panY: camera.panY,
      palette: paletteFor(colorMode()),
      emptyText,
    });
    if (!refs.canvas.textContent) refs.canvas.textContent = `Eventos: ${graph.nodes.slice(0, 40).map(node => node.name).join(' · ')}`;
  }

  function scheduleDraw() {
    if (disposed || drawFrame !== null) return;
    drawFrame = requestFrame(drawNow);
  }

  function zoomAt(nextZoom: number, anchorX = drawWidth / 2, anchorY = drawHeight / 2) {
    const zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
    const ratio = zoom / camera.zoom;
    camera.panX = anchorX - drawWidth / 2 - (anchorX - drawWidth / 2 - camera.panX) * ratio;
    camera.panY = anchorY - drawHeight / 2 - (anchorY - drawHeight / 2 - camera.panY) * ratio;
    camera.zoom = zoom;
    scheduleDraw();
  }

  function fitCamera() {
    camera = defaultCamera();
    scheduleDraw();
  }

  function panCamera(dx: number, dy: number) {
    camera.panX += dx;
    camera.panY += dy;
    scheduleDraw();
  }

  function canvasPoint(event: PointerEvent | MouseEvent | WheelEvent): { x: number; y: number } {
    const rect = refs.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  type PointerInfo = { x: number; y: number };
  const pointers = new Map<number, PointerInfo>();
  let dragStart: { x: number; y: number; panX: number; panY: number; moved: boolean } | null = null;
  let pinchStart: { distance: number; centerX: number; centerY: number; zoom: number; panX: number; panY: number } | null = null;
  let pinched = false;

  function beginPinch() {
    if (pointers.size < 2) return;
    const [first, second] = [...pointers.values()];
    const centerX = (first.x + second.x) / 2;
    const centerY = (first.y + second.y) / 2;
    pinchStart = {
      distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
      centerX,
      centerY,
      zoom: camera.zoom,
      panX: camera.panX,
      panY: camera.panY,
    };
  }

  refs.canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    refs.canvas.focus({ preventScroll: true });
    try { refs.canvas.setPointerCapture(event.pointerId); } catch { /* ignored */ }
    const point = canvasPoint(event);
    pointers.set(event.pointerId, point);
    pinched = false;
    if (pointers.size === 1) {
      dragStart = { x: point.x, y: point.y, panX: camera.panX, panY: camera.panY, moved: false };
      pinchStart = null;
    } else {
      if (pointers.size === 2) beginPinch();
      if (dragStart) dragStart.moved = true;
      pinched = true;
    }
    hover = null;
    refs.canvas.style.cursor = 'grabbing';
    scheduleDraw();
  }, { signal });

  refs.canvas.addEventListener('pointermove', event => {
    const point = canvasPoint(event);
    if (!pointers.has(event.pointerId)) {
      if (event.pointerType === 'mouse' && hitIndex) {
        const hit = hitTest(hitIndex, point.x, point.y);
        const next: SceneHover = hit?.kind === 'node'
          ? { kind: 'node', id: hit.id, ...(hit.pointIndex !== undefined ? { pointIndex: hit.pointIndex } : {}) }
          : hit?.kind === 'edge'
            ? { kind: 'edge', id: hit.id }
            : hit?.kind === 'group'
              ? { kind: 'group', key: hit.key }
              : null;
        const same = JSON.stringify(next) === JSON.stringify(hover);
        if (!same) {
          hover = next;
          refs.canvas.style.cursor = hit ? 'pointer' : 'grab';
          scheduleDraw();
        }
      }
      return;
    }
    pointers.set(event.pointerId, point);
    if (pointers.size >= 2 && pinchStart) {
      const [first, second] = [...pointers.values()];
      const distance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y));
      const centerX = (first.x + second.x) / 2;
      const centerY = (first.y + second.y) / 2;
      const ratio = distance / pinchStart.distance;
      const zoom = clamp(pinchStart.zoom * ratio, MIN_ZOOM, MAX_ZOOM);
      const applied = zoom / pinchStart.zoom;
      camera.zoom = zoom;
      camera.panX = pinchStart.centerX - drawWidth / 2 - (pinchStart.centerX - drawWidth / 2 - pinchStart.panX) * applied + (centerX - pinchStart.centerX);
      camera.panY = pinchStart.centerY - drawHeight / 2 - (pinchStart.centerY - drawHeight / 2 - pinchStart.panY) * applied + (centerY - pinchStart.centerY);
      pinched = true;
      if (dragStart) dragStart.moved = true;
      scheduleDraw();
      return;
    }
    if (dragStart) {
      const dx = point.x - dragStart.x;
      const dy = point.y - dragStart.y;
      if (!dragStart.moved && Math.hypot(dx, dy) >= 5) dragStart.moved = true;
      if (dragStart.moved) {
        camera.panX = dragStart.panX + dx;
        camera.panY = dragStart.panY + dy;
        scheduleDraw();
      }
    }
  }, { signal });

  function finishPointer(event: PointerEvent, cancelled = false) {
    if (!pointers.has(event.pointerId)) return;
    const point = canvasPoint(event);
    pointers.delete(event.pointerId);
    try { refs.canvas.releasePointerCapture(event.pointerId); } catch { /* ignored */ }
    if (pointers.size === 1) {
      const [remaining] = [...pointers.entries()];
      dragStart = { x: remaining[1].x, y: remaining[1].y, panX: camera.panX, panY: camera.panY, moved: true };
      pinchStart = null;
      return;
    }
    if (pointers.size === 0) {
      const wasMoved = cancelled || pinched || !!dragStart?.moved;
      dragStart = null;
      pinchStart = null;
      refs.canvas.style.cursor = 'grab';
      if (!wasMoved && hitIndex) {
        const hit = hitTest(hitIndex, point.x, point.y);
        if (hit) handleGraphHit(hit);
        else if (selectedNodeId || selectedEdgeId) clearSelection();
        else if (history.length) trailBack();
      }
    }
  }

  refs.canvas.addEventListener('pointerup', event => finishPointer(event, false), { signal });
  refs.canvas.addEventListener('pointercancel', event => finishPointer(event, true), { signal });
  refs.canvas.addEventListener('pointerleave', () => {
    if (!pointers.size && hover) {
      hover = null;
      refs.canvas.style.cursor = 'grab';
      scheduleDraw();
    }
  }, { signal });
  refs.canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const point = canvasPoint(event);
    const factor = Math.exp(-event.deltaY * (event.deltaMode ? 0.026 : 0.0016));
    zoomAt(camera.zoom * factor, point.x, point.y);
  }, { passive: false, signal });
  refs.canvas.addEventListener('keydown', event => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [36, 0],
      ArrowRight: [-36, 0],
      ArrowUp: [0, 36],
      ArrowDown: [0, -36],
    };
    if (steps[event.key]) {
      event.preventDefault();
      const [dx, dy] = steps[event.key];
      panCamera(dx, dy);
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomAt(camera.zoom * 1.35);
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      zoomAt(camera.zoom / 1.35);
      return;
    }
    if (event.key === '0') {
      event.preventDefault();
      fitCamera();
      return;
    }
    if (event.key === 'Escape') {
      if (selectedNodeId || selectedEdgeId) {
        event.preventDefault();
        clearSelection();
      }
    }
  }, { signal });

  function handleGraphHit(hit: SceneHit) {
    if (!hit) return;
    if (hit.kind === 'node') selectNode(hit.id);
    else if (hit.kind === 'edge') selectEdge(hit.id);
    else if (hit.kind === 'group') enterGroup(hit.key);
  }

  // Events -----------------------------------------------------------------

  refs.eventSearch.addEventListener('input', () => {
    pickerQuery = refs.eventSearch.value.trim();
    refs.clearEventSearch.hidden = !pickerQuery;
    pickerToken += 1;
    schedulePickerSearch();
  }, { signal });
  refs.eventSearch.addEventListener('keydown', event => {
    if (event.key === 'Escape' && refs.eventSearch.value) {
      event.preventDefault();
      clearPickerSearch();
    }
  }, { signal });
  refs.graphSearch.addEventListener('input', () => {
    graphSearchTerm = refs.graphSearch.value;
    if (serverSearchTerm !== graphSearchTerm.trim()) {
      serverSearchTerm = '';
      serverSearchCursor = null;
      serverSearchItems = [];
      serverSearchError = '';
      serverSearchLoading = false;
      serverSearchToken += 1;
    }
    renderGraphSearch();
  }, { signal });
  refs.graphSearch.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      clearGraphSearch(true);
      return;
    }
    if (event.key === 'Enter') {
      const first = refs.graphResults.querySelector<HTMLButtonElement>('button');
      if (first) {
        event.preventDefault();
        first.click();
      }
    }
  }, { signal });
  refs.selfInput.addEventListener('change', () => {
    includeSelf = refs.selfInput.checked;
    selectedNodeId = null;
    selectedEdgeId = null;
    history = [];
    pendingFichaEvents.clear();
    rebuild();
  }, { signal });
  refs.structuredForm.addEventListener('submit', event => {
    event.preventDefault();
    const query = structuredQueryFromForm();
    if (!Object.keys(query).length) {
      structuredError = 'Informe ao menos um filtro para a busca estruturada.';
      renderStructured();
      return;
    }
    structuredQuery = query;
    structuredError = '';
    void runStructured(true);
  }, { signal });

  section.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-conn]') : null;
    if (!target || !section.contains(target)) return;
    const action = target.dataset.conn;
    if (!action) return;
    if (action !== 'back') panelFocus = false;
    else options.onBack();

    if (action === 'back') return;
    if (action === 'clear-event-search') {
      clearPickerSearch();
      return;
    }
    if (action === 'pick-event') {
      const entry = store.get(target.dataset.id ?? '');
      if (entry?.kind === 'evento') void openMap(entry);
      return;
    }
    if (action === 'open-event' || action === 'open-entry') {
      const id = target.dataset.id ?? target.dataset.entry ?? '';
      const entry = store.get(id);
      if (entry) options.open(entry);
      return;
    }
    if (action === 'picker-more') {
      void loadPickerPage(false);
      return;
    }
    if (action === 'structured-more') {
      void runStructured(false);
      return;
    }
    if (action === 'structured-ficha') {
      const id = target.dataset.id ?? '';
      const fichaField = refs.structuredForm.elements.namedItem('ficha');
      if (fichaField instanceof HTMLInputElement) fichaField.value = id;
      structuredQuery = { ficha: id };
      structuredError = '';
      void runStructured(true);
      return;
    }
    if (action === 'axis') {
      const next = target.dataset.axis as Axis | undefined;
      if (next && AXES.some(tab => tab.key === next)) setAxis(next);
      return;
    }
    if (action === 'mode') {
      const next = target.dataset.mode;
      if (next === 'circles' || next === 'network') setMode(next);
      return;
    }
    if (action === 'scope') {
      const next = target.dataset.scope;
      if (next === 'local' || next === 'wide') setScope(next);
      return;
    }
    if (action === 'change-event') {
      showPicker();
      return;
    }
    if (action === 'trail-back') {
      trailBack();
      return;
    }
    if (action === 'trail-home') {
      trailHome();
      return;
    }
    if (action === 'zoom-in') {
      zoomAt(camera.zoom * 1.4);
      return;
    }
    if (action === 'zoom-out') {
      zoomAt(camera.zoom / 1.4);
      return;
    }
    if (action === 'fit') {
      fitCamera();
      return;
    }
    if (action === 'load-more') {
      if (loadingCount > 0) return;
      const generation = mapGeneration;
      beginLoading();
      (async () => {
        try {
          if (scope === 'wide') await loadWidePage();
          else await expandRoot(false);
          if (!disposed && generation === mapGeneration) rebuild();
        } catch (failure) {
          if (!disposed && generation === mapGeneration) showError(failure);
        } finally {
          endLoading();
        }
      })();
      return;
    }
    if (action === 'select-node') {
      panelFocus = target.closest('[data-conn="panel"]') !== null;
      const id = target.dataset.node ?? target.dataset.id ?? '';
      selectNode(id);
      return;
    }
    if (action === 'select-edge') {
      panelFocus = target.closest('[data-conn="panel"]') !== null;
      const edgeId = target.dataset.edge ?? '';
      selectEdge(edgeId);
      return;
    }
    if (action === 'center-event') {
      const id = target.dataset.event ?? '';
      if (id) void focusEvent(id);
      return;
    }
    if (action === 'enter-group') {
      panelFocus = target.closest('[data-conn="panel"]') !== null;
      const key = target.dataset.key ?? '';
      enterGroup(key);
      return;
    }
    if (action === 'more-connections') {
      panelLimit += 12;
      renderPanel();
      return;
    }
    if (action === 'panel-more') {
      panelLimit += 12;
      renderPanel();
      return;
    }
    if (action === 'search-group') {
      const key = target.dataset.key ?? '';
      if (!circles) return;
      mode = 'circles';
      modesByAxis[axis] = 'circles';
      enterGroup(key);
      return;
    }
    if (action === 'server-search') {
      void runServerSearch(true);
      return;
    }
    if (action === 'server-more') {
      void runServerSearch(false);
      return;
    }
    if (action === 'open-map-event') {
      const entry = store.get(target.dataset.id ?? '');
      if (entry?.kind === 'evento') void openMap(entry);
    }
  }, { signal });

  section.addEventListener('keydown', event => {
    const target = event.target instanceof Element ? event.target : null;
    const tab = target?.closest<HTMLButtonElement>('[data-conn="axis"]');
    if (!tab) return;
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const tabs = [...section.querySelectorAll<HTMLButtonElement>('[data-conn="axis"]')];
    const current = tabs.indexOf(tab);
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    const next = tabs[nextIndex];
    next.focus({ preventScroll: true });
    const nextAxis = next.dataset.axis as Axis;
    setAxis(nextAxis);
  }, { signal });

  // Observers and lifecycle ------------------------------------------------

  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { revealActiveTab(); scheduleDraw(); }) : null;
  resizeObserver?.observe(refs.canvas);
  const onResize = () => { revealActiveTab(); scheduleDraw(); };
  window.addEventListener('resize', onResize, { signal });
  const themeObserver = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => scheduleDraw()) : null;
  themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-mode'] });

  renderHeader();
  renderPicker();
  renderStructured();
  renderLoadMore();
  renderPanel();
  renderA11yList();
  void loadPickerPage(true);

  return () => {
    if (disposed) return;
    disposed = true;
    mapGeneration += 1;
    pickerToken += 1;
    structuredToken += 1;
    serverSearchToken += 1;
    if (drawFrame !== null) {
      cancelFrame(drawFrame);
      drawFrame = null;
    }
    if (pickerTimer !== null) {
      window.clearTimeout(pickerTimer);
      pickerTimer = null;
    }
    resizeObserver?.disconnect();
    themeObserver?.disconnect();
    controller.abort();
    section.remove();
    if (lookupEntries === lookup) lookupEntries = null;
  };
}
