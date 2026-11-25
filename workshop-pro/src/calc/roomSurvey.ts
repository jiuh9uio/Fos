/**
 * Genaues Raumaufmaß (Dreiecksmessung): Wandlängen der Reihe nach plus Diagonalen von Ecke A aus.
 * Ein n-Eck ist durch n Seiten und n − 3 Diagonalen aus einer Ecke eindeutig bestimmt (Zerlegung in Dreiecke
 * A–(k−1)–k). Jede Ecke k wird als Schnitt zweier Kreise berechnet: um A mit der Diagonale (bzw. der letzten Wand)
 * und um die vorige Ecke mit der Wandlänge. Bei einspringenden Ecken (L-Form) wird die Ecke gespiegelt.
 * Beim Viereck prüft eine zweite Diagonale (B–D) die Messung. Reine Geometrie.
 */
import { CalcError } from '../core/num';
import type { Pt } from './flooring';

export interface Survey {
  /** Wandlängen in mm: Wand i verläuft von Ecke i zu Ecke i+1, die letzte zurück zu A */
  walls: number[];
  /** Diagonalen von A zu den Ecken C, D, … (Anzahl = Ecken − 3), mm */
  diags: number[];
  /** Ecke auf die andere Seite legen (einspringende Ecke); Index = Ecke */
  flips: boolean[];
  /** nur Viereck: zweite Diagonale B–D als Kontrollmaß, mm (0 = nicht gemessen) */
  check: number;
  /** Höhe je Wand in mm (leer = einheitliche Raumhöhe) */
  heights: number[];
}

export const cornerName = (i: number) => String.fromCharCode(65 + i);

export function defaultSurvey(n: number, w = 4500, h = 3600): Survey {
  if (n === 4) return { walls: [w, h, w, h], diags: [Math.round(Math.hypot(w, h))], flips: [false, false, false, false], check: 0, heights: [] };
  // regelmäßiges n-Eck als Startform
  const R = 2200, pts = Array.from({ length: n }, (_, i) => ({ x: R * Math.cos((2 * Math.PI * i) / n), y: R * Math.sin((2 * Math.PI * i) / n) }));
  const d = (a: Pt, b: Pt) => Math.round(Math.hypot(a.x - b.x, a.y - b.y));
  return { walls: pts.map((p, i) => d(p, pts[(i + 1) % n])), diags: pts.slice(2, n - 1).map((p) => d(pts[0], p)), flips: Array(n).fill(false), check: 0, heights: [] };
}

export interface SurveyResult {
  pts: Pt[];
  /** Innenwinkel je Ecke in Grad */
  angles: number[];
  /** gerechnete Diagonale B–D (Viereck) und Abweichung zum Kontrollmaß */
  checkComputed: number | null;
  checkDiff: number | null;
  area: number; // mm²
}

export function surveyPolygon(s: Survey): SurveyResult {
  const n = s.walls.length;
  if (n < 3 || n > 12) throw new CalcError('Ein Raum hat hier 3 bis 12 Ecken.');
  if (s.diags.length !== n - 3) throw new CalcError(`Für ${n} Ecken werden ${n - 3} Diagonalen von Ecke A gebraucht.`);
  s.walls.forEach((w, i) => { if (!(w > 0)) throw new CalcError(`Wand ${cornerName(i)}–${cornerName((i + 1) % n)} fehlt.`); });
  s.diags.forEach((d, i) => { if (!(d > 0)) throw new CalcError(`Diagonale A–${cornerName(i + 2)} fehlt.`); });
  const pts: Pt[] = [{ x: 0, y: 0 }, { x: s.walls[0], y: 0 }];
  for (let k = 2; k < n; k++) {
    const prev = pts[k - 1];
    const r1 = Math.hypot(prev.x, prev.y); // |A P(k−1)|
    const side = s.walls[k - 1];
    const r2 = k === n - 1 ? s.walls[n - 1] : s.diags[k - 2];
    const a = (r2 * r2 - side * side + r1 * r1) / (2 * r1);
    const h2 = r2 * r2 - a * a;
    const tol = 1e-6 * Math.max(r1, r2, side) ** 2;
    if (h2 < -tol) {
      const what = k === n - 1 ? `Wand ${cornerName(n - 1)}–A` : `Diagonale A–${cornerName(k)}`;
      throw new CalcError(`Die Maße passen nicht zusammen: Dreieck A–${cornerName(k - 1)}–${cornerName(k)} lässt sich nicht bilden. ${what} oder Wand ${cornerName(k - 1)}–${cornerName(k)} nachmessen.`);
    }
    const hh = Math.sqrt(Math.max(h2, 0));
    const ux = prev.x / r1, uy = prev.y / r1;
    const sign = s.flips[k] ? -1 : 1;
    pts.push({ x: a * ux - sign * hh * uy, y: a * uy + sign * hh * ux });
  }
  // Selbstüberschneidung prüfen
  const cross = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const [p1, p2, p3, p4] = [pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n]];
    if (cross(p1, p2, p3) * cross(p1, p2, p4) < 0 && cross(p3, p4, p1) * cross(p3, p4, p2) < 0) throw new CalcError(`Die Wände ${cornerName(i)}–${cornerName((i + 1) % n)} und ${cornerName(j)}–${cornerName((j + 1) % n)} kreuzen sich – eine Ecke liegt auf der falschen Seite. „Ecke einspringend“ umschalten oder Maße prüfen.`);
  }
  let twice = 0;
  for (let i = 0; i < n; i++) twice += pts[i].x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * pts[i].y;
  const orient = Math.sign(twice) || 1;
  const angles = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const v1 = { x: a.x - p.x, y: a.y - p.y }, v2 = { x: b.x - p.x, y: b.y - p.y };
    let ang = (Math.atan2(v1.x * v2.y - v1.y * v2.x, v1.x * v2.x + v1.y * v2.y) * 180) / Math.PI; // −180…180
    ang = ang * -orient;
    return ang < 0 ? ang + 360 : ang;
  });
  const checkComputed = n === 4 ? Math.hypot(pts[1].x - pts[3].x, pts[1].y - pts[3].y) : null;
  const checkDiff = checkComputed !== null && s.check > 0 ? s.check - checkComputed : null;
  return { pts, angles, checkComputed, checkDiff, area: Math.abs(twice) / 2 };
}

/** Wandfläche mit eigener Höhe je Wand (Mittelwert der Messungen an der Wand), m². */
export function wallAreaByHeights(walls: number[], heights: number[]): number | null {
  if (heights.length !== walls.length || !heights.every((h) => h > 0)) return null;
  return walls.reduce((s, w, i) => s + (w * heights[i]) / 1e6, 0);
}
