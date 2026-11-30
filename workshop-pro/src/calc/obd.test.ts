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
