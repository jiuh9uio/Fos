import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc, type CalcDef } from '../core/calcdef';
import { METRIC_ROWS, SCREW_TYPES } from '../data/screwData';
import { MILL_CALCS, rpmFromMs, SAW_CALCS, teethEngaged, toothFeed, vcMs } from './machining';
import { woodScrew } from './screws';

const run = (list: CalcDef[], id: string, v: Record<string, number> = {}) => {
  const def = list.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.outputs.map((o) => o.value);
};

describe('Fräsen', () => {
  it('Schnittgeschwindigkeit: D 120 mm bei 9000 1/min = 56,5 m/s; Umkehrung', () => {
    expect(vcMs(120, 9000)).toBeCloseTo(56.55, 2);
    expect(rpmFromMs(vcMs(120, 9000), 120)).toBeCloseTo(9000, 6);
    // Oberfräse 8 mm bei 24000 1/min: nur 10 m/s
    expect(vcMs(8, 24000)).toBeCloseTo(10.05, 2);
  });
  it('Höchstdrehzahl des Werkzeugs wird nie überschritten', () => {
    const [n, vc, calc] = run(MILL_CALCS, 'fraes-drehzahl', { d: 60, vc: 60, nmax: 12000 });
    expect(calc).toBeCloseTo(19098.6, 0);
    expect(n).toBe(12000);
    expect(vc).toBeCloseTo(37.7, 1);
    expect(run(MILL_CALCS, 'fraes-drehzahl', { d: 120, vc: 55, nmax: 12000 })[0]).toBeCloseTo(8753.5, 0);
  });
  it('Vorschub ↔ Zahnvorschub; Zustellungen und Zeit', () => {
    expect(run(MILL_CALCS, 'fraes-vorschub', { fz: 0.5, z: 2, n: 18000 })[0]).toBeCloseTo(18, 9);
    expect(toothFeed(18, 2, 18000)).toBeCloseTo(0.5, 9);
    expect(run(MILL_CALCS, 'fraes-zahnvorschub', { vf: 6, z: 2, n: 18000 })[0]).toBeCloseTo(0.1667, 3);
    // 2400 mm, 18 mm tief, 6 mm Zustellung, 5 m/min → 3 Durchgänge, 86,4 s
    expect(run(MILL_CALCS, 'fraes-zeit')).toEqual([3, expect.closeTo(86.4, 6), 6]);
    expect(run(MILL_CALCS, 'fraes-zeit', { t: 19, ap: 6 })[0]).toBe(4);
  });
});

describe('Sägen', () => {
  it('Kreissäge 300 mm, 4000 1/min, 48 Zähne: 62,8 m/s, Teilung 19,6 mm', () => {
    expect(run(SAW_CALCS, 'saege-vc')).toEqual([expect.closeTo(62.83, 2), expect.closeTo(19.635, 3)]);
  });
  it('Zähne im Eingriff: Geometrie', () => {
    // Blatt bis zur Mitte im Material (ü = 0, s = R): Viertelkreis → z / 4
    expect(teethEngaged(300, 48, 150, 0)).toBeCloseTo(12, 9);
    // mehr Überstand → steilerer Eintritt → weniger Zähne im Eingriff
    expect(teethEngaged(300, 48, 19, 30)).toBeLessThan(teethEngaged(300, 48, 19, 5));
    expect(teethEngaged(300, 96, 19, 10)).toBeCloseTo(2 * teethEngaged(300, 48, 19, 10), 9);
    expect(() => teethEngaged(300, 48, 200, 0)).toThrow();
    expect(run(SAW_CALCS, 'saege-eingriff')[0]).toBeCloseTo(teethEngaged(300, 48, 19, 10), 9);
  });
  it('Bandsäge, Fugenverlust, Gehrungslänge', () => {
    // Rolle 400 mm, 800 1/min = 16,76 m/s; 6 ZpZ → 4,233 mm; 40 mm → 9,45 Zähne
    expect(run(SAW_CALCS, 'bandsaege')).toEqual([expect.closeTo(16.755, 3), expect.closeTo(9.449, 3), expect.closeTo(4.2333, 3)]);
    // 12 · 245 + 12 · 3,2 + 10 = 2988,4
    expect(run(SAW_CALCS, 'fugenverlust')).toEqual([expect.closeTo(2988.4, 6), expect.closeTo(38.4, 6)]);
    // Lichtmaß 500, Leiste 40, 45° → 580
    expect(run(SAW_CALCS, 'rahmenlaenge')[0]).toBeCloseTo(580, 9);
    expect(run(SAW_CALCS, 'rahmenlaenge', { w: 30 })[0]).toBeCloseTo(500 + 2 * 40 * Math.tan(Math.PI / 6), 9);
  });
  it('Alle Rechner laufen mit Standardwerten', () => {
    for (const def of [...MILL_CALCS, ...SAW_CALCS]) expect(runCalc(def, defaultValues(def)).ok, def.id).toBe(true);
  });
});

describe('Schrauben', () => {
  it('Holzschraube 4,5 mm, 19 mm Anbauteil auf 60 mm Grundholz', () => {
    const r = woodScrew({ d: 4.5, hardwood: false, partThickness: 19, baseThickness: 60 });
    expect(r.pilot).toBe(2.5); // 0,6 · 4,5 = 2,7 → 2,5
    expect(r.clearance).toBe(5); // Durchgangsloch ≈ d + 0,5 mm, auf halbe mm gerundet
    expect(r.minEmbed).toBe(27);
    expect(r.targetEmbed).toBe(38);
    expect(r.suggestedLength).toBe(60); // 19 + 38 = 57 → nächste gängige Länge
    expect(r.embed).toBe(41);
    expect(woodScrew({ d: 4.5, hardwood: true, partThickness: 19, baseThickness: 60 }).pilot).toBe(3);
    expect(r.spacingAlong).toBe(22.5);
    expect(r.endDistance).toBe(54);
  });
  it('Dünnes Grundholz: Schraube stößt nicht durch; unmögliche Fälle werden gemeldet', () => {
    const r = woodScrew({ d: 4, hardwood: false, partThickness: 19, baseThickness: 30 });
    expect(r.suggestedLength).toBe(45); // max 46 mm; 45 − 19 = 26 ≥ 24
    expect(r.suggestedLength! + 3).toBeLessThanOrEqual(19 + 30);
    expect(r.warnings.length).toBe(1);
    const none = woodScrew({ d: 6, hardwood: false, partThickness: 19, baseThickness: 19 });
    expect(none.suggestedLength).toBeNull();
    expect(() => woodScrew({ d: 0, hardwood: false, partThickness: 19, baseThickness: 19 })).toThrow();
  });
  it('Tabellen sind plausibel', () => {
    for (const r of METRIC_ROWS) {
      expect(r.clearance).toBeGreaterThan(r.d);
      expect(r.clearance).toBeLessThan(r.d * 1.2);
      expect(r.sw).toBeGreaterThan(r.d);
      expect(r.hex).toBeLessThan(r.d);
      expect(r.headD).toBeGreaterThanOrEqual(r.sw - 0.5);
    }
    expect(new Set(SCREW_TYPES.map((s) => s.id)).size).toBe(SCREW_TYPES.length);
    expect(SCREW_TYPES.length).toBeGreaterThanOrEqual(9);
  });
});
