import { describe, expect, it } from 'vitest';
import { checkDevice, checkInstall, DEVICE_DEFAULTS, INSTALL_DEFAULTS, overall, rpeLimit } from './ioCheck';

const row = (rows: ReturnType<typeof checkInstall>, k: string) => rows.find((r) => r.key === k)!;

describe('Elektro-Schnelltest', () => {
  it('Anlage: B16 – Grenzwert Zs = 2/3 · 230 / 80 = 1,92 Ω', () => {
    const r = checkInstall({ ...INSTALL_DEFAULTS, zs: 0.8, riso: 200, rcdTime: 25, rcdCurrent: 22, touch: 1, voltage: 231 });
    expect(row(r, 'zs').limit).toBe('≤ 1,92 Ω');
    expect(row(r, 'zs').verdict).toBe('io');
    expect(row(r, 'rcdCurrent').limit).toBe('über 15 bis 30 mA');
    expect(overall(r)).toBe('io');
    expect(row(r, 'ra').limit).toBe('≤ 1667 Ω');
  });
  it('Anlage: einzelne Werte außerhalb → n. i. O.', () => {
    const r = checkInstall({ ...INSTALL_DEFAULTS, zs: 2.5, riso: 0.4, rcdTime: 350, rcdCurrent: 12, voltage: 200 });
    for (const k of ['zs', 'riso', 'rcdTime', 'rcdCurrent', 'voltage']) expect(row(r, k).verdict).toBe('nio');
    expect(overall(r)).toBe('nio');
    expect(row(checkInstall({ ...INSTALL_DEFAULTS, circuit: 'selv', riso: 0.6 }), 'riso').verdict).toBe('io');
  });
  it('ohne RCD keine RCD-Zeilen; ohne Messwerte offen', () => {
    const r = checkInstall({ ...INSTALL_DEFAULTS, rcdRated: 0 });
    expect(r.some((x) => x.key === 'rcdTime')).toBe(false);
    expect(overall(r)).toBe('offen');
  });
  it('Gerät: Schutzleiter-Grenzwert nach Leitungslänge', () => {
    expect(rpeLimit(1.5)).toBe(0.3);
    expect(rpeLimit(5)).toBe(0.3);
    expect(rpeLimit(10)).toBe(0.4);
    expect(rpeLimit(25)).toBe(0.6);
    expect(rpeLimit(100)).toBe(1);
  });
  it('Gerät: Schutzklassen und Heizgerät', () => {
    const i = checkDevice({ ...DEVICE_DEFAULTS, visual: true, rpe: 0.12, riso: 50, ipe: 0.4, itouch: 0.02, funktion: true });
    expect(overall(i)).toBe('io');
    const ii = checkDevice({ ...DEVICE_DEFAULTS, protection: 2, riso: 1.5 });
    expect(ii.some((r) => r.key === 'rpe' || r.key === 'ipe')).toBe(false);
    expect(row(ii, 'riso').verdict).toBe('nio');
    const h = checkDevice({ ...DEVICE_DEFAULTS, heating: true, power: 6, riso: 0.5, ipe: 5 });
    expect(row(h, 'riso').verdict).toBe('io');
    expect(row(h, 'ipe').limit).toBe('≤ 6 mA');
    expect(row(checkDevice({ ...DEVICE_DEFAULTS, visual: false }), 'visual').verdict).toBe('nio');
  });
});

import { checkSimple, SIMPLE_DEFAULTS, NOT_POSSIBLE } from './ioCheck';
describe('Vereinfachte Prüfung mit Spannungsprüfer und Multimeter', () => {
  const all = (i: Parameters<typeof checkSimple>[0]) => checkSimple(i).flatMap((s) => s.rows);
  it('Schritte: erst spannungsfrei; Drehstrom und RCD nur wenn gewählt', () => {
    expect(checkSimple(SIMPLE_DEFAULTS).map((s) => s.key)).toEqual(['frei', 'pe', 'spannung', 'polaritaet', 'rcd', 'last', 'funktion']);
    expect(checkSimple({ ...SIMPLE_DEFAULTS, threePhase: true, hasRcd: false }).map((s) => s.key)).toEqual(['frei', 'pe', 'spannung', 'polaritaet', 'drehfeld', 'last', 'funktion']);
    expect(NOT_POSSIBLE.length).toBe(5);
  });
  it('Spannungsfall aus zwei Messungen: 231 V → 226 V = 2,2 % i. O.; 231 → 220 = 4,8 % n. i. O.', () => {
    const ok = all({ ...SIMPLE_DEFAULTS, uIdle: 231, uLoad: 226 }).find((r) => r.key === 'drop')!;
    expect(ok.measured).toBe('2,2 % (5 V)');
    expect(ok.verdict).toBe('io');
    expect(all({ ...SIMPLE_DEFAULTS, uIdle: 231, uLoad: 220 }).find((r) => r.key === 'drop')!.verdict).toBe('nio');
  });
  it('Spannungen und Ja/Nein-Schritte', () => {
    const r = all({ ...SIMPLE_DEFAULTS, threePhase: true, uLN: 232, uLPE: 120, uLL: 400, free: 'io', nPE: 'nio' });
    const v = (k: string) => r.find((x) => x.key === k)!.verdict;
    expect([v('uLN'), v('uLPE'), v('uLL'), v('free'), v('nPE'), v('polarity')]).toEqual(['io', 'nio', 'io', 'io', 'nio', 'offen']);
  });
});
