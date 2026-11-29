/**
 * Unterkonstruktion für Wandverkleidungen (Paneele auf Holzlatten).
 *
 * Koordinaten: x von links, y vom Boden, alles in mm. Die Fläche ist ein Rechteck Breite × Höhe,
 * Öffnungen (Tür, Fenster …) sind Rechtecke darin.
 *
 * Annahmen (bewusst einfach, aber geometrisch sauber):
 *  - Paneele senkrecht → Traglatten waagerecht; Paneele waagerecht → Traglatten senkrecht.
 *  - Randlatten liegen bündig an beiden Rändern (Achse = halbe Lattenbreite vom Rand).
 *  - Über und unter (bzw. links und rechts von) jeder Öffnung liegt eine Rahmenlatte direkt an der Öffnungskante.
 *  - Zwischen diesen Pflicht-Latten wird gleichmäßig verteilt, so dass der Achsabstand nie größer als die Vorgabe ist.
 *  - Wo eine Öffnung eine Latte unterbricht, wird sie in Stücke geteilt. An den beiden anderen Öffnungskanten sitzt
 *    ein kurzes Querstück („Wechsel“) über die Höhe bzw. Breite der Öffnung; die unterbrochenen Latten enden davor.
 *  - Stücke, die länger als die längste kaufbare Latte sind, werden gestoßen (gleich lange Teile).
 *  - Befestigung je Stück: erster und letzter Punkt höchstens „Randabstand“ vom Ende, dazwischen höchstens
 *    „Abstand der Befestigungen“; jedes Stück bekommt mindestens 2 Punkte.
 *  - Mit Konterlattung: Grundlatten (quer) werden an der Wand verankert, die Traglatten auf jeder Kreuzung verschraubt.
 *
 * Alle Abstände sind Eingaben. Die Standardwerte der Seite sind Beispielwerte – maßgeblich ist die Verlegeanleitung der Paneele.
 */
import { CalcError, EPS, isNum } from '../core/num';
import { advise, type AdvisorResult } from './anchorAdvisor';
import type { WallId } from '../data/fischerAnchors';
import { optimizeLinear, validateLinearInput, type LinPart, type LinResult, type LinStock } from './cutting/linear';

export type OpeningKind = 'tuer' | 'fenster' | 'sonstiges';
export const OPENING_LABEL: Record<OpeningKind, string> = { tuer: 'Tür', fenster: 'Fenster', sonstiges: 'Aussparung' };

export interface Opening {
  id: string;
  kind: OpeningKind;
  /** Breite in mm */ width: number;
  /** Höhe in mm */ height: number;
  /** Abstand der linken Kante vom linken Rand der Fläche */ x: number;
  /** Abstand der Unterkante vom Boden (bei Fenstern die Brüstungshöhe) */ y: number;
}

export type PanelDir = 'senkrecht' | 'waagerecht';
/** Richtung, in der eine Latte läuft: x = waagerecht, y = senkrecht */
export type Axis = 'x' | 'y';
export type LayerId = 'trag' | 'konter';
export type PieceRole = 'rand' | 'latte' | 'rahmen' | 'wechsel';
export const ROLE_LABEL: Record<PieceRole, string> = { rand: 'Randlatte', latte: 'Latte', rahmen: 'Latte an Öffnung', wechsel: 'Wechsel (Querstück an Öffnung)' };
export const LAYER_LABEL: Record<LayerId, string> = { trag: 'Traglattung', konter: 'Konterlattung (auf der Wand)' };

export interface BattenInput {
  width: number;
  height: number;
  openings: Opening[];
  panelDir: PanelDir;
  /** Lattendicke (von der Wand weg) */ battenT: number;
  /** Lattenbreite (Ansichtsfläche) */ battenB: number;
  /** größter Achsabstand der Traglatten */ spacing: number;
  /** Abstand der Lattenenden zum Rand der Fläche */ endGap: number;
  /** kürzere Stücke werden weggelassen */ minPiece: number;
  counter: boolean;
  /** größter Achsabstand der Konterlatten */ counterSpacing: number;
  /** größter Abstand der Befestigungen entlang einer Latte */ fixSpacing: number;
  /** größter Abstand der ersten/letzten Befestigung vom Lattenende */ fixEnd: number;
  /** längste kaufbare Latte – längere Stücke werden gestoßen; 0/NaN = nicht teilen */ maxLength: number;
  /** feste Anzahl Befestigungen je Stück (≥ 2); leer/0 = nach Abstand */ fixCount?: number;
  /** Lattenachsen der Traglattung selbst gesetzt (Abstand vom Rand, mm); leer = gleichmäßig verteilt */ positions?: number[];
}

export interface Point { x: number; y: number }
export interface BattenPiece {
  id: string;
  layer: LayerId;
  role: PieceRole;
  /** Laufrichtung */ axis: Axis;
  /** Rechteck in Wandkoordinaten */ x0: number; y0: number; x1: number; y1: number;
  /** Zuschnittlänge in mm (auf ganze mm gerundet) */ length: number;
  /** Befestigungspunkte: an der Wand (Dübel/Schraube) bzw. Schrauben in die Konterlatte */
  fixings: Point[];
  /** true = Teil einer gestoßenen Latte */ joint: boolean;
}
export interface BattenLayer { id: LayerId; axis: Axis; /** Lattenachsen quer zur Laufrichtung */ positions: number[]; pieces: BattenPiece[] }
export interface BattenLayout {
  layers: BattenLayer[];
  pieces: BattenPiece[];
  /** Befestigungen in der Wand (Dübel bzw. Schrauben bei Holzwand) */
  wallFixings: number;
  /** Schrauben Traglatte → Konterlatte (nur mit Konterlattung) */
  layerScrews: number;
  /** Laufmeter je Lage in mm */
  lengthByLayer: Record<LayerId, number>;
  dropped: number;
  warnings: string[];
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const f0 = (v: number) => String(Math.round(v));

export function validateBattens(i: BattenInput): string[] {
  const e: string[] = [];
  const pos = (v: number, n: string) => { if (!isNum(v) || v <= 0) e.push(`${n} muss größer als 0 sein.`); };
  const nonneg = (v: number, n: string) => { if (!isNum(v) || v < 0) e.push(`${n} darf nicht negativ sein.`); };
  pos(i.width, 'Breite der Fläche');
  pos(i.height, 'Höhe der Fläche');
  pos(i.battenT, 'Lattendicke');
  pos(i.battenB, 'Lattenbreite');
  pos(i.spacing, 'Lattenabstand');
  if (i.counter) pos(i.counterSpacing, 'Abstand der Konterlatten');
  pos(i.fixSpacing, 'Abstand der Befestigungen');
  pos(i.fixEnd, 'Randabstand der Befestigung');
  nonneg(i.endGap, 'Abstand zum Rand');
  nonneg(i.minPiece, 'Kürzestes Stück');
  if (e.length) return e;
  if (isNum(i.spacing) && i.spacing < i.battenB) e.push('Der Lattenabstand muss größer als die Lattenbreite sein.');
  if (i.counter && i.counterSpacing < i.battenB) e.push('Der Abstand der Konterlatten muss größer als die Lattenbreite sein.');
  if (Math.min(i.width, i.height) < i.battenB) e.push('Die Fläche ist schmaler als eine Latte.');
  if (2 * i.endGap >= Math.min(i.width, i.height)) e.push('Der Abstand zum Rand ist zu groß für diese Fläche.');
  if (isNum(i.maxLength) && i.maxLength > 0 && i.maxLength < i.battenB) e.push('Die längste kaufbare Latte ist zu kurz.');
  i.openings.forEach((o, k) => {
    const n = `${OPENING_LABEL[o.kind] ?? 'Öffnung'} ${k + 1}`;
    if (!isNum(o.width) || o.width <= 0 || !isNum(o.height) || o.height <= 0) { e.push(`${n}: Breite und Höhe müssen größer als 0 sein.`); return; }
    if (!isNum(o.x) || o.x < 0 || !isNum(o.y) || o.y < 0) { e.push(`${n}: Abstände dürfen nicht negativ sein.`); return; }
    if (o.x + o.width > i.width + EPS || o.y + o.height > i.height + EPS) e.push(`${n} liegt (teilweise) außerhalb der Fläche.`);
  });
  for (let a = 0; a < i.openings.length; a++) for (let b = a + 1; b < i.openings.length; b++) {
    const p = i.openings[a], q = i.openings[b];
    if ([p.x, p.y, p.width, p.height, q.x, q.y, q.width, q.height].every(isNum) && p.x < q.x + q.width - EPS && q.x < p.x + p.width - EPS && p.y < q.y + q.height - EPS && q.y < p.y + p.height - EPS) e.push(`Öffnung ${a + 1} und ${b + 1} überschneiden sich.`);
  }
  return e;
}

/**
 * Lattenachsen über eine Spannweite: Pflicht-Achsen (Ränder, Öffnungskanten) und dazwischen gleichmäßig verteilt,
 * so dass kein Achsabstand größer als `spacing` ist. Pflicht-Achsen näher als eine Lattenbreite werden zusammengelegt.
 */
export function battenPositions(span: number, b: number, spacing: number, required: { pos: number; role: PieceRole }[] = []): { pos: number; role: PieceRole }[] {
  const lo = b / 2, hi = span - b / 2;
  const req = [{ pos: lo, role: 'rand' as PieceRole }, { pos: Math.max(lo, hi), role: 'rand' as PieceRole }, ...required.filter((r) => r.pos >= lo - EPS && r.pos <= hi + EPS)]
    .sort((p, q) => p.pos - q.pos);
  const merged: { pos: number; role: PieceRole }[] = [];
  for (const r of req) {
    const last = merged[merged.length - 1];
    if (last && r.pos - last.pos < b - EPS) {
      // Randlatte hat Vorrang (sie sitzt fest am Rand)
      if (r.role === 'rand' && last.role !== 'rand') merged[merged.length - 1] = r;
      continue;
    }
    merged.push(r);
  }
  const out: { pos: number; role: PieceRole }[] = [];
  merged.forEach((r, k) => {
    out.push(r);
    const next = merged[k + 1];
    if (!next) return;
    const gap = next.pos - r.pos;
    const n = Math.ceil(gap / spacing - 1e-9);
    for (let j = 1; j < n; j++) out.push({ pos: r.pos + (gap * j) / n, role: 'latte' });
  });
  return out;
}

/** Befestigungspunkte entlang eines Stücks (Abstand vom Stückanfang): mind. 2, Randabstand ≤ fixEnd, Abstand ≤ spacing. */
export function fixingPositions(len: number, spacing: number, endDist: number): number[] {
  if (!(len > 0)) return [];
  const e = Math.min(endDist, len / 4);
  const inner = len - 2 * e;
  const n = Math.max(2, Math.ceil(inner / spacing - 1e-9) + 1);
  return Array.from({ length: n }, (_, k) => e + (inner * k) / (n - 1));
}

/** Feste Anzahl Befestigungen gleichmäßig zwischen den Randabständen. */
export function fixedFixings(len: number, n: number, endDist: number): number[] {
  if (!(len > 0)) return [];
  const e = Math.min(endDist, len / 4), inner = len - 2 * e, k = Math.max(2, n);
  return Array.from({ length: k }, (_, j) => e + (inner * j) / (k - 1));
}

interface UV { u0: number; u1: number; v0: number; v1: number }
const toUV = (o: Opening, axis: Axis): UV => (axis === 'x' ? { u0: o.x, u1: o.x + o.width, v0: o.y, v1: o.y + o.height } : { u0: o.y, u1: o.y + o.height, v0: o.x, v1: o.x + o.width });
/** Rechteck aus Lauf- (u) und Querkoordinate (v) zurück in Wandkoordinaten */
const rectOf = (axis: Axis, u0: number, u1: number, v0: number, v1: number) => (axis === 'x' ? { x0: u0, x1: u1, y0: v0, y1: v1 } : { x0: v0, x1: v1, y0: u0, y1: u1 });

/** Intervall [a, b] ohne die Sperrbereiche */
function subtract(a: number, b: number, blocks: [number, number][]): [number, number][] {
  let parts: [number, number][] = [[a, b]];
  for (const [s, t] of blocks) {
    const next: [number, number][] = [];
    for (const [p, q] of parts) {
      if (t <= p + EPS || s >= q - EPS) { next.push([p, q]); continue; }
      if (s > p + EPS) next.push([p, s]);
      if (t < q - EPS) next.push([t, q]);
    }
    parts = next;
  }
  return parts;
}

/** Stück an die längste kaufbare Länge anpassen (stoßen) */
function splitLength(len: number, max: number): number[] {
  if (!(max > 0) || len <= max + EPS) return [len];
  const k = Math.ceil(len / max - 1e-9);
  const each = Math.min(max, Math.ceil(len / k));
  const out = Array.from({ length: k - 1 }, () => each);
  out.push(len - each * (k - 1));
  return out;
}

/**
 * Selbst gesetzte Achsen: Randlatten und Latten an Öffnungen bleiben (sie tragen die Kanten), dazu die eigenen
 * Achsen; eine eigene Achse näher als eine Lattenbreite an einer Pflicht-Achse entfällt.
 */
export function manualPositions(span: number, b: number, own: number[], required: { pos: number; role: PieceRole }[] = []): { pos: number; role: PieceRole }[] {
  const fixed = battenPositions(span, b, Infinity, required);
  const lo = b / 2, hi = span - b / 2;
  const extra = own.filter((p) => Number.isFinite(p) && p >= lo - EPS && p <= hi + EPS && fixed.every((f) => Math.abs(f.pos - p) >= b - EPS))
    .sort((x, y) => x - y).filter((p, k, a) => k === 0 || p - a[k - 1] >= b - EPS).map((pos) => ({ pos, role: 'latte' as PieceRole }));
  return [...fixed, ...extra].sort((x, y) => x.pos - y.pos);
}

function buildLayer(i: BattenInput, id: LayerId, axis: Axis, spacing: number, wechsel: boolean, warnings: string[], counter: { n: number; dropped: number }): BattenLayer {
  const b = i.battenB;
  const L = axis === 'x' ? i.width : i.height;
  const S = axis === 'x' ? i.height : i.width;
  const ops = i.openings.map((o) => toUV(o, axis));
  const required: { pos: number; role: PieceRole }[] = [];
  for (const o of ops) {
    if (o.v0 >= b - EPS) required.push({ pos: o.v0 - b / 2, role: 'rahmen' });
    if (o.v1 <= S - b + EPS) required.push({ pos: o.v1 + b / 2, role: 'rahmen' });
  }
  const pos = id === 'trag' && i.positions && i.positions.length ? manualPositions(S, b, i.positions, required) : battenPositions(S, b, spacing, required);
  const pieces: BattenPiece[] = [];
  const add = (role: PieceRole, ax: Axis, u0: number, u1: number, v0: number, v1: number) => {
    const raw = u1 - u0;
    if (raw < i.minPiece - EPS || raw <= EPS) { counter.dropped++; return; }
    let start = u0;
    const parts = splitLength(raw, i.maxLength);
    for (const len of parts) {
      pieces.push({ id: `${id}-${++counter.n}`, layer: id, role, axis: ax, ...rectOf(ax, start, start + len, v0, v1), length: Math.round(len), fixings: [], joint: parts.length > 1 });
      start += len;
    }
  };
  const lo = i.endGap, hi = L - i.endGap;
  // Wechsel an den Öffnungskanten quer zur Laufrichtung
  const wl = ops.map((o) => wechsel && o.u0 - b >= lo - EPS && o.u0 > EPS);
  const wr = ops.map((o) => wechsel && o.u1 + b <= hi + EPS && o.u1 < L - EPS);
  for (const p of pos) {
    const v0 = p.pos - b / 2, v1 = p.pos + b / 2;
    const blocks = ops.flatMap((o, k): [number, number][] => (o.v0 < v1 - EPS && o.v1 > v0 + EPS ? [[o.u0 - (wl[k] ? b : 0), o.u1 + (wr[k] ? b : 0)]] : []));
    for (const [s, t] of subtract(lo, hi, blocks)) add(p.role, axis, s, t, v0, v1);
  }
  if (wechsel) {
    const other: Axis = axis === 'x' ? 'y' : 'x';
    ops.forEach((o, k) => {
      const a = Math.max(0, o.v0), c = Math.min(S, o.v1);
      if (c - a <= EPS) return;
      // Wechsel laufen in v-Richtung; ihre Laufkoordinate ist v
      if (wl[k]) add('wechsel', other, a, c, o.u0 - b, o.u0);
      if (wr[k]) add('wechsel', other, a, c, o.u1, o.u1 + b);
    });
  }
  if (pieces.some((p) => p.joint)) warnings.push(`${LAYER_LABEL[id]}: Einige Latten sind länger als die längste kaufbare Länge und werden gestoßen. Stöße nebeneinanderliegender Latten versetzen und jedes Ende befestigen.`);
  return { id, axis, positions: pos.map((p) => p.pos), pieces };
}

const centerOf = (p: BattenPiece): Point => ({ x: (p.x0 + p.x1) / 2, y: (p.y0 + p.y1) / 2 });
function wallPoints(p: BattenPiece, i: BattenInput): Point[] {
  const c = centerOf(p);
  const along = p.axis === 'x' ? p.x1 - p.x0 : p.y1 - p.y0;
  const ds = i.fixCount && i.fixCount >= 2 ? fixedFixings(along, Math.round(i.fixCount), i.fixEnd) : fixingPositions(along, i.fixSpacing, i.fixEnd);
  return ds.map((d) => (p.axis === 'x' ? { x: r1(p.x0 + d), y: c.y } : { x: c.x, y: r1(p.y0 + d) }));
}

export function layoutBattens(i: BattenInput): BattenLayout {
  const errs = validateBattens(i);
  if (errs.length) throw new CalcError(errs[0]);
  const warnings: string[] = [];
  const counter = { n: 0, dropped: 0 };
  const topAxis: Axis = i.panelDir === 'senkrecht' ? 'x' : 'y';
  const layers: BattenLayer[] = [];
  let base: BattenLayer | null = null;
  if (i.counter) {
    base = buildLayer(i, 'konter', topAxis === 'x' ? 'y' : 'x', i.counterSpacing, false, warnings, counter);
    for (const p of base.pieces) p.fixings = wallPoints(p, i);
    layers.push(base);
  }
  const top = buildLayer(i, 'trag', topAxis, i.spacing, true, warnings, counter);
  let floating = 0;
  for (const p of top.pieces) {
    if (!base) { p.fixings = wallPoints(p, i); continue; }
    const cross: Point[] = [];
    for (const q of base.pieces) {
      const x0 = Math.max(p.x0, q.x0), x1 = Math.min(p.x1, q.x1), y0 = Math.max(p.y0, q.y0), y1 = Math.min(p.y1, q.y1);
      if (x1 - x0 > EPS && y1 - y0 > EPS) cross.push({ x: r1((x0 + x1) / 2), y: r1((y0 + y1) / 2) });
    }
    if (cross.length === 0) {
      floating++;
      // keine Kreuzung (z. B. Wechsel parallel zu den Konterlatten): an beiden Enden schräg in die Nachbarlatten schrauben
      const c = centerOf(p);
      p.fixings = p.axis === 'x' ? [{ x: p.x0, y: c.y }, { x: p.x1, y: c.y }] : [{ x: c.x, y: p.y0 }, { x: c.x, y: p.y1 }];
    } else if (cross.length === 1) {
      p.fixings = [cross[0], cross[0]];
    } else p.fixings = cross;
  }
  layers.push(top);
  if (floating) warnings.push(`${floating} Stück(e) der Traglattung kreuzen keine Konterlatte (meist Wechsel an Öffnungen): an beiden Enden schräg in die anschließenden Latten schrauben oder eine zusätzliche Konterlatte darunter setzen.`);
  if (counter.dropped) warnings.push(`${counter.dropped} sehr kurze(s) Reststück(e) unter ${f0(i.minPiece)} mm wurden weggelassen (zwischen Öffnung und Rand).`);
  const pieces = layers.flatMap((l) => l.pieces);
  const wallPieces = i.counter ? base!.pieces : top.pieces;
  const wallFixings = wallPieces.reduce((a, p) => a + p.fixings.length, 0);
  const layerScrews = i.counter ? top.pieces.reduce((a, p) => a + p.fixings.length, 0) : 0;
  const lengthByLayer: Record<LayerId, number> = { trag: 0, konter: 0 };
  for (const p of pieces) lengthByLayer[p.layer] += p.length;
  return { layers, pieces, wallFixings, layerScrews, lengthByLayer, dropped: counter.dropped, warnings };
}

/* ---------- Zuschnittliste ---------- */
export interface CutRow { layer: LayerId; length: number; qty: number; roles: PieceRole[] }
/** Gleiche Längen je Lage zusammengefasst, längste zuerst. */
export function cutList(pieces: BattenPiece[]): CutRow[] {
  const m = new Map<string, CutRow>();
  for (const p of pieces) {
    const k = `${p.layer}|${p.length}`;
    const row = m.get(k) ?? { layer: p.layer, length: p.length, qty: 0, roles: [] };
    row.qty++;
    if (!row.roles.includes(p.role)) row.roles.push(p.role);
    m.set(k, row);
  }
  return [...m.values()].sort((a, b) => (a.layer === b.layer ? b.length - a.length : a.layer === 'konter' ? -1 : 1));
}

/* ---------- Paneele ---------- */
export interface PanelInput { width: number; height: number; openings: Opening[]; coverWidth: number; panelLength: number; wastePercent: number; perPack: number }
export interface PanelResult { gross: number; openingArea: number; net: number; withWaste: number; panelArea: number; count: number; packs: number | null }
/** Paneele über die Fläche: Netto-Fläche · (1 + Zuschlag) / (Deckbreite · Länge), aufgerundet. Flächen in m². */
export function panelCount(p: PanelInput): PanelResult {
  if (!isNum(p.coverWidth) || p.coverWidth <= 0) throw new CalcError('Deckbreite muss größer als 0 sein.');
  if (!isNum(p.panelLength) || p.panelLength <= 0) throw new CalcError('Paneellänge muss größer als 0 sein.');
  if (!isNum(p.wastePercent) || p.wastePercent < 0) throw new CalcError('Zuschlag darf nicht negativ sein.');
  if (!isNum(p.width) || p.width <= 0 || !isNum(p.height) || p.height <= 0) throw new CalcError('Breite und Höhe der Fläche müssen größer als 0 sein.');
  const gross = (p.width * p.height) / 1e6;
  const openingArea = p.openings.reduce((a, o) => a + (isNum(o.width) && isNum(o.height) ? o.width * o.height : 0), 0) / 1e6;
  const net = Math.max(0, gross - openingArea);
  const withWaste = net * (1 + p.wastePercent / 100);
  const panelArea = (p.coverWidth * p.panelLength) / 1e6;
  const count = Math.ceil(withWaste / panelArea - 1e-9);
  const packs = isNum(p.perPack) && p.perPack > 0 ? Math.ceil(count / p.perPack - 1e-9) : null;
  return { gross, openingArea, net, withWaste, panelArea, count, packs };
}

/* ---------- Befestigung ---------- */
/** Menge mit Reserve, aufgerundet */
export const withReserve = (n: number, pct: number) => (n > 0 ? Math.ceil(n * (1 + (isNum(pct) && pct > 0 ? pct : 0) / 100) - 1e-9) : 0);
/** Mindest-Schraubenlänge = Lattendicke + Verankerungstiefe laut Dübel-Packung */
export const screwLength = (battenT: number, anchorDepth: number) => battenT + anchorDepth;

/**
 * Dübel-Empfehlung über den vorhandenen Dübel-Berater: flach an der Wand, Gewicht der Paneele gleichmäßig auf alle Punkte.
 * Der Berater rechnet mit höchstens 40 Punkten; bei mehr Punkten wird anteilig gerechnet (gleiche Last je Punkt).
 */
export function anchorAdvice(wall: WallId, weightKg: number, points: number): AdvisorResult {
  if (!isNum(weightKg) || weightKg <= 0) throw new CalcError('Gewicht der Paneele muss größer als 0 sein.');
  if (!Number.isInteger(points) || points < 1) throw new CalcError('Keine Befestigungspunkte.');
  const n = Math.min(points, 40);
  return advise({ wall, weight: (weightKg / points) * n, points: n, mount: 'flach', depth: 0, front: false, height: 0 });
}

/* ---------- Einkauf in Standardlängen ---------- */
export interface PurchaseRow { length: number; count: number }
export interface PurchaseResult { errors: string[]; best: LinResult | null; rows: PurchaseRow[]; bought: number; cut: number; waste: number }
/** Zuschnitt auf kaufbare Längen (1D-Optimierung). */
export function purchaseBattens(pieces: { length: number }[], stocks: number[], kerf: number): PurchaseResult {
  const byLen = new Map<number, number>();
  for (const p of pieces) byLen.set(p.length, (byLen.get(p.length) ?? 0) + 1);
  const parts: LinPart[] = [...byLen.entries()].map(([length, qty]) => ({ id: `l${length}`, name: `Latte ${length} mm`, length, qty }));
  const st: LinStock[] = [...new Set(stocks)].map((l) => ({ id: `s${l}`, name: `${l} mm`, length: l, qty: null }));
  const opt = { kerf, minRest: 0, trimStart: 0 };
  const errors = validateLinearInput(parts, st, opt);
  if (errors.length) return { errors, best: null, rows: [], bought: 0, cut: 0, waste: 0 };
  const sol = optimizeLinear(parts, st, opt);
  if (!sol.best) return { errors: sol.errors.length ? sol.errors : ['Keine Lösung gefunden.'], best: null, rows: [], bought: 0, cut: 0, waste: 0 };
  const count = new Map<number, number>();
  for (const b of sol.best.bars) count.set(b.length, (count.get(b.length) ?? 0) + 1);
  const rows = [...count.entries()].map(([length, n]) => ({ length, count: n })).sort((a, b) => b.length - a.length);
  const bought = sol.best.stats.stockLength, cut = sol.best.stats.partsLength;
  const unplaced = sol.best.unplaced.map((u) => `${u.qty} × ${u.name}: ${u.reason}`);
  return { errors: unplaced, best: sol.best, rows, bought, cut, waste: bought - cut };
}

/* ---------- Mehrere Wände ---------- */
/**
 * Anschluss einer Wand an die VORHERIGE Wand (die erste Wand hat keinen):
 *  - innen:    Innenecke 90° (die Wände umschließen den Raum, auf dessen Seite die Latten sitzen)
 *  - aussen:   Außenecke 90° (z. B. um einen Mauervorsprung herum)
 *  - gerade:   geht in gleicher Richtung weiter (180°)
 *  - getrennt: eigene Wand an anderer Stelle (in der 3D-Skizze mit Abstand daneben)
 */
export type WallJoin = 'innen' | 'aussen' | 'gerade' | 'getrennt';
export const JOINS: WallJoin[] = ['innen', 'aussen', 'gerade', 'getrennt'];
export const JOIN_LABEL: Record<WallJoin, string> = { innen: 'Innenecke', aussen: 'Außenecke', gerade: 'Gerade weiter', getrennt: 'Separat' };

export interface Wall {
  id: string;
  name: string;
  width: number;
  height: number;
  openings: Opening[];
  /** Anschluss an die vorherige Wand – bei der ersten Wand ohne Bedeutung */
  join?: WallJoin;
  /** eigener Lattenabstand nur für diese Wand (leer = gemeinsamer Wert) */
  spacing?: number;
  /** Latten dieser Wand einzeln gesetzt (Achsen vom Rand, mm) */
  positions?: number[];
}
/** Einstellungen, die für alle Wände gemeinsam gelten */
export type BattenCommon = Omit<BattenInput, 'width' | 'height' | 'openings'>;
export const wallInput = (w: Wall, c: BattenCommon): BattenInput => ({ ...c, width: w.width, height: w.height, openings: w.openings, ...(w.spacing && w.spacing > 0 ? { spacing: w.spacing } : {}), ...(w.positions && w.positions.length ? { positions: w.positions } : {}) });
export const wallName = (w: Wall, k: number) => (w.name.trim() ? w.name.trim() : `Wand ${k + 1}`);

const SURVEY = /Fläche|Öffnung|Tür|Fenster|Aussparung/;
/** Prüft jede Wand; Fehler der gemeinsamen Einstellungen erscheinen nur einmal, Wandfehler bei mehreren Wänden mit Wandnamen. */
export function validateWalls(walls: Wall[], c: BattenCommon): string[] {
  if (walls.length === 0) return ['Mindestens eine Wand anlegen.'];
  const out = new Set<string>();
  walls.forEach((w, k) => {
    for (const e of validateBattens(wallInput(w, c))) out.add(walls.length > 1 && SURVEY.test(e) ? `${wallName(w, k)}: ${e}` : e);
  });
  return [...out];
}

export type WallPiece = BattenPiece & { /** Index der Wand */ wall: number };
export interface WallLayout { wall: Wall; index: number; layout: BattenLayout }
export interface WallsLayout {
  walls: WallLayout[];
  /** alle Stücke aller Wände (ids eindeutig: „Wand-id:Stück-id“) */
  pieces: WallPiece[];
  wallFixings: number;
  layerScrews: number;
  lengthByLayer: Record<LayerId, number>;
  dropped: number;
  warnings: string[];
}

/**
 * Jede Wand wird für sich gerechnet (layoutBattens) und behält ihre eigenen Randlatten – auch in Ecken.
 * Danach werden Stücke, Befestigungen und Längen addiert.
 */
export function layoutWalls(walls: Wall[], c: BattenCommon): WallsLayout {
  const errs = validateWalls(walls, c);
  if (errs.length) throw new CalcError(errs[0]);
  const multi = walls.length > 1;
  const per = walls.map((wall, index) => ({ wall, index, layout: layoutBattens(wallInput(wall, c)) }));
  const pieces: WallPiece[] = per.flatMap((p) => p.layout.pieces.map((q) => ({ ...q, id: `${p.wall.id}:${q.id}`, wall: p.index })));
  const lengthByLayer: Record<LayerId, number> = { trag: 0, konter: 0 };
  for (const p of pieces) lengthByLayer[p.layer] += p.length;
  const warnings = [...new Set(per.flatMap((p) => p.layout.warnings.map((w) => (multi ? `${wallName(p.wall, p.index)}: ${w}` : w))))];
  return {
    walls: per, pieces, lengthByLayer, warnings,
    wallFixings: per.reduce((a, p) => a + p.layout.wallFixings, 0),
    layerScrews: per.reduce((a, p) => a + p.layout.layerScrews, 0),
    dropped: per.reduce((a, p) => a + p.layout.dropped, 0),
  };
}

export type WallCutRow = CutRow & { wall: number };
/** Zuschnittliste je Wand (Reihenfolge der Wände, darin wie cutList). Die Summe über alle Wände liefert cutList(pieces). */
export function cutListByWall(l: WallsLayout): WallCutRow[] {
  return l.walls.flatMap((w) => cutList(w.layout.pieces).map((r) => ({ ...r, wall: w.index })));
}

/**
 * Paneele über alle Wände: Flächen werden addiert, gerundet wird einmal über die Summe
 * (Reststücke einer Wand können an einer anderen verwendet werden).
 */
export function panelCountWalls(walls: Wall[], p: Omit<PanelInput, 'width' | 'height' | 'openings'>): PanelResult & { perWall: PanelResult[] } {
  if (walls.length === 0) throw new CalcError('Mindestens eine Wand anlegen.');
  const perWall = walls.map((w, k) => {
    try { return panelCount({ ...p, width: w.width, height: w.height, openings: w.openings }); } catch (e) {
      if (e instanceof CalcError && walls.length > 1) throw new CalcError(`${wallName(w, k)}: ${e.message}`);
      throw e;
    }
  });
  const sum = (f: (r: PanelResult) => number) => perWall.reduce((a, r) => a + f(r), 0);
  const gross = sum((r) => r.gross), openingArea = sum((r) => r.openingArea), net = sum((r) => r.net);
  const withWaste = net * (1 + p.wastePercent / 100);
  const panelArea = perWall[0].panelArea;
  const count = Math.ceil(withWaste / panelArea - 1e-9);
  const packs = isNum(p.perPack) && p.perPack > 0 ? Math.ceil(count / p.perPack - 1e-9) : null;
  return { gross, openingArea, net, withWaste, panelArea, count, packs, perWall };
}

/* ---------- Grundriss der Wände (für die 3D-Skizze) ---------- */
/**
 * Lage der Wände im Grundriss, x nach rechts, y zum Betrachter hin (von oben gesehen „nach unten“), mm.
 * Richtung (heading) in Grad, positiv = im Uhrzeigersinn von oben gesehen.
 * Die Wände werden so aufgezählt, wie man sie im Raum stehend von links nach rechts sieht (im Uhrzeigersinn).
 * Jede Wand läuft von ihrem linken Rand (a, x = 0 in der Wandskizze) zum rechten Rand (b); die Raumseite
 * (wo Latten und Paneele sitzen) liegt rechts der Laufrichtung, Normale n.
 *  - innen:  +90° (Wand kommt auf die Raumseite herum – die Wände umschließen den Raum)
 *  - aussen: −90°
 *  - gerade: 0°
 *  - getrennt: gleiche Richtung, mit Abstand SEPARATE_GAP neben der vorherigen Wand
 */
export const JOIN_TURN: Record<WallJoin, number> = { innen: 90, aussen: -90, gerade: 0, getrennt: 0 };
export const SEPARATE_GAP = 800;
export interface PlanWall { a: Point; b: Point; heading: number; /** Einheitsvektor Laufrichtung */ d: Point; /** Normale zur Raumseite */ n: Point }
export function wallPlan(walls: Pick<Wall, 'width' | 'join'>[]): PlanWall[] {
  const out: PlanWall[] = [];
  let heading = 0, at: Point = { x: 0, y: 0 };
  walls.forEach((w, k) => {
    const join = k > 0 ? w.join ?? 'innen' : null;
    if (join) heading = (((heading + JOIN_TURN[join]) % 360) + 360) % 360;
    const rad = (heading * Math.PI) / 180;
    const d = { x: Math.round(Math.cos(rad) * 1e12) / 1e12, y: Math.round(Math.sin(rad) * 1e12) / 1e12 };
    if (join === 'getrennt') at = { x: at.x + d.x * SEPARATE_GAP, y: at.y + d.y * SEPARATE_GAP };
    const len = isNum(w.width) && w.width > 0 ? w.width : 0;
    const b = { x: at.x + d.x * len, y: at.y + d.y * len };
    out.push({ a: at, b, heading, d, n: { x: -d.y || 0, y: d.x } });
    at = b;
  });
  return out;
}

/* ---------- Material der Unterkonstruktion ---------- */
export type BattenMaterial = 'holz' | 'alu' | 'stahl' | 'wpc';
/**
 * Was je Material anders ist: Bezeichnung im Einkauf, Querschnitte, Lieferlängen (veränderbare Beispielwerte),
 * Befestigung. Maße und Befestigung stets nach Angabe des Systemherstellers.
 */
export const BATTEN_MATERIALS: { id: BattenMaterial; label: string; text: string; piece: string; stocks: number[]; wallFix: string; panelFix: string; sections: { id: string; label: string; t: number; b: number }[] }[] = [
  { id: 'holz', label: 'Holz', text: 'Klassisch, leicht zu bearbeiten – innen und (mit Holzschutz) außen', piece: 'Latte', stocks: [2500, 3000, 4000],
    wallFix: 'Holzschrauben bzw. Dübel mit Schraube', panelFix: 'Klammern, Krallen oder Schrauben laut Paneel-Anleitung',
    sections: [{ id: 'd24x48', label: 'Dachlatte 24 × 48 mm', t: 24, b: 48 }, { id: 'd30x50', label: 'Latte 30 × 50 mm', t: 30, b: 50 }, { id: 'd40x60', label: 'Latte 40 × 60 mm', t: 40, b: 60 }] },
  { id: 'alu', label: 'Aluminium', text: 'Formstabil, rostet nicht – feuchte Räume und Fassade', piece: 'Alu-Profil', stocks: [3000, 4000, 6000],
    wallFix: 'Wandhalter bzw. Dübel mit Schraube laut Systemhersteller', panelFix: 'Bohrschrauben, Nieten oder Clips laut System',
    sections: [] },
  { id: 'stahl', label: 'Metall (CD-Profil)', text: 'Trockenbau-Profil aus verzinktem Stahl – gerade und leicht', piece: 'CD-Profil', stocks: [2600, 3000, 4000],
    wallFix: 'Direktabhänger bzw. Dübel laut Trockenbau-System', panelFix: 'Schnellbauschrauben bzw. laut Paneel-Anleitung',
    sections: [{ id: 'cd60', label: 'CD-Profil 60 × 27 mm', t: 27, b: 60 }] },
  { id: 'wpc', label: 'WPC / Kunststoff', text: 'Feuchtebeständig – meist im Außenbereich', piece: 'WPC-Profil', stocks: [2200, 4000],
    wallFix: 'Dübel mit Schraube laut Systemhersteller', panelFix: 'Clips laut System',
    sections: [] },
];
export const materialOf = (m: BattenMaterial) => BATTEN_MATERIALS.find((x) => x.id === m) ?? BATTEN_MATERIALS[0];
