/** Grundrisse je Etage (Grundriss-Zeichner). Schlüssel = Etagen-ID. Im Backup enthalten. */
import type { FloorSketch, SketchRoom } from '../calc/sketch';
import { createStore, useStore } from './storage';

const isPt = (p: unknown) => !!p && typeof p === 'object' && Number.isFinite((p as { x: number }).x) && Number.isFinite((p as { y: number }).y);
function normRoom(r: unknown): SketchRoom | null {
  const x = r as SketchRoom;
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !Array.isArray(x.pts) || !x.pts.every(isPt) || x.pts.length < 3) return null;
  return { id: x.id, name: typeof x.name === 'string' ? x.name : 'Raum', roomId: typeof x.roomId === 'string' && x.roomId ? x.roomId : undefined, pts: x.pts.map((p) => ({ x: p.x, y: p.y })), height: Number.isFinite(x.height) && x.height > 0 ? x.height : 2500 };
}
function normalize(raw: unknown): Record<string, FloorSketch> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, FloorSketch> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const rooms = Array.isArray((v as FloorSketch)?.rooms) ? (v as FloorSketch).rooms.map(normRoom).filter((r): r is SketchRoom => !!r) : [];
    out[k] = { rooms };
  }
  return out;
}
export const sketchStore = createStore<Record<string, FloorSketch>>('wp.sketches', {}, normalize);
export const useSketches = () => useStore(sketchStore);
export const setFloorRooms = (floorId: string, rooms: SketchRoom[]) => sketchStore.set((all) => ({ ...all, [floorId]: { rooms } }));
/** Gezeichneter Grundriss zu einem Raum aus „Räume & Mängel“ (erste Verknüpfung). */
export function sketchOfRoom(roomId: string, all = sketchStore.get()): { floorId: string; room: SketchRoom } | null {
  for (const [floorId, s] of Object.entries(all)) { const r = s.rooms.find((x) => x.roomId === roomId); if (r) return { floorId, room: r }; }
  return null;
}
