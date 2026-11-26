/**
 * Maschinenpark: eigene Werkstatt-Maschinen (Sägen, Fräsen, Bohren) mit ihren Grenzwerten (lokal, im Backup enthalten).
 * Wartung, Seriennummer und Störungen stehen nicht hier, sondern im Inventar: Eine Maschine kann über `assetId`
 * mit ihrem Inventareintrag verknüpft werden (wie Ausleih-Gegenstände in store/loans).
 */
import { MACHINE_LABEL, type Machine } from '../calc/cutting/machines';
import { addAsset, updateAsset, type Asset } from './assets';
import { createStore, useStore } from './storage';

/** Gespeicherte Maschine: Grenzwerte plus optionale Verknüpfung zum Inventar. */
export type WorkshopMachine = Machine & { assetId?: string };

const valid = (m: unknown): m is WorkshopMachine => {
  const x = m as Machine;
  return !!x && typeof x.id === 'string' && typeof x.name === 'string' && x.type in MACHINE_LABEL;
};
/** Ältere Daten ohne `assetId` bleiben gültig; eine leere oder ungültige Verknüpfung wird entfernt. */
export function normalizeMachines(raw: unknown): WorkshopMachine[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(valid).map((m) => {
    const { assetId, ...rest } = m;
    return typeof assetId === 'string' && assetId ? { ...rest, assetId } : rest;
  });
}
export const machineStore = createStore<WorkshopMachine[]>('wp.machines', [], normalizeMachines);
export const useMachines = () => useStore(machineStore);

/** Verknüpft eine Maschine mit einem Inventareintrag; `null` löst die Verknüpfung. */
export function linkMachine(machineId: string, assetId: string | null) {
  machineStore.set((l) => l.map((m) => {
    if (m.id !== machineId) return m;
    const { assetId: _old, ...rest } = m;
    return assetId ? { ...rest, assetId } : rest;
  }));
}
/** Nach dem Löschen eines Inventareintrags: Maschinen verlieren nur die Verknüpfung. */
export function unlinkAsset(assetId: string) {
  if (!machineStore.get().some((m) => m.assetId === assetId)) return;
  machineStore.set((l) => l.map((m) => {
    if (m.assetId !== assetId) return m;
    const { assetId: _old, ...rest } = m;
    return rest;
  }));
}
/** Maschinen, die auf diesen Inventareintrag zeigen. */
export const machinesOfAsset = (machines: WorkshopMachine[], assetId: string) => machines.filter((m) => m.assetId === assetId);

/** Legt zur Maschine einen Inventareintrag an (Werkzeug, Kategorie „Maschine“) und verknüpft beide. */
export function createAssetForMachine(machineId: string): Asset | null {
  const m = machineStore.get().find((x) => x.id === machineId);
  if (!m) return null;
  const asset = addAsset('werkzeug', m.name.trim() || MACHINE_LABEL[m.type]);
  updateAsset(asset.id, { category: 'Maschine', notes: [`Werkstatt-Maschine: ${MACHINE_LABEL[m.type]}`, m.note?.trim()].filter(Boolean).join('\n') });
  linkMachine(machineId, asset.id);
  return { ...asset, category: 'Maschine' };
}
