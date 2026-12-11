import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createRequire } from 'node:module';
import { MemoryRouter } from 'react-router-dom';
import FestoolPage, { mergeFestool, type FestoolDevice } from '../modules/FestoolPage';

type Dec = Omit<FestoolDevice, 'id' | 'rssi' | 'name' | 'seen' | 'mfg'>;
const ft = createRequire(import.meta.url)('../../electron/festool.cjs') as {
  decodeFestool: (b: number[] | string) => Dec | null;
  parseScanLine: (l: string, now?: number) => FestoolDevice | null;
  scanScript: (s?: number) => string;
  encodeCommand: (s: string) => string;
};
afterEach(() => { cleanup(); localStorage.clear(); });

describe('Festool: Werbedaten entschlüsseln', () => {
  it('Akku neu (Testvektor aus ha-festool-connected): 56 %, Materialnummer, Seriennummer, Typ', () => {
    const d = ft.decodeFestool('06381501010f59f39b00180564020016')!;
    expect(d).toMatchObject({ kind: 'akku', soc: 56, charge: 1, discharge: 1, sw: 15, material: 10220377, serial: 40109336, model: 'BP18 LI 4,0HPC-ASI', group: 'BatteryPack' });
  });
  it('Akku alt: Ladestand Byte 1; neu: oberstes Bit ignoriert, > 100 unbekannt', () => {
    expect(ft.decodeFestool([0x01, 75, 0, 0])!.soc).toBe(75);
    expect(ft.decodeFestool([0x06, 0x80 | 48, 0, 0])!.soc).toBe(48);
    expect(ft.decodeFestool([0x06, 120, 0, 0])!.soc).toBeNull();
    expect(ft.decodeFestool([0x01])).toBeNull();
  });
  it('andere Gerätefamilie: erkannt als Gerät, ohne Messwerte', () => {
    expect(ft.decodeFestool([0x07, 0x32, 0])).toMatchObject({ kind: 'geraet', soc: null });
  });
  it('Zeile vom Windows-Scanner: nur Festool (Dienst FE39 oder Hersteller 0x044F)', () => {
    const d = ft.parseScanLine(JSON.stringify({ addr: 'c0ffee000001', rssi: -61, name: '', sd: ['39fe06381501010f59f39b00180564020016'], md: [] }), 5);
    expect(d).toMatchObject({ id: 'c0ffee000001', rssi: -61, soc: 56, seen: 5 });
    expect(ft.parseScanLine(JSON.stringify({ addr: 'x', sd: ['0f180164'], md: [] }))).toBeNull();
    expect(ft.parseScanLine('kein json')).toBeNull();
    expect(ft.parseScanLine(JSON.stringify({ addr: 'y', sd: [], md: ['0510'] }))).toMatchObject({ kind: 'geraet', mfg: '0510' });
  });
  it('Windows-Skript hört nur mit (Watcher, keine Verbindung) und ist richtig kodiert', () => {
    const s = ft.scanScript(30);
    expect(s).toContain('BluetoothLEAdvertisementWatcher');
    expect(s).toContain("StartsWith('39fe')");
    expect(s).toContain('0x044F');
    expect(s).not.toMatch(/GattDeviceService|WriteValue|Pair/);
    expect(Buffer.from(ft.encodeCommand('ab'), 'base64').toString('utf16le')).toBe('ab');
  });
});

describe('Festool: Anzeige', () => {
  const dev = (id: string, soc: number | null, kind: 'akku' | 'geraet' = 'akku'): FestoolDevice => ({ id, rssi: -60, name: '', seen: 1, kind, family: 6, soc, material: null, serial: null, model: null, group: null, charge: null, discharge: null, sw: null, raw: '', mfg: '' });
  it('neuester Stand je Gerät; leere Akkus zuerst, Geräte danach', () => {
    let l: FestoolDevice[] = [];
    l = mergeFestool(l, dev('a', 80)); l = mergeFestool(l, dev('g', null, 'geraet')); l = mergeFestool(l, dev('b', 15)); l = mergeFestool(l, dev('a', 70));
    expect(l.map((d) => `${d.id}${d.soc ?? ''}`)).toEqual(['b15', 'a70', 'g']);
  });
  it('ohne Windows-Programm: Hinweis statt Suche, keine Steuerung der Säge', () => {
    const { container } = render(<MemoryRouter><FestoolPage /></MemoryRouter>);
    expect(container.textContent).toContain('nur im Windows-Programm');
    expect(container.textContent).toContain('baut das Programm grundsätzlich nicht');
  });
});

describe('Festool: zuletzt bekannter Ladestand', () => {
  it('merkt sich den neuesten Stand je Akku und zeigt ihn mit Datum, solange der Akku nicht gefunden ist', async () => {
    const { rememberSoc, festoolLast } = await import('../modules/FestoolPage');
    const akku = (soc: number | null, seen: number) => ({ id: 'AA', rssi: -60, name: '', seen, kind: 'akku', family: null, soc, material: null, serial: 4711, model: 'BP 18', group: 'BatteryPack', charge: null, discharge: null, sw: null, raw: '', mfg: '' }) as FestoolDevice;
    let m = rememberSoc({}, akku(80, 1000));
    expect(m.sn4711).toMatchObject({ soc: 80, seen: 1000 });
    m = rememberSoc(m, akku(60, 500)); // ältere Meldung überschreibt nicht
    expect(m.sn4711.soc).toBe(80);
    expect(rememberSoc(m, akku(null, 2000))).toBe(m); // ohne Ladestand nichts merken
    expect(rememberSoc(m, { ...akku(10, 3000), kind: 'geraet' })).toBe(m);
    festoolLast.set(rememberSoc({}, akku(35, Date.UTC(2026, 11, 10, 9))));
    (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = { festoolScan: async () => ({ ok: true }), festoolStop: async () => undefined, onFestool: () => () => undefined };
    const v = render(<MemoryRouter><FestoolPage /></MemoryRouter>);
    const item = v.container.querySelector('[data-festool-last-item="sn4711"]')!;
    expect(item.textContent).toContain('35 %');
    expect(item.textContent).toMatch(/Stand vom 10\.12\.26/);
    delete (window as unknown as { workshopDesktop?: unknown }).workshopDesktop;
  });
});
