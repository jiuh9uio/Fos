import { describe, expect, it } from 'vitest';
import { areaWeight, battenWeight, fixingCheck } from './surfaceWeight';

describe('Gewicht je m² und Befestigungs-Check', () => {
  it('Rohdichte × Dicke: Gipskarton 12,5 mm ≈ 8,5–11,3 kg/m²; Fliese 9 mm; Hohlkammer braucht Herstellerwert', () => {
    expect(areaWeight('gipskarton', 12.5)).toEqual([8.5, 11.3]);
    expect(areaWeight('fliese', 9)).toEqual([16.2, 21.6]);
    expect(areaWeight('pvc', 8)).toBeNull();
    expect(areaWeight('osb', 0)).toBeNull();
  });
  it('Latte 24 × 48, 3 m Fichte wiegt rund 1,8 kg (oberer Wert)', () => {
    expect(battenWeight(3000, 24, 48)).toBeCloseTo(1.797, 2);
  });
  it('Last je Punkt gegen Datenblatt: ok, knapp, zu wenig – mit Mindestanzahl', () => {
    expect(fixingCheck(100, 20, 0.1)).toMatchObject({ level: 'ok', minPoints: 10 });
    expect(fixingCheck(100, 12, 0.1).level).toBe('knapp');
    const z = fixingCheck(100, 8, 0.1);
    expect(z.level).toBe('zuwenig');
    expect(Math.round(z.usage!)).toBe(123);
    expect(fixingCheck(100, 8).level).toBe('unbekannt');
  });
});
