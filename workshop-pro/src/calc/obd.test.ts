import { describe, expect, it } from 'vitest';
import { adapterError, brandFromVin, classifyDtc, dtcFromBytes, isCanProtocol, messages, noData, parseDtcs, parseStatus, parseVin, parseVoltage, PIDS, pidValue, supportedPids, voltageHint } from './obd';
import { DTC_DB, dtcInfo } from './obdCodes';

const pid = (id: string) => PIDS.find((p) => p.pid === id)!;

describe('OBD2-Auswertung', () => {
  it('Fehlercode aus zwei Bytes', () => {
    expect(dtcFromBytes('0133')).toBe('P0133');
    expect(dtcFromBytes('4123')).toBe('C0123');
    expect(dtcFromBytes('9234')).toBe('B1234');
    expect(dtcFromBytes('C100')).toBe('U0100');
  });
  it('Fehlerspeicher: CAN mit Anzahl-Byte, auch mehrteilig und von zwei Steuergeräten', () => {
    expect(parseDtcs('43 02 01 33 04 20\r\r>', '03', true)).toEqual(['P0133', 'P0420']);
    expect(parseDtcs('00A\r0: 43 04 01 33 04 20\r1: 01 71 03 00 00 00 00\r>', '03', true)).toEqual(['P0133', 'P0420', 'P0171', 'P0300']);
    expect(parseDtcs('4301 0133\r4301 0700\r>', '03', true)).toEqual(['P0133', 'P0700']);
    expect(parseDtcs('4300\r>', '03', true)).toEqual([]);
    expect(parseDtcs('4701 0171\r>', '07', true)).toEqual(['P0171']);
  });
  it('Fehlerspeicher: ältere Protokolle ohne Anzahl-Byte, mit Nullen aufgefüllt', () => {
    expect(parseDtcs('43 01 33 00 00 00 00\r43 04 20 03 01 00 00\r>', '03', false)).toEqual(['P0133', 'P0420', 'P0301']);
    expect(noData('NO DATA\r>')).toBe(true);
  });
  it('Protokoll: CAN oder nicht', () => {
    expect(isCanProtocol('A6\r>')).toBe(true);
    expect(isCanProtocol('3\r>')).toBe(false);
    expect(isCanProtocol('A5')).toBe(false);
    expect(isCanProtocol('8')).toBe(true);
  });
  it('Messwerte nach Formel', () => {
    expect(pidValue('41 0C 1A F8\r>', pid('0C'))).toBe(1726);
    expect(pidValue('410D32', pid('0D'))).toBe(50);
    expect(pidValue('41057B', pid('05'))).toBe(83);
    expect(pidValue('41 42 37 DC', pid('42'))).toBeCloseTo(14.3);
    expect(pidValue('41 06 80', pid('06'))).toBe(0);
    expect(pidValue('41 07 90', pid('07'))).toBe(12.5);
    expect(pidValue('41 10 01 F4', pid('10'))).toBe(5);
    expect(pidValue('NO DATA', pid('0C'))).toBeNull();
    expect(pidValue('SEARCHING...\r41 0C 0B B8\r>', pid('0C'))).toBe(750);
  });
  it('unterstützte Messwerte aus der Bitmaske', () => {
    const s = supportedPids('41 00 BE 1F A8 13\r>', 0);
    expect(s).toContain('01'); expect(s).toContain('0C'); expect(s).toContain('20'); expect(s).not.toContain('02');
  });
  it('Motorkontrollleuchte und Prüfbereitschaft (Benziner)', () => {
    const s = parseStatus('41 01 82 07 65 04\r>')!;
    expect(s.mil).toBe(true); expect(s.count).toBe(2); expect(s.diesel).toBe(false);
    expect(s.monitors.find((m) => m.name === 'Katalysator')!.ready).toBe(true);
    expect(s.monitors.find((m) => m.name === 'Tankentlüftung')!.ready).toBe(false);
    expect(s.monitors.some((m) => m.name === 'Sekundärluft')).toBe(false);
    expect(parseStatus('41 01 00 0F 00 00')!.diesel).toBe(true);
  });
  it('Fahrgestellnummer: CAN mehrteilig und zeilenweise', () => {
    expect(parseVin('014\r0: 49 02 01 57 56 57\r1: 5A 5A 5A 31 4B 5A 36\r2: 57 31 32 33 34 35 36\r>')).toBe('WVWZZZ1KZ6W123456');
    expect(parseVin('49 02 01 00 00 00 57\r49 02 02 56 57 5A 5A\r49 02 03 5A 31 4B 5A\r49 02 04 36 57 31 32\r49 02 05 33 34 35 36\r>')).toBe('WVWZZZ1KZ6W123456');
    expect(parseVin('NO DATA')).toBeNull();
    expect(brandFromVin('WVWZZZ1KZ6W123456')).toBe('Volkswagen');
    expect(brandFromVin('XXX00000000000000')).toBeNull();
  });
  it('Bordspannung und Adapterfehler', () => {
    expect(parseVoltage('12.4V\r>')).toBe(12.4);
    expect(voltageHint(14.1, true).level).toBe('ok');
    expect(voltageHint(11.8, false).level).toBe('warn');
    expect(adapterError('UNABLE TO CONNECT\r>')).toMatch(/Zündung/);
    expect(adapterError('41 0C 00 00')).toBeNull();
    expect(messages('SEARCHING...\r41 00 BE 1F A8 13\r\r>')).toEqual(['4100BE1FA813']);
  });
  it('Codes einordnen; Datenbank enthält nur genormte Codes', () => {
    expect(classifyDtc('P0420')).toMatchObject({ origin: 'genormt', system: 'Antrieb (Motor, Getriebe)' });
    expect(classifyDtc('P1234')!.origin).toBe('herstellerspezifisch');
    expect(classifyDtc('P3100')!.origin).toBe('herstellerspezifisch');
    expect(classifyDtc('P3400')!.origin).toBe('genormt');
    expect(classifyDtc('U0100')!.origin).toBe('genormt');
    expect(classifyDtc('B1234')!.origin).toBe('herstellerspezifisch');
    expect(classifyDtc('X0000')).toBeNull();
    expect(dtcInfo('P0420')!.text).toMatch(/Katalysator/);
    expect(dtcInfo('P1234')).toBeNull();
    for (const c of Object.keys(DTC_DB)) expect(classifyDtc(c)?.origin, c).toBe('genormt');
    expect(Object.keys(DTC_DB).length).toBeGreaterThan(120);
  });
});

import { ecuCount, freezeDtc, freezeValue, infoText } from './obd';
import { emissionCheck, healthFindings, logCsv, overallLevel, recentlyCleared, usedCarFindings, type Snapshot } from './obdReport';
const snap = (p: Partial<Snapshot> = {}): Snapshot => ({ vin: 'WVWZZZ1KZ6W123456', brand: 'Volkswagen', volt: 12.5, running: false, ecus: 2, status: { mil: false, count: 0, diesel: false, monitors: [{ name: 'Katalysator', ready: true }, { name: 'Lambdasonde', ready: true }] }, stored: [], pending: [], permanent: [], distMil: 0, distClear: 12500, warmups: 255, minClear: 30000, minMil: 0, odo: null, ...p });

describe('OBD2: Checks und Zusatzdaten', () => {
  it('Umgebungsdaten, Zusatzinfos, Steuergeräte-Anzahl, neue Zähler', () => {
    expect(freezeDtc('4202000420\r>')).toBe('P0420');
    expect(freezeDtc('4202000000')).toBeNull();
    expect(freezeValue('420C001AF8', pid('0C'))).toBe(1726);
    expect(freezeValue('4205007B', pid('05'))).toBe(83);
    expect(infoText('490A01' + [...'ECM-EngineControl'].map((c) => c.charCodeAt(0).toString(16)).join('') + '000000', '0A')).toBe('ECM-EngineControl');
    expect(ecuCount('4100BE1FA813\r410080100000\r>')).toBe(2);
    expect(pidValue('41A6000F4240', pid('A6'))).toBe(100000);
    expect(pidValue('41300A', pid('30'))).toBe(10);
    expect(pidValue('414E0078', pid('4E'))).toBe(120);
  });
  it('Gesundheits-Check: sauber → ok; Leuchte und Fehler → schlecht', () => {
    expect(overallLevel(healthFindings(snap()))).toBe('ok');
    const bad = healthFindings(snap({ status: { mil: true, count: 1, diesel: false, monitors: [] }, stored: ['P0420'], pending: ['P0420', 'P0171'], distMil: 340 }));
    expect(overallLevel(bad)).toBe('bad');
    expect(bad.find((f) => f.key === 'pending')!.text).toMatch(/^P0171/);
    expect(bad.find((f) => f.key === 'distMil')!.title).toMatch(/340 km/);
    expect(overallLevel(healthFindings(snap({ volt: 11.7 })))).toBe('warn');
    expect(healthFindings(snap({ volt: 14.2, running: true })).find((f) => f.key === 'volt')!.level).toBe('ok');
  });
  it('Abgas-Check', () => {
    expect(emissionCheck(snap())).toEqual({ ready: true, reasons: [] });
    const e = emissionCheck(snap({ status: { mil: false, count: 0, diesel: false, monitors: [{ name: 'Katalysator', ready: false }] }, permanent: ['P0420'] }));
    expect(e.ready).toBe(false); expect(e.reasons.length).toBe(2);
    expect(emissionCheck(snap({ status: null })).ready).toBeNull();
  });
  it('Gebrauchtwagen-Check: frisch gelöscht, Kilometerstand', () => {
    expect(recentlyCleared(snap({ distClear: 40 }))).toBe(true);
    expect(recentlyCleared(snap())).toBe(false);
    expect(usedCarFindings(snap({ distClear: 40, warmups: 2, minClear: 45 }), null).find((f) => f.key === 'clear')!.level).toBe('bad');
    expect(usedCarFindings(snap({ distClear: null, warmups: null, minClear: null }), null).find((f) => f.key === 'clear')!.level).toBe('info');
    expect(usedCarFindings(snap({ odo: 182340 }), 121000).find((f) => f.key === 'odo')!).toMatchObject({ level: 'bad' });
    expect(usedCarFindings(snap({ odo: 121030 }), 121000).find((f) => f.key === 'odo')!.level).toBe('ok');
    expect(usedCarFindings(snap(), 121000).find((f) => f.key === 'odo')!.level).toBe('info');
  });
  it('Messreihe als CSV', () => {
    expect(logCsv([{ label: 'Drehzahl', unit: '1/min' }, { label: 'Last', unit: '%' }], [{ t: 0, v: [750, 20.5] }, { t: 1.5, v: [null, 21] }])).toBe('Zeit (s);Drehzahl (1/min);Last (%)\r\n0;750;20,5\r\n1,5;;21');
  });
});
