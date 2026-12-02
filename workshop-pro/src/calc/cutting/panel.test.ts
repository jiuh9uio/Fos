import { describe, expect, it } from 'vitest';
import { optimizePanels, orientations, type PanelOptions, type PanelResult, type PartSpec, type StockSpec } from './panel';

const opt: PanelOptions = { kerf: 3.2, trim: 10, minRemnantLength: 300, minRemnantWidth: 100 };
const stock = (o: Partial<StockSpec> = {}): StockSpec => ({ id: 's1', name: 'Platte', length: 2800, width: 2070, qty: null, ...o });
const part = (id: string, length: number, width: number, qty: number, grain: PartSpec['grain'] = 'egal'): PartSpec => ({ id, name: id, length, width, qty, grain });

/** Prüft alle geometrischen Invarianten eines Plans – unabhängig vom Algorithmus. */
function assertValid(r: PanelResult, parts: PartSpec[], o: PanelOptions) {
  const tol = 1e-6;
  for (const sh of r.sheets) {
    // Reststücke haben bereits gesägte Kanten und werden nicht besäumt
    const o2 = sh.remnant ? { ...o, trim: 0 } : o;
    for (const p of sh.placements) {
      expect(p.x).toBeGreaterThanOrEqual(o2.trim - tol);
      expect(p.y).toBeGreaterThanOrEqual(o2.trim - tol);
      expect(p.x + p.w).toBeLessThanOrEqual(sh.length - o2.trim + tol);
      expect(p.y + p.h).toBeLessThanOrEqual(sh.width - o2.trim + tol);
      const spec = parts.find((x) => x.id === p.partId)!;
      // Maße stimmen mit dem Werkstück überein, Drehung nur wenn erlaubt
      expect([p.w, p.h]).toEqual(p.rotated ? [spec.width, spec.length] : [spec.length, spec.width]);
      if (spec.grain === 'laengs') expect(p.rotated).toBe(false);
      if (spec.grain === 'quer') expect(p.rotated).toBe(true);
    }
    // Paarweise: keine Überlappung, Abstand mindestens eine Schnittfuge
    const all = sh.placements;
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
        const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
        expect(Math.max(gapX, gapY)).toBeGreaterThanOrEqual(o.kerf - tol);
      }
    // Freie Rechtecke überlappen weder Teile noch einander
    for (const f of sh.free) {
      for (const p of [...all, ...sh.free.filter((x) => x !== f)]) {
        const sepX = p.x >= f.x + f.w - tol || f.x >= p.x + p.w - tol;
        const sepY = p.y >= f.y + f.h - tol || f.y >= p.y + p.h - tol;
        expect(sepX || sepY).toBe(true);
      }
    }
    // Flächenbilanz je Platte
    const area = all.reduce((s, p) => s + p.w * p.h, 0);
    expect(sh.partsArea).toBeCloseTo(area, 3);
    expect(area + sh.free.reduce((s, f) => s + f.w * f.h, 0)).toBeLessThanOrEqual(sh.length * sh.width + tol);
  }
  // Stückzahlen: platziert + nicht platziert = bestellt, jede Nummer genau einmal
  const labels = r.sheets.flatMap((s) => s.placements.map((p) => p.label));
  expect(new Set(labels).size).toBe(labels.length);
  for (const spec of parts) {
    const placed = r.sheets.flatMap((s) => s.placements).filter((p) => p.partId === spec.id).length;
    const un = r.unplaced.find((u) => u.partId === spec.id)?.qty ?? 0;
    expect(placed + un).toBe(spec.qty);
  }
}

describe('Plattenzuschnitt', () => {
  it('Schrankbeispiel: alle Teile platziert, Plan geometrisch gültig', () => {
    const parts = [part('Seite', 2000, 580, 2, 'laengs'), part('Boden', 964, 580, 5, 'laengs'), part('Tür', 1996, 497, 2, 'laengs'), part('Sockel', 964, 100, 2)];
    const sol = optimizePanels(parts, [stock()], opt);
    expect(sol.errors).toEqual([]);
    expect(sol.best!.unplaced).toEqual([]);
    for (const v of sol.variants) assertValid(v, parts, opt);
    expect(sol.best!.stats.sheetCount).toBeGreaterThanOrEqual(sol.lowerBoundSheets!);
    // Flächenuntergrenze ist 2; wegen der Faserrichtung (nur Streifen 580/497 hoch) sind real 3 Platten nötig –
    // per Hand nachgerechnet: 2 Seiten + 2 Türen = 2154 mm > 2050 mm nutzbare Breite.
    expect(sol.lowerBoundSheets).toBe(2);
    expect(sol.best!.stats.sheetCount).toBe(3);
  });

  it('Referenzfall: 4 Teile 1000×500 passen mit Fuge exakt nicht mehr auf 2000×1000, ohne Fuge schon', () => {
    const parts = [part('a', 1000, 500, 4)];
    const noKerf = optimizePanels(parts, [stock({ length: 2000, width: 1000 })], { ...opt, kerf: 0, trim: 0 });
    expect(noKerf.best!.stats.sheetCount).toBe(1);
    expect(noKerf.best!.stats.utilization).toBeCloseTo(1, 9);
    expect(noKerf.best!.stats.wasteArea).toBeCloseTo(0, 6);
    const withKerf = optimizePanels(parts, [stock({ length: 2000, width: 1000 })], { ...opt, kerf: 3, trim: 0 });
    expect(withKerf.best!.stats.sheetCount).toBe(2);
    assertValid(withKerf.best!, parts, { ...opt, kerf: 3, trim: 0 });
  });

  it('Fuge wird genau einmal zwischen Nachbarn berücksichtigt', () => {
    // 2 × 498,5 + 3 = 1000 → passt exakt nebeneinander
    const parts = [part('a', 1000, 498.5, 2, 'laengs')];
    const o = { ...opt, kerf: 3, trim: 0 };
    const sol = optimizePanels(parts, [stock({ length: 1000, width: 1000, qty: 1 })], o);
    expect(sol.best!.unplaced).toEqual([]);
    assertValid(sol.best!, parts, o);
  });

  it('Faserrichtung verhindert Drehung', () => {
    expect(orientations(800, 300, 'laengs')).toEqual([[800, 300, false]]);
    expect(orientations(800, 300, 'quer')).toEqual([[300, 800, true]]);
    expect(orientations(800, 300, 'egal')).toHaveLength(2);
    // 1500 lang auf Platte 1000×2000: nur gedreht möglich
    const s = [stock({ length: 1000, width: 2000 })];
    expect(optimizePanels([part('a', 1500, 400, 1, 'laengs')], s, opt).best!.unplaced[0].qty).toBe(1);
    const free = optimizePanels([part('a', 1500, 400, 1, 'egal')], s, opt).best!;
    expect(free.unplaced).toEqual([]);
    expect(free.sheets[0].placements[0].rotated).toBe(true);
  });

  it('Begrenzte Stückzahl und mehrere Formate; Reststücke werden zuerst verbraucht', () => {
    const parts = [part('a', 900, 600, 6)];
    const stocks = [stock({ id: 'gross', qty: 1 }), stock({ id: 'rest', name: 'Rest', length: 1000, width: 650, qty: 1, remnant: true })];
    const sol = optimizePanels(parts, stocks, opt);
    assertValid(sol.best!, parts, opt);
    expect(sol.best!.sheets.some((s) => s.stockId === 'rest')).toBe(true);
    expect(sol.best!.sheets.filter((s) => s.stockId === 'gross').length).toBeLessThanOrEqual(1);
    const tooMany = optimizePanels([part('a', 900, 600, 30)], stocks, opt);
    expect(tooMany.best!.stats.unplacedCount).toBeGreaterThan(0);
    expect(tooMany.best!.unplaced[0].reason).toMatch(/Nicht genügend/);
    assertValid(tooMany.best!, [part('a', 900, 600, 30)], opt);
  });

  it('Kosten und Verschnittbilanz', () => {
    const parts = [part('a', 1000, 1000, 2)];
    const sol = optimizePanels(parts, [stock({ length: 2000, width: 2000, price: 80 })], { ...opt, kerf: 0, trim: 0 });
    const st = sol.best!.stats;
    expect(st.totalCost).toBe(80);
    expect(st.utilization).toBeCloseTo(0.5, 9);
    expect(st.wasteCost).toBeCloseTo(40, 9);
    expect(st.wasteArea).toBeCloseTo(st.remnantArea + st.scrapArea, 6);
    expect(st.remnantArea).toBeCloseTo(2e6, 3);
  });

  it('Ungültige Eingaben werden abgefangen', () => {
    expect(optimizePanels([], [stock()], opt).errors.length).toBeGreaterThan(0);
    expect(optimizePanels([part('a', 0, 100, 1)], [stock()], opt).errors.length).toBeGreaterThan(0);
    expect(optimizePanels([part('a', 100, 100, 1.5)], [stock()], opt).errors.length).toBeGreaterThan(0);
    expect(optimizePanels([part('a', 100, 100, 1)], [stock()], { ...opt, kerf: -1 }).errors.length).toBeGreaterThan(0);
    expect(optimizePanels([part('a', 100, 100, 1)], [stock()], { ...opt, trim: 2000 }).errors.length).toBeGreaterThan(0);
    expect(optimizePanels([part('a', NaN, 100, 1)], [stock()], opt).errors.length).toBeGreaterThan(0);
  });

  it('Zufallstest: 40 Aufträge bleiben geometrisch gültig', () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let run = 0; run < 40; run++) {
      const grains: PartSpec['grain'][] = ['egal', 'laengs', 'quer'];
      const parts = Array.from({ length: 3 + Math.floor(rnd() * 8) }, (_, i) =>
        part(`p${i}`, 100 + Math.round(rnd() * 1500), 50 + Math.round(rnd() * 900), 1 + Math.floor(rnd() * 5), grains[Math.floor(rnd() * 3)]));
      const o = { ...opt, kerf: Math.round(rnd() * 40) / 10, trim: Math.round(rnd() * 15) };
      const sol = optimizePanels(parts, [stock(), stock({ id: 's2', length: 2500, width: 1250, qty: 2 })], o);
      for (const v of sol.variants) assertValid(v, parts, o);
    }
  });
});
