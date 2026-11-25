import { describe, expect, it } from 'vitest';
import { CATALOG, DEPTS, UNITS, catalogByDept, normalize, searchCatalog } from '../data/bauCatalog';

const allowedUnits = new Set<string>(UNITS);

describe('Baumarkt-Artikeldatenbank: Daten', () => {
  it('enthält mindestens 450 Artikel', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(450);
  });

  it('ids sind eindeutig und kebab-case', () => {
    const ids = CATALOG.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('Namen sind eindeutig (Groß/klein egal)', () => {
    const names = CATALOG.map((i) => i.name.toLowerCase());
    const dupes = names.filter((n, i) => names.indexOf(n) !== i);
    expect(dupes).toEqual([]);
  });

  it('jede Abteilung hat mindestens 15 Artikel und 3–8 Untergruppen', () => {
    for (const d of DEPTS) {
      expect(CATALOG.filter((i) => i.dept === d).length, d).toBeGreaterThanOrEqual(15);
      const subs = catalogByDept(d).length;
      expect(subs, d).toBeGreaterThanOrEqual(3);
      expect(subs, d).toBeLessThanOrEqual(8);
    }
  });

  it('nur erlaubte Einheiten und bekannte Abteilungen', () => {
    for (const i of CATALOG) {
      expect(allowedUnits.has(i.unit), `${i.name}: ${i.unit}`).toBe(true);
      expect((DEPTS as readonly string[]).includes(i.dept)).toBe(true);
    }
  });

  it('keine leeren Strings, keine Preise, Suchbegriffe klein und ohne Doppelungen', () => {
    for (const i of CATALOG) {
      const all = [i.id, i.name, i.sub, i.unit, ...(i.words ?? []), ...(i.sizes ?? [])];
      for (const s of all) {
        expect(s.trim().length, i.name).toBeGreaterThan(0);
        expect(s, i.name).not.toMatch(/€|\bEUR\b/);
      }
      if (i.words) {
        expect(i.words.length).toBeGreaterThan(0);
        for (const w of i.words) {
          expect(w, i.name).toBe(w.toLowerCase());
          expect(w, i.name).not.toBe(i.name.toLowerCase());
        }
        expect(new Set(i.words).size, i.name).toBe(i.words.length);
      }
      if (i.sizes) expect(new Set(i.sizes).size, i.name).toBe(i.sizes.length);
    }
  });
});

describe('Baumarkt-Artikeldatenbank: Suche', () => {
  const names = (q: string, limit?: number) => searchCatalog(q, limit).map((i) => i.name);

  it('„sil“ liefert zuerst Silikon-Artikel', () => {
    const r = names('sil');
    expect(r.length).toBeGreaterThan(0);
    expect(r[0]).toMatch(/silikon/i);
    for (const n of r.slice(0, 3)) expect(n).toMatch(/silikon/i);
    expect(r[0]).toBe('Silikon Sanitär');
  });

  it('Groß/klein egal', () => {
    expect(names('SIL')).toEqual(names('sil'));
  });

  it('„duebel“ findet Dübel (Umlaut tolerant)', () => {
    const r = searchCatalog('duebel');
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].name).toMatch(/dübel/i);
    expect(names('dübel')[0]).toBe(r[0].name);
  });

  it('„malerkrepp“ findet Kreppband', () => {
    expect(names('malerkrepp')).toContain('Kreppband');
  });

  it('„e27“ findet Leuchtmittel', () => {
    const r = searchCatalog('e27');
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].sub).toBe('Leuchtmittel');
    expect(r.some((i) => i.name === 'LED-Lampe E27')).toBe(true);
  });

  it('„schraube 4“ (zwei Wörter) findet Schrauben', () => {
    const r = searchCatalog('schraube 4');
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].sub).toBe('Schrauben');
    for (const i of r) expect(normalize(i.name)).toContain('schraube');
  });

  it('mehrere Wörter: alle müssen passen', () => {
    expect(searchCatalog('silikon xyzunbekannt')).toEqual([]);
  });

  it('ss/ß tolerant und Limit wird eingehalten', () => {
    expect(names('fussmatte')).toContain('Fußmatte');
    expect(searchCatalog('a', 5).length).toBeLessThanOrEqual(5);
    expect(searchCatalog('')).toEqual([]);
  });

  it('catalogByDept gruppiert nach Untergruppe', () => {
    const groups = catalogByDept('Sanitär & Heizung');
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) for (const i of g.items) expect(i.sub).toBe(g.sub);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(CATALOG.filter((i) => i.dept === 'Sanitär & Heizung').length);
  });
});
