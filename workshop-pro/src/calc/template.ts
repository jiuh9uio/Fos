/**
 * Anreißschablonen im Maßstab 1:1 – Aufteilung auf Druckseiten.
 * Eine Schablone der Breite B wird in Streifen von höchstens `maxWidth` mm geteilt (bedruckbare Breite
 * des Papiers). Benachbarte Streifen überlappen um `overlap` mm, damit sie an den Passmarken
 * deckungsgleich aneinandergelegt werden können.
 */
import { CalcError } from '../core/num';
import type { DovetailResult, DovetailSegment } from './dovetail';

export interface Tile { index: number; x0: number; x1: number }

export function tiles(width: number, maxWidth: number, overlap = 10): Tile[] {
  if (!(width > 0) || !(maxWidth > 0)) throw new CalcError('Breite und Seitenbreite müssen größer als 0 sein.');
  if (overlap < 0 || overlap >= maxWidth) throw new CalcError('Die Überlappung muss kleiner als die Seitenbreite sein.');
  if (width <= maxWidth) return [{ index: 0, x0: 0, x1: width }];
  const step = maxWidth - overlap;
  const out: Tile[] = [];
  for (let x = 0, i = 0; x < width - 1e-9; x += step, i++) {
    out.push({ index: i, x0: x, x1: Math.min(width, x + maxWidth) });
    if (x + maxWidth >= width - 1e-9) break;
  }
  if (out.length > 40) throw new CalcError('Die Schablone ist zu breit für den Ausdruck.');
  return out;
}

/**
 * Riss für das Zinkenbrett (Blick auf das Hirnholz): Die Schwalbe ist an der Außenfläche des
 * Zinkenbretts breit und an der Innenfläche schmal. Liefert die Trapeze über die Brettdicke `thickness`.
 * Zusammengesteckt liegt die Grundlinie des Schwalbenbretts an der Innenfläche des Zinkenbretts; bei
 * Überstand ragt das Schwalbenbrett um (Zinkentiefe − Brettdicke) über die Außenfläche hinaus. Die
 * Außenfläche liegt deshalb um diesen Überstand hinter der Brettstirn – die Positionen dort werden
 * entlang der Flanke anteilig bestimmt, an der Innenfläche gelten die Maße der Grundlinie.
 */
export function pinBoardSegments(r: DovetailResult, thickness: number): DovetailSegment[] {
  const k = r.depth > 0 ? Math.max(0, r.depth - thickness) / r.depth : 0;
  const at = (end: number, base: number) => end + (base - end) * k;
  return r.segments.map((s) => ({ type: s.type, x0End: at(s.x0End, s.x0Base), x1End: at(s.x1End, s.x1Base), x0Base: s.x0Base, x1Base: s.x1Base }));
}
