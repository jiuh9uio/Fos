/**
 * Parkett-Verlegemuster als periodische Parkettierungen.
 *
 * Jedes Muster besteht aus einer oder mehreren Lagen. Eine Lage ist eine Elementarzelle (Liste von Stab-Polygonen
 * in Musterkoordinaten, mm) mit zwei Gittervektoren t1, t2. Die Zelle wird über das Gitter wiederholt, um den
 * Musterwinkel gedreht, auf die Raummitte gelegt und jeder Stab gegen die Verlegefläche geschnitten
 * (Sutherland-Hodgman, wie beim Fischgrät in flooring.ts). Gezeichnet werden genau diese Polygone.
 *
 * Selbstkontrolle: Die Summe der geschnittenen Stabflächen muss der Verlegefläche entsprechen. Damit fallen
 * Lücken oder Überdeckungen einer Musterdefinition sofort auf (zusätzlich in den Tests je Muster geprüft).
 *
 * Es werden nur geometrische Mengen ermittelt. Mindeststücklängen, Sortierung und Verlegevorgaben des Herstellers
 * sind nicht Teil der Rechnung.
 */
import { CalcError, requireNonNegative, requirePositive } from '../core/num';
import { boxesArea, clipToBox, polyArea, roomBoxes, type Box, type Pt, type Room } from './flooring';
import { clipConvex, polyBox } from './polygeo';
import { withWaste } from './tiles';

export type PatternId =
  | 'fischgraet1' | 'fischgraet2' | 'fischgraet3'
  | 'chevron45' | 'chevron60'
  | 'englisch' | 'drittel' | 'parallel'
  | 'wuerfel' | 'flecht' | 'leiter' | 'altdeutsch';

export interface PatternKind {
  key: string;
  label: string;
  /** Zuschnittmaße eines Stücks */
  length: number;
  width: number;
  /** Fläche eines Stücks in mm² */
  area: number;
}

interface CellPoly { kind: string; tone: 0 | 1 | 2; pts: Pt[] }
interface Layer { polys: CellPoly[]; t1: Pt; t2: Pt }

export interface PatternGeometry {
  layers: Layer[];
  kinds: PatternKind[];
  /** Grunddrehung in Grad, damit das Muster bei „entlang der Raumlänge“ wie üblich liegt */
  baseAngle: number;
  /** Musterpunkt, der auf die Raummitte gelegt wird (Symmetrieachse des Musters) */
  anchor: Pt;
  /** Kennmaße des Musters für die Anzeige */
  info: { label: string; value: number }[];
}

export interface PatternMeta {
  id: PatternId;
  name: string;
  group: 'Fischgrät' | 'Verbände' | 'Würfel & Flechtmuster';
  description: string;
}

/** Katalog der berechenbaren Muster (Beschreibung = das, was die Rechnung tatsächlich legt). */
export const PATTERNS: PatternMeta[] = [
  { id: 'fischgraet1', name: 'Fischgrät einfach', group: 'Fischgrät', description: 'Stäbe einzeln im 90°-Winkel, Kopf an Längskante.' },
  { id: 'fischgraet2', name: 'Doppelfischgrät', group: 'Fischgrät', description: 'Je zwei Stäbe nebeneinander im Fischgrät.' },
  { id: 'fischgraet3', name: 'Dreifachfischgrät', group: 'Fischgrät', description: 'Je drei Stäbe nebeneinander im Fischgrät.' },
  { id: 'chevron45', name: 'Französisches Fischgrät 45°', group: 'Fischgrät', description: 'Stabenden auf 45° geschnitten, Spitzen stoßen in einer geraden Naht (Chevron, Öffnung 90°).' },
  { id: 'chevron60', name: 'Französisches Fischgrät 60°', group: 'Fischgrät', description: 'Stabenden auf 60° geschnitten, flacheres V (Öffnung 120°), auch „ungarische Spitze“.' },
  { id: 'englisch', name: 'Englischer Verband', group: 'Verbände', description: 'Parallele Reihen, jede Reihe um die halbe Stablänge versetzt.' },
  { id: 'drittel', name: 'Verband mit Drittelversatz', group: 'Verbände', description: 'Parallele Reihen, jede Reihe um ein Drittel der Stablänge versetzt (treppenförmig).' },
  { id: 'parallel', name: 'Parallelverband', group: 'Verbände', description: 'Stäbe nebeneinander ohne Versatz, Kopffugen laufen durch.' },
  { id: 'altdeutsch', name: 'Altdeutscher Verband', group: 'Verbände', description: 'Stabpaare, dazwischen ein quer liegender Riegel; Reihen halb versetzt.' },
  { id: 'leiter', name: 'Leitermuster', group: 'Verbände', description: 'Querliegende Stäbe als Sprossen zwischen durchlaufenden Längsstäben.' },
  { id: 'wuerfel', name: 'Würfelmuster', group: 'Würfel & Flechtmuster', description: 'Quadrate aus parallelen Stäben, abwechselnd um 90° gedreht (Schachbrett, auch als Mosaik).' },
  { id: 'flecht', name: 'Flechtmuster mit Würfel', group: 'Würfel & Flechtmuster', description: 'Vier Stäbe umlaufen ein kleines Quadrat (Flechtboden).' },
];

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const stab = (L: number, W: number, label = 'Stab', key = 'A'): PatternKind => ({ key, label, length: L, width: W, area: L * W });

/** Geometrie eines Musters für Stablänge L und Stabbreite W (mm). */
export function patternGeometry(id: PatternId, L: number, W: number): PatternGeometry {
  requirePositive(L, 'Stablänge');
  requirePositive(W, 'Stabbreite');
  // Reihenverbände funktionieren auch mit quadratischen Formaten (Fliesen); alle anderen Muster brauchen L > B
  if (W >= L && !(id === 'englisch' || id === 'drittel' || id === 'parallel')) throw new CalcError('Die Stablänge muss größer als die Stabbreite sein.');
  switch (id) {
    case 'fischgraet1':
    case 'fischgraet2':
    case 'fischgraet3': {
      const n = id === 'fischgraet1' ? 1 : id === 'fischgraet2' ? 2 : 3;
      if (L <= n * W) throw new CalcError(`Für dieses Muster muss die Stablänge größer als ${n} × Stabbreite sein.`);
      const polys: CellPoly[] = [];
      for (let k = 0; k < n; k++) {
        polys.push({ kind: 'A', tone: 0, pts: rect(0, k * W, L, (k + 1) * W) });
        polys.push({ kind: 'B', tone: 1, pts: rect(L + k * W, 0, L + (k + 1) * W, L) });
      }
      return {
        layers: [{ polys, t1: { x: n * W, y: -n * W }, t2: { x: L, y: L } }],
        kinds: [stab(L, W, 'Stab links', 'A'), stab(L, W, 'Stab rechts', 'B')],
        baseAngle: 45, anchor: { x: (n * W) / 2, y: 0 },
        info: [{ label: 'Bahnbreite', value: L * Math.SQRT1_2 }, { label: 'Versatz je Stabgruppe', value: n * W * Math.SQRT2 }],
      };
    }
    case 'chevron45':
    case 'chevron60': {
      const a = ((id === 'chevron45' ? 45 : 60) * Math.PI) / 180;
      const b = L * Math.sin(a), h = L * Math.cos(a), s = W / Math.sin(a);
      return {
        layers: [{
          polys: [
            { kind: 'A', tone: 0, pts: [{ x: 0, y: 0 }, { x: b, y: h }, { x: b, y: h + s }, { x: 0, y: s }] },
            { kind: 'B', tone: 1, pts: [{ x: b, y: h }, { x: 2 * b, y: 0 }, { x: 2 * b, y: s }, { x: b, y: h + s }] },
          ],
          t1: { x: 2 * b, y: 0 }, t2: { x: 0, y: s },
        }],
        kinds: [stab(L, W, 'Stab links (Schrägschnitt)', 'A'), stab(L, W, 'Stab rechts (Schrägschnitt)', 'B')],
        baseAngle: 90, anchor: { x: b, y: h },
        info: [{ label: 'Bahnbreite', value: b }, { label: 'Versatz je Stab', value: s }],
      };
    }
    case 'englisch':
    case 'drittel':
    case 'parallel': {
      const f = id === 'englisch' ? 1 / 2 : id === 'drittel' ? 1 / 3 : 0;
      return {
        layers: [{ polys: [{ kind: 'A', tone: 0, pts: rect(0, 0, L, W) }], t1: { x: L, y: 0 }, t2: { x: f * L, y: W } }],
        kinds: [stab(L, W)], baseAngle: 0, anchor: { x: L / 2, y: W / 2 },
        info: [{ label: 'Versatz je Reihe', value: f * L }],
      };
    }
    case 'wuerfel': {
      const n = Math.round(L / W);
      if (n < 2 || Math.abs(L - n * W) > 0.5) throw new CalcError('Würfelmuster: Die Stablänge muss ein ganzes Vielfaches der Stabbreite sein (z. B. 5 × 70 mm = 350 mm).');
      const S = n * W;
      const polys: CellPoly[] = [];
      for (let k = 0; k < n; k++) {
        polys.push({ kind: 'A', tone: 0, pts: rect(0, k * W, S, (k + 1) * W) });
        polys.push({ kind: 'A', tone: 1, pts: rect(S + k * W, 0, S + (k + 1) * W, S) });
      }
      return {
        layers: [{ polys, t1: { x: 2 * S, y: 0 }, t2: { x: S, y: S } }],
        kinds: [stab(S, W)], baseAngle: 0, anchor: { x: 0, y: 0 },
        info: [{ label: 'Würfelkante', value: S }],
      };
    }
    case 'flecht': {
      const P = L + W, q = L - W;
      return {
        layers: [{
          polys: [
            { kind: 'A', tone: 0, pts: rect(0, 0, L, W) },
            { kind: 'A', tone: 1, pts: rect(L, 0, P, L) },
            { kind: 'A', tone: 0, pts: rect(W, L, P, P) },
            { kind: 'A', tone: 1, pts: rect(0, W, W, P) },
            { kind: 'C', tone: 2, pts: rect(W, W, L, L) },
          ],
          t1: { x: P, y: 0 }, t2: { x: 0, y: P },
        }],
        kinds: [stab(L, W), { key: 'C', label: 'Würfel (Quadrat)', length: q, width: q, area: q * q }],
        baseAngle: 0, anchor: { x: P / 2, y: P / 2 },
        info: [{ label: 'Rapport', value: P }, { label: 'Würfelkante', value: q }],
      };
    }
    case 'leiter':
      return {
        layers: [
          { polys: [{ kind: 'A', tone: 0, pts: rect(0, 0, L, W) }], t1: { x: L + W, y: 0 }, t2: { x: 0, y: W } },
          { polys: [{ kind: 'A', tone: 1, pts: rect(L, 0, L + W, L) }], t1: { x: L + W, y: 0 }, t2: { x: 0, y: L } },
        ],
        kinds: [stab(L, W)], baseAngle: 90, anchor: { x: L / 2, y: 0 },
        info: [{ label: 'Bahnbreite (Sprosse + Holm)', value: L + W }],
      };
    case 'altdeutsch':
      return {
        layers: [{
          polys: [
            { kind: 'A', tone: 0, pts: rect(0, 0, L, W) },
            { kind: 'A', tone: 0, pts: rect(0, W, L, 2 * W) },
            { kind: 'C', tone: 1, pts: rect(L, 0, L + W, 2 * W) },
          ],
          t1: { x: L + W, y: 0 }, t2: { x: (L + W) / 2, y: 2 * W },
        }],
        kinds: [stab(L, W), { key: 'C', label: 'Riegel (quer)', length: 2 * W, width: W, area: 2 * W * W }],
        baseAngle: 0, anchor: { x: L / 2, y: W },
        info: [{ label: 'Rapport in Reihenrichtung', value: L + W }],
      };
  }
}

export interface PatternInput {
  pattern: PatternId;
  room: Room;
  gap: number;
  plankLength: number;
  plankWidth: number;
  direction: 'laenge' | 'breite';
  /** Muster zusätzlich um 45° gedreht (Diagonalverlegung) */
  diagonal: boolean;
  /** Verschiebung des Musters gegenüber der Raummitte in Raumkoordinaten (mm) */
  offsetX: number;
  offsetY: number;
  wastePercent: number;
  /** Verlegefläche als disjunkte Rechtecke (Grundriss-Planer); ersetzt Raum und Dehnfuge */
  boxes?: Box[];
  /** Verlegefläche als konvexe, gegen den Uhrzeigersinn orientierte Teilflächen (Grundrisse mit schrägen Wänden) */
  parts?: Pt[][];
}

export interface PatternPiece { kind: string; tone: 0 | 1 | 2; full: boolean; area: number; polys: Pt[][]; /** ungeschnittener Umriss des Stücks */ outline: Pt[] }
export interface KindCount extends PatternKind { full: number; cut: number; need: number }

export interface PatternResult {
  boxes: Box[];
  netArea: number;
  laidArea: number;
  pieces: PatternPiece[];
  kinds: KindCount[];
  /** Summe ganze / angeschnittene Stücke im Plan */
  full: number;
  cut: number;
  purchaseArea: number;
  angle: number;
  info: { label: string; value: number }[];
  steps: string[];
  warnings: string[];
}

const MAX_PIECES = 60000;

export function layPattern(i: PatternInput): PatternResult {
  requireNonNegative(i.wastePercent, 'Verschnittzuschlag');
  if (!Number.isFinite(i.offsetX) || !Number.isFinite(i.offsetY)) throw new CalcError('Die Musterverschiebung muss eine Zahl sein.');
  const geo = patternGeometry(i.pattern, i.plankLength, i.plankWidth);
  const parts = i.parts && i.parts.length ? i.parts.map((p) => ({ p, b: polyBox(p) })) : null;
  const boxes = parts ? [] : i.boxes ?? roomBoxes(i.room, i.gap);
  if (!parts && boxes.length === 0) throw new CalcError('Keine Verlegefläche vorhanden.');
  const netArea = parts ? parts.reduce((a, x) => a + polyArea(x.p), 0) : boxesArea(boxes);
  const ext = parts ? parts.map((x) => x.b) : boxes;
  const bx0 = Math.min(...ext.map((b) => b.x0)), by0 = Math.min(...ext.map((b) => b.y0));
  const bx1 = Math.max(...ext.map((b) => b.x1)), by1 = Math.max(...ext.map((b) => b.y1));
  const cx = (bx0 + bx1) / 2 + i.offsetX, cy = (by0 + by1) / 2 + i.offsetY;
  const angle = geo.baseAngle + (i.direction === 'breite' ? 90 : 0) + (i.diagonal ? 45 : 0);
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const map = (p: Pt): Pt => {
    const dx = p.x - geo.anchor.x, dy = p.y - geo.anchor.y;
    return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
  };
  const unmap = (q: Pt): Pt => {
    const dx = q.x - cx, dy = q.y - cy;
    return { x: geo.anchor.x + dx * cos + dy * sin, y: geo.anchor.y - dx * sin + dy * cos };
  };
  const corners = [{ x: bx0, y: by0 }, { x: bx1, y: by0 }, { x: bx1, y: by1 }, { x: bx0, y: by1 }].map(unmap);

  const pieces: PatternPiece[] = [];
  const counts = new Map(geo.kinds.map((k) => [k.key, { full: 0, cut: 0 }]));
  let laidArea = 0;
  for (const layer of geo.layers) {
    const { t1, t2 } = layer;
    const det = t1.x * t2.y - t1.y * t2.x;
    if (Math.abs(det) < 1e-9) throw new CalcError('Interner Fehler: Mustergitter ist entartet.');
    // Gitterkoordinaten eines Punktes: p = a·t1 + b·t2
    const lat = (p: Pt) => ({ a: (p.x * t2.y - p.y * t2.x) / det, b: (t1.x * p.y - t1.y * p.x) / det });
    const cl = corners.map(lat);
    const cellPts = layer.polys.flatMap((p) => p.pts).map(lat);
    const ma = Math.ceil(Math.max(...cellPts.map((c) => Math.abs(c.a)))) + 1;
    const mb = Math.ceil(Math.max(...cellPts.map((c) => Math.abs(c.b)))) + 1;
    const a0 = Math.floor(Math.min(...cl.map((c) => c.a))) - ma, a1 = Math.ceil(Math.max(...cl.map((c) => c.a))) + ma;
    const b0 = Math.floor(Math.min(...cl.map((c) => c.b))) - mb, b1 = Math.ceil(Math.max(...cl.map((c) => c.b))) + mb;
    if ((a1 - a0 + 1) * (b1 - b0 + 1) * layer.polys.length > MAX_PIECES * 8) throw new CalcError('Zu viele Stäbe für die Berechnung – größere Stäbe oder kleineren Raum wählen.');
    for (let a = a0; a <= a1; a++) {
      for (let b = b0; b <= b1; b++) {
        const ox = a * t1.x + b * t2.x, oy = a * t1.y + b * t2.y;
        for (const cp of layer.polys) {
          const poly = cp.pts.map((p) => map({ x: p.x + ox, y: p.y + oy }));
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const p of poly) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          if (maxX <= bx0 || minX >= bx1 || maxY <= by0 || minY >= by1) continue;
          const polys: Pt[][] = [];
          let area = 0;
          if (parts) {
            for (const part of parts) {
              if (maxX <= part.b.x0 || minX >= part.b.x1 || maxY <= part.b.y0 || minY >= part.b.y1) continue;
              const c = clipConvex(poly, part.p);
              const ar = c.length >= 3 ? polyArea(c) : 0;
              if (ar > 1e-3) {
                polys.push(c);
                area += ar;
              }
            }
          }
          for (const box of boxes) {
            const c = clipToBox(poly, box);
            const ar = c.length >= 3 ? polyArea(c) : 0;
            if (ar > 1e-3) {
              polys.push(c);
              area += ar;
            }
          }
          if (!polys.length) continue;
          const isFull = area >= polyArea(poly) - 1e-3;
          pieces.push({ kind: cp.kind, tone: cp.tone, full: isFull, area, polys: isFull ? [poly] : polys, outline: poly });
          laidArea += area;
          const c = counts.get(cp.kind)!;
          if (isFull) c.full++;
          else c.cut++;
          if (pieces.length > MAX_PIECES) throw new CalcError('Zu viele Stäbe für die Berechnung – größere Stäbe oder kleineren Raum wählen.');
        }
      }
    }
  }
  /*
   * Bedarf: Jeder angeschnittene Stab ist im Plan schon als eigenes Stück gezählt – darauf noch den Verschnittzuschlag
   * zu rechnen, zählt den Zuschnitt doppelt. Darum: Zuschlag (Bruch, Fehlschnitt) nur auf die ganzen Stäbe.
   * Reihenverbände (Englisch, Drittel, Parallel, gerade verlegt): Reststücke wandern wie beim Verlegen in die nächste
   * Reihe – Zuschnitte werden nach Länge aus möglichst wenigen Stäben geschnitten (absteigend, erster passender Rest).
   */
  const rowPattern = ['englisch', 'drittel', 'parallel'].includes(i.pattern) && Math.abs(((angle % 90) + 90) % 90) < 1e-6;
  const cutStock = (k: PatternKind) => {
    const cuts = pieces.filter((pc) => pc.kind === k.key && !pc.full);
    if (!rowPattern) return cuts.length;
    // nur in der Länge gekürzte Stücke (volle Breite) lassen sich aus Resten schneiden; in der Breite geschnittene brauchen einen eigenen Stab
    const dims = cuts.map((pc) => { const xs = pc.polys.flat().map((q) => q.x), ys = pc.polys.flat().map((q) => q.y); const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); return { short: Math.min(w, h), long: Math.max(w, h) }; });
    const own = dims.filter((d) => Math.abs(d.short - k.width) > 0.5).length;
    const lens = dims.filter((d) => Math.abs(d.short - k.width) <= 0.5).map((d) => d.long).sort((a, b) => b - a);
    const rest: number[] = [];
    let n = own;
    for (const l of lens) {
      const j = rest.findIndex((r) => r >= l - 0.5);
      if (j >= 0) rest[j] -= l; else { n++; rest.push(k.length - l); }
    }
    return n;
  };
  const kinds: KindCount[] = geo.kinds.map((k) => {
    const c = counts.get(k.key)!;
    return { ...k, ...c, need: withWaste(c.full, i.wastePercent) + cutStock(k) };
  });
  const full = kinds.reduce((s, k) => s + k.full, 0), cut = kinds.reduce((s, k) => s + k.cut, 0);
  const purchaseArea = kinds.reduce((s, k) => s + k.need * k.area, 0);
  const warnings: string[] = [];
  if (Math.abs(laidArea - netArea) > Math.max(1, netArea * 1e-6)) warnings.push('Interne Prüfung: Die Summe der Stabflächen weicht von der Verlegefläche ab – Ergebnis nicht verwenden.');
  const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
  return {
    boxes, netArea, laidArea, pieces, kinds, full, cut, purchaseArea, angle: ((angle % 360) + 360) % 360, info: geo.info,
    steps: [
      `Verlegefläche (abzüglich Dehnfuge) = ${fm(netArea / 1e6, 3)} m²`,
      `Muster um ${fm(((angle % 180) + 180) % 180, 0)}° gedreht auf die Raummitte gelegt${i.offsetX || i.offsetY ? `, verschoben um ${fm(i.offsetX)} / ${fm(i.offsetY)} mm` : ''}; jeder Stab an der Verlegefläche geschnitten`,
      `Verlegeplan: ${full} ganze + ${cut} angeschnittene Stücke = ${full + cut}`,
      ...kinds.map((k) => `${k.label}: ${k.full} ganze · (1 + ${fm(i.wastePercent)} %) + ${k.cut} Zuschnitte${rowPattern ? ' (Reste wiederverwendet)' : ''} → ${k.need} Stück`),
      `Kontrolle: Summe der Stabflächen = ${fm(laidArea / 1e6, 3)} m²`,
    ],
    warnings,
  };
}
