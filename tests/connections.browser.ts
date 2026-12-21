import {proofRoot} from './output.ts';
import {test, expect, type Page} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import {execute} from '../src/service.ts';
import type {Identity} from '../src/contracts.ts';
import type {Change} from '../src/entries.ts';
import {localContext} from './local-context.ts';

// Chromium empacotado do Playwright, com contexto e perfil temporários descartáveis.
test.use({channel: 'chromium'});

const outputDir = proofRoot+'/mapa';

type Seed = {
  profileId: string;
  rootId: string;
  changes: number;
  eventTitles: string[];
};

async function seedMap(identity: Identity): Promise<Seed> {
  const profileId = (await execute('profile_create', {
    operationId: uuid(),
    fields: {name: 'Perfil sintético do mapa'},
    self: true,
  }, identity) as any).result.profileId;
  const dataEpochs = await execute('data_epoch_get', {}, identity);
  const call = (name: string, args: Record<string, unknown> = {}) => execute(name as any, {profileId, dataEpochs, ...args}, identity) as Promise<any>;
  const id = (): string => uuid();
  const ids = {
    eu: id(), ana: id(), bia: id(), caio: id(), grupo: id(), personagem: id(),
    sala: id(), edificio: id(), jardim: id(), inverno: id(), ano: id(),
    caderno: id(), romance: id(), tema: id(),
    root: id(), cha: id(), leitura: id(),
    extras: Array.from({length: 9}, () => id()),
    groupEvents: Array.from({length: 10}, () => id()),
  };
  const changes: Change[] = [];
  const create = (id: string, kind: Change['kind'], body: any) => changes.push({id, kind, body, expectedRevision: 0});
  const axisByFicha = new Map<string, 'quem' | 'onde' | 'quando' | 'oque'>();
  const ficha = (id: string, nome: string, eixo: 'quem' | 'onde' | 'quando' | 'oque', classe: string, extra: Record<string, unknown> = {}) => {
    axisByFicha.set(id, eixo);
    create(id, 'ficha', {nome, eixo, classe, tipo: false, ...extra});
  };

  ficha(ids.eu, 'Eu', 'quem', 'pessoa', {eu: true});
  ficha(ids.ana, 'Ana Ribeiro', 'quem', 'pessoa', {nomes: ['Ana', 'Ana R.']});
  ficha(ids.bia, 'Bia Campos', 'quem', 'pessoa', {nomes: ['Bia']});
  ficha(ids.caio, 'Caio Nunes', 'quem', 'pessoa');
  ficha(ids.grupo, 'Grupo do bairro', 'quem', 'grupo', {tipo: true, nomes: ['Grupo']});
  ficha(ids.personagem, 'Narradora do caderno', 'quem', 'personagem');
  ficha(ids.sala, 'Sala de leitura', 'onde', 'lugar');
  ficha(ids.edificio, 'Edifício Central', 'onde', 'lugar');
  ficha(ids.jardim, 'Jardim público', 'onde', 'lugar');
  ficha(ids.inverno, 'Inverno de 2025', 'quando', 'periodo', {inicio: '2025-06-01', fim: '2025-09-01'});
  ficha(ids.ano, 'Ano de 2025', 'quando', 'periodo', {ano: 2025});
  ficha(ids.caderno, 'Caderno de campo', 'oque', 'obra');
  ficha(ids.romance, 'Romance do clube', 'oque', 'obra');
  ficha(ids.tema, 'Amizade', 'oque', 'conceito', {tipo: true});

  create(uuid(), 'ligacao', {de: ids.sala, para: ids.edificio, rel: 'dentro'});
  create(uuid(), 'ligacao', {de: ids.inverno, para: ids.ano, rel: 'dentro'});
  create(uuid(), 'ligacao', {de: ids.root, para: ids.cha, rel: 'antes', qualificador: 'na mesma semana'});
  create(uuid(), 'ligacao', {de: ids.cha, para: ids.leitura, rel: 'antes'});
  create(uuid(), 'ligacao', {de: ids.cha, para: ids.root, rel: 'parte'});

  const roleFor = (fichaId: string): string => {
    if ([ids.ana, ids.bia, ids.eu].includes(fichaId)) return 'participou';
    if (fichaId === ids.caio) return 'mencionado';
    if (fichaId === ids.grupo) return 'grupo';
    if (fichaId === ids.personagem) return 'personagem';
    if ([ids.sala, ids.edificio, ids.jardim].includes(fichaId)) return 'lugar';
    if ([ids.inverno, ids.ano].includes(fichaId)) return 'epoca';
    if ([ids.caderno, ids.romance].includes(fichaId)) return 'obra';
    return 'assunto';
  };
  const target = (id: string, extra: Record<string, unknown> = {}) => ({id, alvoId: uuid(), papel: roleFor(id), ...extra});
  const mark = (evento: string, alvos: Array<Record<string, unknown>>) => {
    const byAxis = new Map<string, Array<Record<string, unknown>>>();
    for (const alvo of alvos) {
      const axis = axisByFicha.get(String(alvo.id))!;
      const group = byAxis.get(axis) ?? [];
      group.push(alvo);
      byAxis.set(axis, group);
    }
    for (const group of byAxis.values()) create(uuid(), 'marca', {evento, recorte: null, modo: 'conjunto', alvos: group});
  };
  const event = (id: string, titulo: string, texto: string, extra: Record<string, unknown> = {}) =>
    create(id, 'evento', {titulo, texto, ...extra});

  event(ids.root, 'Oficina de leitura — cena raiz', 'Na sala de leitura, Ana e Bia abriram o caderno durante o inverno.', {
    significado: 'O encontro reuniu o grupo em volta do caderno.',
    perspectiva: 'lembranca',
  });
  event(ids.cha, 'Chá no Edifício Central', 'Depois da oficina, o grupo tomou chá no Edifício Central.', {perspectiva: 'relato'});
  event(ids.leitura, 'Leitura do caderno', 'A narradora leu em voz alta um trecho do caderno no inverno.', {perspectiva: 'lembranca'});
  const extraTitles: string[] = [];
  const extraPlan: Array<[string, Array<string>]> = [
    ['Caio visitou o jardim', [ids.caio, ids.jardim]],
    ['Ana comentou a amizade', [ids.ana, ids.tema]],
    ['Bia escolheu o romance', [ids.bia, ids.romance]],
    ['Caio lembrou o ano', [ids.caio, ids.ano]],
    ['Eu voltei ao jardim', [ids.eu, ids.jardim]],
    ['Ana consultou o caderno', [ids.ana, ids.caderno]],
    ['Bia falou de amizade', [ids.bia, ids.tema]],
    ['Caio abriu o romance', [ids.caio, ids.romance]],
    ['Narradora no inverno', [ids.personagem, ids.inverno]],
  ];
  for (let index = 0; index < ids.extras.length; index += 1) {
    const [title, refs] = extraPlan[index];
    extraTitles.push(title);
    event(ids.extras[index], title, `${title}. Cena sintética extra ${index + 1}.`, {perspectiva: 'interpretacao'});
    mark(ids.extras[index], refs.map(id => target(id, id === ids.personagem ? {obra: ids.caderno, pontoDeVista: 'Narradora'} : {})));
  }
  const groupTitles: string[] = [];
  for (let index = 0; index < ids.groupEvents.length; index += 1) {
    const title = `Encontro do grupo ${index + 1}`;
    groupTitles.push(title);
    event(ids.groupEvents[index], title, `O grupo do bairro se reuniu no encontro ${index + 1}.`);
    const refs = index % 3 === 0
      ? [ids.grupo, ids.ana, ids.inverno]
      : index % 3 === 1
        ? [ids.grupo, ids.bia, ids.ano]
        : [ids.grupo, ids.caio, ids.tema];
    mark(ids.groupEvents[index], refs.map(id => target(id)));
  }

  mark(ids.root, [
    target(ids.ana, {forma: 'Ana', preferencia: {tipo: 'gosto', nota: 'Gosto do encontro'}}),
    target(ids.bia, {forma: 'Bia'}),
    target(ids.sala, {forma: 'Sala de leitura'}),
    target(ids.caderno, {forma: 'Caderno de campo'}),
    target(ids.inverno, {forma: 'Inverno de 2025'}),
    target(ids.eu, {forma: 'Eu'}),
  ]);
  mark(ids.cha, [
    target(ids.ana, {forma: 'Ana', papel: 'mencionada'}),
    target(ids.edificio, {forma: 'Edifício Central'}),
    target(ids.ano, {forma: 'Ano de 2025'}),
    target(ids.caderno, {forma: 'Caderno de campo'}),
  ]);
  mark(ids.leitura, [
    target(ids.bia, {forma: 'Bia'}),
    target(ids.personagem, {obra: ids.caderno, pontoDeVista: 'Narradora'}),
    target(ids.sala),
    target(ids.inverno),
    target(ids.ano),
    target(ids.tema),
  ]);
  create(uuid(), 'nota', {em: ids.root, texto: 'Nota sintética do encontro.', classe: 'significado'});
  create(uuid(), 'nota', {em: ids.caderno, texto: 'Caderno usado como referência do grupo.', classe: 'descricao'});

  const preview = await call('repertoire_preview', {changes});
  assert.equal(preview.status, 'ok');
  const applied = await call('repertoire_apply', {operationId: uuid(), changes, seal: preview.seal});
  assert.equal(applied.status, 'confirmed');
  assert.equal(applied.result.ids.length, changes.length);
  return {profileId, rootId: ids.root, changes: changes.length, eventTitles: ['Oficina de leitura — cena raiz', 'Chá no Edifício Central', 'Leitura do caderno', ...extraTitles, ...groupTitles]};
}

async function login(page: Page, credentials: {email: string; password: string}) {
  await page.goto('/');
  await page.getByLabel('E-mail', {exact: true}).fill(credentials.email);
  await page.getByLabel('Senha', {exact: true}).fill(credentials.password);
  await page.getByRole('button', {name: 'Entrar', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Meu repertório', exact: true})).toBeVisible({timeout: 20000});
}

async function openConnections(page: Page) {
  await page.getByRole('button', {name: 'Meu repertório', exact: true}).click();
  await expect(page.locator('.records-root')).toBeVisible({timeout: 20000});
  await page.getByRole('button', {name: 'Meus registros', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Meus registros', exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Conexões', exact: true}).click();
  await expect(page.locator('.connections-view')).toBeVisible({timeout: 20000});
}

async function waitMapIdle(page: Page) {
  await expect(page.locator('[data-conn="map-status"]')).toBeHidden({timeout: 30000});
  await expect(page.locator('[data-conn="panel"]')).not.toContainText('Carregando conexões…', {timeout: 30000});
}

async function openTab(page: Page, label: string) {
  const tab = page.getByRole('tab', {name: label, exact: true});
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await waitMapIdle(page);
}

async function canvasColors(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-conn="canvas"]')!;
    const context = canvas.getContext('2d')!;
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const targets = [
      {name: 'verde', r: 0, g: 103, b: 84},
      {name: 'laranja', r: 180, g: 92, b: 20},
      {name: 'roxo', r: 117, g: 82, b: 162},
    ].map(item => ({...item, count: 0}));
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] < 170) continue;
      for (const target of targets) {
        if (Math.abs(data[index] - target.r) <= 18 && Math.abs(data[index + 1] - target.g) <= 18 && Math.abs(data[index + 2] - target.b) <= 18) target.count += 1;
      }
    }
    return Object.fromEntries(targets.map(item => [item.name, item.count]));
  });
}

async function narrowMetrics(page: Page, width: number) {
  return page.evaluate((expectedWidth: number) => {
    const view = document.querySelector<HTMLElement>('.connections-view')!;
    const shell = document.querySelector<HTMLElement>('.shell')!;
    const canvas = view.querySelector<HTMLCanvasElement>('[data-conn="canvas"]')!;
    const brand = document.querySelector<HTMLElement>('.brand')!;
    const brandBefore = getComputedStyle(brand, '::before');
    const tabs = [...view.querySelectorAll<HTMLButtonElement>('[data-conn="axis"]')].map(tab => {
      const rect = tab.getBoundingClientRect();
      const icon = tab.querySelector('svg');
      return {
        label: tab.textContent?.trim() || '',
        width: rect.width,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        iconWidth: icon ? icon.getBoundingClientRect().width : 0,
        selected: tab.getAttribute('aria-selected'),
      };
    });
    const smallControls = [...view.querySelectorAll<HTMLButtonElement>('button')]
      .filter(button => {
        const style = getComputedStyle(button);
        const rect = button.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44);
      })
      .map(button => ({label: button.getAttribute('aria-label') || button.textContent?.trim() || '', width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height}));
    return {
      width: innerWidth,
      expectedWidth,
      documentOverflow: document.documentElement.scrollWidth > innerWidth,
      shellOverflow: shell.scrollWidth > shell.clientWidth + 1,
      viewWidth: view.getBoundingClientRect().width,
      canvas: {left: canvas.getBoundingClientRect().left, right: canvas.getBoundingClientRect().right, width: canvas.getBoundingClientRect().width, height: canvas.getBoundingClientRect().height},
      brand: {text: brand.textContent?.trim() || '', beforeContent: brandBefore.content, beforeWidth: brandBefore.width, backgroundImage: brandBefore.backgroundImage.slice(0, 42)},
      tabs,
      smallControls,
    };
  }, width);
}

async function dynamicMetrics(page: Page) {
  return page.evaluate(() => {
    const view = document.querySelector<HTMLElement>('.connections-view')!;
    const shell = document.querySelector<HTMLElement>('.shell')!;
    const strip = view.querySelector<HTMLElement>('.connections-tabs')!;
    const activeTab = strip.querySelector<HTMLElement>('[aria-selected="true"]')!;
    const canvas = view.querySelector<HTMLElement>('.connections-canvas')!;
    const help = view.querySelector<HTMLElement>('.connections-help-body')!;
    const list = view.querySelector<HTMLDetailsElement>('.connections-list')!;
    const results = view.querySelector<HTMLElement>('[data-conn="graph-results"]')!;
    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return {left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height};
    };
    const stripBox = box(strip);
    const activeBox = box(activeTab);
    const canvasBox = box(canvas);
    const smallControls = [...view.querySelectorAll<HTMLButtonElement>('button')]
      .filter(button => {
        const style = getComputedStyle(button);
        const rect = button.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44);
      })
      .map(button => ({label: button.getAttribute('aria-label') || button.textContent?.trim() || '', width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height}));
    return {
      width: innerWidth,
      height: innerHeight,
      rootFontSize: getComputedStyle(document.documentElement).fontSize,
      documentOverflow: document.documentElement.scrollWidth > innerWidth,
      shellOverflow: shell.scrollWidth > shell.clientWidth + 1,
      viewOverflow: view.scrollWidth > view.clientWidth + 1,
      canvas: canvasBox,
      tabs: {
        count: strip.querySelectorAll('[data-conn="axis"]').length,
        scrollable: strip.scrollWidth > strip.clientWidth + 1,
        strip: stripBox,
        active: activeBox,
        activeInView: activeBox.left >= stripBox.left - 1 && activeBox.right <= stripBox.right + 1,
      },
      overlays: {
        helpOpen: !help.hidden,
        helpVisible: !help.hidden && box(help).height > 0,
        resultsOpen: !results.hidden,
        resultsHeight: results.getBoundingClientRect().height,
        listOpen: list.open,
        listHeight: list.getBoundingClientRect().height,
      },
      smallControls,
    };
  });
}

async function aligned(page: Page) {
  const layout=await page.evaluate(()=>{
    const shell=document.querySelector<HTMLElement>('.shell')!;
    const items=['.topbar','.primary-tabs','#main','.connections-view'].map(selector=>{
      const element=document.querySelector<HTMLElement>(selector)!;
      const rect=element.getBoundingClientRect();
      return {left:rect.x,width:rect.width,overflow:element.scrollWidth-element.clientWidth};
    });
    return {items,available:shell.clientWidth-2*parseFloat(getComputedStyle(shell).paddingLeft)};
  });
  for(const item of layout.items){
    expect(Math.abs(item.width-Math.min(layout.available,960))).toBeLessThan(1);
    expect(Math.abs(item.left-layout.items[0].left)).toBeLessThan(1);
    expect(item.overflow).toBeLessThanOrEqual(1);
  }
}

test('Conexões sem registros abre o editor e mantém o alinhamento da navegação',async({page})=>{
  const ctx=await localContext({closePool:false});
  try{
    const account=await ctx.accountSession();
    await execute('profile_create',{operationId:uuid(),fields:{name:'Pessoa sem eventos'},self:true},account.identity);
    await mkdir(outputDir,{recursive:true});
    await login(page,account.credentials);
    await openConnections(page);
    const create=page.getByRole('button',{name:'Novo evento',exact:true});
    await expect(create).toBeVisible();
    await expect(page.locator('.connections-view')).not.toContainText(/Escolha um evento|Nenhum evento ainda|Busca estruturada|Como ler|UUID|MCP/);
    for(const width of [320,390,768,1440,1920]){
      await page.setViewportSize({width,height:840});
      await aligned(page);
      if(width===390||width===1440)await page.screenshot({path:`${outputDir}/vazio-${width}.png`});
    }
    await create.click();
    await expect(page.locator('.records-root[data-screen="write"]')).toBeVisible();
  }finally{await ctx.close();}
});

test('mapa real de conexões: rede, zoom, abas, círculos, realce e telas estreitas', async ({page}) => {
  test.setTimeout(240000);
  const ctx = await localContext({closePool: false});
  const metrics: Record<string, any> = {screens: {}};
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') pageErrors.push(`console: ${message.text()}`);
  });
  try {
    await mkdir(outputDir, {recursive: true});
    const account = await ctx.accountSession();
    const seed = await seedMap(account.identity);
    metrics.seed = {events: seed.eventTitles.length, changes: seed.changes, root: seed.eventTitles[0]};
    await page.setViewportSize({width: 1280, height: 900});
    await login(page, account.credentials);
    await openConnections(page);

    // Picker paginado, busca direta e abertura do mapa real.
    const pickEvent = page.locator('[data-conn="picker-results"] [data-conn="pick-event"]');
    await expect(pickEvent).toHaveCount(20, {timeout: 20000});
    await aligned(page);
    await page.getByRole('button',{name:'Filtros',exact:true}).click();
    const filters=page.getByRole('dialog');
    await expect(filters.getByRole('combobox',{name:'Ficha',exact:true})).toBeVisible();
    await expect(filters).not.toContainText(/MCP|UUID|estruturada/);
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:812});
      expect(await filters.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({path:`${outputDir}/filtros-${width}.png`});
    }
    await filters.getByRole('combobox',{name:'Ficha',exact:true}).click();
    await page.getByRole('option',{name:'Ana Ribeiro',exact:true}).click();
    await filters.getByRole('button',{name:'Aplicar filtros'}).click();
    await expect(pickEvent.filter({hasText:'Oficina de leitura'})).toHaveCount(1);
    await page.getByRole('button',{name:'Filtros (1)',exact:true}).click();
    await filters.getByRole('button',{name:'Limpar filtros'}).click();
    await expect(pickEvent).toHaveCount(20);
    const more = page.getByRole('button', {name: 'Carregar mais eventos', exact: true});
    await expect(more).toBeVisible();
    await more.click();
    await expect(pickEvent).toHaveCount(seed.eventTitles.length, {timeout: 20000});
    await page.screenshot({path: `${outputDir}/01-picker-1280.png`});
    const eventSearch = page.getByLabel('Buscar eventos por título ou trecho', {exact: true});
    await eventSearch.fill('Oficina de leitura');
    await expect(pickEvent).toHaveCount(1, {timeout: 15000});
    await expect(pickEvent.first()).toContainText('Oficina de leitura — cena raiz');
    await page.getByRole('button', {name: 'Limpar busca de eventos', exact: true}).click();
    await expect(pickEvent).toHaveCount(20, {timeout: 15000});
    await eventSearch.fill('Oficina de leitura');
    await expect(pickEvent).toHaveCount(1, {timeout: 15000});
    await pickEvent.first().click();
    await expect(page.locator('[data-conn="map"]')).toBeVisible();
    await waitMapIdle(page);
    await aligned(page);
    await expect(page.locator('[data-conn="panel"]')).toContainText('Conexões de “Oficina de leitura — cena raiz”');

    // Cinco abas com ícone e rótulo, em ordem estável.
    const tabLabels = await page.locator('[data-conn="axis"]').allTextContents();
    expect(tabLabels.map(value => value.trim())).toEqual(['Todas', 'Quem', 'Onde', 'Quando', 'O quê']);
    for (const tab of await page.locator('[data-conn="axis"]').all()) {
      await expect(tab.locator('svg')).toBeVisible();
      expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator('[data-conn="mode"][data-mode="network"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-conn="scope"][data-scope="local"]')).toHaveAttribute('aria-pressed', 'true');
    const countBefore = (await page.locator('[data-conn="count"]').textContent()) || '';
    expect(Number(countBefore.match(/\d+/)?.[0] || 0)).toBeGreaterThanOrEqual(4);
    const canvas = page.locator('[data-conn="canvas"]');
    const canvasBox = await canvas.boundingBox();
    expect(canvasBox!.width).toBeGreaterThan(500);
    expect(canvasBox!.height).toBeGreaterThan(250);
    await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
    await page.screenshot({path: `${outputDir}/02-rede-1280.png`});

    // Zoom por botão, roda, teclado e enquadramento; arraste do ponteiro.
    const zoomText = page.locator('[data-conn="zoom"]');
    await expect(zoomText).toHaveText('100%');
    await page.getByRole('button', {name: 'Aumentar zoom', exact: true}).click();
    await expect(zoomText).toHaveText('140%');
    await canvas.hover({position: {x: canvasBox!.width / 2, y: canvasBox!.height / 2}});
    await page.mouse.wheel(0, -320);
    await expect.poll(async () => parseInt((await zoomText.textContent()) || '0', 10)).toBeGreaterThan(140);
    await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
    await page.screenshot({path: `${outputDir}/03-rede-zoom-1280.png`});
    await canvas.focus();
    await page.keyboard.press('0');
    await expect(zoomText).toHaveText('100%');
    await page.keyboard.press('=');
    await expect(zoomText).toHaveText('135%');
    await page.keyboard.press('0');
    await expect(zoomText).toHaveText('100%');
    await page.mouse.move(canvasBox!.x + canvasBox!.width / 2, canvasBox!.y + canvasBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(canvasBox!.x + canvasBox!.width / 2 + 46, canvasBox!.y + canvasBox!.height / 2 + 24, {steps: 4});
    await page.mouse.up();
    await expect(zoomText).toHaveText('100%');
    await page.getByRole('button', {name: 'Enquadrar mapa', exact: true}).click();
    await expect(zoomText).toHaveText('100%');

    // Realce de todas as conexões dos extremos de uma ligação real.
    const listDetails = page.locator('details.connections-list');
    await listDetails.locator(':scope > summary').click();
    const edgeButton = page.locator('[data-conn="node-list"] [data-conn="select-edge"]').filter({hasText: 'Oficina de leitura — cena raiz'}).first();
    await expect(edgeButton).toBeVisible();
    await edgeButton.click();
    await expect(page.locator('[data-conn="panel"]')).toContainText('Ligação entre');
    await expect(page.locator('[data-conn="panel"]')).toContainText('Extremidade A');
    await expect(page.locator('[data-conn="panel"]')).toContainText('Extremidade B');
    await expect(page.locator('[data-conn="panel"]')).toContainText('Outras conexões de');
    const highlightPixels = await canvasColors(page);
    metrics.highlightPixels = highlightPixels;
    expect(highlightPixels.verde, 'deve haver pixels verdes das conexões da extremidade A').toBeGreaterThan(4);
    expect(highlightPixels.laranja, 'deve haver pixels laranja das conexões da extremidade B').toBeGreaterThan(4);
    expect(highlightPixels.roxo, 'deve haver pixels roxos da ligação selecionada').toBeGreaterThan(4);
    if (await listDetails.evaluate(element => (element as HTMLDetailsElement).open)) await listDetails.locator(':scope > summary').click();
    await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
    await page.screenshot({path: `${outputDir}/04-realce-1280.png`});
    await page.getByRole('button', {name: 'Início do mapa', exact: true}).click();
    await waitMapIdle(page);

    // Abas e modos em ordem, com círculos hierárquicos e cópias por evento.
    await openTab(page, 'Quem');
    await expect(page.locator('[data-conn="mode"][data-mode="network"]')).toHaveAttribute('aria-pressed', 'true');
    await openTab(page, 'Quando');
    await expect(page.locator('[data-conn="mode"][data-mode="circles"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
    await page.screenshot({path: `${outputDir}/05b-circulos-1280.png`});
    const whenGroup = page.locator('[data-conn="panel"] [data-conn="enter-group"]').filter({hasText: 'Ano de 2025'}).first();
    await expect(whenGroup).toBeVisible();
    await whenGroup.click();
    await expect(page.locator('[data-conn="trail"]')).toContainText('Ano de 2025');
    const winterGroup = page.locator('[data-conn="panel"] [data-conn="enter-group"]').filter({hasText: 'Inverno de 2025'}).first();
    await expect(winterGroup).toBeVisible();
    await page.screenshot({path: `${outputDir}/05-circulos-ramo-1280.png`});
    await winterGroup.click();
    await expect(page.locator('[data-conn="trail"]')).toContainText('Inverno de 2025');
    await expect(page.locator('[data-conn="panel"]')).toContainText('Eventos neste círculo');
    await expect(page.locator('[data-conn="count"]')).toContainText('ocorrências');
    await page.screenshot({path: `${outputDir}/06-circulos-inverno-1280.png`});
    await page.getByRole('button', {name: 'Voltar no mapa', exact: true}).click();
    await expect(page.locator('[data-conn="trail"]')).toContainText('Ano de 2025');
    await page.getByRole('button', {name: 'Início do mapa', exact: true}).click();
    await waitMapIdle(page);

    await openTab(page, 'Onde');
    await expect(page.locator('[data-conn="mode"][data-mode="circles"]')).toHaveAttribute('aria-pressed', 'true');
    const placeGroup = page.locator('[data-conn="panel"] [data-conn="enter-group"]').filter({hasText: 'Edifício Central'}).first();
    await expect(placeGroup).toBeVisible();
    await placeGroup.click();
    const roomGroup = page.locator('[data-conn="panel"] [data-conn="enter-group"]').filter({hasText: 'Sala de leitura'}).first();
    await expect(roomGroup).toBeVisible();
    await roomGroup.click();
    await expect(page.locator('[data-conn="trail"]')).toContainText('Sala de leitura');
    await expect(page.locator('[data-conn="panel"]')).toContainText('Eventos neste círculo');
    await page.getByRole('button', {name: 'Início do mapa', exact: true}).click();
    await waitMapIdle(page);
    await openTab(page, 'O quê');
    await expect(page.locator('[data-conn="mode"][data-mode="network"]')).toHaveAttribute('aria-pressed', 'true');
    await openTab(page, 'Todas');
    await expect(page.locator('[data-conn="mode"][data-mode="network"]')).toHaveAttribute('aria-pressed', 'true');

    // Rede inteira sob demanda e retorno aos vizinhos.
    await page.getByRole('button', {name: 'Rede inteira', exact: true}).click();
    await waitMapIdle(page);
    await expect(page.locator('[data-conn="count"]')).toContainText(`${seed.eventTitles.length} eventos`, {timeout: 20000});
    await expect(page.locator('[data-conn="loadmore"]')).toBeHidden();
    await page.getByRole('button', {name: 'Vizinhos', exact: true}).click();
    await waitMapIdle(page);

    // Busca no grafo e inclusão opcional de “Eu”.
    const graphSearch = page.getByLabel('Buscar no mapa', {exact: true});
    await graphSearch.fill('Inverno');
    await expect(page.locator('[data-conn="graph-results"]')).toBeVisible();
    await expect(page.locator('[data-conn="graph-results"] [data-conn="server-search"]')).toBeVisible();
    await graphSearch.press('Escape');
    await expect(page.locator('[data-conn="graph-results"]')).toBeHidden();
    const selfToggle = page.locator('[data-conn="self-wrap"]');
    await expect(selfToggle).toBeVisible();
    await page.locator('[data-conn="self"]').uncheck();
    await waitMapIdle(page);
    await page.locator('[data-conn="self"]').check();
    await waitMapIdle(page);

    // Telas estreitas: sem rolagem horizontal, ícones e rótulos presentes, alvos de 44 px.
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({width, height: 900});
      await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
      if (width === 320) {
        await openTab(page, 'Todas');
        await page.getByRole('button', {name: 'Enquadrar mapa', exact: true}).click();
      } else if (width === 360) {
        await openTab(page, 'Quando');
      } else {
        await openTab(page, 'Quando');
      }
      await waitMapIdle(page);
      const result = await narrowMetrics(page, width);
      metrics.screens[`narrow-${width}`] = result;
      expect(result.documentOverflow, `${width}px sem overflow no documento`).toBe(false);
      expect(result.shellOverflow, `${width}px sem overflow no shell`).toBe(false);
      expect(result.canvas.left, `${width}px canvas à esquerda`).toBeGreaterThanOrEqual(0);
      expect(result.canvas.right, `${width}px canvas à direita`).toBeLessThanOrEqual(width);
      expect(result.canvas.width, `${width}px largura útil do canvas`).toBeGreaterThan(250);
      expect(result.canvas.height, `${width}px altura do canvas`).toBeGreaterThanOrEqual(240);
      expect(result.tabs.map((tab: any) => tab.label)).toEqual(['Todas', 'Quem', 'Onde', 'Quando', 'O quê']);
      for (const tab of result.tabs) {
        expect(tab.iconWidth, `${width}px ícone de ${tab.label}`).toBeGreaterThan(0);
        expect(tab.height, `${width}px altura da aba ${tab.label}`).toBeGreaterThanOrEqual(44);
        expect(tab.left, `${width}px aba ${tab.label} dentro da tela`).toBeGreaterThanOrEqual(0);
        expect(tab.right, `${width}px aba ${tab.label} dentro da tela`).toBeLessThanOrEqual(width + 1);
      }
      expect(result.smallControls, `${width}px controles menores que 44 px`).toEqual([]);
      expect(result.brand.text).toBe('Um');
      expect(result.brand.beforeContent).not.toBe('none');
      expect(result.brand.backgroundImage).toContain('data:image/svg+xml');
      await page.locator('.connections-canvas-wrap').scrollIntoViewIfNeeded();
      await page.screenshot({path: `${outputDir}/07-${width}-${width === 320 ? 'rede' : 'circulos'}.png`});
    }
    await page.setViewportSize({width: 390, height: 900});
    await page.emulateMedia({colorScheme: 'dark'});
    await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
    await page.locator('.connections-canvas-wrap').scrollIntoViewIfNeeded();
    await page.screenshot({path: `${outputDir}/08-390-circulos-escuro.png`});
    await page.emulateMedia({colorScheme: 'light'});
    await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'light');

    // Altura curta e paisagem: o mapa encolhe, rola verticalmente e aceita os painéis abertos sem overflow horizontal.
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    for (const viewport of [{width: 844, height: 320}, {width: 568, height: 320}, {width: 480, height: 320}]) {
      await page.setViewportSize(viewport);
      await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
      await openTab(page, viewport.width === 844 ? 'Todas' : 'Quando');
      await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
      const landscape = await dynamicMetrics(page);
      metrics[`shortHeight-${viewport.width}x${viewport.height}`] = landscape;
      expect(landscape.documentOverflow, `${viewport.width}x${viewport.height} sem overflow no documento`).toBe(false);
      expect(landscape.shellOverflow, `${viewport.width}x${viewport.height} sem overflow no shell`).toBe(false);
      expect(landscape.viewOverflow, `${viewport.width}x${viewport.height} sem overflow no mapa`).toBe(false);
      const circles = viewport.width !== 844;
      const minCanvasHeight = circles ? (viewport.width <= 560 ? 240 : 335) : 300;
      const maxCanvasHeight = circles ? (viewport.width <= 560 ? 400 : 570) : 450;
      expect(landscape.canvas.height, `${viewport.width}x${viewport.height} altura do canvas conforme o protótipo`).toBeGreaterThanOrEqual(minCanvasHeight);
      expect(landscape.canvas.height, `${viewport.width}x${viewport.height} altura do canvas conforme o protótipo`).toBeLessThanOrEqual(maxCanvasHeight);
      expect(landscape.tabs.count).toBe(5);
      expect(landscape.tabs.activeInView).toBe(true);
      expect(landscape.smallControls).toEqual([]);
      if (viewport.width === 844) await page.screenshot({path: `${outputDir}/09-paisagem-844x320.png`});
    }
    await page.getByRole('button', {name:'Ajuda', exact:true}).click();
    await expect(page.locator('.connections-help-body')).toBeVisible();
    await page.getByLabel('Buscar no mapa', {exact: true}).fill('Inverno');
    await expect(page.locator('[data-conn="graph-results"]')).toBeVisible();
    await page.locator('.connections-list > summary').click();
    await expect(page.locator('[data-conn="node-list"]')).toBeVisible();
    const landscapeOverlays = await dynamicMetrics(page);
    metrics.shortHeightOverlays = landscapeOverlays;
    expect(landscapeOverlays.overlays.helpOpen).toBe(true);
    expect(landscapeOverlays.overlays.resultsOpen).toBe(true);
    expect(landscapeOverlays.overlays.listOpen).toBe(true);
    expect(landscapeOverlays.overlays.resultsHeight).toBeLessThanOrEqual(230);
    expect(landscapeOverlays.overlays.listHeight).toBeLessThanOrEqual(430);
    expect(landscapeOverlays.documentOverflow).toBe(false);
    expect(landscapeOverlays.shellOverflow).toBe(false);
    expect(landscapeOverlays.viewOverflow).toBe(false);
    expect(landscapeOverlays.smallControls).toEqual([]);
    await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
    await page.screenshot({path: `${outputDir}/10-paisagem-overlays-480x320.png`});
    await page.locator('.connections-list > summary').click();
    await page.getByRole('button', {name:'Ajuda', exact:true}).click();
    await page.getByLabel('Buscar no mapa', {exact: true}).fill('');
    await expect(page.locator('[data-conn="graph-results"]')).toBeHidden();

    // Texto ampliado a 200% em tela estreita, com abas roláveis, painel e overlays abertos.
    await page.setViewportSize({width: 320, height: 720});
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await openTab(page, 'Quando');
    await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
    const zoomed = await dynamicMetrics(page);
    metrics.textZoom200 = zoomed;
    expect(zoomed.rootFontSize).toBe('32px');
    expect(zoomed.documentOverflow).toBe(false);
    expect(zoomed.shellOverflow).toBe(false);
    expect(zoomed.viewOverflow).toBe(false);
    expect(zoomed.tabs.count).toBe(5);
    expect(zoomed.tabs.scrollable).toBe(true);
    expect(zoomed.tabs.activeInView).toBe(true);
    expect(zoomed.smallControls).toEqual([]);
    await page.screenshot({path: `${outputDir}/11-texto200-320.png`});
    await page.getByRole('button', {name:'Ajuda', exact:true}).click();
    await expect(page.locator('.connections-help-body')).toBeVisible();
    await page.getByLabel('Buscar no mapa', {exact: true}).fill('Inverno');
    await expect(page.locator('[data-conn="graph-results"]')).toBeVisible();
    await page.locator('.connections-list > summary').click();
    await expect(page.locator('[data-conn="node-list"]')).toBeVisible();
    const zoomedOverlays = await dynamicMetrics(page);
    metrics.textZoom200Overlays = zoomedOverlays;
    expect(zoomedOverlays.documentOverflow).toBe(false);
    expect(zoomedOverlays.shellOverflow).toBe(false);
    expect(zoomedOverlays.viewOverflow).toBe(false);
    expect(zoomedOverlays.overlays.helpVisible).toBe(true);
    expect(zoomedOverlays.overlays.resultsOpen).toBe(true);
    expect(zoomedOverlays.overlays.listOpen).toBe(true);
    expect(zoomedOverlays.overlays.resultsHeight).toBeLessThanOrEqual(230);
    expect(zoomedOverlays.overlays.listHeight).toBeLessThanOrEqual(500);
    expect(zoomedOverlays.smallControls).toEqual([]);
    await page.locator('.shell').evaluate(element => element.scrollTo({top: 0}));
    await page.screenshot({path: `${outputDir}/12-texto200-320-overlays.png`});
    await page.locator('.connections-canvas-wrap').scrollIntoViewIfNeeded();
    await page.screenshot({path: `${outputDir}/13-texto200-320-canvas.png`});
    await page.locator('.connections-list > summary').click();
    await page.getByRole('button', {name:'Ajuda', exact:true}).click();
    await page.getByLabel('Buscar no mapa', {exact: true}).fill('');
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    expect(pageErrors).toEqual([]);
    await writeFile(`${outputDir}/metrics.json`, JSON.stringify(metrics, null, 2));
  } finally {
    await ctx.close();
  }
});
