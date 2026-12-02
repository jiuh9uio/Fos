/**
 * Modul „Messen“: ein Aufmaß (Wand, Boden oder Raum) erfassen und die Maße an die Rechner übergeben, zu denen es passt.
 * Eine Wand geht nur an Wand-Rechner, ein Boden nur an Boden-Rechner, ein Raum an beide. Die Übergabe nutzt dieselben
 * Wege wie der Projekt-Assistent (`draftsFor`), damit es nur eine Stelle gibt, die die Rechner befüllt.
 */
import { CalcError } from '../core/num';
import type { Pt } from './flooring';
import type { FloorPlan } from './floorplan';
import type { MeasurePlan } from './guidedMeasure';
import { collectionDraft, draftsFor, roomFigures, type Opening, type RoomSpec } from './projectWizard';

export type MeasureKind = 'wand' | 'boden' | 'raum';
/** Tür oder Fenster; bei einer Wand auf Wunsch mit Lage: x = Abstand von links, y = Höhe über dem Boden (Brüstung). */
export type MOpening = Opening & { x?: number; y?: number };
export interface Measurement {
  id: string; kind: MeasureKind; name: string; date: string;
  /** Wand: Breite × Höhe · Boden/Raum: Länge × Breite (mm) */ a: number; b: number;
  /** Raumhöhe (nur Raum) */ height: number;
  /** Diagonalen des Bodens zur Kontrolle der Rechtwinkligkeit (optional) */ d1: number; d2: number;
  /** freie Form aus dem genauen Aufmaß Wand für Wand (optional, ersetzt a × b) */ pts?: Pt[];
  openings: MOpening[]; note: string;
}
export const KIND_LABEL: Record<MeasureKind, string> = { wand: 'Wand', boden: 'Boden', raum: 'Raum' };
export const emptyMeasurement = (kind: MeasureKind): Omit<Measurement, 'id' | 'date'> => ({ kind, name: '', a: NaN, b: NaN, height: NaN, d1: NaN, d2: NaN, openings: [], note: '' });

/** Boden geführt messen: Länge und Breite je an drei Stellen, das größte Maß zählt. */
export const FLOOR_PLAN: MeasurePlan = {
  id: 'boden', title: 'Boden messen', sketch: 'wand',
  intro: 'Du schaust von oben auf den Boden. Länge und Breite je an drei Stellen – das größte Maß wird übernommen, damit das Material überall reicht.',
  steps: [
    ...(['an der einen Wand', 'in der Mitte', 'an der anderen Wand'] as const).map((p, k) => ({ key: `b${k + 1}`, label: `Länge ${p}`, tip: k === 0 ? 'Laser an die eine Stirnwand halten, auf die gegenüberliegende zielen.' : 'Gleich messen, nur an einer anderen Stelle.', line: { dir: 'h' as const, at: [0.15, 0.5, 0.85][k] } })),
    ...(['an der einen Wand', 'in der Mitte', 'an der anderen Wand'] as const).map((p, k) => ({ key: `h${k + 1}`, label: `Breite ${p}`, tip: k === 0 ? 'Jetzt quer dazu, von Längswand zu Längswand.' : 'Gleich messen, nur an einer anderen Stelle.', line: { dir: 'v' as const, at: [0.15, 0.5, 0.85][k] } })),
  ],
};

const ok = (v: number) => Number.isFinite(v) && v > 0;
/** Sind alle Öffnungen einer Wand mit Lage gemessen? (dann passt die Übergabe ohne Nacharbeit) */
export const openingsPlaced = (m: Pick<Measurement, 'openings'>) => m.openings.every((o) => typeof o.x === 'number' && Number.isFinite(o.x));
export function measureError(m: Pick<Measurement, 'kind' | 'a' | 'b' | 'height' | 'pts' | 'openings'>): string | null {
  const [la, lb] = m.kind === 'wand' ? ['Breite', 'Höhe'] : ['Länge', 'Breite'];
  if (!m.pts?.length) { if (!ok(m.a)) return `Bitte die ${la} eintragen.`; if (!ok(m.b)) return `Bitte die ${lb} eintragen.`; }
  if (m.kind === 'raum' && !ok(m.height)) return 'Bitte die Raumhöhe eintragen.';
  for (const o of m.openings) if (!(ok(o.w) && ok(o.h) && Number.isInteger(o.count) && o.count >= 1)) return 'Türen und Fenster brauchen Breite, Höhe und eine ganze Anzahl.';
  if (m.kind === 'wand') for (const o of m.openings) { if (typeof o.x === 'number' && Number.isFinite(o.x) && (o.x < 0 || o.x + o.w > m.a + 0.5)) return 'Eine Öffnung liegt mit ihrem Abstand von links außerhalb der Wand.'; if (typeof o.y === 'number' && Number.isFinite(o.y) && (o.y < 0 || o.y + o.h > m.b + 0.5)) return 'Eine Öffnung ragt über die Wandhöhe hinaus.'; }
  if (m.kind === 'wand' && m.openings.reduce((s, o) => s + o.w * o.h * o.count, 0) >= m.a * m.b) return 'Die Öffnungen sind größer als die Wand.';
  return null;
}
const plan = (m: Measurement): FloorPlan => ({ rooms: [{ id: 'r1', name: m.name || KIND_LABEL[m.kind], x: 0, y: 0, w: m.a, h: m.b, ...(m.pts?.length ? { pts: m.pts } : {}) }], cutouts: [] });
const spec = (m: Measurement): RoomSpec => ({ plan: plan(m), height: ok(m.height) ? m.height : 2500, openings: m.openings });

export interface Figures { area: number; net: number; perimeter: number; wall: number | null; ceiling: number | null; openingArea: number; /** Abweichung der Diagonalen in mm; null = nicht gemessen */ skew: number | null; diagonal: number | null }
/** Kennzahlen des Aufmaßes: Flächen in m², Längen in m. */
export function figures(m: Measurement): Figures {
  const e = measureError(m); if (e) throw new CalcError(e);
  const openingArea = m.openings.reduce((s, o) => s + (o.w * o.h * o.count) / 1e6, 0);
  if (m.kind === 'wand') { const area = (m.a * m.b) / 1e6; return { area, net: area - openingArea, perimeter: (2 * (m.a + m.b)) / 1000, wall: null, ceiling: null, openingArea, skew: null, diagonal: null }; }
  const f = roomFigures(spec(m));
  const both = ok(m.d1) && ok(m.d2) && !m.pts?.length;
  return { area: f.floor, net: f.floor, perimeter: f.perimeter, wall: m.kind === 'raum' ? f.wall : null, ceiling: m.kind === 'raum' ? f.ceiling : null, openingArea, skew: both ? Math.abs(m.d1 - m.d2) : null, diagonal: m.pts?.length ? null : Math.hypot(m.a, m.b) };
}
/** Hinweis zur Rechtwinkligkeit aus den beiden Diagonalen (Faustwert: bis 5 mm je Meter Diagonale unauffällig). */
export function skewHint(f: Figures): { level: 'ok' | 'warn'; text: string } | null {
  if (f.skew === null || f.diagonal === null) return null;
  const limit = Math.max(5, (f.diagonal / 1000) * 5);
  return f.skew <= limit ? { level: 'ok', text: `Diagonalen unterscheiden sich um ${Math.round(f.skew)} mm – der Boden ist praktisch rechtwinklig (Faustwert: bis 5 mm je Meter Diagonale).` }
    : { level: 'warn', text: `Diagonalen unterscheiden sich um ${Math.round(f.skew)} mm – der Boden ist nicht rechtwinklig. Für Fliesen und Dielen besser „Genaue Form mit Winkeln“ messen.` };
}

export interface Target { id: string; label: string; text: string; path: string; modules: string[] }
const T = (id: string, label: string, text: string, path: string, modules: string[]): Target => ({ id, label, text, path, modules });
const WALL_TARGETS = [
  T('verkleiden', 'Unterkonstruktion', 'Wand verkleiden: Lattung, Zuschnitt, Dübel', '/unterkonstruktion', ['unterkonstruktion']),
  T('trennwand', 'Trockenbau – Wand', 'Platten, Profile und Schrauben für diese Wandfläche', '/trockenbau', ['trockenbau']),
  T('wandfarbe', 'Farbe', 'Wandfläche ohne Öffnungen als Anstrichfläche', '/bau?rechner=farbe', ['bau']),
  T('wandfliesen', 'Wandfliesen', 'Wandfläche ohne Öffnungen als Fliesenfläche', '/bau?rechner=fliesen', ['bau']),
  T('wandtapete', 'Tapete', 'Wandbreite und Höhe für den Tapetenbedarf', '/bau?rechner=tapete', ['bau']),
];
const FLOOR_TARGETS = [
  T('boden', 'Bodenplaner', 'Fliesen, Parkett, Laminat: Verlegeplan auf diesem Grundriss', '/boden', ['boden-planer', 'boden']),
  T('terrasse', 'Terrasse', 'Dielen, Unterkonstruktion und Schrauben für diese Fläche', '/boden', ['boden']),
  T('abhaengen', 'Trockenbau – Decke', 'Abgehängte Decke über dieser Fläche', '/trockenbau', ['trockenbau']),
  T('bodenfarbe', 'Bodenbeschichtung / Farbe', 'Bodenfläche als Anstrichfläche', '/bau?rechner=farbe', ['bau']),
  T('sockel', 'Sockelleisten / Sockelfliesen', 'Umfang abzüglich Türbreiten', '/bau?rechner=sockel', ['bau']),
];
const ROOM_ONLY = [
  T('waende', 'Wände streichen', 'Alle Wandflächen des Raums ohne Öffnungen', '/bau?rechner=farbe', ['bau']),
  T('decke', 'Decke streichen', 'Deckenfläche des Raums', '/bau?rechner=farbe', ['bau']),
  T('tapete', 'Wände tapezieren', 'Umfang ohne Öffnungen und Raumhöhe', '/bau?rechner=tapete', ['bau']),
];
/** Nur die Rechner, zu denen dieses Aufmaß passt. */
export function targetsFor(kind: MeasureKind): Target[] {
  return kind === 'wand' ? WALL_TARGETS : kind === 'boden' ? FLOOR_TARGETS : [...FLOOR_TARGETS, ...ROOM_ONLY];
}

type Draft = Record<string, unknown>;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Neue Arbeitsstände der betroffenen Rechner; `read` liefert den bisherigen Stand eines Rechners (oder null). */
export function transferDrafts(m: Measurement, targetId: string, read: (moduleId: string) => unknown): [string, unknown][] {
  if (!targetsFor(m.kind).some((t) => t.id === targetId)) throw new CalcError(`Ein Aufmaß „${KIND_LABEL[m.kind]}“ passt nicht zu diesem Rechner.`);
  const f = figures(m), name = m.name.trim() || KIND_LABEL[m.kind];
  if (m.kind === 'wand') {
    if (targetId === 'verkleiden') {
      const out = draftsFor('verkleiden', undefined, read, { name, width: Math.round(m.a), height: Math.round(m.b) });
      // gemessene Türen und Fenster als Öffnungen der Wand mitgeben: mit ihrer gemessenen Lage; fehlt sie, nebeneinander ab dem linken Rand (Fenster auf 900 mm)
      return out.map(([id, d]) => {
        const dr = d as { walls?: { name?: string; openings?: unknown[] }[] }; const w = dr.walls?.find((x) => x.name === name);
        if (w && m.openings.length) {
          let next = 300;
          w.openings = m.openings.flatMap((o) => Array.from({ length: o.count }, (_, k) => {
            const known = typeof o.x === 'number' && Number.isFinite(o.x);
            const x = known ? (o.x as number) + k * (o.w + 300) : next;
            next = Math.max(next, x + o.w + 300);
            return { id: `mo-${o.id}-${k}`, kind: o.kind, width: o.w, height: o.h, x: Math.max(0, Math.min(x, Math.max(0, m.a - o.w))), y: typeof o.y === 'number' && Number.isFinite(o.y) ? o.y : o.kind === 'fenster' ? 900 : 0 };
          }));
        }
        return [id, dr] as [string, unknown];
      });
    }
    if (targetId === 'trennwand') {
      const prev = (read('trockenbau') as Draft) ?? {};
      const el = { id: `tw-mess-${m.id}`, kind: 'wand', name, length: Math.round(m.a), height: Math.round(m.b), sides: 2, layers: 1, insulation: true, doors: m.openings.filter((o) => o.kind === 'tuer').flatMap((o) => Array.from({ length: o.count }, () => ({ width: o.w, height: o.h }))) };
      const others = Array.isArray(prev.elements) ? (prev.elements as { id?: string }[]).filter((e) => e?.id !== el.id) : [];
      return [['trockenbau', { ...prev, elements: [...others, el], selected: el.id }]];
    }
    if (targetId === 'wandfarbe') return [['bau', collectionDraft(read('bau'), 'farbe', { a: r2(f.net) })]];
    if (targetId === 'wandfliesen') return [['bau', collectionDraft(read('bau'), 'fliesen', { a: r2(f.net) })]];
    return [['bau', collectionDraft(read('bau'), 'tapete', { u: r2(Math.max(m.a - m.openings.filter((o) => o.kind === 'tuer').reduce((s, o) => s + o.w * o.count, 0), 10) / 1000), h: r2(m.b / 1000) })]];
  }
  const room = spec(m);
  if (targetId === 'terrasse') { const prev = (read('boden') as Draft) ?? {}; return [['boden', { ...prev, tab: 'terrasse', deck: { ...((prev.deck as Draft) ?? {}), length: Math.round(m.a), width: Math.round(m.b) } }]]; }
  if (targetId === 'bodenfarbe') return [['bau', collectionDraft(read('bau'), 'farbe', { a: r2(f.area) })]];
  return draftsFor(targetId as 'boden' | 'abhaengen' | 'sockel' | 'waende' | 'decke' | 'tapete', room, read);
}
