/**
 * Kühlprotokoll: Kühlgeräte und Temperaturmessungen. Schlüssel „wp.kuehl“ → automatisch in der Datensicherung.
 * Einträge werden nie gelöscht, nur gestrichen (mit Grund) – so bleibt das Protokoll für die Lebensmittelüberwachung nachvollziehbar.
 */
import { uid } from '../core/num';
import { localStamp, mergeCool, parseTemp, UNIT_KINDS, type CoolEntry, type CoolUnit, type UnitKind } from '../calc/coolLog';
import { createStore, readJson, useStore, writeJson } from './storage';

export interface CoolDb { units: CoolUnit[]; entries: CoolEntry[]; lastBy: string }
const EMPTY: CoolDb = { units: [], entries: [], lastBy: '' };
export const COOL_FILE_KIND = 'facilityos-kuehlprotokoll';

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function normUnit(raw: unknown): CoolUnit | null {
  const r = raw as Partial<CoolUnit> | null;
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !str(r.name).trim()) return null;
  return {
    id: r.id, name: str(r.name).trim(), kind: UNIT_KINDS.some((k) => k.id === r.kind) ? (r.kind as UnitKind) : 'sonstiges',
    max: num(r.max), min: num(r.min), checks: r.checks === 1 || r.checks === 3 ? r.checks : 2, location: str(r.location), active: r.active !== false,
    updatedAt: str(r.updatedAt) || '1970-01-01T00:00:00.000Z',
  };
}
function normEntry(raw: unknown): CoolEntry | null {
  const r = raw as Partial<CoolEntry> | null;
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.unitId !== 'string' || !STAMP.test(str(r.at)) || num(r.temp) === null) return null;
  const e: CoolEntry = { id: r.id, unitId: r.unitId, at: str(r.at), temp: r.temp as number, by: str(r.by), action: str(r.action), note: str(r.note), savedAt: str(r.savedAt) || `${str(r.at)}:00` };
  if (r.voided && typeof r.voided === 'object' && str(r.voided.reason)) e.voided = { at: str(r.voided.at), by: str(r.voided.by), reason: str(r.voided.reason) };
  if (str(r.device)) e.device = str(r.device);
  if (r.lim && typeof r.lim === 'object') e.lim = { max: num(r.lim.max), min: num(r.lim.min) };
  return e;
}
export function normalizeCool(raw: unknown): CoolDb {
  const r = (raw ?? {}) as Partial<CoolDb>;
  const units = Array.isArray(r.units) ? r.units.map(normUnit).filter((u): u is CoolUnit => !!u) : [];
  const entries = Array.isArray(r.entries) ? r.entries.map(normEntry).filter((e): e is CoolEntry => !!e) : [];
  return { units, entries, lastBy: str(r.lastBy) };
}

export const coolStore = createStore<CoolDb>('wp.kuehl', EMPTY, normalizeCool);
export const useCool = () => useStore(coolStore);

/** Name dieses Geräts (z. B. „Tablet Küche“) – steht an jedem Eintrag, nur auf diesem Gerät gespeichert. */
const DEVICE_KEY = 'wp.kuehlGeraet';
export const deviceName = () => readJson<string>(DEVICE_KEY, '');
export const setDeviceName = (n: string) => writeJson(DEVICE_KEY, n.trim());

export function saveUnit(u: Omit<CoolUnit, 'id' | 'updatedAt'> & { id?: string }): CoolUnit {
  const unit: CoolUnit = { ...u, id: u.id ?? uid('kg'), name: u.name.trim(), updatedAt: new Date().toISOString() };
  coolStore.set((db) => ({ ...db, units: db.units.some((x) => x.id === unit.id) ? db.units.map((x) => (x.id === unit.id ? unit : x)) : [...db.units, unit] }));
  return unit;
}
/** Gerät ohne Messungen löschen; mit Messungen nur stilllegen (sonst fehlten sie im Protokoll). */
export function removeUnit(id: string): 'geloescht' | 'stillgelegt' {
  const used = coolStore.get().entries.some((e) => e.unitId === id);
  if (used) coolStore.set((db) => ({ ...db, units: db.units.map((u) => (u.id === id ? { ...u, active: false, updatedAt: new Date().toISOString() } : u)) }));
  else coolStore.set((db) => ({ ...db, units: db.units.filter((u) => u.id !== id) }));
  return used ? 'stillgelegt' : 'geloescht';
}

export function addEntry(p: { unitId: string; temp: string | number; by: string; action?: string; note?: string; at?: string }): CoolEntry {
  const temp = typeof p.temp === 'number' ? p.temp : parseTemp(p.temp);
  if (temp === null) throw new Error('Bitte eine Temperatur eintragen, z. B. 4,5 oder −18.');
  if (!p.by.trim()) throw new Error('Bitte dein Kürzel eintragen – das Hygieneamt will sehen, wer gemessen hat.');
  const unit = coolStore.get().units.find((u) => u.id === p.unitId);
  if (!unit) throw new Error('Gerät nicht gefunden.');
  const at = p.at && STAMP.test(p.at) ? p.at : localStamp();
  if (at > localStamp()) throw new Error('Der Messzeitpunkt liegt in der Zukunft.');
  const e: CoolEntry = { id: uid('km'), unitId: p.unitId, at, temp, by: p.by.trim(), action: (p.action ?? '').trim(), note: (p.note ?? '').trim(), savedAt: new Date().toISOString(), lim: { max: unit.max, min: unit.min } };
  const dev = deviceName();
  if (dev) e.device = dev;
  coolStore.set((db) => ({ ...db, entries: [...db.entries, e], lastBy: e.by }));
  return e;
}
/**
 * Echte, früher gemessene Werte (z. B. von Papierbögen) auf einmal nachtragen. Jeder Wert braucht Datum und Uhrzeit,
 * keiner darf in der Zukunft liegen; Einträge gelten automatisch als „nachgetragen“ (Speicherzeitpunkt = jetzt).
 * Es werden nur übergebene Werte gespeichert – nichts wird ergänzt oder berechnet.
 */
export function addBackfill(unitId: string, rows: { at: string; temp: number; note?: string }[], by: string, note: string): { saved: number } {
  if (!by.trim()) throw new Error('Bitte dein Kürzel eintragen – das Hygieneamt will sehen, wer gemessen hat.');
  const unit = coolStore.get().units.find((u) => u.id === unitId);
  if (!unit) throw new Error('Gerät nicht gefunden.');
  const now = localStamp(), savedAt = new Date().toISOString(), dev = deviceName();
  const made: CoolEntry[] = rows.map((r) => {
    if (!STAMP.test(r.at) || !Number.isFinite(r.temp) || r.temp < -60 || r.temp > 60) throw new Error(`Ungültiger Wert für ${r.at}.`);
    if (r.at > now) throw new Error('Ein Messzeitpunkt liegt in der Zukunft.');
    const e: CoolEntry = { id: uid('km'), unitId, at: r.at, temp: r.temp, by: by.trim(), action: '', note: [note.trim(), r.note].filter(Boolean).join(' · '), savedAt, lim: { max: unit.max, min: unit.min } };
    if (dev) e.device = dev;
    return e;
  });
  if (made.length) coolStore.set((db) => ({ ...db, entries: [...db.entries, ...made], lastBy: by.trim() }));
  return { saved: made.length };
}
/** Nachträglich eine Maßnahme zu einer Abweichung eintragen (der Messwert selbst bleibt unverändert). */
export function addAction(id: string, action: string, by: string) {
  const a = action.trim();
  if (!a) throw new Error('Bitte die Maßnahme eintragen.');
  const stamp = `${a} (eingetragen ${localStamp().replace('T', ' ')}${by.trim() ? `, ${by.trim()}` : ''})`;
  coolStore.set((db) => ({ ...db, entries: db.entries.map((e) => (e.id === id ? { ...e, action: e.action ? `${e.action}; ${stamp}` : stamp } : e)) }));
}
export function voidEntry(id: string, reason: string, by: string) {
  if (!reason.trim()) throw new Error('Bitte einen Grund angeben, z. B. „Tippfehler, richtig ist 4,5 °C“.');
  coolStore.set((db) => ({ ...db, entries: db.entries.map((e) => (e.id === id && !e.voided ? { ...e, voided: { at: new Date().toISOString(), by: by.trim(), reason: reason.trim() } } : e)) }));
}

/** Übertragungsdatei (JSON) mit allen Geräten und Messungen. */
export const coolFile = () => JSON.stringify({ kind: COOL_FILE_KIND, version: 1, createdAt: new Date().toISOString(), device: deviceName(), units: coolStore.get().units, entries: coolStore.get().entries });
export function importCoolFile(text: string) {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('Die Datei ist keine Kühlprotokoll-Datei.'); }
  if ((raw as { kind?: string })?.kind !== COOL_FILE_KIND) throw new Error('Die Datei ist keine Kühlprotokoll-Datei von F.O.S.');
  const other = normalizeCool(raw);
  const cur = coolStore.get();
  const m = mergeCool(cur, other);
  coolStore.set({ ...cur, units: m.units, entries: m.entries });
  return { newUnits: m.newUnits, newEntries: m.newEntries, voidedNow: m.voidedNow, from: str((raw as { device?: string }).device) };
}

/** Tagesabfrage beim Start der App (je Gerät gespeichert): aus = nie fragen; snooze = an diesem Tag nicht mehr fragen. */
const START_KEY = 'wp.kuehlStart';
export interface CoolStartPref { off: boolean; snooze: string }
export const startPref = (): CoolStartPref => { const r = readJson<Partial<CoolStartPref>>(START_KEY, {}); return { off: r.off === true, snooze: typeof r.snooze === 'string' ? r.snooze : '' }; };
export const setStartPref = (p: Partial<CoolStartPref>) => writeJson(START_KEY, { ...startPref(), ...p });
/** Nur Art und erlaubten Bereich eines Geräts ändern (aus der Tagesabfrage). */
export function setUnitRange(id: string, kind: UnitKind, min: number | null, max: number | null) {
  if (min !== null && max !== null && min >= max) throw new Error('Der Mindestwert muss kälter sein als der Höchstwert.');
  if (min === null && max === null) throw new Error('Bitte einen erlaubten Bereich wählen.');
  const u = coolStore.get().units.find((x) => x.id === id);
  if (!u) throw new Error('Gerät nicht gefunden.');
  saveUnit({ ...u, kind, min, max });
}
