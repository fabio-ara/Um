import type { Entry, Kind } from '../entries.ts';

export type ConnectionsApi = (task: string, args: Record<string, unknown>) => Promise<any>;

export type EntryPage = {
  items: Entry[];
  nextCursor: string | null;
};

export type StructuredQuery = {
  ficha?: string;
  obra?: string;
  papel?: string;
  nome?: string;
  pontoDeVista?: string;
  perspectiva?: string;
  texto?: string;
  incertas?: boolean;
  descendentes?: boolean;
  contidos?: boolean;
  herdar?: boolean;
  rel?: string;
  estado?: string;
  eixo?: 'quem' | 'onde' | 'quando' | 'oque';
};

export type StoreOptions = {
  profileId: string;
  api: ConnectionsApi;
  maxConcurrent?: number;
};

function cursorOf(value: unknown): string | null {
  return typeof value === 'string' && value.length ? value : null;
}

function cleanQuery(query: StructuredQuery): StructuredQuery {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) clean[key] = trimmed;
    } else if (typeof value === 'boolean') {
      clean[key] = value;
    }
  }
  return clean as StructuredQuery;
}

/** Cache and paginated reads for the connection views.
 * Nothing here fetches a full profile: callers retain each nextCursor and
 * request more only while a person explores a tab, a neighbor, or the list. */
export class ConnectionsStore {
  readonly entries = new Map<string, Entry>();
  private readonly pending = new Map<string, Promise<Entry>>();
  private readonly maxConcurrent: number;

  constructor(readonly options: StoreOptions) {
    this.maxConcurrent = Math.max(1, Math.min(8, options.maxConcurrent ?? 6));
  }

  get profileId(): string {
    return this.options.profileId;
  }

  ingest(items: readonly Entry[]): Entry[] {
    const accepted: Entry[] = [];
    for (const item of items) {
      if (!item || typeof item.id !== 'string' || typeof item.kind !== 'string') continue;
      const prior = this.entries.get(item.id);
      if (!prior || item.revision > prior.revision) {
        this.entries.set(item.id, item);
        accepted.push(item);
      } else if (item.revision === prior.revision && JSON.stringify(item.body) === JSON.stringify(prior.body)) {
        // Repeated page from a stable cursor does not invalidate the view.
      } else if (item.revision === prior.revision) {
        this.entries.set(item.id, item);
        accepted.push(item);
      }
    }
    return accepted;
  }

  get(id: string): Entry | undefined {
    return this.entries.get(id);
  }

  values(): Entry[] {
    return [...this.entries.values()];
  }

  events(): Entry[] {
    return this.values().filter(entry => entry.kind === 'evento');
  }

  selfId(): string | null {
    for (const entry of this.entries.values()) {
      if (entry.kind === 'ficha' && entry.body?.eu === true) return entry.id;
    }
    return null;
  }

  async ensure(id: string, revision?: number): Promise<Entry> {
    if (!id) throw new Error('Evento ou ficha sem identificador.');
    const cached = this.entries.get(id);
    if (cached && (revision === undefined || cached.revision === revision)) return cached;
    if (cached && revision !== undefined && cached.revision > revision) return cached;
    const key = `${id}:${revision ?? '*'}`;
    const existing = this.pending.get(key);
    if (existing) return existing;
    const request = (async () => {
      const result = await this.options.api('repertoire_get', {
        profileId: this.profileId,
        id,
        ...(revision !== undefined ? { revision } : {}),
      });
      if (!result || typeof result.id !== 'string' || typeof result.revision !== 'number') {
        throw new Error('O serviço não devolveu o registro solicitado.');
      }
      this.ingest([result]);
      return this.entries.get(result.id) ?? result;
    })();
    this.pending.set(key, request);
    try {
      return await request;
    } finally {
      this.pending.delete(key);
    }
  }

  async ensureMany(ids: Iterable<string>, onError?: (id: string, error: unknown) => void): Promise<Entry[]> {
    const queue = [...new Set(ids)].filter(id => typeof id === 'string' && id && !this.entries.has(id));
    if (!queue.length) return [];
    const output: Entry[] = [];
    let next = 0;
    const workers = Array.from({ length: Math.min(this.maxConcurrent, queue.length) }, async () => {
      while (next < queue.length) {
        const id = queue[next++];
        try {
          const entry = await this.ensure(id);
          if (entry) output.push(entry);
        } catch (error) {
          onError?.(id, error);
        }
      }
    });
    await Promise.all(workers);
    return output;
  }

  async listEvents(options: { text?: string; cursor?: string | null; limit?: number } = {}): Promise<EntryPage> {
    const result = await this.options.api('repertoire_list', {
      profileId: this.profileId,
      kind: 'evento',
      ...(options.text?.trim() ? { text: options.text.trim() } : {}),
      ...(options.cursor ? { cursor: options.cursor } : {}),
      limit: options.limit ?? 24,
    });
    const items = Array.isArray(result?.items) ? result.items as Entry[] : [];
    this.ingest(items);
    return {
      items: items.filter(entry => entry.kind === 'evento'),
      nextCursor: cursorOf(result?.nextCursor),
    };
  }

  async related(
    relatedId: string,
    options: { kind?: Kind; cursor?: string | null; limit?: number } = {},
  ): Promise<EntryPage> {
    const result = await this.options.api('repertoire_list', {
      profileId: this.profileId,
      relatedId,
      ...(options.kind ? { kind: options.kind } : {}),
      ...(options.cursor ? { cursor: options.cursor } : {}),
      limit: options.limit ?? 80,
    });
    const items = Array.isArray(result?.items) ? result.items as Entry[] : [];
    this.ingest(items);
    return {
      items: options.kind ? items.filter(entry => entry.kind === options.kind) : items,
      nextCursor: cursorOf(result?.nextCursor),
    };
  }

  async search(
    query: StructuredQuery,
    options: { cursor?: string | null; limit?: number } = {},
  ): Promise<EntryPage> {
    const result = await this.options.api('repertoire_search', {
      profileId: this.profileId,
      query: cleanQuery(query),
      ...(options.cursor ? { cursor: options.cursor } : {}),
      limit: options.limit ?? 20,
    });
    const items = Array.isArray(result?.items) ? result.items as Entry[] : [];
    this.ingest(items);
    return { items, nextCursor: cursorOf(result?.nextCursor) };
  }

  clear(): void {
    this.entries.clear();
    this.pending.clear();
  }
}
