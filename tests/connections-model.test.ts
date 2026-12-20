import test from 'node:test';
import assert from 'node:assert/strict';
import type { Entry } from '../src/entries.ts';
import {
  buildCircles,
  buildGraph,
  branchPath,
  branchView,
  connectionSummaries,
  eventTitle,
  eventReferences,
  fichaTitle,
  highlightGraph,
  layoutNetwork,
  lineageOf,
  matchGroups,
  matchNodes,
  neighborsOf,
  projectEntries,
} from '../src/web/connections-model.ts';

const entry = (id: string, kind: Entry['kind'], body: any, revision = 1): Entry => ({ id, kind, revision, body });

function syntheticEntries() {
  return [
    entry('e-a', 'evento', { titulo: 'Evento A', texto: 'Primeiro encontro no ateliê.\nSegunda linha.' }),
    entry('e-b', 'evento', { titulo: '', texto: 'Evento B menciona a mesma pessoa.\n' }),
    entry('e-c', 'evento', { titulo: 'Evento C', texto: 'Evento C ocorre depois.' }),
    entry('e-d', 'evento', { titulo: 'Evento D', texto: 'Evento isolado.' }),
    entry('f-person', 'ficha', { eixo: 'quem', classe: 'pessoa', nome: 'Pessoa X', tipo: false, nomes: ['X'] }),
    entry('f-place', 'ficha', { eixo: 'onde', classe: 'lugar', nome: 'Praça', tipo: false }),
    entry('f-time', 'ficha', { eixo: 'quando', classe: 'periodo', nome: 'Manhã', tipo: false }),
    entry('f-work', 'ficha', { eixo: 'oque', classe: 'obra', nome: 'Livro Y', tipo: false }),
    entry('f-self', 'ficha', { eixo: 'quem', classe: 'pessoa', nome: 'Eu', tipo: false, eu: true }),
    entry('m-a-person', 'marca', { evento: 'e-a', recorte: { de: 0, ate: 8, trecho: 'Evento A' }, modo: 'conjunto', alvos: [{ id: 'f-person', alvoId: 't-a', papel: 'participou', forma: 'Pessoa A' }] }),
    entry('m-b-person', 'marca', { evento: 'e-b', recorte: null, modo: 'conjunto', alvos: [{ id: 'f-person', alvoId: 't-b', papel: 'mencionada', forma: 'pessoa' }] }),
    entry('m-a-place', 'marca', { evento: 'e-a', recorte: null, modo: 'conjunto', alvos: [{ id: 'f-place', alvoId: 't-p', papel: 'lugar' }] }),
    entry('m-c-place', 'marca', { evento: 'e-c', recorte: null, modo: 'conjunto', alvos: [{ id: 'f-place', alvoId: 't-p2', papel: 'lugar' }] }),
    entry('m-a-self', 'marca', { evento: 'e-a', recorte: null, modo: 'conjunto', alvos: [{ id: 'f-self', alvoId: 't-s', papel: 'participou' }] }),
    entry('m-c-self', 'marca', { evento: 'e-c', recorte: null, modo: 'conjunto', alvos: [{ id: 'f-self', alvoId: 't-s2', papel: 'participou' }] }),
    entry('m-a-time', 'marca', { evento: 'e-a', recorte: null, modo: 'conjunto', alvos: [{ id: 'f-time', alvoId: 't-t', papel: 'época' }] }),
    entry('l-a-c', 'ligacao', { de: 'e-a', para: 'e-c', rel: 'antes', qualificador: 'na mesma semana' }),
    entry('n-a', 'nota', { em: 'e-a', texto: 'Uma observação.', classe: 'significado' }),
  ];
}

test('projeção indexa revisões, notas e marcações e formata títulos', () => {
  const entries = syntheticEntries();
  entries.push(entry('e-a', 'evento', { titulo: 'Evento A revisado', texto: 'Novo texto.' }, 2));
  const p = projectEntries(entries);
  assert.equal(p.events.size, 4);
  assert.equal(p.events.get('e-a')!.revision, 2);
  assert.equal(eventTitle(p.events.get('e-a')), 'Evento A revisado');
  assert.equal(eventTitle(p.events.get('e-b')), 'Evento B menciona a mesma pessoa.');
  assert.equal(fichaTitle(p.fichas.get('f-person')), 'Pessoa X');
  assert.equal(p.selfId, 'f-self');
  assert.equal(p.marksByEvent.get('e-a')!.length, 4);
  assert.equal(p.marksByFicha.get('f-person')!.length, 2);
  assert.equal(p.linksByEntry.get('e-c')!.length, 1);
  assert.equal(p.notesByEntry.get('e-a')!.length, 1);
});

test('obra referenciada por um alvo também conecta o evento à ficha da obra', () => {
  const p = projectEntries([
    entry('e', 'evento', { titulo: 'Evento', texto: 'Texto' }),
    entry('person', 'ficha', { eixo: 'quem', classe: 'personagem', nome: 'Personagem', tipo: false }),
    entry('work', 'ficha', { eixo: 'oque', classe: 'obra', nome: 'Obra', tipo: false }),
    entry('mark', 'marca', { evento: 'e', recorte: null, modo: 'conjunto', alvos: [{ id: 'person', alvoId: 'target', papel: 'personagem', obra: 'work' }] }),
  ]);
  const refs = eventReferences(p, 'e', { includeSelf: true });
  assert.ok(refs.has('person'));
  assert.ok(refs.has('work'));
  assert.deepEqual(refs.get('work')!.roles, ['obra']);
  assert.equal(refs.get('work')!.axis, 'other');
});

test('dúvida entre alternativas e ligação hipotética não viram conexão confirmada', () => {
  const p = projectEntries([
    entry('e1', 'evento', { titulo: 'Um', texto: 'Primeiro.' }),
    entry('e2', 'evento', { titulo: 'Dois', texto: 'Segundo.' }),
    entry('f1', 'ficha', { eixo: 'quem', classe: 'pessoa', nome: 'Pessoa 1', tipo: false }),
    entry('f2', 'ficha', { eixo: 'quem', classe: 'pessoa', nome: 'Pessoa 2', tipo: false }),
    entry('m1', 'marca', { evento: 'e1', recorte: null, modo: 'conjunto', alvos: [{ id: 'f1', alvoId: 'a1', papel: 'participou' }] }),
    entry('m2', 'marca', { evento: 'e2', recorte: null, modo: 'duvida', alvos: [{ id: 'f1', alvoId: 'a2', papel: 'participou' }] }),
    entry('link-hyp', 'ligacao', { de: 'e1', para: 'e2', rel: 'antes', estado: 'hipotese' }),
  ]);
  const graph = buildGraph(p, 'e1', { axis: 'all', scope: 'local', includeSelf: true });
  assert.deepEqual(graph.nodes.map(node => node.id), ['e1']);
  assert.equal(graph.edges.length, 0);
  const refs = eventReferences(p, 'e2', { includeSelf: true });
  assert.equal(refs.size, 0);
});

test('grafo separa eixos, relações diretas e escopo local/amplo', () => {
  const p = projectEntries([
    ...syntheticEntries(),
    entry('l-evoca', 'ligacao', { de: 'f-work', para: 'e-c', rel: 'evoca', escopo: 'e-a' }),
  ]);
  const all = buildGraph(p, 'e-a', { axis: 'all', scope: 'local', includeSelf: true });
  assert.deepEqual(new Set(all.nodes.map(n => n.id)), new Set(['e-a', 'e-b', 'e-c']));
  assert.ok(all.edges.some(e => e.a === 'e-a' && e.b === 'e-b'));
  assert.ok(all.edges.some(e => e.a === 'e-a' && e.b === 'e-c' && e.direct));
  const evoke = all.edges.find(e => e.a === 'e-a' && e.b === 'e-c')!;
  assert.ok(evoke.reasons.some(r => r.kind === 'direct' && r.rel === 'evoca' && r.subFichaName === 'Livro Y'));
  assert.ok(evoke.reasons.some(r => r.kind === 'direct' && r.rel === 'antes' && r.qualifier === 'na mesma semana'));

  const who = buildGraph(p, 'e-a', { axis: 'who', scope: 'local', includeSelf: true });
  assert.deepEqual(new Set(who.nodes.map(n => n.id)), new Set(['e-a', 'e-b', 'e-c']));
  const whoEdge = who.edges.find(e => e.a === 'e-a' && e.b === 'e-b' && !e.direct)!;
  assert.ok(whoEdge);
  assert.ok(who.edges.some(e => e.a === 'e-a' && e.b === 'e-c' && (e.reasons[0] as any).fichaId === 'f-self'));
  const shared = whoEdge.reasons[0];
  assert.equal(shared.kind, 'shared');
  assert.equal((shared as any).fichaName, 'Pessoa X');
  assert.deepEqual((shared as any).rolesFrom, ['participou']);
  assert.deepEqual((shared as any).rolesTo, ['mencionada']);

  const where = buildGraph(p, 'e-a', { axis: 'where', scope: 'local', includeSelf: true });
  assert.ok(where.edges.some(e => e.a === 'e-a' && e.b === 'e-c' && !e.direct));

  const when = buildGraph(p, 'e-a', { axis: 'when', scope: 'local', includeSelf: true });
  assert.ok(when.edges.some(e => e.b === 'e-c' && e.direct));

  const withoutSelf = buildGraph(p, 'e-a', { axis: 'who', scope: 'local', includeSelf: false });
  assert.deepEqual(new Set(withoutSelf.nodes.map(n => n.id)), new Set(['e-a', 'e-b']));
  assert.ok(!withoutSelf.edges.some(e => e.b === 'e-c'));

  const wide = buildGraph(p, 'e-a', { axis: 'all', scope: 'wide', includeSelf: true });
  assert.ok(wide.nodes.some(n => n.id === 'e-d'));
});

test('grupos grandes reduzem linhas sem perder todas as conexões', () => {
  const entries: Entry[] = [entry('root', 'evento', { titulo: 'Raiz', texto: 'Raiz.' }), entry('f-g', 'ficha', { eixo: 'quem', classe: 'pessoa', nome: 'Grupo', tipo: false })];
  for (let i = 0; i < 42; i += 1) {
    const id = `event-${String(i).padStart(2, '0')}`;
    entries.push(entry(id, 'evento', { titulo: `Cena ${i}`, texto: `Texto ${i}` }));
    entries.push(entry(`mark-${i}`, 'marca', { evento: id, recorte: null, modo: 'conjunto', alvos: [{ id: 'f-g', alvoId: `target-${i}`, papel: 'participou' }] }));
  }
  entries.push(entry('mark-root', 'marca', { evento: 'root', recorte: null, modo: 'conjunto', alvos: [{ id: 'f-g', alvoId: 'target-root', papel: 'participou' }] }));
  const graph = buildGraph(projectEntries(entries), 'root', { axis: 'who', scope: 'local', includeSelf: true });
  assert.equal(graph.reduced, true);
  assert.equal(graph.nodes.length, 43);
  assert.ok(graph.edges.length <= 42);
  const target = 'event-41';
  assert.equal(neighborsOf(graph, target).size, 42);
  assert.equal(connectionSummaries(graph, target).length, 42);
  const summary = connectionSummaries(graph, target).find(item => item.otherId === 'event-40');
  assert.ok(summary);
  assert.equal(summary!.omitted, true);
  const highlight = highlightGraph(graph, target, null);
  assert.ok(highlight.edges.some(edge => edge.virtual && edge.a === target));
  assert.equal(highlight.nodeRank.get('root'), 1);
});

test('realce de aresta reúne todas as conexões dos dois extremos', () => {
  const entries: Entry[] = [];
  for (const id of ['a', 'b', 'c', 'd', 'e']) entries.push(entry(id, 'evento', { titulo: `Evento ${id.toUpperCase()}`, texto: `Texto ${id}` }));
  const fichas = ['ab', 'ac', 'bd', 'cd', 'ae', 'be'];
  for (const key of fichas) entries.push(entry(`f-${key}`, 'ficha', { eixo: 'quem', classe: 'pessoa', nome: `Ficha ${key}`, tipo: false }));
  const pairs: Array<[string, string, string]> = [
    ['a', 'b', 'ab'], ['a', 'c', 'ac'], ['b', 'd', 'bd'], ['c', 'd', 'cd'], ['a', 'e', 'ae'], ['b', 'e', 'be'],
  ];
  for (const [left, right, key] of pairs) {
    for (const eventId of [left, right]) {
      entries.push(entry(`m-${eventId}-${key}`, 'marca', { evento: eventId, recorte: null, modo: 'conjunto', alvos: [{ id: `f-${key}`, alvoId: `t-${eventId}-${key}`, papel: 'participou' }] }));
    }
  }
  const graph = buildGraph(projectEntries(entries), 'a', { axis: 'who', scope: 'local', includeSelf: true });
  const ab = graph.edges.find(edge => edge.a === 'a' && edge.b === 'b')!;
  assert.ok(ab);
  const highlight = highlightGraph(graph, null, ab.id);
  assert.equal(highlight.nodeRank.get('a'), 1);
  assert.equal(highlight.nodeRank.get('b'), 2);
  assert.equal(highlight.nodeRank.get('c'), 1);
  assert.equal(highlight.nodeRank.get('d'), 2);
  assert.equal(highlight.nodeRank.get('e'), 3);
  const rankOf = (a: string, b: string) => highlight.edges.find(edge => (edge.a === a && edge.b === b) || (edge.a === b && edge.b === a))?.rank;
  assert.equal(rankOf('a', 'b'), 4);
  assert.equal(rankOf('a', 'c'), 1);
  assert.equal(rankOf('b', 'd'), 2);
  assert.equal(rankOf('c', 'd'), 5);
  assert.equal(rankOf('a', 'e'), 1);
  assert.equal(rankOf('b', 'e'), 2);
});

test('círculos agrupam por ficha, hierarquia e preservam cópias por evento', () => {
  const entries: Entry[] = [
    entry('e1', 'evento', { titulo: 'Cena 1', texto: 'Cena um' }),
    entry('e2', 'evento', { titulo: 'Cena 2', texto: 'Cena dois' }),
    entry('e3', 'evento', { titulo: 'Cena 3', texto: 'Cena três' }),
    entry('e4', 'evento', { titulo: 'Cena 4', texto: 'Cena quatro' }),
    entry('sala', 'ficha', { eixo: 'onde', classe: 'lugar', nome: 'Sala', tipo: false }),
    entry('biblioteca', 'ficha', { eixo: 'onde', classe: 'lugar', nome: 'Biblioteca', tipo: false }),
    entry('lugar', 'ligacao', { de: 'sala', para: 'biblioteca', rel: 'dentro' }),
    entry('m1', 'marca', { evento: 'e1', recorte: null, modo: 'conjunto', alvos: [{ id: 'sala', alvoId: 'a1', papel: 'lugar' }] }),
    entry('m2s', 'marca', { evento: 'e2', recorte: null, modo: 'conjunto', alvos: [{ id: 'sala', alvoId: 'a2s', papel: 'lugar' }] }),
    entry('m2b', 'marca', { evento: 'e2', recorte: null, modo: 'conjunto', alvos: [{ id: 'biblioteca', alvoId: 'a2b', papel: 'lugar' }] }),
    entry('m3', 'marca', { evento: 'e3', recorte: null, modo: 'conjunto', alvos: [{ id: 'biblioteca', alvoId: 'a3', papel: 'lugar' }] }),
  ];
  const p = projectEntries(entries);
  const graph = buildGraph(p, 'e1', { axis: 'where', scope: 'wide', includeSelf: true });
  const circles = buildCircles(graph, p);
  const building = circles.groups.find(group => group.fichaId === 'biblioteca')!;
  const room = circles.groups.find(group => group.fichaId === 'sala')!;
  assert.ok(building);
  assert.ok(room);
  assert.equal(room.parent, building);
  assert.equal(building.parent, circles.root);
  assert.deepEqual(lineageOf(room), [circles.root, building, room]);
  assert.deepEqual(branchPath(circles, room.key).map(item => item.title), ['Biblioteca', 'Sala']);
  assert.deepEqual(room.memberIds, new Set(['e1', 'e2']));
  assert.deepEqual(building.memberIds, new Set(['e1', 'e2', 'e3']));
  assert.equal(circles.uniqueCount, 3);
  assert.equal(circles.totalOccurrences, 4);
  assert.equal(circles.copies, true);
  assert.deepEqual(circles.outside.map(node => node.id), ['e4']);
  for (const group of circles.groups) {
    assert.ok(Number.isFinite(group.x) && Number.isFinite(group.y) && Number.isFinite(group.r));
    assert.ok(group.r > 0);
  }
  assert.ok(Math.hypot(room.x - building.x, room.y - building.y) + room.r <= building.r + 1e-6);
  const view = branchView(circles, room.key);
  assert.deepEqual(new Set(view.points.map(point => point.eventId)), new Set(['e1', 'e2']));
});

test('círculos de todas as conexões agrupam eventos partes', () => {
  const entries: Entry[] = [
    entry('chapter', 'evento', { titulo: 'Capítulo', texto: 'Capítulo.' }),
    entry('scene', 'evento', { titulo: 'Cena', texto: 'Cena interna.' }),
    entry('part', 'ligacao', { de: 'scene', para: 'chapter', rel: 'parte' }),
  ];
  const p = projectEntries(entries);
  const graph = buildGraph(p, 'chapter', { axis: 'all', scope: 'wide', includeSelf: true });
  const circles = buildCircles(graph, p);
  const chapter = circles.groups.find(group => group.eventId === 'chapter');
  assert.ok(chapter);
  assert.ok(chapter!.memberIds.has('scene'));
  assert.ok(circles.points.some(point => point.eventId === 'scene' && point.parent === chapter));
});

test('layout de rede é determinístico, finito e normalizado', () => {
  const entries: Entry[] = [];
  for (let i = 0; i < 24; i += 1) {
    entries.push(entry(`n${i}`, 'evento', { titulo: `Nó ${i}`, texto: `Texto ${i}` }));
    entries.push(entry(`f${i}`, 'ficha', { eixo: 'oque', classe: 'conceito', nome: `Conceito ${i}`, tipo: false }));
    if (i > 0) entries.push(entry(`m${i}`, 'marca', { evento: `n${i}`, recorte: null, modo: 'conjunto', alvos: [{ id: `f${i}`, alvoId: `a${i}`, papel: 'assunto' }, { id: `f${i - 1}`, alvoId: `b${i}`, papel: 'assunto' }] }));
  }
  entries.push(entry('m0', 'marca', { evento: 'n0', recorte: null, modo: 'conjunto', alvos: [{ id: 'f0', alvoId: 'a0', papel: 'assunto' }] }));
  const graph = buildGraph(projectEntries(entries), 'n0', { axis: 'other', scope: 'wide', includeSelf: true });
  const first = layoutNetwork(graph);
  const second = layoutNetwork(graph);
  assert.equal(first.iterations, second.iterations);
  assert.deepEqual(first.positions.get(graph.rootId), { x: 0, y: 0 });
  assert.deepEqual([...first.positions.entries()], [...second.positions.entries()]);
  for (const position of first.positions.values()) {
    assert.ok(Number.isFinite(position.x) && Number.isFinite(position.y));
    assert.ok(Math.abs(position.x) <= 1.000001 && Math.abs(position.y) <= 1.000001);
  }
});

test('busca normaliza acentos e encontra eventos e grupos', () => {
  const entries: Entry[] = [
    entry('e', 'evento', { titulo: 'São Paulo', texto: 'Cidade grande' }),
    entry('f', 'ficha', { eixo: 'onde', classe: 'lugar', nome: 'Museu da Língua', tipo: false }),
    entry('m', 'marca', { evento: 'e', recorte: null, modo: 'conjunto', alvos: [{ id: 'f', alvoId: 'alvo', papel: 'lugar' }] }),
  ];
  const p = projectEntries(entries);
  const graph = buildGraph(p, 'e', { axis: 'where', scope: 'local', includeSelf: true });
  const circles = buildCircles(graph, p);
  assert.deepEqual(matchNodes(graph, 'sao paulo').map(node => node.id), ['e']);
  assert.deepEqual(matchNodes(graph, 'lingua').map(node => node.id), ['e']);
  assert.deepEqual(matchGroups(circles, 'lingua').map(group => group.title), ['Museu da Língua']);
});
