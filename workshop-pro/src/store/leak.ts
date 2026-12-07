/** Leck-Prüfungen je Wasserzähler. Schlüssel „wp.lecktest" → automatisch in der Datensicherung. */
import { uid } from '../core/num';
import { leakResult, type LeakPoint } from '../calc/leak';
import { createStore, useStore } from './storage';

export interface LeakTest { id: string; meterId: string; start: LeakPoint; end: LeakPoint }
export interface LeakDb { running: Record<string, LeakPoint>; done: LeakTest[] }
const EMPTY: LeakDb = { running: {}, done: [] };

const point = (raw: unknown): LeakPoint | null => {
  const p = raw as Partial<LeakPoint> | null;
  return p && typeof p === 'object' && typeof p.at === 'string' && Number.isFinite(Date.parse(p.at)) && typeof p.value === 'number' && Number.isFinite(p.value) ? { at: p.at, value: p.value } : null;
};
export function normalizeLeak(raw: unknown): LeakDb {
  const r = (raw ?? {}) as Partial<LeakDb>;
  const running: Record<string, LeakPoint> = {};
  if (r.running && typeof r.running === 'object') for (const [k, v] of Object.entries(r.running)) { const p = point(v); if (p) running[k] = p; }
  const done: LeakTest[] = [];
  if (Array.isArray(r.done)) for (const t of r.done as Partial<LeakTest>[]) {
    const s = point(t?.start); const e = point(t?.end);
    if (t && typeof t.id === 'string' && typeof t.meterId === 'string' && s && e) done.push({ id: t.id, meterId: t.meterId, start: s, end: e });
  }
  return { running, done };
}
export const leakStore = createStore<LeakDb>('wp.lecktest', EMPTY, normalizeLeak);
export const useLeak = () => useStore(leakStore);

export const startLeakTest = (meterId: string, value: number, at = new Date().toISOString()) =>
  leakStore.set((db) => ({ ...db, running: { ...db.running, [meterId]: { at, value } } }));
export const cancelLeakTest = (meterId: string) =>
  leakStore.set((db) => { const running = { ...db.running }; delete running[meterId]; return { ...db, running }; });
/** Beendet die laufende Prüfung. Gespeichert wird nur ein auswertbares Ergebnis („dicht" oder „fluss"). */
export function finishLeakTest(meterId: string, value: number, at = new Date().toISOString()): LeakTest | null {
  const start = leakStore.get().running[meterId];
  if (!start) return null;
  const end = { at, value };
  const v = leakResult(start, end).verdict;
  if (v !== 'dicht' && v !== 'fluss') return null;
  const test: LeakTest = { id: uid('leck'), meterId, start, end };
  leakStore.set((db) => { const running = { ...db.running }; delete running[meterId]; return { running, done: [...db.done, test] }; });
  return test;
}
export const removeLeakTest = (id: string) => leakStore.set((db) => ({ ...db, done: db.done.filter((t) => t.id !== id) }));
export const lastLeakTest = (db: LeakDb, meterId: string): LeakTest | undefined => db.done.filter((t) => t.meterId === meterId).at(-1);
