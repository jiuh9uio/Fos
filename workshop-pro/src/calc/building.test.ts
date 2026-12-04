import { describe, expect, it } from 'vitest';
import { floorSummary, roomLevel, roomSummaries, type BAsset, type BRoom } from './building';

const rooms: BRoom[] = [
  { id: 'r1', name: 'Zimmer 101', area: '1. OG', status: 'ok', tasks: [{ done: false, priority: 'dringend' }, { done: true }] },
  { id: 'r2', name: 'Zimmer 102', area: '1. og ', status: 'arbeit', tasks: [] },
  { id: 'r3', name: 'Heizraum', area: 'Keller', status: 'ok', tasks: [] },
];
const assets: BAsset[] = [
  { id: 'a1', roomId: 'r3', tasks: [{ id: 't', title: 'Wartung', intervalDays: 30, lastDone: '2026-01-01' }], log: [{ open: true }, { open: false }] },
  { id: 'a2', roomId: 'r3', tasks: [{ id: 't2', title: 'Prüfung', intervalDays: 365, lastDone: '2026-11-01' }], log: [] },
  { id: 'a3', roomId: null, tasks: [{ id: 't3', title: 'x', intervalDays: 1, lastDone: '2020-01-01' }], log: [{ open: true }] },
];

describe('Gebäudeübersicht', () => {
  const sums = roomSummaries(rooms, assets, [{ roomId: 'r2' }, { roomId: undefined }], '2026-12-04');
  it('je Raum: Aufgaben, Geräte, Störungen, fällige Wartung, Plan', () => {
    expect(sums.get('r1')).toMatchObject({ openTasks: 1, urgent: 1, devices: 0 });
    expect(sums.get('r3')).toMatchObject({ devices: 2, issues: 1, maintenance: 1 });
    expect(sums.get('r2')).toMatchObject({ planDue: 1 });
  });
  it('je Etage zusammengezählt (Name ohne Groß/Klein und Leerzeichen); Geräte ohne Raum zählen nirgends', () => {
    expect(floorSummary('1. OG', rooms, sums)).toMatchObject({ rooms: 2, openTasks: 1, urgent: 1, planDue: 1, level: 'schlecht', status: { ok: 1, arbeit: 1 } });
    expect(floorSummary('Keller', rooms, sums)).toMatchObject({ rooms: 1, devices: 2, issues: 1, maintenance: 1, level: 'schlecht' });
    expect(floorSummary('2. OG', rooms, sums)).toMatchObject({ rooms: 0, level: 'leer' });
  });
  it('Ampel', () => {
    expect(roomLevel(rooms[0], sums.get('r1'))).toBe('schlecht');
    expect(roomLevel(rooms[1], sums.get('r2'))).toBe('achtung');
    expect(roomLevel({ ...rooms[2] }, undefined)).toBe('gut');
    expect(floorSummary('Keller', [{ ...rooms[2] }], roomSummaries([rooms[2]], [], [], '2026-12-04')).level).toBe('gut');
  });
});
