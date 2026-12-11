/**
 * Notfallkarte: Wo sind Haupthahn, Sicherungen, Feuerlöscher – und wen ruft man an? Schlüssel „wp.notfall" → automatisch in der Datensicherung.
 * Es wird nichts vorausgefüllt: Orte und Telefonnummern trägt man selbst ein. Fest hinterlegt sind nur die Fragen und die Rollen.
 */
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

/** Feste Stellen, nach denen die Karte fragt. Die Reihenfolge ist die der gedruckten Karte. */
export const POINT_KINDS = [
  { id: 'wasser', label: 'Wasser-Haupthahn', ask: 'Wo wird das Wasser für das ganze Haus abgestellt?', example: 'z. B. Keller, Hausanschlussraum, rechts neben der Wasseruhr' },
  { id: 'gas', label: 'Gas-Haupthahn', ask: 'Wo wird das Gas abgestellt?', example: 'z. B. Keller, gelbe Leitung am Gaszähler – oder „kein Gas im Haus“' },
  { id: 'strom', label: 'Hauptsicherung / Zählerschrank', ask: 'Wo wird der Strom für das ganze Haus abgeschaltet?', example: 'z. B. Zählerschrank im Flur EG, Hauptschalter oben links' },
  { id: 'heizung', label: 'Heizungs-Notschalter', ask: 'Wo wird die Heizung im Notfall ausgeschaltet?', example: 'z. B. roter Schalter außen neben der Heizraumtür' },
  { id: 'loescher', label: 'Feuerlöscher', ask: 'Wo hängen Feuerlöscher?', example: 'z. B. Flur EG neben der Haustür; Küche; Heizraum' },
  { id: 'erstehilfe', label: 'Erste-Hilfe-Kasten', ask: 'Wo ist der Verbandskasten?', example: 'z. B. Büro, Schrank links' },
  { id: 'sammelplatz', label: 'Sammelplatz', ask: 'Wo treffen sich alle, wenn das Haus geräumt wird?', example: 'z. B. Parkplatz vor dem Haus' },
  { id: 'schluessel', label: 'Schlüssel für Technikräume', ask: 'Wo ist der Schlüssel für Heizraum, Keller und Zählerschrank?', example: 'z. B. Schlüsselkasten im Büro, Haken 3' },
] as const;
export type PointKind = (typeof POINT_KINDS)[number]['id'] | 'sonst';

/** Vorgeschlagene Rollen für die Telefonliste – Namen und Nummern sind leer. */
export const CONTACT_ROLES = ['Hausverwaltung / Eigentümer', 'Hausmeister', 'Heizung (Notdienst)', 'Sanitär (Notdienst)', 'Elektriker (Notdienst)', 'Gasversorger (Störung)', 'Wasserversorger (Störung)', 'Stromnetz (Störung)', 'Aufzug (Notdienst)', 'Schlüsseldienst'] as const;

export interface EmergencyPoint { id: string; kind: PointKind; /** Bezeichnung, nur bei kind „sonst" */ label: string; place: string; note: string; roomId?: string }
export interface EmergencyContact { id: string; role: string; name: string; phone: string }
export interface EmergencyDb { address: string; points: EmergencyPoint[]; contacts: EmergencyContact[]; updatedAt: string }
const EMPTY: EmergencyDb = { address: '', points: [], contacts: [], updatedAt: '' };

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const isKind = (v: unknown): v is PointKind => v === 'sonst' || POINT_KINDS.some((k) => k.id === v);
export function normalizeEmergency(raw: unknown): EmergencyDb {
  const r = (raw ?? {}) as Partial<EmergencyDb>;
  const points = (Array.isArray(r.points) ? r.points : []).filter((p): p is EmergencyPoint => !!p && typeof p === 'object' && typeof p.id === 'string' && isKind(p.kind))
    .map((p) => ({ id: p.id, kind: p.kind, label: str(p.label), place: str(p.place), note: str(p.note), ...(typeof p.roomId === 'string' && p.roomId ? { roomId: p.roomId } : {}) }));
  const contacts = (Array.isArray(r.contacts) ? r.contacts : []).filter((c): c is EmergencyContact => !!c && typeof c === 'object' && typeof c.id === 'string')
    .map((c) => ({ id: c.id, role: str(c.role), name: str(c.name), phone: str(c.phone) }));
  return { address: str(r.address), points, contacts, updatedAt: str(r.updatedAt) };
}
export const emergencyStore = createStore<EmergencyDb>('wp.notfall', EMPTY, normalizeEmergency);
export const useEmergency = () => useStore(emergencyStore);

const touch = (db: EmergencyDb): EmergencyDb => ({ ...db, updatedAt: new Date().toISOString() });
export const setAddress = (address: string) => emergencyStore.set((db) => touch({ ...db, address }));

/** Feste Stelle (eine je Art) setzen; leer = Eintrag entfernen. */
export function setPoint(kind: Exclude<PointKind, 'sonst'>, p: { place?: string; note?: string; roomId?: string }) {
  emergencyStore.set((db) => {
    const old = db.points.find((x) => x.kind === kind);
    const next: EmergencyPoint = { id: old?.id ?? uid('nf'), kind, label: '', place: p.place ?? old?.place ?? '', note: p.note ?? old?.note ?? '' };
    const roomId = 'roomId' in p ? p.roomId : old?.roomId;
    if (roomId) next.roomId = roomId;
    const rest = db.points.filter((x) => x.kind !== kind);
    return touch({ ...db, points: next.place.trim() || next.note.trim() || next.roomId ? [...rest, next] : rest });
  });
}
export function addExtraPoint(label: string, place: string) {
  if (!label.trim()) throw new Error('Bitte eintragen, was es ist – z. B. „Absperrhahn Gartenwasser“.');
  emergencyStore.set((db) => touch({ ...db, points: [...db.points, { id: uid('nf'), kind: 'sonst', label: label.trim(), place: place.trim(), note: '' }] }));
}
export const removePoint = (id: string) => emergencyStore.set((db) => touch({ ...db, points: db.points.filter((p) => p.id !== id) }));

/** Kontakt einer Rolle setzen; ohne Name und Nummer wird er entfernt. */
export function setContact(role: string, p: { name?: string; phone?: string }) {
  emergencyStore.set((db) => {
    const old = db.contacts.find((c) => c.role === role);
    const next = { id: old?.id ?? uid('nk'), role, name: p.name ?? old?.name ?? '', phone: p.phone ?? old?.phone ?? '' };
    const rest = db.contacts.filter((c) => c.role !== role);
    return touch({ ...db, contacts: next.name.trim() || next.phone.trim() ? [...rest, next] : rest });
  });
}

/** Eigener Kontakt (z. B. „Brandmeldeanlage (Wartung)“). Braucht eine Bezeichnung und eine Telefonnummer. */
export function addCustomContact(role: string, name: string, phone: string) {
  const r = role.trim();
  if (!r) throw new Error('Bitte eintragen, wer das ist, z. B. „Brandmeldeanlage (Wartung)“.');
  if (!phone.trim()) throw new Error('Bitte die Telefonnummer eintragen.');
  if ((CONTACT_ROLES as readonly string[]).includes(r) || emergencyStore.get().contacts.some((c) => c.role === r)) throw new Error(`„${r}“ gibt es schon – bitte dort eintragen.`);
  setContact(r, { name: name.trim(), phone: phone.trim() });
}
/** Eigene Kontakte (nicht die festen Zeilen). */
export const customContacts = (db: EmergencyDb) => db.contacts.filter((c) => !(CONTACT_ROLES as readonly string[]).includes(c.role));

/** Für die Karte: feste Stellen in fester Reihenfolge (nur ausgefüllte), danach die eigenen. */
export function cardPoints(db: EmergencyDb): { point: EmergencyPoint; label: string }[] {
  const fixed = POINT_KINDS.flatMap((k) => { const p = db.points.find((x) => x.kind === k.id); return p ? [{ point: p, label: k.label }] : []; });
  return [...fixed, ...db.points.filter((p) => p.kind === 'sonst').map((p) => ({ point: p, label: p.label }))];
}
export const cardContacts = (db: EmergencyDb) => [...CONTACT_ROLES.flatMap((r) => db.contacts.filter((c) => c.role === r)), ...db.contacts.filter((c) => !(CONTACT_ROLES as readonly string[]).includes(c.role))];
/** Welche festen Stellen fehlen noch? */
export const missingPoints = (db: EmergencyDb) => POINT_KINDS.filter((k) => !db.points.some((p) => p.kind === k.id));
