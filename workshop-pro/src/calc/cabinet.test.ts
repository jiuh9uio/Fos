import { describe, expect, it } from 'vitest';
import { cabinet, type CabinetInput } from './cabinet';
import { optimizePanels } from './cutting/panel';

const base: CabinetInput = {
  width: 800, height: 2000, depth: 580, thickness: 19, backThickness: 8, shelves: 4, doors: 2,
  construction: 'seiten', backType: 'nut', grooveDepth: 8, backInset: 15, backClearance: 1,
  plinthHeight: 0, doorGapOuter: 2, doorGapBetween: 3, shelfClearance: 1, shelfSetback: 10, edgeThickness: 0,
};
const part = (r: ReturnType<typeof cabinet>, key: string) => r.parts.find((p) => p.key === key)!;

describe('Korpusrechner', () => {
  it('Handrechnung: 800 × 2000 × 580, 19 mm, Seiten durchlaufend, Rückwand eingenutet', () => {
    const r = cabinet(base);
    expect(r.innerWidth).toBe(762);
    expect(r.innerHeight).toBe(1962);
    expect(part(r, 'seite')).toMatchObject({ qty: 2, length: 2000, width: 580 });
    expect(part(r, 'oberboden')).toMatchObject({ qty: 1, length: 762, width: 580 });
    expect(part(r, 'unterboden')).toMatchObject({ length: 762, width: 580 });
    // Innentiefe 580 − 15 − 8 = 557; Fachboden 762 − 2 × 557 − 10
    expect(r.innerDepth).toBe(557);
    expect(part(r, 'fachboden')).toMatchObject({ qty: 4, length: 760, width: 547 });
    // Rückwand 762 + 16 − 1 = 777 breit, 1962 + 16 − 1 = 1977 hoch
    expect(part(r, 'rueckwand')).toMatchObject({ length: 1977, width: 777, thickness: 8 });
    // Türen: (800 − 4 − 3) / 2 = 396,5 × 1996
    expect(part(r, 'tuer')).toMatchObject({ qty: 2, length: 1996, width: 396.5 });
    // Fachhöhe (1962 − 4 · 19) / 5 = 377,2
    expect(r.compartmentHeight).toBeCloseTo(377.2, 9);
    expect(r.shelfHeights[0]).toBeCloseTo(19 + 377.2 + 19, 9);
    expect(r.shelfHeights[3]).toBeCloseTo(2000 - 19 - 377.2, 9);
  });

  it('Böden durchlaufend: Seiten stehen zwischen den Böden; Außenmaße bleiben erhalten', () => {
    const r = cabinet({ ...base, construction: 'boeden' });
    expect(part(r, 'seite').length).toBe(1962);
    expect(part(r, 'oberboden').length).toBe(800);
    expect(part(r, 'seite').length + 2 * 19).toBe(2000);
  });

  it('Aufgesetzte Rückwand verkürzt die Korpusteile, Gesamttiefe bleibt', () => {
    const r = cabinet({ ...base, backType: 'aufgesetzt' });
    expect(part(r, 'seite').width).toBe(572);
    expect(part(r, 'seite').width + 8).toBe(580);
    expect(part(r, 'rueckwand')).toMatchObject({ length: 1998, width: 798 });
    expect(part(r, 'fachboden').width).toBe(562);
    expect(cabinet({ ...base, backType: 'ohne' }).parts.some((p) => p.key === 'rueckwand')).toBe(false);
  });

  it('Sockel: Korpus und Türen werden um die Sockelhöhe niedriger, Seiten bleiben voll', () => {
    const r = cabinet({ ...base, plinthHeight: 100 });
    expect(part(r, 'seite').length).toBe(2000);
    expect(r.innerHeight).toBe(1862);
    expect(part(r, 'tuer').length).toBe(1896);
    expect(part(r, 'sockel')).toMatchObject({ length: 762, width: 100 });
    expect(() => cabinet({ ...base, construction: 'boeden', plinthHeight: 100 })).toThrow(/Sockel/);
  });

  it('Kanten: Zuschnittmaß = Fertigmaß − Kantenstärke je Kante; Kantenbedarf', () => {
    const r = cabinet({ ...base, edgeThickness: 2 });
    expect(part(r, 'seite')).toMatchObject({ cutLength: 2000, cutWidth: 578 });
    expect(part(r, 'tuer')).toMatchObject({ cutLength: 1992, cutWidth: 392.5 });
    expect(part(r, 'rueckwand').cutWidth).toBe(777);
    // 2 Seiten·2000 + 2 Böden·762 + 4 Fachböden·760 + 2 Türen·2·(1996 + 396,5)
    expect(r.edgeLength).toBeCloseTo(4000 + 1524 + 3040 + 9570, 9);
    expect(cabinet(base).edgeLength).toBe(0);
  });

  it('Flächenbilanz und Übergabe an den Zuschnitt', () => {
    const r = cabinet(base);
    const manual = 2 * 2000 * 580 + 2 * 762 * 580 + 4 * 760 * 547 + 2 * 1996 * 396.5;
    expect(r.areaBoard).toBeCloseTo(manual, 6);
    expect(r.areaBack).toBe(1977 * 777);
    const parts = r.parts.filter((p) => p.key !== 'rueckwand').map((p, i) => ({ id: String(i), name: p.name, length: p.cutLength, width: p.cutWidth, qty: p.qty, grain: p.grain }));
    const sol = optimizePanels(parts, [{ id: 's', name: 'P', length: 2800, width: 2070, qty: null }], { kerf: 3.2, trim: 10, minRemnantLength: 300, minRemnantWidth: 150 });
    expect(sol.errors).toEqual([]);
    expect(sol.best!.unplaced).toEqual([]);
    expect(sol.best!.stats.partsArea).toBeCloseTo(manual, 3);
  });

  it('Unmögliche Eingaben werden abgelehnt', () => {
    expect(() => cabinet({ ...base, width: 30 })).toThrow();
    expect(() => cabinet({ ...base, height: 38 })).toThrow();
    expect(() => cabinet({ ...base, shelves: 30, height: 500 })).toThrow(/Fachböden/);
    expect(() => cabinet({ ...base, shelves: 1.5 })).toThrow();
    expect(() => cabinet({ ...base, doors: -1 })).toThrow();
    expect(() => cabinet({ ...base, grooveDepth: 19 })).toThrow(/Nuttiefe/);
    expect(() => cabinet({ ...base, depth: NaN })).toThrow();
    expect(() => cabinet({ ...base, doors: 2, width: 40, doorGapOuter: 30 })).toThrow();
    expect(cabinet({ ...base, width: 1200 }).warnings.some((w) => /Spannweite/.test(w))).toBe(true);
  });
});
