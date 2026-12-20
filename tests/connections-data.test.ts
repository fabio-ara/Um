import test from 'node:test';
import assert from 'node:assert/strict';
import type { Entry } from '../src/entries.ts';
import { ConnectionsStore } from '../src/web/connections-data.ts';

const evt = (id: string, revision = 1): Entry => ({ id, kind: 'evento', revision, body: { titulo: `Evento ${id}`, texto: 'Texto.' } });

test('lista de eventos e busca usam páginas explícitas e preservam cursor', async () => {
  const calls: Array<{ task: string; args: any }> = [];
  const api = async (task: string, args: any) => {
    calls.push({ task, args });
    if (task === 'repertoire_list') return { items: [evt('a')], nextCursor: 'cursor-2' };
    if (task === 'repertoire_search') return { items: [evt('b')], nextCursor: null };
    throw new Error(task);
  };
  const store = new ConnectionsStore({ profileId: 'profile-1', api });
  const first = await store.listEvents({ text: '  busca  ', limit: 12 });
  assert.equal(first.nextCursor, 'cursor-2');
  assert.deepEqual(first.items.map(item => item.id), ['a']);
  assert.equal(calls[0].task, 'repertoire_list');
  assert.deepEqual(calls[0].args, { profileId: 'profile-1', kind: 'evento', text: 'busca', limit: 12 });
  const second = await store.listEvents({ cursor: 'cursor-2', limit: 12 });
  assert.equal(second.nextCursor, 'cursor-2');
  assert.equal(calls[1].args.cursor, 'cursor-2');
  const search = await store.search({ nome: '  ', ficha: 'f-1', incertas: true, contidos: false }, { limit: 5 });
  assert.equal(search.nextCursor, null);
  assert.deepEqual(calls[2].args, { profileId: 'profile-1', query: { ficha: 'f-1', incertas: true, contidos: false }, limit: 5 });
});

test('relacionados filtram por tipo e fazem cache da revisão mais alta', async () => {
  const calls: string[] = [];
  const ficha: Entry = { id: 'f1', kind: 'ficha', revision: 1, body: { eixo: 'quem', classe: 'pessoa', nome: 'Pessoa', tipo: false } };
  const mark: Entry = { id: 'm1', kind: 'marca', revision: 1, body: { evento: 'e1', recorte: null, modo: 'conjunto', alvos: [{ id: 'f1', alvoId: 'a1', papel: 'participou' }] } };
  const api = async (task: string, args: any) => {
    calls.push(task);
    if (task === 'repertoire_list' && args.relatedId === 'f1') return { items: [mark, ficha], nextCursor: null };
    if (task === 'repertoire_get') return evt(args.id, 2);
    throw new Error(task);
  };
  const store = new ConnectionsStore({ profileId: 'p', api });
  const page = await store.related('f1', { kind: 'marca', limit: 20 });
  assert.deepEqual(page.items.map(item => item.id), ['m1']);
  assert.equal(store.get('f1')?.revision, 1);
  store.ingest([evt('e1', 5)]);
  store.ingest([evt('e1', 3)]);
  assert.equal(store.get('e1')?.revision, 5);
  assert.equal(await store.ensure('e1'), store.get('e1'));
  assert.equal(calls.filter(task => task === 'repertoire_get').length, 0);
});

test('ensureMany elimina pedidos duplicados e respeita o limite de concorrência', async () => {
  let active = 0;
  let peak = 0;
  const requested: string[] = [];
  const api = async (task: string, args: any) => {
    assert.equal(task, 'repertoire_get');
    requested.push(args.id);
    active += 1;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 5));
    active -= 1;
    return evt(args.id, 1);
  };
  const store = new ConnectionsStore({ profileId: 'p', api, maxConcurrent: 2 });
  store.ingest([evt('cached')]);
  const results = await store.ensureMany(['a', 'b', 'a', 'c', 'd', 'cached', 'e']);
  assert.deepEqual(new Set(results.map(item => item.id)), new Set(['a', 'b', 'c', 'd', 'e']));
  assert.deepEqual(new Set(requested), new Set(['a', 'b', 'c', 'd', 'e']));
  assert.ok(peak <= 2);
});

test('falha parcial em ensureMany é relatada sem impedir os demais', async () => {
  const failed: string[] = [];
  const api = async (_task: string, args: any) => {
    if (args.id === 'bad') throw new Error('falhou');
    return evt(args.id);
  };
  const store = new ConnectionsStore({ profileId: 'p', api, maxConcurrent: 3 });
  const items = await store.ensureMany(['ok', 'bad', 'other'], (id, error) => {
    failed.push(id);
    assert.match((error as Error).message, /falhou/);
  });
  assert.deepEqual(new Set(items.map(item => item.id)), new Set(['ok', 'other']));
  assert.deepEqual(failed, ['bad']);
});
