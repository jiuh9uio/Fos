/**
 * Räume des Betriebs (z. B. Hotelzimmer, Flure, Technikräume): Zustand, Aufgaben und Mängel je Raum.
 * Einkaufslisten werden über ihre Raumzuordnung (store/shopping) verknüpft, Fotos über die Dateiablage (store/files),
 * Geräte aus dem Inventar über ihre `roomId` (store/assets) – deren Störungen erscheinen bei den Mängeln mit.
 */
import { uid } from '../core/num';
import { clearRoomFromAssets } from './assets';
import { clearRoomFromCircuits } from './distribution';
import { emergencyStore } from './emergency';
import { loanStore } from './loans';
import { meterStore } from './meters';
import { planStore } from './plan';
import { projectStore } from './projects';
import { shoppingStore } from './shopping';
import { sketchStore } from './sketches';
import { createStore, useStore } from './storage';

export type RoomStatus = 'ok' | 'mangel' | 'arbeit' | 'gesperrt';
export const ROOM_STATUS: Record<RoomStatus, string> = { ok: 'In Ordnung', mangel: 'Mangel', arbeit: 'In Arbeit', gesperrt: 'Gesperrt' };
export const ROOM_KINDS = ['Gästezimmer', 'Bad', 'Flur / Treppenhaus', 'Foyer / Eingang', 'Gastraum / Restaurant', 'Küche', 'Wohnung', 'Mietwohnung', 'Technik / Lager', 'Außenbereich', 'Sonstiges'] as const;

/* ---------- Raumarten: Vorschlagsliste, selbst umbenennbar (z. B. „Gästezimmer“ → „Hotelzimmer“) ---------- */
const kindName = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 40) : '');
export const roomKindStore = createStore<string[]>('wp.raumarten', [...ROOM_KINDS], (raw) => {
  if (!Array.isArray(raw)) return [...ROOM_KINDS];
  const list = [...new Set(raw.map(kindName).filter(Boolean))];
  return list.length ? list : [...ROOM_KINDS];
});
export const useRoomKinds = () => useStore(roomKindStore);
/** Art für neue Räume: die erste der Liste. */
export const defaultRoomKind = () => roomKindStore.get()[0] ?? 'Sonstiges';
const kindExists = (list: string[], n: string, except?: string) => list.some((k) => k.toLowerCase() === n.toLowerCase() && k !== except);
/** Benennt eine Raumart um – auch bei allen Räumen, die diese Art haben. Gibt die Zahl der geänderten Räume zurück. */
export function renameRoomKind(from: string, to: string): number {
  const n = kindName(to);
  if (!n) throw new Error('Bitte einen Namen eingeben, z. B. Hotelzimmer.');
  const list = roomKindStore.get();
  if (!list.includes(from)) throw new Error(`„${from}“ gibt es in der Liste nicht.`);
  if (n === from) return 0;
  if (kindExists(list, n, from)) throw new Error(`„${n}“ gibt es schon.`);
  roomKindStore.set(list.map((k) => (k === from ? n : k)));
  const hit = roomStore.get().filter((r) => r.kind === from).length;
  if (hit) roomStore.set((all) => all.map((r) => (r.kind === from ? { ...r, kind: n } : r)));
  return hit;
}
export function addRoomKind(name: string): string {
  const n = kindName(name);
  if (!n) throw new Error('Bitte einen Namen eingeben, z. B. Ferienwohnung.');
  if (kindExists(roomKindStore.get(), n)) throw new Error(`„${n}“ gibt es schon.`);
  roomKindStore.set((l) => [...l, n]);
  return n;
}
/** Entfernt eine Raumart aus der Liste – nur, wenn kein Raum sie mehr hat (sonst erst umbenennen oder Räume ändern). */
export function removeRoomKind(name: string) {
  const used = roomStore.get().filter((r) => r.kind === name).length;
  if (used) throw new Error(`„${name}“ haben noch ${used === 1 ? 'ein Raum' : `${used} Räume`} – erst umbenennen oder den Räumen eine andere Art geben.`);
  if (roomKindStore.get().length <= 1) throw new Error('Mindestens eine Raumart muss bleiben.');
  roomKindStore.set((l) => l.filter((k) => k !== name));
}
/** Nach oben schieben (die erste ist die Vorgabe für neue Räume). */
export const moveRoomKindFirst = (name: string) => roomKindStore.set((l) => (l.includes(name) ? [name, ...l.filter((k) => k !== name)] : l));

export type Priority = 'dringend' | 'normal';
export interface RoomTask { id: string; title: string; done: boolean; createdAt: string; doneAt?: string; priority?: Priority; /** wer den Mangel gemeldet hat (Name vom Handy) */ reportedBy?: string; /** Projekt, das aus diesem Mangel angelegt wurde */ projectId?: string }
export interface HotelRoom { id: string; name: string; area: string; kind: string; status: RoomStatus; note: string; tasks: RoomTask[]; createdAt: string; /** zuletzt beim Rundgang angesehen */ lastCheck?: string }

const valid = (r: unknown): r is HotelRoom => {
  const x = r as HotelRoom;
  return !!x && typeof x.id === 'string' && typeof x.name === 'string';
};
const str = (v: unknown, fb: string) => (typeof v === 'string' ? v : fb);
/** Aufgaben aus gespeicherten Daten: ohne Kennung oder Titel nicht bedienbar (Abhaken träfe sonst alle ohne Kennung). */
function normTasks(raw: unknown): RoomTask[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is RoomTask => !!t && typeof t === 'object' && typeof (t as RoomTask).id === 'string' && typeof (t as RoomTask).title === 'string')
    .map((t) => ({ ...t, done: t.done === true, createdAt: str(t.createdAt, new Date(0).toISOString()), priority: t.priority === 'dringend' ? 'dringend' : 'normal', projectId: typeof t.projectId === 'string' && t.projectId ? t.projectId : undefined }));
}
export function normalizeRooms(raw: unknown): HotelRoom[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(valid).map((r) => ({
    ...r, area: str(r.area, ''), kind: str(r.kind, 'Sonstiges'),
    // eigene Schlüssel prüfen – „toString“ o. Ä. aus dem Objekt-Prototyp ist kein Zustand
    status: typeof r.status === 'string' && Object.prototype.hasOwnProperty.call(ROOM_STATUS, r.status) ? r.status : 'ok',
    note: str(r.note, ''), tasks: normTasks(r.tasks),
  }));
}
export const roomStore = createStore<HotelRoom[]>('wp.rooms', [], normalizeRooms);
export const useRooms = () => useStore(roomStore);

const blank = (name: string, area: string, kind: string): HotelRoom => ({ id: uid('rm'), name, area: area.trim(), kind, status: 'ok', note: '', tasks: [], createdAt: new Date().toISOString() });

export function addRoom(name: string, area = '', kind = defaultRoomKind()): HotelRoom {
  const n = name.trim();
  if (!n) throw new Error('Bitte eine Bezeichnung eingeben.');
  if (roomStore.get().some((r) => r.name === n)) throw new Error(`„${n}“ gibt es schon.`);
  const r = blank(n, area, kind);
  roomStore.set((all) => [...all, r]);
  return r;
}

/** Legt eine Nummernfolge an, z. B. „Zimmer“ 101–112. Vorhandene Namen werden übersprungen. */
export function addRoomRange(prefix: string, from: number, to: number, area = '', kind = defaultRoomKind()): { added: number; skipped: number } {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) throw new Error('„von“ und „bis“ müssen ganze Zahlen sein, „bis“ nicht kleiner als „von“.');
  if (to - from + 1 > 200) throw new Error('Höchstens 200 Räume auf einmal.');
  const have = new Set(roomStore.get().map((r) => r.name));
  const fresh: HotelRoom[] = [];
  for (let n = from; n <= to; n++) {
    const name = `${prefix.trim()} ${n}`.trim();
    if (!have.has(name)) fresh.push(blank(name, area, kind));
  }
  roomStore.set((all) => [...all, ...fresh]);
  return { added: fresh.length, skipped: to - from + 1 - fresh.length };
}

export const updateRoom = (id: string, p: Partial<Omit<HotelRoom, 'id'>>) => roomStore.set((all) => all.map((r) => (r.id === id ? { ...r, ...p } : r)));
/** Entfernt einen Raum; Geräte, Projekte, Grundriss, Einkaufslisten und Plan-Aufgaben bleiben erhalten und verlieren nur die Raumzuordnung (keine Verweise ins Leere). */
export function removeRoom(id: string) {
  roomStore.set((all) => all.filter((r) => r.id !== id));
  clearRoomFromAssets(id);
  clearRoomFromCircuits(id);
  sketchStore.set((all) => { let hit = false; const next = Object.fromEntries(Object.entries(all).map(([k, s]) => [k, { ...s, rooms: s.rooms.map((r) => (r.roomId === id ? ((hit = true), { ...r, roomId: undefined }) : r)) }])); return hit ? next : all; });
  projectStore.set((all) => (all.some((p) => p.hotelRoomId === id) ? all.map((p) => (p.hotelRoomId === id ? { ...p, hotelRoomId: undefined } : p)) : all));
  shoppingStore.set((all) => (all.some((l) => l.roomId === id) ? all.map((l) => (l.roomId === id ? { ...l, roomId: null } : l)) : all));
  planStore.set((all) => (all.some((t) => t.roomId === id) ? all.map((t) => (t.roomId === id ? { ...t, roomId: undefined } : t)) : all));
  loanStore.set((db) => (db.items.some((i) => i.roomId === id) ? { ...db, items: db.items.map((i) => (i.roomId === id ? { ...i, roomId: undefined } : i)) } : db));
  meterStore.set((db) => (db.meters.some((m) => m.roomId === id) ? { ...db, meters: db.meters.map((m) => { if (m.roomId !== id) return m; const { roomId: _gone, ...rest } = m; return rest; }) } : db));
  emergencyStore.set((db) => (db.points.some((p) => p.roomId === id) ? { ...db, points: db.points.map((p) => { if (p.roomId !== id) return p; const { roomId: _gone, ...rest } = p; return rest; }) } : db));
}
export const openTasks = (r: HotelRoom) => r.tasks.filter((t) => !t.done);

/** Neue Aufgabe / neuer Mangel. Ein Raum „in Ordnung“ wechselt dabei auf „Mangel“. */
export function addRoomTask(id: string, title: string, priority: Priority = 'normal', reportedBy?: string) {
  const t = title.trim();
  if (!t) return;
  roomStore.set((all) => all.map((r) => (r.id === id ? { ...r, status: r.status === 'ok' ? 'mangel' : r.status, tasks: [...r.tasks, { id: uid('rt'), title: t, done: false, createdAt: new Date().toISOString(), priority, ...(reportedBy?.trim() ? { reportedBy: reportedBy.trim().slice(0, 40) } : {}) }] } : r)));
}
/** Hakt eine Aufgabe ab bzw. wieder an. Ist danach nichts mehr offen, wird aus „Mangel“ wieder „In Ordnung“. */
export function toggleRoomTask(id: string, taskId: string) {
  roomStore.set((all) => all.map((r) => {
    if (r.id !== id) return r;
    const tasks = r.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done, doneAt: !t.done ? new Date().toISOString() : undefined } : t));
    const open = tasks.some((t) => !t.done);
    return { ...r, tasks, status: !open && r.status === 'mangel' ? 'ok' : open && r.status === 'ok' ? 'mangel' : r.status };
  }));
}
/** Merkt am Mangel, welches Projekt daraus entstanden ist (kein zweites Projekt für denselben Mangel). */
export function linkRoomTaskProject(id: string, taskId: string, projectId: string) {
  roomStore.set((all) => all.map((r) => (r.id !== id ? r : { ...r, tasks: r.tasks.map((t) => (t.id === taskId ? { ...t, projectId } : t)) })));
}
/** Entfernt eine Aufgabe; war es der letzte offene Mangel, wird aus „Mangel“ wieder „In Ordnung“. */
export function removeRoomTask(id: string, taskId: string) {
  roomStore.set((all) => all.map((r) => {
    if (r.id !== id) return r;
    const tasks = r.tasks.filter((t) => t.id !== taskId);
    return { ...r, tasks, status: r.status === 'mangel' && !tasks.some((t) => !t.done) ? 'ok' : r.status };
  }));
}

/** Raum beim Rundgang angesehen; ohne offene Mängel gilt er danach als „in Ordnung“ (gesperrte Räume bleiben gesperrt). */
export function checkRoom(id: string, at = new Date().toISOString()) {
  roomStore.set((all) => all.map((r) => (r.id === id ? { ...r, lastCheck: at, status: openTasks(r).length === 0 && r.status === 'mangel' ? 'ok' : r.status } : r)));
}

/** „heute / gestern / vor n Tagen angesehen“ nach Kalendertagen in Ortszeit (nicht nach 24-Stunden-Blöcken). */
export function checkedLabel(iso: string | undefined, now = new Date()): string {
  const t = iso ? new Date(iso) : null;
  if (!t || Number.isNaN(t.getTime())) return 'noch nie angesehen';
  const days = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  return days <= 0 ? 'heute angesehen' : days === 1 ? 'gestern angesehen' : `vor ${days} Tagen angesehen`;
}

/** Stockwerk als Zahl für die Reihenfolge: Keller vor Erdgeschoss vor 1. OG … vor Dach; sonst ans Ende. */
export function floorRank(area: string): number {
  const a = area.trim().toLowerCase();
  if (/^(kg|ug|keller|untergeschoss)/.test(a)) return -1;
  if (/^(eg|erdgeschoss|parterre)/.test(a)) return 0;
  const m = /(\d+)\s*\.?\s*(og|obergeschoss|etage|stock)/.exec(a);
  if (m) return Number(m[1]);
  if (/^(dg|dach)/.test(a)) return 90;
  return 100;
}

/** Natürliche Sortierung für die Rundgangsreihenfolge: nach Stockwerk, dann Name („Zimmer 9“ vor „Zimmer 10“). */
export function roundOrder(rooms: HotelRoom[], area = 'alle'): HotelRoom[] {
  const c = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  return rooms.filter((r) => area === 'alle' || r.area === area).sort((a, b) => floorRank(a.area) - floorRank(b.area) || c.compare(a.area, b.area) || c.compare(a.name, b.name));
}

export interface OpenDefect { room: HotelRoom; task: RoomTask }
/** Alle offenen Mängel aller Räume: dringende zuerst, dann die ältesten. */
export function openDefects(rooms: HotelRoom[]): OpenDefect[] {
  return rooms.flatMap((room) => openTasks(room).map((task) => ({ room, task }))).sort((a, b) => Number(b.task.priority === 'dringend') - Number(a.task.priority === 'dringend') || a.task.createdAt.localeCompare(b.task.createdAt));
}
