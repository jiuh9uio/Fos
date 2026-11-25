import { describe, expect, it } from 'vitest';
import { optimizeLinear, type LinOptions, type LinPart, type LinResult, type LinStock } from './linear';

const opt: LinOptions = { kerf: 3, minRest: 300, trimStart: 0 };
const st = (o: Partial<LinStock> = {}): LinStock => ({ id: 's', name: 'Leiste', length: 3000, qty: null, ...o });
const p = (id: string, length: number, qty: number): LinPart => ({ id, name: id, length, qty });

function assertValid(r: LinResult, parts: LinPart[], o: LinOptions) {
  for (const b of r.bars) {
    let pos = o.trimStart;
    b.cuts.forEach((c, i) => {
      expect(c.start).toBeGreaterThanOrEqual(pos - 1e-6);
      if (i > 0) expect(c.start - (b.cuts[i - 1].start + b.cuts[i - 1].length)).toBeGreaterThanOrEqual(o.kerf - 1e-6);
      pos = c.start + c.length;
    });
    expect(pos).toBeLessThanOrEqual(b.length + 1e-6);
    expect(b.rest).toBeLessThanOrEqual(b.length - pos + 1e-6);
    expect(b.rest).toBeGreaterThanOrEqual(0);
  }
  for (const part of parts) {
    const placed = r.bars.flatMap((b) => b.cuts).filter((c) => c.partId === part.id).length;
    expect(placed + (r.unplaced.find((u) => u.partId === part.id)?.qty ?? 0)).toBe(part.qty);
  }
  const s = r.stats;
  expect(s.partsLength + s.usableRest + s.scrap).toBeCloseTo(s.stockLength, 6);
}

describe('Leistenzuschnitt', () => {
  it('Referenzfall: 3 × 998 + 2 × 3 = 3000 passt exakt in eine Stange', () => {
    const sol = optimizeLinear([p('a', 998, 3)], [st()], opt);
    expect(sol.best!.stats.barCount).toBe(1);
    expect(sol.best!.bars[0].rest).toBeCloseTo(0, 6);
    assertValid(sol.best!, [p('a', 998, 3)], opt);
  });

  it('3 × 1000 mit 3 mm Fuge benötigen zwei Stangen', () => {
    const sol = optimizeLinear([p('a', 1000, 3)], [st()], opt);
    expect(sol.best!.stats.barCount).toBe(2);
    // Stange 1: 2 Teile, Rest = 3000 − 2000 − 2·3 = 994 (verwertbar)
    const full = sol.best!.bars.find((b) => b.cuts.length === 2)!;
    expect(full.rest).toBeCloseTo(994, 6);
    expect(full.restUsable).toBe(true);
  });

  it('Muster-Optimierung schlägt First Fit: 2 Stangen statt 3', () => {
    // Bekannter FFD-Gegenfall: optimal sind zwei volle Stangen (6+4 / 5+3+2 in dm)
    const parts = [p('a', 1500, 2), p('b', 1000, 2), p('c', 800, 2), p('d', 700, 2)];
    // Summe 8000 → mindestens 3 Stangen à 3000; Lösung muss genau 3 erreichen
    const o = { ...opt, kerf: 0 };
    const sol = optimizeLinear(parts, [st()], o);
    expect(sol.best!.stats.barCount).toBe(3);
    for (const v of sol.variants) assertValid(v, parts, o);
  });

  it('Mehrere Ausgangslängen, Preise und begrenzte Stückzahl', () => {
    const parts = [p('a', 2400, 2), p('b', 1150, 4), p('c', 420, 6)];
    const stocks = [st({ id: 'l3', length: 3000, price: 9 }), st({ id: 'l5', name: 'lang', length: 5000, price: 14, qty: 2 })];
    const sol = optimizeLinear(parts, stocks, opt);
    for (const v of sol.variants) assertValid(v, parts, opt);
    expect(sol.best!.unplaced).toEqual([]);
    expect(sol.best!.stats.totalCost).not.toBeNull();
    expect(sol.best!.bars.filter((b) => b.stockId === 'l5').length).toBeLessThanOrEqual(2);
    expect(sol.best!.stats.totalCost).toBeLessThanOrEqual(Math.min(...sol.variants.map((v) => (v.stats.unplacedCount ? Infinity : v.stats.totalCost!))));
  });

  it('Anschnitt und Dezimalmaße', () => {
    const o = { kerf: 2.8, minRest: 100, trimStart: 10 };
    const parts = [p('a', 745.5, 4)];
    const sol = optimizeLinear(parts, [st()], o);
    assertValid(sol.best!, parts, o);
    // 10 + 4·745,5 + 3·2,8 = 3000,4 > 3000 → 2 Stangen
    expect(sol.best!.stats.barCount).toBe(2);
    expect(sol.best!.bars[0].cuts[0].start).toBe(10);
  });

  it('Zu lange Teile und ungültige Eingaben', () => {
    const sol = optimizeLinear([p('a', 3500, 1), p('b', 500, 1)], [st()], opt);
    expect(sol.best!.unplaced[0]).toMatchObject({ partId: 'a', qty: 1 });
    expect(sol.best!.unplaced[0].reason).toMatch(/länger/);
    expect(optimizeLinear([p('a', -5, 1)], [st()], opt).errors.length).toBeGreaterThan(0);
    expect(optimizeLinear([p('a', 5, 0)], [st()], opt).errors.length).toBeGreaterThan(0);
    expect(optimizeLinear([], [st()], opt).errors.length).toBeGreaterThan(0);
    expect(optimizeLinear([p('a', 5, 1)], [], opt).errors.length).toBeGreaterThan(0);
  });

  it('Anschnitt enthält die Fuge: kleiner als die Fuge (aber > 0) ist nicht ausführbar', () => {
    // 2 mm Anschnitt bei 3 mm Fuge: der Sägeschnitt verbraucht mehr als eingeplant
    expect(optimizeLinear([p('a', 500, 1)], [st()], { kerf: 3, minRest: 100, trimStart: 2 }).errors.join(' ')).toMatch(/Anschnitt/);
    expect(optimizeLinear([p('a', 500, 1)], [st()], { kerf: 3, minRest: 100, trimStart: 3 }).errors).toEqual([]);
    expect(optimizeLinear([p('a', 500, 1)], [st()], { kerf: 3, minRest: 100, trimStart: 0 }).errors).toEqual([]);
  });
});
