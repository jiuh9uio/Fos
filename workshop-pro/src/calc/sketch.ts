/**
 * Grundriss-Zeichner: Räume als Vielecke mit beliebig vielen Wänden und Winkeln (mm, y nach unten wie auf dem Bildschirm).
 * Reine Geometrie – Wandlängen, Winkel, Fläche, Umfang, Fang auf Raster und Winkel, Wand-für-Wand-Eingabe.
 *
 * Winkel-Begriffe:
 *   Richtung einer Wand: 0° = nach rechts, 90° = nach unten (Bildschirm), im Uhrzeigersinn zunehmend.
 *   Knick beim Anfügen: um wie viel Grad die nächste Wand gegenüber der vorigen abbiegt – positiv = rechts herum.
 *   Innenwinkel einer Ecke: Winkel im Rauminneren zwischen den zwei Wänden (Rechteck: 90°, einspringende Ecke: 270°).
 */
import { CalcError } from '../core/num';
import type { Pt } from './flooring';
import type { FloorPlan } from './floorplan';
import { area as polyArea, signedArea } from './polygeo';

export interface SketchRoom {
  id: string;
  name: string;
  /** Verknüpfter Raum aus „Räume & Mängel“ */
  roomId?: string;
  /** Eckpunkte in mm, der Reihe nach (geschlossen: letzte Ecke → erste) */
  pts: Pt[];
  /** Raumhöhe in mm */
  height: number;
}
export interface FloorSketch { rooms: SketchRoom[] }

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
/** Winkel auf 0 … < 360 */
export const norm360 = (a: number) => ((a % 360) + 360) % 360;
const r1 = (v: number) => Math.round(v * 10) / 10;

export interface Wall { from: Pt; to: Pt; length: number; dir: number }
/** Wände eines geschlossenen Raums: Wand i von Ecke i zu Ecke i+1 (letzte zurück zur ersten). */
export function wallsOf(pts: Pt[]): Wall[] {
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    return { from: a, to: b, length: Math.hypot(b.x - a.x, b.y - a.y), dir: norm360(deg(Math.atan2(b.y - a.y, b.x - a.x))) };
  });
}

/** Innenwinkel je Ecke (Grad); Ecke i liegt zwischen Wand i−1 und Wand i. */
export function interiorAngles(pts: Pt[]): number[] {
  const n = pts.length;
  // Auf dem Bildschirm (y nach unten) ist eine positive Schuhformel ein Umlauf im Uhrzeigersinn
  const cw = signedArea(pts) > 0;
  const w = wallsOf(pts);
  return pts.map((_, i) => {
    const prev = w[(i - 1 + n) % n].dir, next = w[i].dir;
    const turn = norm360(next - prev); // Abbiegen im Uhrzeigersinn (rechts herum)
    // im Uhrzeigersinn umlaufen: Rechtskurve = konvexe Ecke, Innenwinkel = 180 − Rechtsknick
    const inner = cw ? 180 - (turn > 180 ? turn - 360 : turn) : 180 + (turn > 180 ? turn - 360 : turn);
    return r1(norm360(inner) || 360);
  });
}

export const roomArea = (pts: Pt[]) => polyArea(pts); // mm²
export const roomPerimeter = (pts: Pt[]) => wallsOf(pts).reduce((s, w) => s + w.length, 0); // mm

/** Schwerpunkt (für die Beschriftung). */
export function centroid(pts: Pt[]): Pt {
  const a = signedArea(pts);
  if (Math.abs(a) < 1e-9) return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
  let cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], f = p.x * q.y - q.x * p.y;
    cx += (p.x + q.x) * f; cy += (p.y + q.y) * f;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

const segCross = (a: Pt, b: Pt, c: Pt, d: Pt) => {
  const o = (p: Pt, q: Pt, r: Pt) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
/** Kreuzen sich Wände (Raum „verknotet“)? */
export function selfIntersects(pts: Pt[]): boolean {
  const n = pts.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (j === i + 1 || (i === 0 && j === n - 1)) continue;
    if (segCross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return true;
  }
  return false;
}

/** Prüft einen Raum; liefert Fehlertexte (leer = in Ordnung). */
export function checkRoom(pts: Pt[]): string[] {
  const e: string[] = [];
  if (pts.length < 3) e.push('Ein Raum braucht mindestens 3 Ecken.');
  else {
    if (wallsOf(pts).some((w) => w.length < 1)) e.push('Zwei Ecken liegen aufeinander – eine Wand hat keine Länge.');
    if (selfIntersects(pts)) e.push('Wände kreuzen sich – Ecken in der richtigen Reihenfolge setzen.');
    if (roomArea(pts) < 1e4) e.push('Der Raum hat (fast) keine Fläche.');
  }
  return e;
}

/**
 * Wandlänge ändern = Raum in Wandrichtung strecken (wie im CAD): Alle Ecken, die in Wandrichtung auf Höhe des
 * Wandendes oder dahinter liegen, rücken um die Differenz nach. So bleibt ein Rechteck ein Rechteck und beim
 * L-Raum wandert der ganze Flügel mit; die Wand selbst hat danach genau die neue Länge.
 */
export function setWallLength(pts: Pt[], i: number, length: number): Pt[] {
  if (!(length > 0)) throw new CalcError('Die Wandlänge muss größer als 0 sein.');
  const n = pts.length;
  if (i < 0 || i >= n) return pts;
  const w = wallsOf(pts)[i];
  if (w.length < 1e-9) return pts;
  const ux = (w.to.x - w.from.x) / w.length, uy = (w.to.y - w.from.y) / w.length;
  const proj = (p: Pt) => p.x * ux + p.y * uy;
  const limit = proj(w.to) - 0.5, d = length - w.length, start = i, end = (i + 1) % n;
  return pts.map((p, k) => (k === end || (k !== start && proj(p) >= limit) ? { x: p.x + ux * d, y: p.y + uy * d } : p));
}

/** Innenwinkel an Ecke i ändern (1 ≤ i ≤ n−1): die Ecken danach drehen um Ecke i mit. */
export function setCornerAngle(pts: Pt[], i: number, inner: number): Pt[] {
  const n = pts.length;
  if (i <= 0 || i >= n) return pts;
  if (!(inner > 0 && inner < 360)) throw new CalcError('Der Winkel muss zwischen 0° und 360° liegen.');
  const cur = interiorAngles(pts)[i];
  const cw = signedArea(pts) > 0;
  // größerer Innenwinkel = weniger nach innen abbiegen
  const delta = rad(cw ? cur - inner : inner - cur);
  const c = pts[i], cos = Math.cos(delta), sin = Math.sin(delta);
  return pts.map((p, k) => (k > i ? { x: c.x + (p.x - c.x) * cos - (p.y - c.y) * sin, y: c.y + (p.x - c.x) * sin + (p.y - c.y) * cos } : p));
}

/** Nächste Ecke beim Wand-für-Wand-Eingeben: Länge (mm) und Knick gegenüber der vorigen Wand (Grad, + = rechts herum). */
export function nextPoint(pts: Pt[], length: number, turn: number, startDir = 0): Pt {
  if (!(length > 0)) throw new CalcError('Bitte eine Wandlänge eingeben.');
  if (!Number.isFinite(turn)) throw new CalcError('Bitte den Winkel eingeben.');
  const last = pts[pts.length - 1] ?? { x: 0, y: 0 };
  let dir = startDir;
  if (pts.length >= 2) {
    const a = pts[pts.length - 2];
    dir = deg(Math.atan2(last.y - a.y, last.x - a.x)) + turn;
  }
  return { x: last.x + Math.cos(rad(dir)) * length, y: last.y + Math.sin(rad(dir)) * length };
}

/** Schlusswand (letzte Ecke → erste): Länge und Knick, mit dem man sie anfügen würde. */
export function closingWall(pts: Pt[]): { length: number; dir: number } | null {
  if (pts.length < 3) return null;
  const a = pts[pts.length - 1], b = pts[0];
  return { length: Math.hypot(b.x - a.x, b.y - a.y), dir: norm360(deg(Math.atan2(b.y - a.y, b.x - a.x))) };
}

/**
 * Fang beim Zeichnen mit der Maus: mit Vorgänger auf volle 15° (wenn nah dran) und Länge auf 1 cm;
 * ohne Vorgänger auf das Raster. Ecken anderer Räume (und die eigene erste Ecke) haben Vorrang.
 */
export function snapPoint(p: Pt, prev: Pt | null, opts: { grid?: number; angleStep?: number; angleTol?: number; magnets?: Pt[]; magnetTol?: number } = {}): Pt {
  const { grid = 50, angleStep = 15, angleTol = 4, magnets = [], magnetTol = 0 } = opts;
  if (magnetTol > 0) {
    let best: Pt | null = null, bd = magnetTol;
    for (const m of magnets) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d <= bd) { bd = d; best = m; } }
    if (best) return { ...best };
  }
  if (!prev) return { x: Math.round(p.x / grid) * grid, y: Math.round(p.y / grid) * grid };
  const dx = p.x - prev.x, dy = p.y - prev.y;
  const len = Math.round(Math.hypot(dx, dy) / 10) * 10;
  let a = deg(Math.atan2(dy, dx));
  const s = Math.round(a / angleStep) * angleStep;
  if (Math.abs(a - s) <= angleTol) a = s;
  let q = { x: prev.x + Math.cos(rad(a)) * len, y: prev.y + Math.sin(rad(a)) * len };
  // Flucht: auf gleicher Linie wie eine andere Ecke (senkrecht/waagerecht) einrasten – waagerechte/senkrechte Wand bleibt dabei gerade
  if (magnetTol > 0) {
    const horiz = Math.abs(q.y - prev.y) < 1e-6, vert = Math.abs(q.x - prev.x) < 1e-6;
    const fx = magnets.find((m) => Math.abs(m.x - q.x) <= magnetTol), fy = magnets.find((m) => Math.abs(m.y - q.y) <= magnetTol);
    if (fx && !vert) q = { x: fx.x, y: horiz ? prev.y : q.y };
    if (fy && !horiz) q = { x: vert ? prev.x : q.x, y: fy.y };
  }
  return q;
}

/** Rechteckiger Raum B × T ab Punkt (x, y). */
export const rectRoom = (x: number, y: number, w: number, d: number): Pt[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + d }, { x, y: y + d }];
/** L-Form: Rechteck w × d, hinten rechts fehlt eine Ecke cw × cd. Ungültige Aussparung → null. */
export function lRoom(x: number, y: number, w: number, d: number, cw: number, cd: number): Pt[] | null {
  if (!(w > 0 && d > 0 && cw > 0 && cd > 0 && cw < w && cd < d)) return null;
  return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + d - cd }, { x: x + w - cw, y: y + d - cd }, { x: x + w - cw, y: y + d }, { x, y: y + d }];
}

/** Umgebendes Rechteck mehrerer Räume. */
export function sketchBounds(rooms: { pts: Pt[] }[]): { x0: number; y0: number; x1: number; y1: number } | null {
  const all = rooms.flatMap((r) => r.pts);
  if (!all.length) return null;
  return { x0: Math.min(...all.map((p) => p.x)), y0: Math.min(...all.map((p) => p.y)), x1: Math.max(...all.map((p) => p.x)), y1: Math.max(...all.map((p) => p.y)) };
}

/** Für Projekte und Rechner: Grundriss des Raums als freie Fläche (auf 0/0 verschoben, auf mm gerundet). */
export function sketchToPlan(room: SketchRoom): FloorPlan {
  const b = sketchBounds([room])!;
  const pts = room.pts.map((p) => ({ x: Math.round(p.x - b.x0), y: Math.round(p.y - b.y0) }));
  return { rooms: [{ id: room.id, name: room.name, x: 0, y: 0, w: Math.round(b.x1 - b.x0), h: Math.round(b.y1 - b.y0), pts }], cutouts: [] };
}
