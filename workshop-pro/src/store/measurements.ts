/** Gespeicherte Aufmaße aus dem Modul „Messen“ (lokal, in der Datensicherung enthalten). */
import { uid } from '../core/num';
import type { Measurement } from '../calc/measure';
import { createStore, useStore } from './storage';

const numOr = (v: unknown) => (typeof v === 'number' ? v : NaN);
export const measurementStore = createStore<Measurement[]>('wp.measurements', [], (raw) => (Array.isArray(raw) ? (raw as Measurement[]).filter((m) => m && typeof m.id === 'string').map((m) => ({ ...m, a: numOr(m.a), b: numOr(m.b), height: numOr(m.height), d1: numOr(m.d1), d2: numOr(m.d2), openings: Array.isArray(m.openings) ? m.openings : [], note: m.note ?? '', name: m.name ?? '' })) : []));
export const useMeasurements = () => useStore(measurementStore);
/** Neu ablegen oder vorhandenes Aufmaß (gleiche Kennung) ersetzen; neueste zuerst. */
export function saveMeasurement(m: Omit<Measurement, 'id' | 'date'> & { id?: string }): Measurement {
  const saved: Measurement = { ...m, id: m.id || uid('auf'), date: new Date().toISOString() };
  measurementStore.set((l) => [saved, ...l.filter((x) => x.id !== saved.id)].slice(0, 200));
  return saved;
}
export const removeMeasurement = (id: string) => measurementStore.set((l) => l.filter((x) => x.id !== id));
