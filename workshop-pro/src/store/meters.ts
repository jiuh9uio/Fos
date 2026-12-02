/**
 * Zähler (Strom, Wasser, Gas, Wärme, Öl …) mit ihren Ablesungen. Schlüssel „wp.meters“ → automatisch in der Datensicherung.
 */
import { uid } from '../core/num';
import { isIsoDate, METER_KINDS, nextDue, READ_INTERVALS, sortReadings, todayIso, type MeterKind, type ReadInterval, type Reading } from '../calc/meters';
import { createStore, useStore } from './storage';

export interface Meter {
  id: string;
  name: string;
  kind: MeterKind;
  unit: string;
  number: string;
  /** Raum aus „Räume & Mängel“ (optional) */
  roomId?: string;
  note: string;
  interval: ReadInterval;
  /** Preis pro Einheit in €, nur wenn selbst eingetragen */
  price?: number;
  readings: Reading[];
  createdAt: string;
}
export interface MeterDb {
  meters: Meter[];
  /** Faktor für „auffällig“ gegenüber der eigenen Historie (eigene Festlegung) */
  factor: number;
}

/** Startwert für den Auffälligkeits-Faktor – eine eigene Festlegung, kein Richtwert. */
export const DEFAULT_FACTOR = 1.5;
const EMPTY: MeterDb = { meters: [], factor: DEFAULT_FACTOR };

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function normReading(raw: unknown): Reading | null {
  const r = raw as Partial<Reading> | null;
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !isIsoDate(r.date) || !fin(r.value)) return null;
  const out: Reading = { id: r.id, date: r.date, value: r.value, note: str(r.note), createdAt: str(r.createdAt) || `${r.date}T00:00:00.000Z` };
  if (r.swap === true) { out.swap = true; if (fin(r.oldEnd)) out.oldEnd = r.oldEnd; }
  else if (fin(r.rollover) && r.rollover > 0) out.rollover = r.rollover;
  return out;
}
function normMeter(raw: unknown): Meter | null {
  const m = raw as Partial<Meter> | null;
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || typeof m.name !== 'string') return null;
  const kind = METER_KINDS.some((k) => k.id === m.kind) ? (m.kind as MeterKind) : 'sonstiges';
  const out: Meter = {
    id: m.id, name: m.name, kind, unit: str(m.unit), number: str(m.number), note: str(m.note),
    interval: READ_INTERVALS.some((i) => i.id === m.interval) ? (m.interval as ReadInterval) : 'keins',
    readings: Array.isArray(m.readings) ? m.readings.map(normReading).filter((r): r is Reading => r !== null) : [],
    createdAt: str(m.createdAt),
  };
  if (typeof m.roomId === 'string' && m.roomId) out.roomId = m.roomId;
  if (fin(m.price) && m.price >= 0) out.price = m.price;
  return out;
}
export function normalizeMeters(raw: unknown): MeterDb {
  const r = (raw ?? {}) as Partial<MeterDb>;
  return {
    meters: Array.isArray(r.meters) ? r.meters.map(normMeter).filter((m): m is Meter => m !== null) : [],
    factor: fin(r.factor) && r.factor > 1 ? r.factor : DEFAULT_FACTOR,
  };
}

export const meterStore = createStore<MeterDb>('wp.meters', EMPTY, normalizeMeters);
export const useMeters = () => useStore(meterStore);

export interface NewMeter { name: string; kind: MeterKind; unit: string; number?: string; roomId?: string; note?: string; interval?: ReadInterval; price?: number }
export function addMeter(p: NewMeter): Meter {
  const name = p.name.trim();
  if (!name) throw new Error('Bitte einen Namen für den Zähler eingeben, z. B. „Hauptzähler Strom“.');
  if (meterStore.get().meters.some((m) => m.name === name)) throw new Error(`Einen Zähler „${name}“ gibt es schon.`);
  const m = normMeter({ ...p, id: uid('mt'), name, unit: p.unit.trim(), number: (p.number ?? '').trim(), note: (p.note ?? '').trim(), interval: p.interval ?? 'keins', readings: [], createdAt: new Date().toISOString() })!;
  meterStore.set((db) => ({ ...db, meters: [...db.meters, m] }));
  return m;
}
export function updateMeter(id: string, p: Partial<Omit<Meter, 'id' | 'readings'>>) {
  meterStore.set((db) => ({ ...db, meters: db.meters.map((m) => (m.id === id ? (normMeter({ ...m, ...p }) ?? m) : m)) }));
}
export const removeMeter = (id: string) => meterStore.set((db) => ({ ...db, meters: db.meters.filter((m) => m.id !== id) }));

export interface NewReading { date: string; value: number; note?: string; swap?: boolean; oldEnd?: number; rollover?: number }
export function addReading(meterId: string, p: NewReading): Reading {
  if (!isIsoDate(p.date)) throw new Error('Bitte ein gültiges Datum wählen.');
  if (!fin(p.value) || p.value < 0) throw new Error('Bitte den Zählerstand als Zahl eingeben (nicht negativ).');
  const r: Reading = { id: uid('rd'), date: p.date, value: p.value, note: (p.note ?? '').trim(), createdAt: new Date().toISOString() };
  if (p.swap) { r.swap = true; if (fin(p.oldEnd)) r.oldEnd = p.oldEnd; }
  else if (fin(p.rollover) && p.rollover > p.value) r.rollover = p.rollover;
  meterStore.set((db) => ({ ...db, meters: db.meters.map((m) => (m.id === meterId ? { ...m, readings: sortReadings([...m.readings, r]) } : m)) }));
  return r;
}
export const removeReading = (meterId: string, readingId: string) =>
  meterStore.set((db) => ({ ...db, meters: db.meters.map((m) => (m.id === meterId ? { ...m, readings: m.readings.filter((r) => r.id !== readingId) } : m)) }));
export const setFactor = (factor: number) => { if (fin(factor) && factor > 1) meterStore.set((db) => ({ ...db, factor })); };

export interface DueMeter { meter: Meter; due: string; overdueDays: number }
/** Für die Startseite: Zähler, deren Ablesung laut eigenem Intervall heute fällig oder überfällig ist (längst überfällige zuerst). */
export function dueMeters(meters: Meter[], today = todayIso()): DueMeter[] {
  return meters
    .map((meter) => ({ meter, info: nextDue(meter.readings, meter.interval, today) }))
    .filter((x): x is { meter: Meter; info: NonNullable<typeof x.info> } => !!x.info && x.info.overdueDays >= 0)
    .map(({ meter, info }) => ({ meter, due: info.due, overdueDays: info.overdueDays }))
    .sort((a, b) => b.overdueDays - a.overdueDays || a.meter.name.localeCompare(b.meter.name, 'de'));
}
export const useDueMeters = () => dueMeters(useMeters().meters);
