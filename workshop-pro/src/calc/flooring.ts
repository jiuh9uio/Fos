/**
 * Bodenverlegung: Raumgeometrie, Fischgrät-Verlegeplan und Dielen-/Schiffsbodenverlegung.
 *
 * Raum: Rechteck Länge (x) × Breite (y), optional mit rechteckiger Aussparung in der Ecke
 * (x = max, y = max) → L-Form. Die Dehnfuge wird rundum von der Verlegefläche abgezogen.
 *
 * Fischgrät (90°, Stab L × B): Im achsparallelen Musterkoordinatensystem (u, v) liegen
 *   Stab A (waagerecht):  [0, L] × [0, B]       + a · (B, −B) + b · (L, L)
 *   Stab B (senkrecht):   [L, L + B] × [0, L]   + a · (B, −B) + b · (L, L)
 * Diese beiden Stäbe mit dem Gitter (B, −B), (L, L) parkettieren die Ebene lückenlos (Zellfläche 2·L·B).
 * Klassische Verlegung: Muster um 45° gedreht, sodass die Zickzack-Bahnen parallel zur Wand laufen;
 * Bahnbreite = L / √2, Versatz je Stab in Laufrichtung = B · √2.
 * Jeder Stab wird gegen die Raumfläche geschnitten (Sutherland-Hodgman); die Zeichnung zeigt genau diese Polygone.
 */
import { CalcError, EPS, requireNonNegative, requirePositive } from '../core/num';

export interface Pt { x: number; y: number }
export interface Box { x0: number; y0: number; x1: number; y1: number }

export interface Room {
  length: number;
  width: number;
  /** Aussparung in der Ecke (0 = rechteckiger Raum) */
  cutLength: number;
  cutWidth: number;
}

/** Verlegefläche als disjunkte Rechtecke, um die Dehnfuge `gap` eingerückt. */
export function roomBoxes(room: Room, gap: number): Box[] {
  requirePositive(room.length, 'Raumlänge');
  requirePositive(room.width, 'Raumbreite');
  requireNonNegative(room.cutLength, 'Aussparung Länge');
  requireNonNegative(room.cutWidth, 'Aussparung Breite');
  requireNonNegative(gap, 'Dehnfuge');
  const hasCut = room.cutLength > 0 && room.cutWidth > 0;
  if (hasCut && (room.cutLength >= room.length || room.cutWidth >= room.width)) throw new CalcError('Die Aussparung muss kleiner als der Raum sein.');
  const x0 = gap, y0 = gap, x1 = room.length - gap, y1 = room.width - gap;
  if (x1 - x0 <= 0 || y1 - y0 <= 0) throw new CalcError('Die Dehnfuge ist größer als der Raum.');
  if (!hasCut) return [{ x0, y0, x1, y1 }];
  const xc = room.length - room.cutLength - gap;
  const yc = room.width - room.cutWidth - gap;
  if (xc <= x0 || yc <= y0) throw new CalcError('Aussparung und Dehnfuge lassen keine Verlegefläche übrig.');
  return [{ x0, y0, x1, y1: yc }, { x0, y0: yc, x1: xc, y1 }];
}

export const boxesArea = (boxes: Box[]) => boxes.reduce((a, b) => a + (b.x1 - b.x0) * (b.y1 - b.y0), 0);

export function polyArea(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    s += p[i].x * q.y - q.x * p[i].y;
  }
  return Math.abs(s) / 2;
}

/** Sutherland-Hodgman: konvexes Polygon gegen achsparalleles Rechteck schneiden. */
export function clipToBox(poly: Pt[], b: Box): Pt[] {
  const edges: [(p: Pt) => number, number, 1 | -1][] = [
    [(p) => p.x, b.x0, 1], [(p) => p.x, b.x1, -1], [(p) => p.y, b.y0, 1], [(p) => p.y, b.y1, -1],
  ];
  let out = poly;
  for (const [get, lim, sign] of edges) {
    if (out.length === 0) break;
    const inp = out;
    out = [];
    for (let i = 0; i < inp.length; i++) {
      const c = inp[i], n = inp[(i + 1) % inp.length];
      const dc = (get(c) - lim) * sign, dn = (get(n) - lim) * sign;
      if (dc >= 0) out.push(c);
      if ((dc >= 0) !== (dn >= 0)) {
        const t = dc / (dc - dn);
        out.push({ x: c.x + t * (n.x - c.x), y: c.y + t * (n.y - c.y) });
      }
    }
  }
  return out;
}

export type HerringboneAlign = 'auto' | 'spitze' | 'bahn';

export interface HerringboneInput {
  room: Room;
  gap: number;
  plankLength: number;
  plankWidth: number;
  /** Laufrichtung der Zickzack-Bahnen: entlang der Raumlänge (x) oder der Raumbreite (y) */
  direction: 'laenge' | 'breite';
  /** true = Stäbe parallel zu den Wänden (Muster läuft diagonal durch den Raum) */
  diagonal: boolean;
  /** Ausrichtung quer zur Laufrichtung: Zickzack-Spitze oder Bahnmitte auf Raummitte */
  align: HerringboneAlign;
  wastePercent: number;
}

export interface PlankPiece {
  kind: 'A' | 'B';
  full: boolean;
  area: number;
  polys: Pt[][];
}

export interface HerringboneLayout {
  align: 'spitze' | 'bahn';
  pieces: PlankPiece[];
  fullA: number; fullB: number; cutA: number; cutB: number;
  laidArea: number;
  /** Breite des Randstreifens zwischen Wand und nächster Musterachse (quer zur Laufrichtung) */
  edgeStrip: number;
}

export interface HerringboneResult extends HerringboneLayout {
  boxes: Box[];
  netArea: number;
  stripWidth: number;
  stepLength: number;
  /** Stäbe je Sorte inkl. Zuschlag (jeder angeschnittene Stab zählt als ganzer Stab) */
  needA: number; needB: number;
  /** rechnerische Untergrenze: Fläche / Stabfläche */
  minPlanks: number;
  purchaseArea: number;
  alternatives: { align: 'spitze' | 'bahn'; planks: number; edgeStrip: number }[];
  steps: string[];
  warnings: string[];
}

const MAX_PLANKS = 60000;

function layout(i: HerringboneInput, boxes: Box[], align: 'spitze' | 'bahn'): HerringboneLayout {
  const L = i.plankLength, W = i.plankWidth;
  const bx0 = Math.min(...boxes.map((b) => b.x0)), by0 = Math.min(...boxes.map((b) => b.y0));
  const bx1 = Math.max(...boxes.map((b) => b.x1)), by1 = Math.max(...boxes.map((b) => b.y1));
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
  const r = Math.SQRT1_2;
  const strip = L * r;
  // Musterpunkt (u, v) → Raumkoordinaten
  let map: (u: number, v: number) => Pt;
  let crossExtent: number;
  if (i.diagonal) {
    map = (u, v) => ({ x: cx + u - L / 2, y: cy + v - L / 2 });
    crossExtent = 0;
  } else {
    // c = quer zur Laufrichtung, s = in Laufrichtung. Achse einer Zickzack-Spitze liegt bei c = B/(2·√2) + k·L/√2.
    const spine = W / (2 * Math.SQRT2);
    const off = align === 'spitze' ? spine : spine + strip / 2;
    const alongX = i.direction === 'laenge';
    crossExtent = alongX ? by1 - by0 : bx1 - bx0;
    map = (u, v) => {
      const c = (u + v) * r - off;
      const s = (u - v) * r;
      return alongX ? { x: bx0 + s, y: cy + c } : { x: cx + c, y: by0 + s };
    };
  }
  const diag = Math.hypot(bx1 - bx0, by1 - by0);
  const na = Math.ceil(diag / (W * (i.diagonal ? 1 : Math.SQRT2))) + 3;
  const nb = Math.ceil(diag / (L * (i.diagonal ? 1 : Math.SQRT2))) + 3;
  if ((2 * na + 1) * (2 * nb + 1) * 2 > MAX_PLANKS * 8) throw new CalcError('Zu viele Stäbe für die Berechnung – größere Stäbe oder kleineren Raum wählen.');
  const full = L * W;
  const pieces: PlankPiece[] = [];
  const stats = { fullA: 0, fullB: 0, cutA: 0, cutB: 0, laidArea: 0 };
  for (let a = -na; a <= na; a++) {
    for (let b = -nb; b <= nb; b++) {
      const ou = a * W + b * L, ov = -a * W + b * L;
      const rects: ['A' | 'B', number, number, number, number][] = [
        ['A', ou, ov, ou + L, ov + W],
        ['B', ou + L, ov, ou + L + W, ov + L],
      ];
      for (const [kind, u0, v0, u1, v1] of rects) {
        const poly = [map(u0, v0), map(u1, v0), map(u1, v1), map(u0, v1)];
        const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y);
        if (Math.max(...xs) <= bx0 || Math.min(...xs) >= bx1 || Math.max(...ys) <= by0 || Math.min(...ys) >= by1) continue;
        const polys: Pt[][] = [];
        let area = 0;
        for (const box of boxes) {
          const c = clipToBox(poly, box);
          const ar = c.length >= 3 ? polyArea(c) : 0;
          if (ar > 1e-3) {
            polys.push(c);
            area += ar;
          }
        }
        if (!polys.length) continue;
        const isFull = area >= full - 1e-3;
        // Ganze Stäbe als ein Polygon führen (auch wenn sie über die Nahtstelle der L-Form reichen)
        pieces.push({ kind, full: isFull, area, polys: isFull ? [poly] : polys });
        stats.laidArea += area;
        if (kind === 'A') isFull ? stats.fullA++ : stats.cutA++;
        else isFull ? stats.fullB++ : stats.cutB++;
        if (pieces.length > MAX_PLANKS) throw new CalcError('Zu viele Stäbe für die Berechnung – größere Stäbe oder kleineren Raum wählen.');
      }
    }
  }
  // Abstand der Wand zur nächsten Zickzack-Achse
  let edgeStrip = 0;
  if (!i.diagonal) {
    const half = crossExtent / 2;
    const first = align === 'spitze' ? 0 : strip / 2;
    const m = (((half - first) % strip) + strip) % strip;
    edgeStrip = half < first ? half : m;
  }
  return { align, pieces, ...stats, edgeStrip };
}

export function herringbone(i: HerringboneInput): HerringboneResult {
  const L = requirePositive(i.plankLength, 'Stablänge');
  const W = requirePositive(i.plankWidth, 'Stabbreite');
  requireNonNegative(i.wastePercent, 'Verschnittzuschlag');
  if (W >= L) throw new CalcError('Die Stablänge muss größer als die Stabbreite sein.');
  const boxes = roomBoxes(i.room, i.gap);
  const netArea = boxesArea(boxes);
  const cand = i.diagonal ? [layout(i, boxes, 'spitze')] : [layout(i, boxes, 'spitze'), layout(i, boxes, 'bahn')];
  const count = (l: HerringboneLayout) => l.fullA + l.fullB + l.cutA + l.cutB;
  let chosen: HerringboneLayout;
  if (i.diagonal || i.align === 'spitze') chosen = cand[0];
  else if (i.align === 'bahn') chosen = cand[1];
  else {
    // Empfehlung: breiterer Randstreifen (keine schmalen Splitter an der Wand), bei Gleichstand weniger Stäbe
    const minStrip = (l: HerringboneLayout) => Math.min(l.edgeStrip, L * Math.SQRT1_2 - l.edgeStrip);
    chosen = [...cand].sort((x, y) => (Math.abs(minStrip(y) - minStrip(x)) > 1 ? minStrip(y) - minStrip(x) : count(x) - count(y)))[0];
  }
  const f = 1 + i.wastePercent / 100;
  const needA = Math.ceil((chosen.fullA + chosen.cutA) * f - 1e-9);
  const needB = Math.ceil((chosen.fullB + chosen.cutB) * f - 1e-9);
  const strip = L * Math.SQRT1_2;
  const warnings: string[] = [];
  if (Math.abs(chosen.laidArea - netArea) > Math.max(1, netArea * 1e-6)) warnings.push('Interne Prüfung: Die Summe der Stabflächen weicht von der Raumfläche ab – Ergebnis nicht verwenden.');
  const ratio = L / W;
  if (Math.abs(ratio - Math.round(ratio)) > 0.02) warnings.push(`Stablänge ist kein ganzes Vielfaches der Breite (${String(Math.round(ratio * 100) / 100).replace('.', ',')}). Das klassische Fischgrätmuster geht dann auf, zusammengesetzte Muster (z. B. Doppelfischgrät, Würfel) aber nicht.`);
  if (!i.diagonal && Math.min(chosen.edgeStrip, strip - chosen.edgeStrip) < 30 && chosen.edgeStrip > 0.5) warnings.push('An der Wand entstehen sehr schmale Anschnitte (< 30 mm). Andere Ausrichtung wählen oder das Muster seitlich versetzen.');
  const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
  return {
    ...chosen, boxes, netArea, stripWidth: strip, stepLength: W * Math.SQRT2, needA, needB,
    minPlanks: Math.ceil(netArea / (L * W) - 1e-9),
    purchaseArea: (needA + needB) * L * W,
    alternatives: cand.map((c) => ({ align: c.align, planks: count(c), edgeStrip: c.edgeStrip })),
    steps: [
      `Verlegefläche (abzüglich Dehnfuge) = ${fm(netArea / 1e6, 3)} m²`,
      `Bahnbreite = L / √2 = ${fm(L)} / 1,4142 = ${fm(strip)} mm; Versatz je Stab = B · √2 = ${fm(W * Math.SQRT2)} mm`,
      `Rechnerische Untergrenze = Fläche / (L · B) = ${fm(netArea, 0)} / ${fm(L * W, 0)} = ${Math.ceil(netArea / (L * W) - 1e-9)} Stäbe`,
      `Verlegeplan: ${chosen.fullA + chosen.fullB} ganze + ${chosen.cutA + chosen.cutB} angeschnittene Stäbe = ${count(chosen)}`,
      `Bedarf = (ganze + angeschnittene) · (1 + ${fm(i.wastePercent)} %) → A: ${needA}, B: ${needB}`,
    ],
    warnings,
  };
}

/* ---------- Dielen / Schiffsboden (parallele Reihen) ---------- */

export interface PlankRowInput {
  room: Room;
  gap: number;
  plankLength: number;
  plankWidth: number;
  direction: 'laenge' | 'breite';
  /** Mindestlänge von Anfangs- und Endstücken */
  minPiece: number;
  /** Mindestbreite der ersten/letzten Reihe */
  minRowWidth: number;
  wastePercent: number;
}

export interface RowSegment { x: number; length: number; fromOffcut: boolean }
export interface PlankRow { y: number; width: number; x0: number; length: number; segments: RowSegment[] }

export interface PlankRowResult {
  boxes: Box[];
  netArea: number;
  rows: PlankRow[];
  rowCount: number;
  firstRowWidth: number;
  lastRowWidth: number;
  planksUsed: number;
  need: number;
  purchaseArea: number;
  /** Koordinaten sind in Verlegerichtung gedreht: true = Reihen laufen entlang der Raumbreite */
  swapped: boolean;
  steps: string[];
  warnings: string[];
}

export function plankRows(i: PlankRowInput): PlankRowResult {
  const PL = requirePositive(i.plankLength, 'Dielenlänge');
  const PW = requirePositive(i.plankWidth, 'Dielenbreite');
  const minPiece = requireNonNegative(i.minPiece, 'Mindeststücklänge');
  const minRow = requireNonNegative(i.minRowWidth, 'Mindestreihenbreite');
  requireNonNegative(i.wastePercent, 'Verschnittzuschlag');
  if (minPiece >= PL) throw new CalcError('Die Mindeststücklänge muss kleiner als die Dielenlänge sein.');
  const swapped = i.direction === 'breite';
  // Für Verlegung entlang der Breite Raum spiegeln (x ↔ y); die L-Form bleibt erhalten.
  const room: Room = swapped ? { length: i.room.width, width: i.room.length, cutLength: i.room.cutWidth, cutWidth: i.room.cutLength } : i.room;
  const boxes = roomBoxes(room, i.gap);
  const netArea = boxesArea(boxes);
  const y0 = boxes[0].y0;
  const y1 = Math.max(...boxes.map((b) => b.y1));
  const B = y1 - y0;
  let rowCount = Math.ceil(B / PW - 1e-9);
  let first = PW;
  let last = B - (rowCount - 1) * PW;
  const warnings: string[] = [];
  if (rowCount > 1 && last < minRow - EPS) {
    // erste und letzte Reihe gleich breit zuschneiden
    first = last = (B - (rowCount - 2) * PW) / 2;
    warnings.push(`Die letzte Reihe wäre schmaler als ${minRow} mm. Erste und letzte Reihe werden deshalb gleich breit zugeschnitten.`);
  }
  if (rowCount === 1) first = last = B;
  if (rowCount > 5000) throw new CalcError('Zu viele Reihen für die Berechnung.');

  const rows: PlankRow[] = [];
  let planksUsed = 0;
  let offcut = 0;
  let y = y0;
  for (let r = 0; r < rowCount; r++) {
    const w = r === 0 ? first : r === rowCount - 1 ? last : PW;
    // Reihe liegt in der L-Form ggf. im schmaleren Teil (maßgeblich: größte Länge, die die Reihe berührt)
    const touching = boxes.filter((b) => b.y0 < y + w - EPS && b.y1 > y + EPS);
    const x0 = Math.min(...touching.map((b) => b.x0));
    const len = Math.max(...touching.map((b) => b.x1)) - x0;
    const segments: RowSegment[] = [];
    let pos = 0;
    // Anfang mit Reststück der Vorreihe, wenn es lang genug ist und kein zu kurzes Endstück erzeugt
    if (offcut >= minPiece - EPS && offcut < len - EPS) {
      const rest = (len - offcut) % PL;
      if (rest < EPS || rest >= minPiece - EPS) {
        segments.push({ x: 0, length: offcut, fromOffcut: true });
        pos = offcut;
      }
    }
    offcut = 0;
    if (pos === 0 && len > PL) {
      // Endstück prüfen: zu kurz → Anfangsdiele kürzen
      const rest = len % PL;
      if (rest > EPS && rest < minPiece) {
        const start = Math.max(minPiece, PL - (minPiece - rest));
        segments.push({ x: 0, length: start, fromOffcut: false });
        planksUsed++;
        pos = start;
      }
    }
    while (pos < len - EPS) {
      const piece = Math.min(PL, len - pos);
      segments.push({ x: pos, length: piece, fromOffcut: false });
      planksUsed++;
      if (piece < PL - EPS) offcut = PL - piece;
      pos += piece;
    }
    rows.push({ y, width: w, x0, length: len, segments });
    y += w;
  }
  const need = Math.ceil(planksUsed * (1 + i.wastePercent / 100) - 1e-9);
  const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
  if (boxes.length > 1) warnings.push('L-förmiger Raum: Reihen im schmaleren Raumteil sind entsprechend kürzer gerechnet. Sägefugen sind nicht berücksichtigt.');
  return {
    boxes, netArea, rows, rowCount, firstRowWidth: first, lastRowWidth: last, planksUsed, need, purchaseArea: need * PL * PW, swapped,
    steps: [
      `Verlegebreite = ${fm(B)} mm; Reihen = aufrunden(${fm(B)} / ${fm(PW)}) = ${rowCount}`,
      `Letzte Reihe = ${fm(B)} − ${rowCount - 1} · ${fm(PW)} = ${fm(B - (rowCount - 1) * PW)} mm`,
      `Verlegung reihenweise simuliert: Reststück einer Reihe beginnt die nächste, wenn es ≥ ${fm(minPiece)} mm ist → ${planksUsed} Dielen`,
      `Bedarf = ${planksUsed} · (1 + ${fm(i.wastePercent)} %) = ${need} Dielen`,
    ],
    warnings,
  };
}
