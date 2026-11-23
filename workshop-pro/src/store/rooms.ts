/**
 * Räume des Betriebs (z. B. Hotelzimmer, Flure, Technikräume): Zustand, Aufgaben und Mängel je Raum.
 * Einkaufslisten werden über ihre Raumzuordnung (store/shopping) verknüpft, Fotos über die Dateiablage (store/files).
 */
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

export type RoomStatus = 'ok' | 'mangel' | 'arbeit' | 'gesperrt';
export const ROOM_STATUS: Record<RoomStatus, string> = { ok: 'In Ordnung', mangel: 'Mangel', arbeit: 'In Arbeit', gesperrt: 'Gesperrt' };
export const ROOM_KINDS = ['Gästezimmer', 'Bad', 'Flur / Treppenhaus', 'Gastraum / Restaurant', 'Küche', 'Technik / Lager', 'Außenbereich', 'Sonstiges'] as const;

export interface RoomTask { id: string; title: string; done: boolean; createdAt: string; doneAt?: string }
export interface HotelRoom { id: string; name: string; area: string; kind: string; status: RoomStatus; note: string; tasks: RoomTask[]; createdAt: string }

const valid = (r: unknown): r is HotelRoom => {
  const x = r as HotelRoom;
  return !!x && typeof x.id === 'string' && typeof x.name === 'string';
};
export const roomStore = createStore<HotelRoom[]>('wp.rooms', [], (raw) => (Array.isArray(raw) ? raw.filter(valid).map((r) => ({ ...r, area: r.area ?? '', kind: r.kind ?? 'Sonstiges', status: r.status in ROOM_STATUS ? r.status : 'ok', note: r.note ?? '', tasks: Array.isArray(r.tasks) ? r.tasks : [] })) : []));
export const useRooms = () => useStore(roomStore);

const blank = (name: string, area: string, kind: string): HotelRoom => ({ id: uid('rm'), name, area: area.trim(), kind, status: 'ok', note: '', tasks: [], createdAt: new Date().toISOString() });

export function addRoom(name: string, area = '', kind = 'Gästezimmer'): HotelRoom {
  const n = name.trim();
  if (!n) throw new Error('Bitte eine Bezeichnung eingeben.');
  if (roomStore.get().some((r) => r.name === n)) throw new Error(`„${n}“ gibt es schon.`);
  const r = blank(n, area, kind);
  roomStore.set((all) => [...all, r]);
  return r;
}

/** Legt eine Nummernfolge an, z. B. „Zimmer“ 101–112. Vorhandene Namen werden übersprungen. */
export function addRoomRange(prefix: string, from: number, to: number, area = '', kind = 'Gästezimmer'): { added: number; skipped: number } {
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
export const removeRoom = (id: string) => roomStore.set((all) => all.filter((r) => r.id !== id));
export const openTasks = (r: HotelRoom) => r.tasks.filter((t) => !t.done);

/** Neue Aufgabe / neuer Mangel. Ein Raum „in Ordnung“ wechselt dabei auf „Mangel“. */
export function addRoomTask(id: string, title: string) {
  const t = title.trim();
  if (!t) return;
  roomStore.set((all) => all.map((r) => (r.id === id ? { ...r, status: r.status === 'ok' ? 'mangel' : r.status, tasks: [...r.tasks, { id: uid('rt'), title: t, done: false, createdAt: new Date().toISOString() }] } : r)));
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
export const removeRoomTask = (id: string, taskId: string) => roomStore.set((all) => all.map((r) => (r.id === id ? { ...r, tasks: r.tasks.filter((t) => t.id !== taskId) } : r)));
