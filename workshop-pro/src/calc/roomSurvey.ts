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

/* ---------- Geführtes Aufmaß: Maß für Maß mit Beispielskizze ---------- */

/** Beispielräume zum Erklären (mm). Ecken der Reihe nach A, B, C …, im Uhrzeigersinn auf dem Bildschirm. */
export const SURVEY_SHAPES: { id: string; label: string; text: string; pts: Pt[] }[] = [
  { id: 'rechteck', label: 'Viereckig', text: '4 Ecken – auch wenn er etwas schief ist', pts: [{ x: 0, y: 0 }, { x: 4200, y: 0 }, { x: 4200, y: 3200 }, { x: 0, y: 3200 }] },
  { id: 'schraeg', label: 'Eine Ecke abgeschrägt', text: '5 Ecken – z. B. Raum, der sich verjüngt', pts: [{ x: 0, y: 0 }, { x: 3400, y: 0 }, { x: 4600, y: 1100 }, { x: 4600, y: 3200 }, { x: 0, y: 3200 }] },
  { id: 'l', label: 'L-Form', text: '6 Ecken, eine davon zeigt nach innen', pts: [{ x: 0, y: 0 }, { x: 4400, y: 0 }, { x: 4400, y: 2000 }, { x: 2600, y: 2000 }, { x: 2600, y: 3600 }, { x: 0, y: 3600 }] },
  { id: 'u', label: 'Mit Nische', text: '8 Ecken – z. B. Erker oder Nische. Ecke A so wählen, dass man von dort alle anderen Ecken sieht (sonst läuft eine Diagonale durch die Wand)', pts: [{ x: 0, y: 0 }, { x: 4800, y: 0 }, { x: 4800, y: 3400 }, { x: 3300, y: 3400 }, { x: 3300, y: 2600 }, { x: 1500, y: 2600 }, { x: 1500, y: 3400 }, { x: 0, y: 3400 }] },
];

export type SurveyStep = { kind: 'wall' | 'diag' | 'check' | 'height'; i: number; from: number; to: number; label: string; tip: string };
/** Reihenfolge der Messungen: alle Wände rundherum, dann die Diagonalen von Ecke A, beim Viereck die Kontrolle B–D, zuletzt die Höhe. */
export function surveySteps(n: number): SurveyStep[] {
  const out: SurveyStep[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.push({ kind: 'wall', i, from: i, to: j, label: `Wand von ${cornerName(i)} nach ${cornerName(j)}`, tip: i === 0 ? `Laser in Ecke ${cornerName(i)} an die Wand halten und auf Ecke ${cornerName(j)} zielen – knapp über dem Boden, wo nichts im Weg steht.` : `Weiter im Kreis: von Ecke ${cornerName(i)} zu Ecke ${cornerName(j)}.` });
  }
  for (let k = 2; k < n - 1; k++) out.push({ kind: 'diag', i: k - 2, from: 0, to: k, label: `Schräg durch den Raum: von ${cornerName(0)} nach ${cornerName(k)}`, tip: `Diese Diagonale legt die Winkel fest – so wird auch ein schiefer Raum genau. Von Ecke A quer zu Ecke ${cornerName(k)}. Steht eine Wand dazwischen (Nische, L-Form), lässt sich die Diagonale nicht messen – dann neu beginnen und eine Ecke als A wählen, von der aus alle Ecken sichtbar sind.` });
  if (n === 4) out.push({ kind: 'check', i: 0, from: 1, to: 3, label: 'Kontrolle: von B nach D', tip: 'Die zweite Diagonale prüft die Messung. Wer sie nicht messen kann, überspringt sie.' });
  out.push({ kind: 'height', i: 0, from: -1, to: -1, label: 'Raumhöhe', tip: 'Vom Boden senkrecht zur Decke – mitten im Raum.' });
  return out;
}

/** Leeres Aufmaß für n Ecken (Werte 0 = noch nicht gemessen). */
export const emptySurvey = (n: number): Survey => ({ walls: Array(n).fill(0), diags: Array(Math.max(0, n - 3)).fill(0), flips: Array(n).fill(false), check: 0, heights: [] });

/**
 * Einspringende Ecken (L-Form, Nische) richtig legen: alle Kombinationen durchprobieren und die nehmen, deren
 * nach innen zeigende Ecken zum gewählten Beispielraum passen; sonst die erste, die einen gültigen Raum ergibt.
 */
export function autoFlips(s: Survey, reflex: number[]): Survey | null {
  const n = s.walls.length, free = n - 2, want = new Set(reflex);
  let first: Survey | null = null;
  for (let m = 0; m < 1 << Math.min(free, 12); m++) {
    const flips = Array.from({ length: n }, (_, k) => k >= 2 && ((m >> (k - 2)) & 1) === 1);
    const t = { ...s, flips };
    try {
      const r = surveyPolygon(t);
      const got = r.angles.map((a, k) => (a > 180 ? k : -1)).filter((k) => k >= 0);
      if (got.length === want.size && got.every((k) => want.has(k))) return t;
      first ??= t;
    } catch { /* ungültig */ }
  }
  return first;
}
/** Nach innen zeigende Ecken eines Beispielraums. */
export function reflexCorners(pts: Pt[]): number[] {
  const n = pts.length;
  let twice = 0;
  for (let i = 0; i < n; i++) twice += pts[i].x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * pts[i].y;
  const o = Math.sign(twice);
  return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; return Math.sign((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) === -o ? i : -1; }).filter((i) => i >= 0);
}
