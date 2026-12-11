// Logikprüfung „Haus & Betrieb“: Datumsfehler, Zustandsfehler und Normalisierung gespeicherter Daten.
process.env.TZ = 'Europe/Berlin';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rule } from '../calc/recurrence';
import { isDay } from '../calc/loans';
import { wifiProblem, wifiQrText } from '../calc/net/wifi';
import { addAsset, addLog, addTask, assetStore, removeLog } from '../store/assets';
import { addInspection, duplicateInspection, inspectionStore } from '../store/inspections';
import { normalizeLoans } from '../store/loans';
import { normalizeMeters } from '../store/meters';
import { addPlanTask, planStore, updatePlanTask } from '../store/plan';
import { addRoom, addRoomTask, checkedLabel, removeRoomTask, roomStore } from '../store/rooms';
import { addArticle, book, stockStore } from '../store/stock';
import { addProgress, EMPTY_PROGRESS } from '../calc/progress';

beforeEach(() => {
  localStorage.clear();
  roomStore.set([]);
  planStore.set([]);
  assetStore.set({ sites: [], assets: [], counters: {} });
  stockStore.set({ articles: [], movements: [], counter: 0 });
  inspectionStore.set([]);
});
afterEach(() => { vi.useRealTimers(); });

describe('Datum: lokaler Kalendertag statt UTC', () => {
  it('Lagerbuchung und neues Messprotokoll kurz nach Mitternacht tragen den heutigen Tag', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-25T23:30:00Z')); // 00:30 Uhr am 26.11. in Deutschland
    const a = addArticle('Silikon');
    expect(book(a.id, 5, 'Zugang').date).toBe('2026-11-26');
    const p = addInspection('Verteiler EG');
    expect(p.date).toBe('2026-11-26');
    expect(duplicateInspection(p.id)!.date).toBe('2026-11-26');
  });

  it('Serie „Tage in Folge“ reißt nicht in der Nacht nach der Zeitumstellung', () => {
    const e = { ...EMPTY_PROGRESS, lastDay: '2026-03-29', streak: 4 };
    // der Vortag ergibt sich aus dem Kalendertag, nicht aus „jetzt − 24 h“ (Zählung liegt jetzt nur noch im Fortschritt)
    expect(addProgress(e, 'done', new Date(2026, 2, 30, 0, 30)).next.streak).toBe(5);
    expect(addProgress({ ...e, lastDay: '2026-02-28' }, 'done', new Date(2026, 2, 1, 9)).next.streak).toBe(5);
    expect(addProgress({ ...e, lastDay: '2028-02-28' }, 'done', new Date(2028, 2, 1, 9)).next.streak).toBe(1);
  });

  it('Rundgang: „gestern angesehen“ nach Kalendertagen, nicht nach 24-Stunden-Blöcken', () => {
    const now = new Date('2026-11-25T07:00:00+01:00');
    expect(checkedLabel('2026-11-24T22:00:00+01:00', now)).toBe('gestern angesehen');
    expect(checkedLabel('2026-11-25T06:00:00+01:00', now)).toBe('heute angesehen');
    expect(checkedLabel('2026-11-21T23:59:00+01:00', now)).toBe('vor 4 Tagen angesehen');
    expect(checkedLabel(undefined, now)).toBe('noch nie angesehen');
  });

  it('gespeicherte Tage wie 30. Februar gelten nicht als Datum', () => {
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    const db = normalizeMeters({ meters: [{ id: 'm', name: 'Strom', readings: [{ id: 'a', date: '2026-02-30', value: 1 }, { id: 'b', date: '2026-03-01', value: 2 }] }] });
    expect(db.meters[0].readings.map((r) => r.id)).toEqual(['b']);
    const loans = normalizeLoans({ items: [{ id: 'i', name: 'Schlüssel 1' }], loans: [{ id: 'l', itemId: 'i', due: '2026-02-30' }] });
    expect(loans.loans[0].due).toBe('');
  });
});

describe('Hausmeister-Plan', () => {
  it('Startdatum beim Bearbeiten in die Vergangenheit gelegt: keine alten Termine als überfällig', () => {
    const t = addPlanTask({ title: 'Heizungsdruck', rule: rule('weekly', '2026-12-07', { weekdays: [1] }), start: '2026-12-07' }, '2026-11-25');
    updatePlanTask(t.id, { title: 'Heizungsdruck', rule: rule('weekly', '2026-11-02', { weekdays: [1] }), start: '2026-11-02' }, '2026-11-25');
    const cur = planStore.get()[0];
    expect(cur.doneThrough).toBe('2026-11-24');
    // nur der Titel geändert: Fälligkeit bleibt
    updatePlanTask(t.id, { title: 'Heizungsdruck prüfen', rule: cur.rule, start: cur.start }, '2026-12-20');
    expect(planStore.get()[0].doneThrough).toBe('2026-11-24');
  });
});

describe('Räume', () => {
  it('letzten offenen Mangel löschen: Raum wieder „In Ordnung“', () => {
    const r = addRoom('Zimmer 101');
    addRoomTask(r.id, 'Duschvorhang');
    const task = roomStore.get()[0].tasks[0];
    removeRoomTask(r.id, task.id);
    expect(roomStore.get()[0].status).toBe('ok');
  });

  it('kaputte gespeicherte Räume werden repariert', async () => {
    localStorage.setItem('wp.rooms', JSON.stringify([{ id: 'r', name: 'Zimmer 1', status: 'toString', tasks: [null, { id: 't', title: 'Fuge', done: false, createdAt: '2026-11-01T10:00:00Z' }, { title: 'ohne id' }] }]));
    vi.resetModules();
    const fresh = await import('../store/rooms');
    const room = fresh.roomStore.get()[0];
    expect(room.status).toBe('ok');
    expect(room.tasks.map((t) => t.id)).toEqual(['t']);
    expect(fresh.openDefects(fresh.roomStore.get())).toHaveLength(1);
  });
});

describe('Inventar & Wartung', () => {
  it('versehentlichen Wartungseintrag löschen setzt „zuletzt durchgeführt“ zurück', () => {
    const a = addAsset('anlage', 'Heizung');
    addTask(a.id, 'Wartung', 365);
    const taskId = assetStore.get().assets[0].tasks[0].id;
    const first = addLog(a.id, { date: '2026-01-10', type: 'wartung', text: 'Wartung', measurements: '', cost: 0, by: '', taskId });
    const wrong = addLog(a.id, { date: '2026-11-20', type: 'wartung', text: 'falsches Gerät', measurements: '', cost: 0, by: '', taskId });
    expect(assetStore.get().assets[0].tasks[0].lastDone).toBe('2026-11-20');
    removeLog(a.id, wrong.id);
    expect(assetStore.get().assets[0].tasks[0].lastDone).toBe('2026-01-10');
    removeLog(a.id, first.id);
    expect(assetStore.get().assets[0].tasks[0].lastDone).toBe('');
  });
});

describe('Gäste-WLAN', () => {
  it('Rückstrich im Passwort wird im QR-Code maskiert', () => {
    expect(wifiQrText({ ssid: 'Gast', password: 'ab\\cd1234', open: false, note: '' })).toBe('WIFI:T:WPA;S:Gast;P:ab\\\\cd1234;;');
  });
  it('WLAN-Name: höchstens 32 Byte (Umlaute zählen doppelt)', () => {
    expect(wifiProblem({ ssid: 'ä'.repeat(17), password: '12345678', open: false, note: '' })).toMatch(/32/);
    expect(wifiProblem({ ssid: 'ä'.repeat(16), password: '12345678', open: false, note: '' })).toBeNull();
  });
});
