import { describe, expect, it } from 'vitest';
import { BRANDS, CATALOG, DEPTS, searchCatalog, UNITS } from '../data/bauCatalog';

describe('Artikeldatenbank: Markenprodukte', () => {
  const branded = CATALOG.filter((i) => i.brand);
  it('über 2000 Markenartikel von über 400 Marken, in allen Abteilungen; ids eindeutig', () => {
    expect(branded.length).toBeGreaterThan(2000);
    expect(BRANDS().length).toBeGreaterThan(400);
    for (const d of DEPTS) expect(branded.some((i) => i.dept === d), d).toBe(true);
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
    for (const i of branded) {
      expect(i.name.startsWith(`${i.brand} `), i.name).toBe(true);
      expect((UNITS as readonly string[]).includes(i.unit), `${i.name}: ${i.unit}`).toBe(true);
      expect(`${i.name} ${(i.words ?? []).join(' ')} ${(i.sizes ?? []).join(' ')}`).not.toMatch(/€|\bEUR\b/);
    }
  });

  it('Suche nach Marken und Produktlinien', () => {
    const top = (q: string) => searchCatalog(q, 10).map((i) => i.name);
    expect(top('wago').every((n) => n.startsWith('WAGO'))).toBe(true);
    expect(top('vakuumklemme').length).toBeGreaterThan(2);
    expect(top('vakuumklemme').some((n) => /WAGO|Hebelklemme/.test(n))).toBe(true);
    expect(top('vakuumklemme').some((n) => /Saugheber|Vakuum/.test(n))).toBe(false);
    expect(top('duopower').some((n) => /fischer DuoPower/.test(n))).toBe(true);
    expect(top('uniflott').some((n) => /Knauf Uniflott/.test(n))).toBe(true);
    expect(top('grohe').length).toBeGreaterThan(3);
    // allgemeine Artikel bleiben bei allgemeinen Begriffen vorn
    expect(searchCatalog('silikon', 1)[0].brand).toBeUndefined();
  });
});
