/**
 * Grundriss für den Bodenplaner: Verlegefläche = Vereinigung rechteckiger Räume abzüglich rechteckiger Aussparungen.
 *
 * Alle Kanten liegen auf einem Koordinatenraster; jede Rasterzelle gehört entweder ganz zur Fläche oder gar nicht.
 * Daraus entstehen überdeckungsfreie Rechtecke (für das Schneiden der Belagstücke), der Umfang und die Umrisslinien.
 * Die Dehn-/Randfuge wird exakt abgezogen: Eine Zelle gehört zur Verlegefläche, wenn sie samt Randabstand
 * vollständig in der Fläche liegt (Erosion mit einem Quadrat der Kantenlänge 2 · Fuge).
 */
import { CalcError } from '../core/num';
import type { Box, Pt } from './flooring';
import type { PatternPiece } from './parquet';
import { area as polyArea, ccw, complement, inConvex, segInConvex, subtractConvex, triangulate, unionIntervals } from './polygeo';

export interface PlanRect {
  id: string; name: string; x: number; y: number; w: number; h: number;
  /** Freie Form (schräge Wände): Eckpunkte in mm. Wenn gesetzt, gelten sie statt x/y/w/h. */
  pts?: Pt[];
}
export const isFree = (r: PlanRect) => Array.isArray(r.pts) && r.pts.length >= 3;
/** Eckpunkte einer Fläche (Rechteck oder freie Form). */
export const rectPts = (r: PlanRect): Pt[] => (isFree(r) ? r.pts! : [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }]);
export function rectBounds(r: PlanRect): Box {
  const p = rectPts(r);
  return { x0: Math.min(...p.map((q) => q.x)), y0: Math.min(...p.map((q) => q.y)), x1: Math.max(...p.map((q) => q.x)), y1: Math.max(...p.map((q) => q.y)) };
}
export interface FloorPlan { rooms: PlanRect[]; cutouts: PlanRect[] }
export interface Segment { x1: number; y1: number; x2: number; y2: number }

export interface PlanGeometry {
  /** 'box' = nur Rechtecke (exaktes Raster), 'poly' = mit schrägen Wänden */
  mode: 'box' | 'poly';
  /** Verlegefläche als konvexe Teilflächen (nach Abzug der Randfuge) */
  parts: Pt[][];
  /** Bodenfläche als konvexe Teilflächen (ohne Randfuge) */
  rawParts: Pt[][];
  /** Verlegefläche nach Abzug der Randfuge (disjunkte Rechtecke) */
  boxes: Box[];
  /** Fläche ohne Randfuge (disjunkte Rechtecke) */
  rawBoxes: Box[];
  /** Bodenfläche ohne Randfuge, mm² */
  area: number;
  netArea: number;
  /** Umfang der Bodenfläche inklusive der Ränder von Aussparungen, mm */
  perimeter: number;
  outline: Segment[];
  bbox: Box;
}

const EPS = 1e-6;
const uniq = (v: number[]) => [...new Set(v.map((x) => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);

function check(plan: FloorPlan) {
  if (plan.rooms.length === 0) throw new CalcError('Mindestens einen Raum anlegen.');
  if (plan.rooms.length > 30 || plan.cutouts.length > 30) throw new CalcError('Höchstens 30 Räume und 30 Aussparungen.');
  for (const r of [...plan.rooms, ...plan.cutouts]) {
    const n = r.name.trim() || 'Fläche';
    if (isFree(r)) {
      if (r.pts!.length > 40) throw new CalcError(`${n}: höchstens 40 Eckpunkte.`);
      if (!r.pts!.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y))) throw new CalcError(`${n}: Eckpunkte müssen Zahlen sein.`);
      continue;
    }
    if (![r.x, r.y, r.w, r.h].every((v) => typeof v === 'number' && Number.isFinite(v))) throw new CalcError(`${n}: Position und Maße müssen Zahlen sein.`);
    if (r.w <= 0 || r.h <= 0) throw new CalcError(`${n}: Länge und Breite müssen größer als 0 sein.`);
  }
}

/** Zerlegt eine Zellbelegung in Rechtecke: waagerechte Läufe, gleiche Läufe aufeinanderfolgender Zeilen verschmolzen. */
function toBoxes(xs: number[], ys: number[], on: (i: number, j: number) => boolean): Box[] {
  const out: Box[] = [];
  let open = new Map<string, Box>();
  for (let j = 0; j < ys.length - 1; j++) {
    const next = new Map<string, Box>();
    for (let i = 0; i < xs.length - 1; i++) {
      if (!on(i, j)) continue;
      const start = i;
      while (i + 1 < xs.length - 1 && on(i + 1, j)) i++;
      const key = `${xs[start]}|${xs[i + 1]}`;
      const prev = open.get(key);
      if (prev && Math.abs(prev.y1 - ys[j]) < EPS) {
        prev.y1 = ys[j + 1];
        next.set(key, prev);
      } else {
        const b: Box = { x0: xs[start], y0: ys[j], x1: xs[i + 1], y1: ys[j + 1] };
        out.push(b);
        next.set(key, b);
      }
    }
    open = next;
  }
  return out;
}

export function planGeometry(plan: FloorPlan, gap: number): PlanGeometry {
  check(plan);
  if (!(gap >= 0)) throw new CalcError('Rand-/Dehnfuge muss ≥ 0 sein.');
  if ([...plan.rooms, ...plan.cutouts].some(isFree)) return polyGeometry(plan, gap);
  const rects = [...plan.rooms, ...plan.cutouts];
  const xs = uniq(rects.flatMap((r) => [r.x, r.x + r.w]));
  const ys = uniq(rects.flatMap((r) => [r.y, r.y + r.h]));
  const inRect = (r: PlanRect, x: number, y: number) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  const isArea = (x: number, y: number) => plan.rooms.some((r) => inRect(r, x, y)) && !plan.cutouts.some((r) => inRect(r, x, y));
  const base: boolean[][] = [];
  for (let j = 0; j < ys.length - 1; j++) {
    base.push([]);
    for (let i = 0; i < xs.length - 1; i++) base[j].push(isArea((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2));
  }
  const on = (i: number, j: number) => i >= 0 && j >= 0 && j < base.length && i < base[0].length && base[j][i];
  const rawBoxes = toBoxes(xs, ys, on);
  const area = rawBoxes.reduce((a, b) => a + (b.x1 - b.x0) * (b.y1 - b.y0), 0);
  if (area <= 0) throw new CalcError('Die Aussparungen decken die gesamte Fläche ab.');

  // Umriss: jede Zellkante zwischen Fläche und Nicht-Fläche
  const outline: Segment[] = [];
  let perimeter = 0;
  for (let j = 0; j < base.length; j++) {
    for (let i = 0; i < base[0].length; i++) {
      if (!on(i, j)) continue;
      const edges: [boolean, Segment][] = [
        [!on(i, j - 1), { x1: xs[i], y1: ys[j], x2: xs[i + 1], y2: ys[j] }],
        [!on(i, j + 1), { x1: xs[i], y1: ys[j + 1], x2: xs[i + 1], y2: ys[j + 1] }],
        [!on(i - 1, j), { x1: xs[i], y1: ys[j], x2: xs[i], y2: ys[j + 1] }],
        [!on(i + 1, j), { x1: xs[i + 1], y1: ys[j], x2: xs[i + 1], y2: ys[j + 1] }],
      ];
      for (const [edge, seg] of edges) {
        if (!edge) continue;
        outline.push(seg);
        perimeter += Math.abs(seg.x2 - seg.x1) + Math.abs(seg.y2 - seg.y1);
      }
    }
  }

  // Randfuge abziehen
  let boxes = rawBoxes;
  if (gap > EPS) {
    const covered = (b: Box): boolean => {
      if (b.x0 < xs[0] - EPS || b.x1 > xs[xs.length - 1] + EPS || b.y0 < ys[0] - EPS || b.y1 > ys[ys.length - 1] + EPS) return false;
      for (let j = 0; j < base.length; j++) {
        if (ys[j + 1] <= b.y0 + EPS || ys[j] >= b.y1 - EPS) continue;
        for (let i = 0; i < base[0].length; i++) {
          if (xs[i + 1] <= b.x0 + EPS || xs[i] >= b.x1 - EPS) continue;
          if (!base[j][i]) return false;
        }
      }
      return true;
    };
    const xs2 = uniq(xs.flatMap((x) => [x - gap, x, x + gap])), ys2 = uniq(ys.flatMap((y) => [y - gap, y, y + gap]));
    const er: boolean[][] = [];
    for (let j = 0; j < ys2.length - 1; j++) {
      er.push([]);
      for (let i = 0; i < xs2.length - 1; i++) er[j].push(covered({ x0: xs2[i] - gap, y0: ys2[j] - gap, x1: xs2[i + 1] + gap, y1: ys2[j + 1] + gap }));
    }
    boxes = toBoxes(xs2, ys2, (i, j) => er[j][i]);
  }
  const netArea = boxes.reduce((a, b) => a + (b.x1 - b.x0) * (b.y1 - b.y0), 0);
  if (netArea <= 0) throw new CalcError('Die Randfuge lässt keine Verlegefläche übrig.');
  const asPts = (b: Box): Pt[] => [{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }];
  return { mode: 'box', parts: boxes.map(asPts), rawParts: rawBoxes.map(asPts), boxes, rawBoxes, area, netArea, perimeter, outline, bbox: { x0: xs[0], y0: ys[0], x1: xs[xs.length - 1], y1: ys[ys.length - 1] } };
}


/* ---------- Grundrisse mit schrägen Wänden ---------- */
const intersectIntervals = (a: [number, number][], b: [number, number][]): [number, number][] => complement([...complement(a), ...complement(b)]);

function polyGeometry(plan: FloorPlan, gap: number): PlanGeometry {
  const rooms = plan.rooms.map((r) => ({ pts: ccw(rectPts(r)), tris: triangulate(rectPts(r), r.name.trim() || 'Raum') }));
  const cuts = plan.cutouts.map((r) => ({ pts: ccw(rectPts(r)), tris: triangulate(rectPts(r), r.name.trim() || 'Aussparung') }));
  // Vereinigung der Räume als überdeckungsfreie konvexe Teile, dann Aussparungen abziehen
  let raw: Pt[][] = [];
  for (const room of rooms) {
    let add = room.tris;
    for (const q of raw) add = add.flatMap((t) => subtractConvex(t, q));
    raw = raw.concat(add);
  }
  for (const c of cuts) for (const t of c.tris) raw = raw.flatMap((r) => subtractConvex(r, t));
  raw = raw.map(ccw);
  const area = raw.reduce((a, p) => a + polyArea(p), 0);
  if (area <= 0) throw new CalcError('Die Aussparungen decken die gesamte Fläche ab.');

  // Rand der Bodenfläche: Raumkanten, hinter denen kein anderer Raum liegt, und Aussparungskanten innerhalb der Räume
  const D = 0.02;
  const outline: Segment[] = [];
  const within = (a: Pt, b: Pt, tris: Pt[][]) => tris.map((t) => segInConvex(a, b, t)).filter((x): x is [number, number] => x !== null);
  const emit = (a: Pt, b: Pt, parts: [number, number][]) => {
    for (const [t0, t1] of parts) {
      if ((t1 - t0) * Math.hypot(b.x - a.x, b.y - a.y) < 0.05) continue;
      outline.push({ x1: a.x + t0 * (b.x - a.x), y1: a.y + t0 * (b.y - a.y), x2: a.x + t1 * (b.x - a.x), y2: a.y + t1 * (b.y - a.y) });
    }
  };
  const shifted = (a: Pt, b: Pt, d: number): [Pt, Pt] => {
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = ((b.y - a.y) / len) * d, ny = (-(b.x - a.x) / len) * d; // d > 0: nach außen (gegen den Uhrzeigersinn orientiert)
    return [{ x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }];
  };
  rooms.forEach((room, ri) => {
    room.pts.forEach((a, i) => {
      const b = room.pts[(i + 1) % room.pts.length];
      const [oa, ob] = shifted(a, b, D), [ia, ib] = shifted(a, b, -D);
      const covered = [
        ...rooms.flatMap((o, oi) => (oi === ri ? [] : within(oa, ob, o.tris))),
        // deckungsgleiche Kanten überlappender Räume nur einmal zählen: der frühere Raum liefert sie
        ...rooms.flatMap((o, oi) => (oi < ri ? within(ia, ib, o.tris) : [])),
        ...cuts.flatMap((c) => within(ia, ib, c.tris)),
      ];
      emit(a, b, complement(unionIntervals(covered)));
    });
  });
  cuts.forEach((cut, ci) => {
    cut.pts.forEach((a, i) => {
      const b = cut.pts[(i + 1) % cut.pts.length];
      const [oa, ob] = shifted(a, b, D);
      const inRooms = unionIntervals(rooms.flatMap((o) => within(oa, ob, o.tris)));
      const inCuts = unionIntervals(cuts.flatMap((o, oi) => (oi === ci ? [] : within(oa, ob, o.tris))));
      emit(a, b, intersectIntervals(inRooms, complement(inCuts)));
    });
  });
  const perimeter = outline.reduce((a, s) => a + Math.hypot(s.x2 - s.x1, s.y2 - s.y1), 0);

  // Randfuge: Streifen der Breite 2 · Fuge um jede Randkante und ein Vieleck um jeden Endpunkt abziehen
  let net = raw;
  if (gap > EPS) {
    const N = 12, rad = gap / Math.cos(Math.PI / N);
    const disc = (c: Pt): Pt[] => Array.from({ length: N }, (_, k) => ({ x: c.x + rad * Math.cos((2 * Math.PI * k) / N), y: c.y + rad * Math.sin((2 * Math.PI * k) / N) }));
    const shapes: Pt[][] = [];
    const seen = new Set<string>();
    for (const sg of outline) {
      const a = { x: sg.x1, y: sg.y1 }, b = { x: sg.x2, y: sg.y2 };
      const [p1, p2] = shifted(a, b, gap), [q1, q2] = shifted(a, b, -gap);
      shapes.push(ccw([p1, p2, q2, q1]));
      for (const e of [a, b]) {
        const k = `${Math.round(e.x * 100)}|${Math.round(e.y * 100)}`;
        if (!seen.has(k)) { seen.add(k); shapes.push(disc(e)); }
      }
    }
    for (const sh of shapes) net = net.flatMap((r) => subtractConvex(r, sh));
    net = net.map(ccw);
    if (net.length > 20000) throw new CalcError('Der Grundriss ist zu kleinteilig für die Berechnung.');
  }
  const netArea = net.reduce((a, p) => a + polyArea(p), 0);
  if (netArea <= 0) throw new CalcError('Die Randfuge lässt keine Verlegefläche übrig.');
  const all = raw.flat();
  const bbox: Box = { x0: Math.min(...all.map((p) => p.x)), y0: Math.min(...all.map((p) => p.y)), x1: Math.max(...all.map((p) => p.x)), y1: Math.max(...all.map((p) => p.y)) };
  return { mode: 'poly', parts: net, rawParts: raw, boxes: [], rawBoxes: [], area, netArea, perimeter, outline, bbox };
}

/**
 * Auflagepunkte für Platten auf Stelzlagern: jede Plattenecke innerhalb der Fläche und jeder Punkt, an dem ein
 * Zuschnitt am Rand der Verlegefläche endet. Mehrere Platten teilen sich das Lager an einer gemeinsamen Ecke.
 * Optional kommt je Platte ein Lager in der Plattenmitte hinzu.
 */
export function supportPoints(pieces: PatternPiece[], parts: Pt[][], center: boolean, corners: Pt[] = [], cornerTol = 1): Pt[] {
  const inside = (p: Pt) => parts.some((c) => inConvex(p, c, 1e-4));
  const D = 0.02;
  const onEdge = (p: Pt) => inside(p) && [[1, 1], [1, -1], [-1, 1], [-1, -1], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].some(([dx, dy]) => !inside({ x: p.x + dx * D, y: p.y + dy * D }));
  // Die Verlegefläche ist intern in Teilflächen zerlegt; deren Nähte erzeugen Schnittpunkte am Rand, die keine
  // Plattenecken sind. Gezählt wird ein Randpunkt nur, wenn er auf einer Kante der Platte liegt (dort endet der
  // Zuschnitt) oder eine Ecke des Grundrisses ist.
  const onOutline = (p: Pt, o: Pt[]) => o.some((a, i) => {
    const b = o[(i + 1) % o.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len);
    return t > -1e-6 && t < 1 + 1e-6 && Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len < 0.05;
  });
  const isCorner = (p: Pt) => corners.some((c) => Math.hypot(c.x - p.x, c.y - p.y) <= cornerTol);
  const seen = new Map<string, Pt>();
  const add = (p: Pt) => seen.set(`${Math.round(p.x * 10)}|${Math.round(p.y * 10)}`, p);
  for (const pc of pieces) {
    for (const p of pc.outline) if (inside(p)) add(p);
    for (const poly of pc.polys) for (const p of poly) if (onEdge(p) && (onOutline(p, pc.outline) || isCorner(p))) add(p);
    if (center && pc.full) add({ x: pc.outline.reduce((a, p) => a + p.x, 0) / pc.outline.length, y: pc.outline.reduce((a, p) => a + p.y, 0) / pc.outline.length });
  }
  return [...seen.values()];
}

/* ---------- Vorlagen ---------- */
export const PLAN_TEMPLATES: { key: string; name: string; plan: FloorPlan }[] = [
  { key: 'rechteck', name: 'Rechteck', plan: { rooms: [{ id: 'r1', name: 'Raum', x: 0, y: 0, w: 4500, h: 3600 }], cutouts: [] } },
  { key: 'l', name: 'L-Form', plan: { rooms: [{ id: 'r1', name: 'Raum', x: 0, y: 0, w: 4800, h: 3600 }], cutouts: [{ id: 'c1', name: 'Ecke', x: 3600, y: 2400, w: 1200, h: 1200 }] } },
  { key: 'bad', name: 'Bad mit Wanne', plan: { rooms: [{ id: 'r1', name: 'Bad', x: 0, y: 0, w: 2400, h: 1800 }], cutouts: [{ id: 'c1', name: 'Badewanne', x: 700, y: 0, w: 1700, h: 750 }, { id: 'c2', name: 'WC-Vorwand', x: 0, y: 1550, w: 900, h: 250 }] } },
  {
    key: 'wohnung', name: 'Zwei Zimmer mit Flur', plan: {
      rooms: [
        { id: 'r1', name: 'Wohnen', x: 0, y: 0, w: 4200, h: 3600 }, { id: 'r2', name: 'Flur', x: 4320, y: 0, w: 1400, h: 5200 }, { id: 'r3', name: 'Schlafen', x: 0, y: 3720, w: 4200, h: 1480 + 0 },
        { id: 'd1', name: 'Durchgang', x: 4200, y: 1200, w: 120, h: 900 }, { id: 'd2', name: 'Durchgang', x: 4200, y: 4000, w: 120, h: 900 },
      ],
      cutouts: [],
    },
  },
  { key: 'schraeg', name: 'Raum mit schräger Wand', plan: { rooms: [{ id: 'r1', name: 'Raum', x: 0, y: 0, w: 4500, h: 3600, pts: [{ x: 0, y: 0 }, { x: 4500, y: 0 }, { x: 4500, y: 2200 }, { x: 3200, y: 3600 }, { x: 0, y: 3600 }] }], cutouts: [] } },
  { key: 'terrasse', name: 'Terrasse mit Beet', plan: { rooms: [{ id: 'r1', name: 'Terrasse', x: 0, y: 0, w: 5000, h: 3500 }, { id: 'r2', name: 'Anbau', x: 5000, y: 1500, w: 2000, h: 2000 }], cutouts: [{ id: 'c1', name: 'Beet', x: 0, y: 2900, w: 1200, h: 600 }] } },
];
