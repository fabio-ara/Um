import {
  AXIS_LABELS,
  branchView,
  truncateText,
  type Axis,
  type AxisKey,
  type CircleGroup,
  type CircleLayout,
  type CirclePoint,
  type EdgeRank,
  type Graph,
  type GraphEdge,
  type GraphHighlight,
  type GraphMode,
} from './connections-model.ts';

export type Palette = {
  surface: string;
  surfaceSubtle: string;
  text: string;
  muted: string;
  border: string;
  all: string;
  who: string;
  where: string;
  when: string;
  other: string;
  direct: string;
  select1: string;
  select2: string;
  selectBoth: string;
  edgeSelect: string;
  amber: string;
  nodeStroke: string;
};

export function paletteFor(colorMode: 'light' | 'dark'): Palette {
  if (colorMode === 'dark') {
    return {
      surface: '#1b1f24',
      surfaceSubtle: '#242a31',
      text: '#f0f3f6',
      muted: '#aeb7c2',
      border: '#59636e',
      all: '#6ad6b9',
      who: '#78d8bc',
      where: '#8ab4f8',
      when: '#c5a3ff',
      other: '#ff9eb5',
      direct: '#e0b16b',
      select1: '#6fe0b7',
      select2: '#ffb77c',
      selectBoth: '#d2b4ff',
      edgeSelect: '#d2b4ff',
      amber: '#ffcf87',
      nodeStroke: '#111418',
    };
  }
  return {
    surface: '#ffffff',
    surfaceSubtle: '#f0f2f5',
    text: '#1f2328',
    muted: '#59636e',
    border: '#c8d0d9',
    all: '#176c5e',
    who: '#126b59',
    where: '#285f96',
    when: '#68428d',
    other: '#8d3f52',
    direct: '#906d3d',
    select1: '#006754',
    select2: '#b45c14',
    selectBoth: '#7552a2',
    edgeSelect: '#7552a2',
    amber: '#a36320',
    nodeStroke: '#ffffff',
  };
}

export type SceneHover =
  | { kind: 'node'; id: string; pointIndex?: number }
  | { kind: 'edge'; id: string }
  | { kind: 'group'; key: string }
  | null;

export type DrawScene = {
  width: number;
  height: number;
  mode: GraphMode;
  graph: Graph;
  circles: CircleLayout | null;
  branchKey: string;
  networkPositions: Map<string, { x: number; y: number }>;
  highlight: GraphHighlight;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  hover: SceneHover;
  zoom: number;
  panX: number;
  panY: number;
  palette: Palette;
  emptyText?: string;
};

export type PointHit = {
  id: string;
  x: number;
  y: number;
  r: number;
  pointIndex?: number;
  groupKey?: string;
};

export type GroupHit = {
  key: string;
  x: number;
  y: number;
  r: number;
  title: string;
};

export type EdgeHit = {
  id: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
};

export type HitIndex = {
  mode: GraphMode;
  width: number;
  height: number;
  points: PointHit[];
  edges: EdgeHit[];
  groups: GroupHit[];
};

export type SceneHit =
  | { kind: 'node'; id: string; pointIndex?: number }
  | { kind: 'edge'; id: string }
  | { kind: 'group'; key: string }
  | null;

type Caption = { x: number; y: number; r: number; b: number };

function axisColor(axis: Axis, palette: Palette): string {
  if (axis === 'all') return palette.all;
  return palette[axis as AxisKey];
}

function rankColor(rank: EdgeRank | 1 | 2 | 3, palette: Palette): string | null {
  if (rank === 1) return palette.select1;
  if (rank === 2) return palette.select2;
  if (rank === 3) return palette.selectBoth;
  if (rank === 4) return palette.edgeSelect;
  if (rank === 5) return palette.amber;
  return null;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = clean.length === 3
    ? clean.split('').map(char => char + char).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const number = Number.parseInt(value, 16);
  const r = (number >> 16) & 255;
  const g = (number >> 8) & 255;
  const b = number & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function pointSegmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const ux = bx - ax;
  const uy = by - ay;
  const length2 = ux * ux + uy * uy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * ux + (py - ay) * uy) / length2));
  return Math.hypot(px - (ax + t * ux), py - (ay + t * uy));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function fitLabel(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  let chars = Array.from(text.trim());
  if (!chars.length) return '';
  let value = chars.join('');
  if (ctx.measureText(value).width <= maxWidth) return value;
  while (chars.length > 2 && ctx.measureText(`${chars.join('')}…`).width > maxWidth) chars.pop();
  return `${chars.join('')}…`;
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  captions: Caption[],
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  color: string,
  palette: Palette,
  width: number,
  height: number,
  bold = false,
  avoid: Array<{ x: number; y: number; r: number }> = [],
): boolean {
  const limit = Math.min(Math.max(24, maxWidth), width - 10);
  if (limit < 24 || y < size * 0.4 || y > height - size * 0.4) return false;
  ctx.font = `${bold ? 650 : 500} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const label = fitLabel(ctx, text, limit);
  if (!label) return false;
  const half = ctx.measureText(label).width / 2 + 3;
  const cx = clamp(x, half + 3, width - half - 3);
  const cy = clamp(y, size + 1, height - size - 1);
  const box = { x: cx - half, r: cx + half, y: cy - size * 0.62, b: cy + size * 0.62 };
  if (captions.some(other => box.x < other.r + 2 && box.r > other.x - 2 && box.y < other.b + 1 && box.b > other.y - 1)) return false;
  if (avoid.some(item => box.x < item.x + item.r && box.r > item.x - item.r && box.y < item.y + item.r && box.b > item.y - item.r)) return false;
  captions.push(box);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = palette.surface;
  ctx.lineWidth = Math.max(3, size * 0.30);
  ctx.strokeText(label, cx, cy);
  ctx.fillStyle = color;
  ctx.fillText(label, cx, cy);
  return true;
}

function drawEdgeLine(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rank: EdgeRank,
  direct: boolean,
  baseColor: string,
  dense: boolean,
  activeSelection: boolean,
  palette: Palette,
) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  if (rank === 4) {
    ctx.strokeStyle = palette.edgeSelect;
    ctx.lineWidth = 3.4;
    ctx.globalAlpha = 1;
  } else if (rank === 1) {
    ctx.strokeStyle = palette.select1;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.96;
  } else if (rank === 2) {
    ctx.strokeStyle = palette.select2;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.96;
  } else if (rank === 5) {
    ctx.strokeStyle = palette.amber;
    ctx.lineWidth = 1.7;
    ctx.globalAlpha = 0.66;
  } else {
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = dense ? 0.9 : 1.35;
    ctx.globalAlpha = activeSelection ? 0.13 : dense ? 0.24 : 0.58;
  }
  ctx.setLineDash(direct && rank !== 4 ? [5, 4] : []);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function emptyMessage(scene: DrawScene, ctx: CanvasRenderingContext2D, fallback: string) {
  const text = scene.emptyText ?? fallback;
  ctx.save();
  ctx.fillStyle = scene.palette.muted;
  ctx.font = '500 14px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = fitLabel(ctx, text, scene.width - 32);
  ctx.fillText(label, scene.width / 2, scene.height / 2);
  ctx.restore();
}

function drawNetwork(
  ctx: CanvasRenderingContext2D,
  scene: DrawScene,
): HitIndex {
  const { width, height, graph, palette, highlight } = scene;
  const index: HitIndex = { mode: 'network', width, height, points: [], edges: [], groups: [] };
  if (!graph.nodes.length) {
    emptyMessage(scene, ctx, 'Nenhum evento carregado.');
    return index;
  }
  const scaleX = width * 0.42 * scene.zoom;
  const scaleY = height * 0.42 * scene.zoom;
  const screen = new Map<string, { x: number; y: number; r: number }>();
  for (const node of graph.nodes) {
    const position = scene.networkPositions.get(node.id) ?? { x: 0, y: 0 };
    const x = width / 2 + scene.panX + position.x * scaleX;
    const y = height / 2 + scene.panY + position.y * scaleY;
    const r = clamp(4.6 * Math.sqrt(scene.zoom), 3.1, 8.2) + (node.id === graph.rootId ? 0.7 : 0);
    screen.set(node.id, { x, y, r });
  }
  const dense = graph.edges.length > (scene.mode === 'circles' ? 110 : 140);
  const activeSelection = !!scene.selectedNodeId || !!scene.selectedEdgeId;
  const axisBase = axisColor(graph.axis, palette);

  const orderedLines = highlight.edges.slice().sort((a, b) => a.rank - b.rank);
  for (const line of orderedLines) {
    const a = screen.get(line.a);
    const b = screen.get(line.b);
    if (!a || !b) continue;
    if (Math.max(a.x, b.x) < -24 || Math.min(a.x, b.x) > width + 24 || Math.max(a.y, b.y) < -24 || Math.min(a.y, b.y) > height + 24) continue;
    const baseColor = line.edge?.direct ? palette.direct : axisBase;
    drawEdgeLine(ctx, a.x, a.y, b.x, b.y, line.rank, line.direct, baseColor, dense, activeSelection, palette);
    if (line.edgeId && !line.virtual) index.edges.push({ id: line.edgeId, ax: a.x, ay: a.y, bx: b.x, by: b.y });
  }

  const priority = new Set<string>();
  if (scene.selectedNodeId) priority.add(scene.selectedNodeId);
  if (scene.hover?.kind === 'node') priority.add(scene.hover.id);
  if (highlight.endpointA) priority.add(highlight.endpointA);
  if (highlight.endpointB) priority.add(highlight.endpointB);
  for (const [id, rank] of highlight.nodeRank) if (rank) priority.add(id);

  const nodes = graph.nodes.slice().sort((a, b) => Number(priority.has(a.id)) - Number(priority.has(b.id)) || Number(a.id === graph.rootId) - Number(b.id === graph.rootId));
  for (const node of nodes) {
    const pos = screen.get(node.id)!;
    const rank = highlight.nodeRank.get(node.id) ?? 0;
    const color = rankColor(rank, palette) ?? (node.axes.length === 1 && graph.axis === 'all' ? axisColor(node.axes[0], palette) : axisBase);
    const selected = scene.selectedNodeId === node.id;
    const hovered = scene.hover?.kind === 'node' && scene.hover.id === node.id;
    if (rank || selected || hovered) {
      ctx.fillStyle = hexToRgba(color, 0.2);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r + 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, pos.r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = selected ? palette.edgeSelect : palette.nodeStroke;
    ctx.lineWidth = selected ? 2.6 : 1.7;
    ctx.stroke();
    if (selected || hovered || node.id === graph.rootId) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, Math.max(1.4, pos.r * 0.34), 0, Math.PI * 2);
      ctx.fillStyle = palette.surface;
      ctx.fill();
    }
    index.points.push({ id: node.id, x: pos.x, y: pos.y, r: Math.max(11.5, pos.r + 5) });
  }

  const captions: Caption[] = [];
  const avoid = [...screen.values()].map(item => ({ x: item.x, y: item.y, r: item.r + 2 }));
  const showLabels = graph.nodes.length <= 78 || scene.zoom >= 1.35;
  const labelOrder = graph.nodes.slice().sort((a, b) => {
    const score = (id: string) => Number(scene.selectedNodeId === id) * 8 + Number(scene.hover?.kind === 'node' && scene.hover.id === id) * 6 + Number(priority.has(id)) * 3 + Number(id === graph.rootId) * 2;
    return score(b.id) - score(a.id);
  });
  for (const node of labelOrder) {
    const pos = screen.get(node.id)!;
    const rank = highlight.nodeRank.get(node.id) ?? 0;
    const selected = scene.selectedNodeId === node.id;
    const hovered = scene.hover?.kind === 'node' && scene.hover.id === node.id;
    const mustShow = selected || hovered || rank > 0 || node.id === graph.rootId;
    if (!mustShow && !showLabels) continue;
    const size = selected || hovered ? 12.5 : 11.5;
    const color = rankColor(rank, palette) ?? (selected || hovered ? palette.text : palette.muted);
    const maxWidth = selected || hovered ? 190 : 140;
    const candidates: Array<[number, number]> = [
      [pos.x, pos.y - pos.r - size - 2],
      [pos.x, pos.y + pos.r + size + 2],
      [pos.x + pos.r + 7 + maxWidth / 2, pos.y],
      [pos.x - pos.r - 7 - maxWidth / 2, pos.y],
    ];
    for (const [tx, ty] of candidates) {
      if (drawCaption(ctx, captions, node.name, tx, ty, maxWidth, size, color, palette, width, height, selected || hovered, selected || hovered ? [] : avoid)) break;
    }
  }
  if (graph.edges.length === 0 && graph.nodes.length > 0) {
    ctx.save();
    ctx.fillStyle = palette.muted;
    ctx.font = '500 12px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(truncateText(scene.emptyText ?? 'Sem outras conexões carregadas.', 64), width / 2, Math.min(height - 14, height / 2 + 76));
    ctx.restore();
  }
  return index;
}

function drawCircles(
  ctx: CanvasRenderingContext2D,
  scene: DrawScene,
): HitIndex {
  const { width, height, graph, palette, highlight } = scene;
  const index: HitIndex = { mode: 'circles', width, height, points: [], edges: [], groups: [] };
  const circles = scene.circles;
  if (!circles) {
    emptyMessage(scene, ctx, AXIS_LABELS[graph.axis]);
    return index;
  }
  const view = branchView(circles, scene.branchKey);
  const branch = view.branch;
  const baseScale = Math.min(width, height) * 0.4 / Math.max(branch.r, 28);
  const tx = (x: number) => width / 2 + scene.panX + (x - branch.x) * baseScale * scene.zoom;
  const ty = (y: number) => height / 2 + scene.panY + (y - branch.y) * baseScale * scene.zoom;
  const axis = axisColor(graph.axis, palette);
  const activeSelection = !!scene.selectedNodeId || !!scene.selectedEdgeId;
  const dense = graph.edges.length > 110;

  const visiblePoints = view.points;
  const pointsByEvent = new Map<string, Array<{ point: CirclePoint; x: number; y: number; r: number }>>();
  for (const point of visiblePoints) {
    const x = tx(point.x);
    const y = ty(point.y);
    const packed = point.r * baseScale * scene.zoom;
    const r = clamp(packed * 0.38, 2.15, 7.8);
    if (x < -30 || x > width + 30 || y < -30 || y > height + 30) continue;
    const item = { point, x, y, r };
    const list = pointsByEvent.get(point.eventId);
    if (list) list.push(item);
    else pointsByEvent.set(point.eventId, [item]);
  }

  const groups = view.groups.slice().sort((a, b) => a.depth - b.depth || b.r - a.r);
  const captions: Caption[] = [];
  interface GroupDraw { group: CircleGroup; x: number; y: number; r: number }
  const drawnGroups: GroupDraw[] = [];
  for (const group of groups) {
    const x = tx(group.x);
    const y = ty(group.y);
    const r = group.r * baseScale * scene.zoom;
    if (r < 1.5 || x + r < -4 || x - r > width + 4 || y + r < -4 || y - r > height + 4) continue;
    drawnGroups.push({ group, x, y, r });
    const isBranch = group.key === branch.key;
    const containsSelection = !!scene.selectedNodeId && group.memberIds.has(scene.selectedNodeId);
    const hovered = scene.hover?.kind === 'group' && scene.hover.key === group.key;
    const depthShade = group.depth % 2 === 0 ? 0.055 : 0.095;
    const fillAlpha = hovered || isBranch ? 0.13 : containsSelection ? 0.11 : depthShade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (r > 5) {
      ctx.fillStyle = hexToRgba(group.key === '' ? palette.muted : axis, group.key === '' ? 0.025 : fillAlpha);
      ctx.fill();
    }
    ctx.strokeStyle = hexToRgba(group.key === '' ? palette.muted : axis, hovered || isBranch ? 0.92 : containsSelection ? 0.72 : 0.4);
    ctx.lineWidth = hovered || isBranch ? 2.2 : containsSelection ? 1.8 : 1.05;
    ctx.stroke();
    if (group.key !== '' && group.key !== branch.key) {
      index.groups.push({ key: group.key, x, y, r, title: group.title });
    }
  }

  const selectedPoint = new Map<string, { x: number; y: number; edgeId?: string; direct: boolean; rank: EdgeRank }>();
  const lineOrder = highlight.edges.slice().sort((a, b) => a.rank - b.rank);
  const drawnLineKeys = new Set<string>();
  for (const line of lineOrder) {
    const left = pointsByEvent.get(line.a);
    const right = pointsByEvent.get(line.b);
    if (!left?.length || !right?.length) continue;
    let best: { a: { x: number; y: number }; b: { x: number; y: number }; d: number } | null = null;
    for (const a of left) {
      for (const b of right) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (!best || d < best.d) best = { a, b, d };
      }
    }
    if (!best) continue;
    if (line.edgeId) {
      const key = `${line.edgeId}:${Math.round(best.a.x)},${Math.round(best.a.y)}:${Math.round(best.b.x)},${Math.round(best.b.y)}`;
      if (drawnLineKeys.has(key)) continue;
      drawnLineKeys.add(key);
    }
    const baseColor = line.edge?.direct ? palette.direct : axis;
    drawEdgeLine(ctx, best.a.x, best.a.y, best.b.x, best.b.y, line.rank, line.direct, baseColor, dense, activeSelection, palette);
    if (line.edgeId && !line.virtual) index.edges.push({ id: line.edgeId, ax: best.a.x, ay: best.a.y, bx: best.b.x, by: best.b.y });
  }

  const pointItems = [...pointsByEvent.entries()].flatMap(([eventId, list]) => list.map(item => ({ eventId, ...item })));
  const avoidPoints = pointItems.map(item => ({ x: item.x, y: item.y, r: item.r + 2 }));
  const pointPriority = (item: typeof pointItems[number]) => Number(scene.selectedNodeId === item.eventId) * 8
    + Number(scene.hover?.kind === 'node' && scene.hover.id === item.eventId && (scene.hover.pointIndex === undefined || scene.hover.pointIndex === item.point.index)) * 6
    + Number(highlight.nodeRank.get(item.eventId) ?? 0) * 3;
  pointItems.sort((a, b) => pointPriority(a) - pointPriority(b));
  for (const item of pointItems) {
    const { eventId, point, x, y, r } = item;
    const rank = highlight.nodeRank.get(eventId) ?? 0;
    const color = rankColor(rank, palette) ?? axis;
    const selected = scene.selectedNodeId === eventId;
    const hovered = scene.hover?.kind === 'node' && scene.hover.id === eventId && (scene.hover.pointIndex === undefined || scene.hover.pointIndex === point.index);
    if (rank || selected || hovered) {
      ctx.fillStyle = hexToRgba(color, 0.2);
      ctx.beginPath();
      ctx.arc(x, y, r + 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = selected ? palette.edgeSelect : palette.nodeStroke;
    ctx.lineWidth = selected ? 2.4 : Math.max(0.8, r * 0.25);
    ctx.stroke();
    if (point.indirect) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.9, r * 0.48), 0, Math.PI * 2);
      ctx.fillStyle = palette.surface;
      ctx.fill();
    }
    index.points.push({ id: eventId, x, y, r: Math.max(11.5, r + 5), pointIndex: point.index, groupKey: point.parent.key });
  }

  for (const item of drawnGroups) {
    const { group, x, y, r } = item;
    if (group.key === '' || !group.title) continue;
    const isBranch = group.key === branch.key;
    const hovered = scene.hover?.kind === 'group' && scene.hover.key === group.key;
    if (r < 17 && !isBranch && !hovered) continue;
    const size = clamp(r * 0.14, 10, 13.5);
    const maxWidth = Math.min(Math.max(40, r * 1.72), 210);
    drawCaption(
      ctx,
      captions,
      group.title,
      x,
      y - Math.max(0, r - size - 6),
      maxWidth,
      size,
      hovered || isBranch ? palette.text : axis,
      palette,
      width,
      height,
      hovered || isBranch,
      avoidPoints,
    );
  }

  const pointList = pointItems
    .filter(item => !scene.selectedNodeId && !scene.selectedEdgeId ? view.points.length <= 70 || scene.zoom >= 1.4 : true)
    .sort((a, b) => pointPriority(b) - pointPriority(a));
  for (const item of pointList) {
    const { eventId, x, y, r, point } = item;
    const rank = highlight.nodeRank.get(eventId) ?? 0;
    const selected = scene.selectedNodeId === eventId;
    const hovered = scene.hover?.kind === 'node' && scene.hover.id === eventId && (scene.hover.pointIndex === undefined || scene.hover.pointIndex === point.index);
    const mustShow = selected || hovered || rank > 0;
    if (!mustShow && view.points.length > 70 && scene.zoom < 1.4) continue;
    const size = mustShow ? 12 : 11;
    const color = rankColor(rank, palette) ?? (mustShow ? palette.text : palette.muted);
    const maxWidth = mustShow ? 170 : 115;
    const node = graph.nodeById.get(eventId)?.name ?? point.name;
    const candidates: Array<[number, number]> = [
      [x, y - r - size - 1],
      [x, y + r + size + 1],
      [x + r + 7 + maxWidth / 2, y],
      [x - r - 7 - maxWidth / 2, y],
    ];
    for (const [lx, ly] of candidates) {
      if (drawCaption(ctx, captions, node, lx, ly, maxWidth, size, color, palette, width, height, mustShow, mustShow ? [] : avoidPoints)) break;
    }
  }

  if (!circles.points.length) {
    const text = circles.outside.length
      ? `Há ${circles.outside.length} evento${circles.outside.length === 1 ? '' : 's'} sem referência neste eixo.`
      : AXIS_LABELS[graph.axis];
    emptyMessage(scene, ctx, text);
  }
  return index;
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: DrawScene): HitIndex {
  ctx.save();
  ctx.clearRect(0, 0, scene.width, scene.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const index = scene.mode === 'circles' ? drawCircles(ctx, scene) : drawNetwork(ctx, scene);
  ctx.restore();
  return index;
}

export function hitTest(index: HitIndex, x: number, y: number): SceneHit {
  let bestPoint: { id: string; d: number; limit: number; pointIndex?: number } | null = null;
  for (const point of index.points) {
    const d = Math.hypot(point.x - x, point.y - y);
    const limit = Math.max(7, point.r);
    if (d <= limit && (!bestPoint || d < bestPoint.d)) {
      bestPoint = { id: point.id, d, limit, ...(point.pointIndex !== undefined ? { pointIndex: point.pointIndex } : {}) };
    }
  }
  if (bestPoint) return { kind: 'node', id: bestPoint.id, ...(bestPoint.pointIndex !== undefined ? { pointIndex: bestPoint.pointIndex } : {}) };

  for (let i = index.edges.length - 1; i >= 0; i -= 1) {
    const edge = index.edges[i];
    if (pointSegmentDistance(x, y, edge.ax, edge.ay, edge.bx, edge.by) <= 7) return { kind: 'edge', id: edge.id };
  }

  if (index.mode === 'circles') {
    const containing = index.groups
      .filter(group => Math.hypot(group.x - x, group.y - y) <= group.r + 1)
      .sort((a, b) => a.r - b.r);
    if (containing.length) return { kind: 'group', key: containing[0].key };
  }
  return null;
}

export function widthForZoomText(zoom: number): string {
  return `${Math.round(zoom * 100)}%`;
}
