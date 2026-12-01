import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc } from '../core/calcdef';
import { colorCodeValue, e12Up, ELEKTRO_PLUS_CALCS, ohmText } from './elektroPlus';

const def = (id: string) => ELEKTRO_PLUS_CALCS.find((c) => c.id === id)!;
const run = (id: string, v: Record<string, number> = {}) => { const d = def(id); const r = runCalc(d, { ...defaultValues(d), ...v }); if (!r.ok) throw new Error(r.errors.join(' ')); return r; };
const out = (r: ReturnType<typeof run>, label: string, n = 0) => r.outputs.filter((o) => o.label === label)[n].value;
const err = (id: string, v: Record<string, number>) => { const d = def(id); const r = runCalc(d, { ...defaultValues(d), ...v }); return r.ok ? '' : r.errors.join(' '); };

describe('Elektro: weitere Rechner (von Hand nachgerechnet)', () => {
  it('Spannungsfall Kleinspannung: 12 V, 5 m, 5 A, 1,5 mm² Cu', () => {
    const r = run('spannungsfall-dc');
    expect(out(r, 'Spannungsfall', 1)).toBeCloseTo(50 / 84, 6); // 0,595 V
    expect(out(r, 'Spannungsfall', 0)).toBeCloseTo(((50 / 84) / 12) * 100, 6); // 4,96 %
    expect(out(r, 'Spannung am Verbraucher')).toBeCloseTo(12 - 50 / 84, 6);
    expect(out(r, 'Verlustleistung in der Leitung')).toBeCloseTo((5 * 50) / 84, 6);
    expect(out(r, 'Mindestquerschnitt für den Grenzwert')).toBeCloseTo(50 / 20.16, 6); // 2,48 mm²
    expect(out(r, 'Nächster Querschnitt')).toBe(2.5);
    expect(out(r, 'Größte einfache Länge mit diesem Querschnitt')).toBeCloseTo(3.024, 6);
    expect(err('spannungsfall-dc', { l: 200, a: 0.5 })).toContain('größer als die Spannung');
  });

  it('E12-Normwert aufrunden', () => {
    expect([e12Up(100), e12Up(500), e12Up(820), e12Up(821), e12Up(9.9), e12Up(0.47), e12Up(1001)]).toEqual([100, 560, 820, 1000, 10, 0.47, 1200]);
    expect(ohmText(4700)).toEqual({ value: 4.7, unit: 'kΩ' });
    expect(ohmText(2.2e6)).toEqual({ value: 2.2, unit: 'MΩ' });
  });

  it('LED-Vorwiderstand: 12 V, 2 V, 20 mA → 500 Ω, E12 560 Ω, 17,9 mA, 0,2 W → 0,5-W-Widerstand', () => {
    const r = run('led-vorwiderstand');
    expect(out(r, 'Vorwiderstand rechnerisch')).toBeCloseTo(500, 6);
    expect(r.outputs.find((o) => o.label === 'Vorwiderstand rechnerisch')!.unit).toBe('Ω');
    expect(out(r, 'Nächster Normwert (E12, aufgerundet)')).toBeCloseTo(560, 6);
    expect(out(r, 'Strom mit dem Normwert')).toBeCloseTo(10 / 0.56, 6);
    expect(out(r, 'Leistung am Widerstand')).toBeCloseTo(200, 6);
    expect(out(r, 'Belastbarkeit des Widerstands mindestens')).toBe(0.5);
    const three = run('led-vorwiderstand', { u: 12, uf: 3, n: 3, i: 20 }); // 3 V Rest → 150 Ω
    expect(out(three, 'Vorwiderstand rechnerisch')).toBeCloseTo(150, 6);
    expect(out(three, 'Nächster Normwert (E12, aufgerundet)')).toBeCloseTo(150, 6);
    expect(err('led-vorwiderstand', { n: 6 })).toContain('mehr als die Versorgung');
    expect(err('led-vorwiderstand', { n: 1.5 })).toContain('ganze Zahl');
  });

  it('Farbcode: gelb-violett-rot-gold = 4,7 kΩ ± 5 %; 5 Ringe braun-schwarz-schwarz-braun-braun = 1 kΩ ± 1 %', () => {
    const r = run('widerstand-farbcode');
    expect(out(r, 'Widerstand')).toBeCloseTo(4.7, 9);
    expect(r.outputs[0].unit).toBe('kΩ');
    expect(out(r, 'kleinster zulässiger Wert')).toBeCloseTo(4.465, 9);
    expect(out(r, 'größter zulässiger Wert')).toBeCloseTo(4.935, 9);
    const five = run('widerstand-farbcode', { ringe: 5, r1: 1, r2: 0, r3: 0, mult: 10, tol: 1 });
    expect(out(five, 'Widerstand')).toBeCloseTo(1, 9); expect(five.outputs[0].unit).toBe('kΩ');
    expect(colorCodeValue(4, 4, 7, 9, 0.01)).toBeCloseTo(0.47, 9); // 3. Ring zählt bei 4 Ringen nicht
    expect(colorCodeValue(4, 1, 0, 0, 1e6)).toBe(1e7);
    expect(err('widerstand-farbcode', { r1: 0 })).toContain('nie schwarz');
  });

  it('Kondensator: 470 µF, 400 V, 10 kΩ auf 50 V → τ 4,7 s, 9,77 s, 37,6 J, 16 W', () => {
    const r = run('kondensator-entladung');
    expect(out(r, 'Zeitkonstante τ')).toBeCloseTo(4.7, 9);
    expect(out(r, 'Wartezeit bis zur Restspannung')).toBeCloseTo(4.7 * Math.log(8), 9);
    expect(out(r, 'Praktisch ganz leer nach 5 τ')).toBeCloseTo(23.5, 9);
    expect(out(r, 'Gespeicherte Energie')).toBeCloseTo(37.6, 9);
    expect(out(r, 'Strom am Anfang')).toBeCloseTo(40, 9);
    expect(out(r, 'Leistung am Widerstand am Anfang')).toBeCloseTo(16, 9);
    expect(err('kondensator-entladung', { ut: 400 })).toContain('kleiner');
  });

  it('E-Auto: 3 × 16 A = 11,09 kW; 60 kWh von 20 auf 80 % bei 90 % → 40 kWh aus dem Netz, 3,6 h; 1-phasig 3,68 kW', () => {
    const r = run('e-auto-laden');
    const p = (Math.sqrt(3) * 400 * 16) / 1000;
    expect(out(r, 'Ladeleistung')).toBeCloseTo(p, 9);
    expect(out(r, 'Energie in den Akku')).toBeCloseTo(36, 9);
    expect(out(r, 'Energie aus dem Netz')).toBeCloseTo(40, 9);
    expect(out(r, 'Ladedauer')).toBeCloseTo(40 / p, 9);
    expect(out(r, 'Kosten der Ladung')).toBeCloseTo(14, 9);
    expect(out(run('e-auto-laden', { ph: 1 }), 'Ladeleistung')).toBeCloseTo(3.68, 9);
    expect(err('e-auto-laden', { ziel: 20 })).toContain('höher');
  });

  it('Akku: 12 V · 100 Ah = 1200 Wh, 80 % nutzbar, 60 W → 16 h; mit Wechselrichter 90 % → 14,4 h, 5,56 A', () => {
    const r = run('akku-laufzeit');
    expect(out(r, 'Energie im Akku')).toBe(1200); expect(out(r, 'Davon nutzbar')).toBe(960);
    expect(out(r, 'Laufzeit')).toBeCloseTo(16, 9); expect(out(r, 'Strom aus dem Akku')).toBeCloseTo(5, 9);
    const w = run('akku-laufzeit', { eta: 90 });
    expect(out(w, 'Laufzeit')).toBeCloseTo(14.4, 9); expect(out(w, 'Strom aus dem Akku')).toBeCloseTo(60 / 10.8, 9);
  });
});
