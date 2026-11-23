import { describe, expect, it } from 'vitest';
import { AMPACITY, CROSS_SECTIONS, GROUP_FACTORS, TEMP_FACTORS } from '../data/cableData';
import { dimensionCable, groupFactor, tempFactor, type CableInput } from './cable';

const base: CableInput = { phases: 1, current: 16, cosPhi: 1, length: 20, method: 'B2', ambientTemp: 30, circuits: 1, factorOverride: NaN, breaker: 0, characteristic: 'B', dropLimitPercent: 3, sourceImpedance: 0.3, kappa: 56 };

describe('Leitungsdimensionierung', () => {
  it('Handrechnung: 16 A, 20 m, B2 → 1,5 mm² scheitert am Spannungsfall (3,31 %), 2,5 mm² passt', () => {
    const r = dimensionCable(base);
    expect(r.breaker).toBe(16);
    expect(r.loaded).toBe(2);
    const r15 = r.rows[0];
    expect(r15.iz).toBe(16.5);
    expect(r15.overloadOk).toBe(true);
    expect(r15.dropPercent).toBeCloseTo(3.313, 3);
    expect(r15.dropOk).toBe(false);
    expect(r.chosen!.area).toBe(2.5);
    expect(r.chosen!.dropPercent).toBeCloseTo(1.988, 3);
    // Zs = 0,3 + 2·20/(56·2,5)·1,24 = 0,654 Ω; Zs,max = 230/80 = 2,875 Ω
    expect(r.chosen!.zs).toBeCloseTo(0.6543, 3);
    expect(r.zsMax).toBeCloseTo(2.875, 9);
    expect(r.chosen!.ik).toBeCloseTo(351.5, 0);
    // max. Länge Spannungsfall: 6,9 V · 56 · 2,5 / (2 · 16) = 30,19 m
    expect(r.maxLengthDrop).toBeCloseTo(30.19, 2);
  });
  it('Temperatur und Häufung: 40 °C, 3 Stromkreise → Faktor 0,609 → 4 mm²', () => {
    const r = dimensionCable({ ...base, length: 5, ambientTemp: 40, circuits: 3 });
    expect(r.factor).toBeCloseTo(0.609, 9);
    expect(r.rows[1].iz).toBeCloseTo(14.007, 3);
    expect(r.rows[1].overloadOk).toBe(false);
    expect(r.chosen!.area).toBe(4);
    expect(dimensionCable({ ...base, length: 5, factorOverride: 0.609 }).chosen!.area).toBe(4);
  });
  it('Drehstrom: 3 belastete Adern, 400 V, Faktor √3', () => {
    const r = dimensionCable({ ...base, phases: 3, current: 16, length: 50, method: 'C' });
    expect(r.loaded).toBe(3);
    expect(r.rows[1].tableValue).toBe(24);
    // 1,732·50·16/(56·2,5) = 9,897 V = 2,47 %
    expect(r.rows[1].dropVolt).toBeCloseTo(9.897, 3);
    expect(r.rows[1].dropPercent).toBeCloseTo(2.474, 3);
  });
  it('Abschaltbedingung begrenzt lange Leitungen mit C-Charakteristik', () => {
    const r = dimensionCable({ ...base, characteristic: 'C', length: 60, dropLimitPercent: 20, sourceImpedance: 0.5 });
    // Zs,max = 230/160 = 1,4375 Ω; 1,5 mm²: 0,5 + 2·60/(84)·1,24 = 2,271 Ω → nicht erfüllt
    expect(r.rows[0].tripOk).toBe(false);
    expect(r.rows[0].zs).toBeCloseTo(2.2714, 3);
    expect(r.chosen!.tripOk).toBe(true);
    expect(r.chosen!.area).toBe(4);
  });
  it('Schutzeinrichtung: automatisch nächstgrößer, manuell geprüft', () => {
    expect(dimensionCable({ ...base, current: 17 }).breaker).toBe(20);
    expect(dimensionCable({ ...base, current: 10, breaker: 16 }).breaker).toBe(16);
    expect(() => dimensionCable({ ...base, current: 20, breaker: 16 })).toThrow(/Ib ≤ In/);
    expect(() => dimensionCable({ ...base, current: 80 })).toThrow();
    expect(() => dimensionCable({ ...base, cosPhi: 0 })).toThrow();
    expect(() => dimensionCable({ ...base, circuits: 20 })).toThrow(/eigenen Faktor/);
    expect(dimensionCable({ ...base, current: 63, length: 500 }).chosen).toBeNull();
  });
  it('Faktoren: nächsthöhere Temperaturstufe, Tabellen monoton', () => {
    expect(tempFactor(30)).toBe(1);
    expect(tempFactor(32)).toBe(0.94);
    expect(groupFactor(1)).toBe(1);
    expect(groupFactor(3)).toBe(0.7);
    for (let i = 1; i < TEMP_FACTORS.length; i++) expect(TEMP_FACTORS[i].factor).toBeLessThan(TEMP_FACTORS[i - 1].factor);
    for (let i = 1; i < GROUP_FACTORS.length; i++) expect(GROUP_FACTORS[i]).toBeLessThan(GROUP_FACTORS[i - 1]);
    for (const [two, three] of Object.values(AMPACITY)) {
      expect(two).toHaveLength(CROSS_SECTIONS.length);
      for (let i = 0; i < two.length; i++) {
        expect(three[i]).toBeLessThan(two[i]);
        if (i > 0) expect(two[i]).toBeGreaterThan(two[i - 1]);
      }
    }
    // Plausibilität der Verlegearten: C trägt mehr als B2, B2 mehr als A2
    AMPACITY.C[0].forEach((v, i) => { expect(v).toBeGreaterThan(AMPACITY.B2[0][i]); expect(AMPACITY.B2[0][i]).toBeGreaterThan(AMPACITY.A2[0][i]); });
  });
});
