/**
 * Gebäudeübersicht: Kennzahlen je Geschoss aus den vorhandenen Daten (Räume, Geräte im Inventar, Hausmeister-Plan).
 * Reine Auswertung – es wird nichts gespeichert und nichts doppelt gepflegt.
 */
import { dueList, type DueTask } from './maintenance';

export type BStatus = 'ok' | 'mangel' | 'arbeit' | 'gesperrt';
export interface BRoom { id: string; name: string; area: string; status: BStatus; tasks: { done: boolean; priority?: string }[] }
export interface BAsset { id: string; roomId?: string | null; tasks: DueTask[]; log: { open?: boolean }[] }
export interface BPlanDue { roomId?: string }

export interface RoomSummary { roomId: string; openTasks: number; urgent: number; devices: number; issues: number; maintenance: number; planDue: number }
export interface FloorSummary {
  rooms: number; openTasks: number; urgent: number; devices: number; issues: number;
  /** fällige/überfällige Wartungen und Prüfungen an Geräten dieser Etage */ maintenance: number;
  /** heute fällige/überfällige Aufgaben aus dem Hausmeister-Plan in Räumen dieser Etage */ planDue: number;
  status: Record<BStatus, number>;
  /** schlechtester Zustand der Etage für die Ampel */ level: 'gut' | 'achtung' | 'schlecht' | 'leer';
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Kennzahlen je Raum (Grundlage für Etage und Grundriss-Einfärbung). */
export function roomSummaries(rooms: BRoom[], assets: BAsset[], planDue: BPlanDue[], todayIso: string): Map<string, RoomSummary> {
  const out = new Map<string, RoomSummary>();
  for (const r of rooms) {
    const open = r.tasks.filter((t) => !t.done);
    out.set(r.id, { roomId: r.id, openTasks: open.length, urgent: open.filter((t) => t.priority === 'dringend').length, devices: 0, issues: 0, maintenance: 0, planDue: 0 });
  }
  for (const a of assets) {
    const s = a.roomId ? out.get(a.roomId) : undefined;
    if (!s) continue;
    s.devices++;
    s.issues += a.log.filter((l) => l.open).length;
  }
  for (const row of dueList(assets, todayIso)) {
    const s = row.asset.roomId ? out.get(row.asset.roomId) : undefined;
    if (s && (row.info.status === 'ueberfaellig' || row.info.status === 'faellig')) s.maintenance++;
  }
  for (const d of planDue) { const s = d.roomId ? out.get(d.roomId) : undefined; if (s) s.planDue++; }
  return out;
}

export function floorSummary(floorName: string, rooms: BRoom[], sums: Map<string, RoomSummary>): FloorSummary {
  const mine = rooms.filter((r) => same(r.area, floorName));
  const f: FloorSummary = { rooms: mine.length, openTasks: 0, urgent: 0, devices: 0, issues: 0, maintenance: 0, planDue: 0, status: { ok: 0, mangel: 0, arbeit: 0, gesperrt: 0 }, level: 'leer' };
  for (const r of mine) {
    const s = sums.get(r.id);
    f.status[r.status]++;
    if (s) { f.openTasks += s.openTasks; f.urgent += s.urgent; f.devices += s.devices; f.issues += s.issues; f.maintenance += s.maintenance; f.planDue += s.planDue; }
  }
  f.level = !mine.length ? 'leer' : f.urgent || f.issues || f.status.gesperrt || f.status.mangel ? 'schlecht' : f.openTasks || f.maintenance || f.planDue || f.status.arbeit ? 'achtung' : 'gut';
  return f;
}

/** Ampel eines einzelnen Raums für den Grundriss. */
export function roomLevel(r: BRoom, s?: RoomSummary): 'gut' | 'achtung' | 'schlecht' {
  if (r.status === 'gesperrt' || r.status === 'mangel' || (s && (s.urgent || s.issues))) return 'schlecht';
  if (r.status === 'arbeit' || (s && (s.openTasks || s.maintenance || s.planDue))) return 'achtung';
  return 'gut';
}
