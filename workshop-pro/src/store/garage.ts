/** Digitale Garage: Fahrzeuge mit ihren gespeicherten Prüfberichten (lokal, in der Datensicherung enthalten). */
import { uid } from '../core/num';
import type { Snapshot } from '../calc/obdReport';
import type { CodingBackup } from '../calc/vagCoding';
import { createStore, useStore } from './storage';

export interface GarageReport { id: string; date: string; km: number | null; snapshot: Snapshot; note: string }
export interface Vehicle { id: string; vin: string; brand: string; name: string; plate: string; reports: GarageReport[]; /** Sicherungen der Steuergeräte-Codierung, neueste zuerst */ codings?: CodingBackup[] }

export const garageStore = createStore<Vehicle[]>('wp.garage', [], (raw) => (Array.isArray(raw) ? (raw as Vehicle[]).filter((v) => v && typeof v.id === 'string').map((v) => ({ ...v, vin: v.vin ?? '', brand: v.brand ?? '', name: v.name ?? '', plate: v.plate ?? '', reports: Array.isArray(v.reports) ? v.reports : [] })) : []));
export const useGarage = () => useStore(garageStore);

/** Bericht ablegen: Fahrzeug über die Fahrgestellnummer wiederfinden, sonst neu anlegen. Neueste Berichte zuerst, höchstens 50 je Fahrzeug. */
export function saveReport(snapshot: Snapshot, km: number | null, note = '', name = ''): Vehicle {
  const report: GarageReport = { id: uid('ber'), date: new Date().toISOString(), km, snapshot, note };
  let saved!: Vehicle;
  garageStore.set((list) => {
    const hit = snapshot.vin ? list.find((v) => v.vin === snapshot.vin) : undefined;
    if (hit) { saved = { ...hit, brand: hit.brand || snapshot.brand, reports: [report, ...hit.reports].slice(0, 50) }; return list.map((v) => (v.id === hit.id ? saved : v)); }
    saved = { id: uid('kfz'), vin: snapshot.vin ?? '', brand: snapshot.brand, name: name || [snapshot.brand, snapshot.vin?.slice(-6)].filter(Boolean).join(' ') || 'Fahrzeug', plate: '', reports: [report] };
    return [saved, ...list];
  });
  return saved;
}
export const updateVehicle = (id: string, p: Partial<Pick<Vehicle, 'name' | 'plate' | 'brand'>>) => garageStore.set((l) => l.map((v) => (v.id === id ? { ...v, ...p } : v)));
export const removeVehicle = (id: string) => garageStore.set((l) => l.filter((v) => v.id !== id));
export const removeReport = (vehicleId: string, reportId: string) => garageStore.set((l) => l.map((v) => (v.id === vehicleId ? { ...v, reports: v.reports.filter((r) => r.id !== reportId) } : v)));

/** Codierungs-Sicherung beim Fahrzeug ablegen (über die Fahrgestellnummer gefunden, sonst neu). Höchstens 20 je Fahrzeug. */
export function saveCoding(b: CodingBackup, brand: string): Vehicle {
  let saved!: Vehicle;
  garageStore.set((list) => {
    const hit = b.vin ? list.find((v) => v.vin === b.vin) : undefined;
    if (hit) { saved = { ...hit, codings: [b, ...(hit.codings ?? [])].slice(0, 20) }; return list.map((v) => (v.id === hit.id ? saved : v)); }
    saved = { id: uid('kfz'), vin: b.vin, brand, name: [brand, b.vin.slice(-6)].filter(Boolean).join(' ') || 'Fahrzeug', plate: '', reports: [], codings: [b] };
    return [saved, ...list];
  });
  return saved;
}
