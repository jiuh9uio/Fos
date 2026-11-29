/**
 * Geführtes Messen außerhalb des Raum-Aufmaßes: Wandfläche, Nische, Tür/Fenster. Handwerksregel: an mehreren
 * Stellen messen – Wände und Nischen sind selten gerade. Für eine Verkleidung zählt das größte Maß (alles muss
 * bedeckt sein), für einen Einbau in eine Nische das kleinste (es muss überall passen). Reine Logik.
 */
export type MeasureLine = { dir: 'h' | 'v' | 'd'; at: number; part?: 'tuer' | 'fenster' };
export interface MeasureStep { key: string; label: string; tip: string; line: MeasureLine; optional?: boolean }
export interface MeasurePlan { id: string; title: string; intro: string; sketch: 'wand' | 'nische' | 'tuer' | 'fenster'; steps: MeasureStep[] }

const three = (what: 'Breite' | 'Höhe', key: string, dir: 'h' | 'v', places: [string, string, string]): MeasureStep[] =>
  places.map((p, k) => ({ key: `${key}${k + 1}`, label: `${what} ${p}`, tip: k === 0 ? (dir === 'h' ? 'Laser an die eine Wandseite halten, auf die andere zielen.' : 'Laser auf den Boden stellen, nach oben zur Decke messen.') : 'Gleich messen, nur an einer anderen Stelle.', line: { dir, at: [0.15, 0.5, 0.85][k] } }));

export const WALL_PLAN: MeasurePlan = {
  id: 'wand', title: 'Wandfläche messen', sketch: 'wand',
  intro: 'Breite und Höhe je an drei Stellen – das größte Maß wird übernommen, damit die Verkleidung überall reicht.',
  steps: [...three('Breite', 'b', 'h', ['unten', 'in der Mitte', 'oben']), ...three('Höhe', 'h', 'v', ['links', 'in der Mitte', 'rechts'])],
};
export const NICHE_PLAN: MeasurePlan = {
  id: 'nische', title: 'Nische messen', sketch: 'nische',
  intro: 'Breite und Höhe je an drei Stellen, Tiefe an zwei – das kleinste Maß wird übernommen, damit der Einbau überall passt.',
  steps: [...three('Breite', 'b', 'h', ['unten', 'in der Mitte', 'oben']), ...three('Höhe', 'h', 'v', ['links', 'in der Mitte', 'rechts']),
    { key: 't1', label: 'Tiefe links', tip: 'Von der Vorderkante bis zur Rückwand.', line: { dir: 'd', at: 0.15 } }, { key: 't2', label: 'Tiefe rechts', tip: 'Auf der anderen Seite noch einmal.', line: { dir: 'd', at: 0.85 } }],
};
export const DOOR_PLAN: MeasurePlan = {
  id: 'tuer', title: 'Tür messen', sketch: 'tuer', intro: 'Rohbau- bzw. Lichtmaß der Öffnung und wo sie in der Wand sitzt.',
  steps: [
    { key: 'w', label: 'Breite der Tür', tip: 'Von Laibung zu Laibung (bzw. Außenkante Zarge).', line: { dir: 'h', at: 0.5, part: 'tuer' } },
    { key: 'hh', label: 'Höhe der Tür', tip: 'Vom Boden bis zur Oberkante.', line: { dir: 'v', at: 0.5, part: 'tuer' } },
    { key: 'x', label: 'Abstand von links', tip: 'Von der linken Wandecke bis zur Tür.', line: { dir: 'h', at: 0.92 } },
  ],
};
export const WINDOW_PLAN: MeasurePlan = {
  id: 'fenster', title: 'Fenster messen', sketch: 'fenster', intro: 'Größe der Öffnung, Abstand von links und Brüstungshöhe.',
  steps: [
    { key: 'w', label: 'Breite des Fensters', tip: 'Von Laibung zu Laibung.', line: { dir: 'h', at: 0.5, part: 'fenster' } },
    { key: 'hh', label: 'Höhe des Fensters', tip: 'Von der Fensterbank bis zum Sturz.', line: { dir: 'v', at: 0.5, part: 'fenster' } },
    { key: 'x', label: 'Abstand von links', tip: 'Von der linken Wandecke bis zum Fenster.', line: { dir: 'h', at: 0.92 } },
    { key: 'y', label: 'Brüstungshöhe', tip: 'Vom Boden bis zur Unterkante des Fensters.', line: { dir: 'v', at: 0.1, part: 'fenster' } },
  ],
};

export interface MeasureResult { width?: number; height?: number; depth?: number; spreadW: number; spreadH: number; spreadD: number; x?: number; y?: number }
const pick = (v: Record<string, number>, prefix: string) => Object.entries(v).filter(([k, x]) => k.startsWith(prefix) && /\d$/.test(k) && x > 0).map(([, x]) => x);
const spread = (xs: number[]) => (xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : 0);
/** Ergebnis: Wand = größtes Maß, Nische = kleinstes; Öffnungen direkt. spread = Unterschied zwischen den Messstellen. */
export function measureResult(plan: MeasurePlan, v: Record<string, number>): MeasureResult {
  if (plan.id === 'tuer' || plan.id === 'fenster') return { width: v.w, height: v.hh, x: v.x, y: plan.id === 'tuer' ? 0 : v.y, spreadW: 0, spreadH: 0, spreadD: 0 };
  const f = plan.id === 'nische' ? Math.min : Math.max;
  const b = pick(v, 'b'), h = pick(v, 'h'), t = pick(v, 't');
  return { width: b.length ? f(...b) : undefined, height: h.length ? f(...h) : undefined, depth: t.length ? f(...t) : undefined, spreadW: spread(b), spreadH: spread(h), spreadD: spread(t) };
}
