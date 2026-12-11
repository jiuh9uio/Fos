/** Eigene Schaltpläne (Lichtschaltungen) – im Backup enthalten. */
import { uid } from '../core/num';
import type { Schematic } from '../calc/schematic';
import { createStore, useStore } from './storage';

const KINDS = new Set(['aus', 'serie', 'wechsel', 'kreuz', 'taster', 'relais', 'lampe', 'melder', 'steckdose', 'kontroll', 'dimmer']);
const ROLES = new Set(['L', 'geschaltet', 'korrespondierend', 'taster', 'N', 'PE']);
const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
function clean(raw: unknown): Schematic | null {
  const x = raw as Partial<Schematic>;
  if (!x || typeof x.id !== 'string' || !Array.isArray(x.devices) || !Array.isArray(x.wires)) return null;
  const devices = x.devices.filter((d) => d && typeof d.id === 'string' && KINDS.has(d.kind) && fin(d.x) && fin(d.y)).map((d) => ({ id: d.id, kind: d.kind, label: typeof d.label === 'string' ? d.label.slice(0, 40) : d.id, x: d.x, y: d.y, ...(d.flip ? { flip: true } : {}) }));
  const wires = x.wires.filter((w) => w && typeof w.from === 'string' && typeof w.to === 'string' && ROLES.has(w.role)).map((w) => ({ from: w.from, to: w.to, role: w.role }));
  return { id: x.id, name: typeof x.name === 'string' ? x.name.slice(0, 60) : 'Schaltung', devices, wires };
}
export const schematicStore = createStore<Schematic[]>('wp.schaltplaene', [], (raw) => (Array.isArray(raw) ? raw.map(clean).filter((s): s is Schematic => !!s) : []));
export const useSchematics = () => useStore(schematicStore);
export function newSchematic(name = 'Meine Schaltung'): Schematic {
  const s: Schematic = { id: uid('sp'), name, devices: [], wires: [] };
  schematicStore.set((l) => [...l, s]);
  return s;
}
export const saveSchematic = (s: Schematic) => schematicStore.set((l) => (l.some((x) => x.id === s.id) ? l.map((x) => (x.id === s.id ? s : x)) : [...l, s]));
export const removeSchematic = (id: string) => schematicStore.set((l) => l.filter((x) => x.id !== id));
