/**
 * Sägeführung: spielt die Schnittfolge einer belegten Platte nach und liefert je Schnitt
 * das Werkstück, das gerade auf der Säge liegt, das Anschlagmaß und die beiden entstehenden Stücke.
 *
 * Grundlage ist ausschließlich die Schnittfolge des Optimierers (durchgehende Guillotine-Schnitte):
 * Jeder Schnitt teilt genau ein vorhandenes Stück über dessen ganze Länge. Findet sich zu einem Schnitt
 * kein solches Stück, bricht die Führung mit einem Fehler ab, statt etwas zu erfinden.
 */
import { CalcError } from '../../core/num';
import type { Cut, Placement, Rect, SheetLayout } from './panel';

export type PieceKind = 'teil' | 'zwischen' | 'rest' | 'abfall';
export interface PieceInfo {
  kind: PieceKind;
  /** fertiges Teil (kind = 'teil') */
  part?: Placement;
  /** Anzahl der Teile, die noch in diesem Stück stecken */
  count: number;
}

export interface SawStep {
  index: number;
  cut: Cut;
  /** true = Schnitt parallel zur Plattenlänge (x) */
  horizontal: boolean;
  /** Werkstück vor dem Schnitt */
  piece: Rect;
  /** Stück an der Bezugskante (kleinere Koordinate) – sein Maß quer zum Schnitt ist das Anschlagmaß */
  a: Rect;
  /** Stück jenseits der Sägefuge; null, wenn dort nur Sägespäne bleiben */
  b: Rect | null;
  /** Fertigmaß von Stück a quer zum Schnitt (ohne Sägefuge) */
  fence: number;
  aInfo: PieceInfo;
  bInfo: PieceInfo | null;
}

const TOL = 1e-6;
const inside = (p: Rect, r: Rect) => p.x >= r.x - TOL && p.y >= r.y - TOL && p.x + p.w <= r.x + r.w + TOL && p.y + p.h <= r.y + r.h + TOL;

function classify(r: Rect, sheet: SheetLayout): PieceInfo {
  const parts = sheet.placements.filter((p) => inside(p, r));
  if (parts.length === 1 && Math.abs(parts[0].w - r.w) < TOL && Math.abs(parts[0].h - r.h) < TOL) return { kind: 'teil', part: parts[0], count: 1 };
  if (parts.length > 0) return { kind: 'zwischen', count: parts.length };
  return { kind: sheet.remnants.some((m) => inside(m, r)) ? 'rest' : 'abfall', count: 0 };
}

export function sawSteps(sheet: SheetLayout, kerf: number, trim: number): SawStep[] {
  const pieces: Rect[] = [{ x: trim, y: trim, w: sheet.length - 2 * trim, h: sheet.width - 2 * trim }];
  const steps: SawStep[] = [];
  sheet.cuts.forEach((cut, index) => {
    const horizontal = Math.abs(cut.y1 - cut.y2) < TOL;
    const pos = horizontal ? cut.y1 : cut.x1;
    const from = horizontal ? Math.min(cut.x1, cut.x2) : Math.min(cut.y1, cut.y2);
    const len = horizontal ? Math.abs(cut.x2 - cut.x1) : Math.abs(cut.y2 - cut.y1);
    const pi = pieces.findIndex((p) => (horizontal
      ? pos > p.y + TOL && pos < p.y + p.h + kerf / 2 + TOL && Math.abs(p.x - from) < TOL && Math.abs(p.w - len) < TOL
      : pos > p.x + TOL && pos < p.x + p.w + kerf / 2 + TOL && Math.abs(p.y - from) < TOL && Math.abs(p.h - len) < TOL));
    if (pi < 0) throw new CalcError(`Schnitt ${cut.seq} lässt sich keinem Werkstück zuordnen – Sägeführung für diese Platte nicht verfügbar.`);
    const piece = pieces[pi];
    const a: Rect = horizontal ? { x: piece.x, y: piece.y, w: piece.w, h: pos - kerf / 2 - piece.y } : { x: piece.x, y: piece.y, w: pos - kerf / 2 - piece.x, h: piece.h };
    const bRaw: Rect = horizontal
      ? { x: piece.x, y: pos + kerf / 2, w: piece.w, h: piece.y + piece.h - (pos + kerf / 2) }
      : { x: pos + kerf / 2, y: piece.y, w: piece.x + piece.w - (pos + kerf / 2), h: piece.h };
    const b = bRaw.w > TOL && bRaw.h > TOL ? bRaw : null;
    pieces.splice(pi, 1, a, ...(b ? [b] : []));
    steps.push({ index, cut, horizontal, piece, a, b, fence: horizontal ? a.h : a.w, aInfo: classify(a, sheet), bInfo: b ? classify(b, sheet) : null });
  });
  return steps;
}
