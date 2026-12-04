/**
 * Etagen des Hauses (Keller, Erdgeschoss, Obergeschosse …) mit Nutzung. Räume ordnen sich über ihr Feld
 * „Etage / Bereich“ (`HotelRoom.area`) einer Etage zu – gleicher Name. Die Reihenfolge der Liste ist die
 * Reihenfolge im Haus (unten → oben).
 */
import { uid } from '../core/num';
import { roomStore, type HotelRoom } from './rooms';
import { createStore, useStore } from './storage';

export interface Floor { id: string; name: string; /** Nutzung, z. B. „Restaurant, Foyer“ */ use: string }

/** Vorschlag beim ersten Öffnen – frei änderbar. */
export const DEFAULT_FLOORS: Floor[] = [
  { id: 'et-kg', name: 'Keller', use: 'Lager, Technik' },
  { id: 'et-eg', name: 'Erdgeschoss', use: 'Restaurant, Foyer, Eingang' },
  { id: 'et-1', name: '1. OG', use: 'Hotelzimmer' },
  { id: 'et-2', name: '2. OG', use: 'Hotelzimmer' },
  { id: 'et-3', name: '3. OG', use: 'Mietwohnungen' },
  { id: 'et-4', name: '4. OG', use: 'Privatwohnung' },
];

function normalize(raw: unknown): Floor[] {
  if (!Array.isArray(raw)) return DEFAULT_FLOORS.map((f) => ({ ...f }));
  const seen = new Set<string>();
  return raw.filter((f): f is Floor => !!f && typeof f === 'object' && typeof (f as Floor).id === 'string' && typeof (f as Floor).name === 'string' && (f as Floor).name.trim() !== '')
    .filter((f) => { const k = f.name.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .map((f) => ({ id: f.id, name: f.name.trim(), use: typeof f.use === 'string' ? f.use : '' }));
}
export const floorStore = createStore<Floor[]>('wp.floors', DEFAULT_FLOORS, normalize);
export const useFloors = () => useStore(floorStore);

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const floorOf = (floors: Floor[], area: string) => floors.find((f) => same(f.name, area));

export function addFloor(name: string, use = ''): Floor {
  const n = name.trim();
  if (!n) throw new Error('Bitte einen Namen für die Etage eingeben.');
  if (floorStore.get().some((f) => same(f.name, n))) throw new Error(`„${n}“ gibt es schon.`);
  const f: Floor = { id: uid('et'), name: n, use: use.trim() };
  floorStore.set((all) => [...all, f]);
  return f;
}
/** Umbenennen – die Räume dieser Etage ziehen mit. */
export function renameFloor(id: string, name: string) {
  const n = name.trim();
  const f = floorStore.get().find((x) => x.id === id);
  if (!f || !n || floorStore.get().some((x) => x.id !== id && same(x.name, n))) return false;
  const old = f.name;
  floorStore.set((all) => all.map((x) => (x.id === id ? { ...x, name: n } : x)));
  roomStore.set((all) => (all.some((r) => same(r.area, old)) ? all.map((r) => (same(r.area, old) ? { ...r, area: n } : r)) : all));
  return true;
}
export const setFloorUse = (id: string, use: string) => floorStore.set((all) => all.map((x) => (x.id === id ? { ...x, use } : x)));
/** Eine Etage nach oben (+1) oder unten (−1) im Haus verschieben. */
export function moveFloor(id: string, dir: -1 | 1) {
  floorStore.set((all) => {
    const i = all.findIndex((f) => f.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return all;
    const next = [...all]; [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
}
/** Entfernen – nur ohne Räume (sonst gingen Zuordnungen verloren). */
export function removeFloor(id: string): boolean {
  const f = floorStore.get().find((x) => x.id === id);
  if (!f || roomStore.get().some((r) => same(r.area, f.name))) return false;
  floorStore.set((all) => all.filter((x) => x.id !== id));
  return true;
}

export interface FloorGroup { floor: Floor | null; area: string; rooms: HotelRoom[] }
/** Räume nach Etagen gruppiert (Reihenfolge des Hauses, oben = oberste Etage zuletzt); Räume ohne bekannte Etage am Ende. */
export function groupByFloor(rooms: HotelRoom[], floors: Floor[]): FloorGroup[] {
  const c = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  const byName = (a: HotelRoom, b: HotelRoom) => c.compare(a.name, b.name);
  const groups: FloorGroup[] = floors.map((f) => ({ floor: f, area: f.name, rooms: rooms.filter((r) => same(r.area, f.name)).sort(byName) }));
  const rest = rooms.filter((r) => !floorOf(floors, r.area));
  const areas = [...new Set(rest.map((r) => r.area.trim()))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : c.compare(a, b)));
  for (const a of areas) groups.push({ floor: null, area: a, rooms: rest.filter((r) => r.area.trim() === a).sort(byName) });
  return groups;
}

/** Gewählte Darstellung der Raumübersicht (bleibt je Gerät gemerkt). */
export type RoomsView = 'gebaeude' | 'karten' | 'liste';
export const roomsViewStore = createStore<{ view: RoomsView; floorId: string }>('wp.roomsView', { view: 'gebaeude', floorId: '' }, (raw) => {
  const r = (raw ?? {}) as { view?: unknown; floorId?: unknown };
  return { view: r.view === 'karten' || r.view === 'liste' ? r.view : 'gebaeude', floorId: typeof r.floorId === 'string' ? r.floorId : '' };
});
export const useRoomsView = () => useStore(roomsViewStore);
