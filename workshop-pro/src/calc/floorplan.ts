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

export interface PlanRect { id: string; name: string; x: number; y: number; w: number; h: number }
export interface FloorPlan { rooms: PlanRect[]; cutouts: PlanRect[] }
export interface Segment { x1: number; y1: number; x2: number; y2: number }

export interface PlanGeometry {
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
  return { boxes, rawBoxes, area, netArea, perimeter, outline, bbox: { x0: xs[0], y0: ys[0], x1: xs[xs.length - 1], y1: ys[ys.length - 1] } };
}

/**
 * Auflagepunkte für Platten auf Stelzlagern: jede Plattenecke innerhalb der Fläche und jeder Punkt, an dem ein
 * Zuschnitt am Rand der Verlegefläche endet. Mehrere Platten teilen sich das Lager an einer gemeinsamen Ecke.
 * Optional kommt je Platte ein Lager in der Plattenmitte hinzu.
 */
export function supportPoints(pieces: PatternPiece[], boxes: Box[], center: boolean): Pt[] {
  const inside = (p: Pt) => boxes.some((b) => p.x >= b.x0 - 1e-4 && p.x <= b.x1 + 1e-4 && p.y >= b.y0 - 1e-4 && p.y <= b.y1 + 1e-4);
  const onEdge = (p: Pt) => inside(p) && [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dx, dy]) => !inside({ x: p.x + dx * 0.01, y: p.y + dy * 0.01 }));
  const seen = new Map<string, Pt>();
  const add = (p: Pt) => seen.set(`${Math.round(p.x * 10)}|${Math.round(p.y * 10)}`, p);
  for (const pc of pieces) {
    for (const p of pc.outline) if (inside(p)) add(p);
    for (const poly of pc.polys) for (const p of poly) if (onEdge(p)) add(p);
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
  { key: 'terrasse', name: 'Terrasse mit Beet', plan: { rooms: [{ id: 'r1', name: 'Terrasse', x: 0, y: 0, w: 5000, h: 3500 }, { id: 'r2', name: 'Anbau', x: 5000, y: 1500, w: 2000, h: 2000 }], cutouts: [{ id: 'c1', name: 'Beet', x: 0, y: 2900, w: 1200, h: 600 }] } },
];
