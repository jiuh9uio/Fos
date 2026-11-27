import { describe, expect, it } from 'vitest';
import { anchorAdvice, battenPositions, cutList, fixingPositions, layoutBattens, panelCount, purchaseBattens, screwLength, validateBattens, withReserve, type BattenInput } from './battens';
import { CalcError } from '../core/num';

const base: BattenInput = {
  width: 3000, height: 2500, openings: [], panelDir: 'senkrecht', battenT: 24, battenB: 48,
  spacing: 500, endGap: 0, minPiece: 100, counter: false, counterSpacing: 600, fixSpacing: 600, fixEnd: 100, maxLength: 4000,
};
const door = { id: 'd', kind: 'tuer' as const, width: 1000, height: 2100, x: 1000, y: 0 };

describe('Lattenachsen', () => {
  it('Randlatten an beiden Rändern, Abstand nie größer als Vorgabe, gleichmäßig', () => {
    const p = battenPositions(2500, 48, 500).map((x) => x.pos);
    expect(p).toHaveLength(6);
    expect(p[0]).toBe(24);
    expect(p[p.length - 1]).toBe(2476);
    const d = p.slice(1).map((x, k) => x - p[k]);
    for (const x of d) { expect(x).toBeLessThanOrEqual(500); expect(x).toBeCloseTo(490.4, 6); }
  });
  it('über viele Spannweiten: Abstand nie überschritten', () => {
    for (const span of [300, 777, 1000, 2400, 2501, 4999]) for (const sp of [300, 417, 500, 625]) {
      const p = battenPositions(span, 48, sp).map((x) => x.pos);
      expect(p[0]).toBe(24);
      expect(p[p.length - 1]).toBeCloseTo(span - 24, 9);
      p.slice(1).forEach((x, k) => expect(x - p[k]).toBeLessThanOrEqual(sp + 1e-9));
    }
  });
  it('Pflichtachse näher als eine Lattenbreite am Rand wird zusammengelegt', () => {
    const p = battenPositions(2500, 48, 500, [{ pos: 2450, role: 'rahmen' }]);
    expect(p.filter((x) => Math.abs(x.pos - 2476) < 48)).toHaveLength(1);
  });
});

describe('Lattung ohne und mit Öffnung', () => {
  it('ohne Öffnung: 6 waagerechte Latten à 3000 mm', () => {
    const l = layoutBattens(base);
    expect(l.pieces).toHaveLength(6);
    expect(l.pieces.every((p) => p.length === 3000 && p.axis === 'x')).toBe(true);
    expect(l.lengthByLayer.trag).toBe(18000);
    // je 3000-mm-Latte: (3000 − 200) / 600 → 5 Felder → 6 Punkte
    expect(l.wallFixings).toBe(36);
  });
  it('Tür teilt die Latten links/rechts, Rahmenlatte darüber, Wechsel an den Türseiten', () => {
    const l = layoutBattens({ ...base, openings: [door] });
    const top = l.layers[0];
    expect(top.positions.map((x) => Math.round(x))).toEqual([24, 444, 864, 1284, 1704, 2124, 2476]);
    const split = l.pieces.filter((p) => p.length === 952);
    expect(split).toHaveLength(10); // 5 Reihen × links + rechts
    expect(split.filter((p) => p.x1 <= 952 + 1e-6)).toHaveLength(5);
    expect(split.filter((p) => p.x0 >= 2048 - 1e-6)).toHaveLength(5);
    const full = l.pieces.filter((p) => p.length === 3000);
    expect(full).toHaveLength(2);
    expect(full.map((p) => p.role).sort()).toEqual(['rahmen', 'rand']);
    const wechsel = l.pieces.filter((p) => p.role === 'wechsel');
    expect(wechsel).toHaveLength(2);
    expect(wechsel.map((p) => [p.x0, p.x1, p.y0, p.y1, p.length, p.axis])).toEqual([[952, 1000, 0, 2100, 2100, 'y'], [2000, 2048, 0, 2100, 2100, 'y']]);
    // kein Stück liegt in der Tür
    for (const p of l.pieces) expect(p.x1 <= 1000 + 1e-6 || p.x0 >= 2000 - 1e-6 || p.y0 >= 2100 - 1e-6).toBe(true);
    // 10 × 3 + 2 × 6 + 2 × 5
    expect(l.wallFixings).toBe(52);
    const rows = cutList(l.pieces);
    expect(rows.map((r) => [r.length, r.qty])).toEqual([[3000, 2], [2100, 2], [952, 10]]);
  });
  it('Paneele waagerecht: senkrechte Latten, Wechsel über der Tür', () => {
    const l = layoutBattens({ ...base, panelDir: 'waagerecht', openings: [door] });
    expect(l.layers[0].axis).toBe('y');
    expect(l.layers[0].positions.map((x) => Math.round(x))).toContain(976);
    expect(l.layers[0].positions.map((x) => Math.round(x))).toContain(2024);
    const w = l.pieces.filter((p) => p.role === 'wechsel');
    expect(w).toHaveLength(1);
    expect([w[0].x0, w[0].x1, w[0].y0, w[0].y1, w[0].length]).toEqual([1000, 2000, 2100, 2148, 1000]);
    // Latten über der Tür: von 2148 bis 2500
    const above = l.pieces.filter((p) => p.role !== 'wechsel' && p.x0 > 1000 && p.x1 < 2000);
    expect(above.length).toBeGreaterThan(0);
    expect(above.every((p) => p.y0 === 2148 && p.length === 352)).toBe(true);
  });
  it('Fenster: Rahmenlatten unter und über dem Fenster', () => {
    const win = { id: 'w', kind: 'fenster' as const, width: 1000, height: 1200, x: 1000, y: 900 };
    const l = layoutBattens({ ...base, openings: [win] });
    const pos = l.layers[0].positions;
    expect(pos).toContain(900 - 24);
    expect(pos).toContain(2100 + 24);
    expect(l.pieces.filter((p) => p.role === 'wechsel').map((p) => p.length)).toEqual([1200, 1200]);
  });
  it('zu lange Latten werden auf die längste Kauflänge gestoßen', () => {
    const l = layoutBattens({ ...base, width: 5000 });
    expect(l.pieces.every((p) => p.length === 2500 && p.joint)).toBe(true);
    expect(l.pieces).toHaveLength(12);
    expect(l.warnings.some((w) => /gestoßen/.test(w))).toBe(true);
  });
  it('kurze Reststücke unter dem Mindestmaß fallen weg', () => {
    const l = layoutBattens({ ...base, openings: [{ ...door, x: 100 }] });
    expect(l.dropped).toBeGreaterThan(0);
    expect(l.pieces.every((p) => p.length >= 100)).toBe(true);
  });
});

describe('Befestigung', () => {
  it('Randabstand, Höchstabstand, mindestens 2 Punkte', () => {
    expect(fixingPositions(952, 600, 100)).toEqual([100, 476, 852]);
    expect(fixingPositions(3000, 600, 100)).toHaveLength(6);
    const short = fixingPositions(150, 600, 100);
    expect(short).toEqual([37.5, 112.5]);
    for (const len of [120, 300, 999, 2500, 4000]) {
      const f = fixingPositions(len, 600, 100);
      expect(f.length).toBeGreaterThanOrEqual(2);
      expect(f[0]).toBeLessThanOrEqual(100);
      expect(len - f[f.length - 1]).toBeLessThanOrEqual(100 + 1e-9);
      f.slice(1).forEach((x, k) => expect(x - f[k]).toBeLessThanOrEqual(600 + 1e-9));
    }
  });
  it('Reserve und Schraubenlänge', () => {
    expect(withReserve(52, 10)).toBe(58);
    expect(withReserve(50, 10)).toBe(55);
    expect(withReserve(0, 10)).toBe(0);
    expect(screwLength(24, 50)).toBe(74);
  });
  it('Dübel-Empfehlung über den Dübel-Berater (leicht, flach)', () => {
    const a = anchorAdvice('beton', 43.2, 52);
    expect(a.perPoint).toBeCloseTo((43.2 * 9.81) / 52, 6);
    expect(a.cls).toBe('leicht');
    expect(a.products.length).toBeGreaterThan(0);
    expect(anchorAdvice('holz', 10, 20).products.some((p) => p.id === 'holzschraube')).toBe(true);
    expect(() => anchorAdvice('beton', 0, 10)).toThrow(CalcError);
  });
});

describe('Konterlattung', () => {
  it('zweite Lage quer, Dübel nur in der Konterlattung, Schrauben an den Kreuzungen', () => {
    const l = layoutBattens({ ...base, counter: true });
    expect(l.layers.map((x) => [x.id, x.axis])).toEqual([['konter', 'y'], ['trag', 'x']]);
    const k = l.layers[0];
    expect(k.positions).toHaveLength(6);
    expect(k.pieces.every((p) => p.length === 2500)).toBe(true);
    expect(l.wallFixings).toBe(6 * 5);
    expect(l.layerScrews).toBe(6 * 6);
    expect(l.lengthByLayer).toEqual({ konter: 15000, trag: 18000 });
  });
});

describe('Paneele', () => {
  it('Fläche minus Öffnungen, Zuschlag, aufrunden, Pakete', () => {
    const r = panelCount({ width: 3000, height: 2500, openings: [door], coverWidth: 125, panelLength: 2600, wastePercent: 10, perPack: 6 });
    expect(r.net).toBeCloseTo(5.4, 9);
    expect(r.withWaste).toBeCloseTo(5.94, 9);
    expect(r.count).toBe(19);
    expect(r.packs).toBe(4);
    expect(panelCount({ width: 1000, height: 1000, openings: [], coverWidth: 100, panelLength: 1000, wastePercent: 0, perPack: 0 })).toMatchObject({ count: 10, packs: null });
    expect(() => panelCount({ width: 1000, height: 1000, openings: [], coverWidth: 0, panelLength: 1000, wastePercent: 0, perPack: 0 })).toThrow(CalcError);
  });
});

describe('Einkauf in Standardlängen', () => {
  it('jedes Stück passt, Zuschnitt ≤ gekaufte Länge', () => {
    const l = layoutBattens({ ...base, openings: [door] });
    const p = purchaseBattens(l.pieces, [2500, 3000, 4000], 3);
    expect(p.errors).toEqual([]);
    expect(p.best).not.toBeNull();
    const cuts = p.best!.bars.flatMap((b) => b.cuts);
    expect(cuts).toHaveLength(l.pieces.length);
    expect(p.cut).toBe(l.pieces.reduce((a, x) => a + x.length, 0));
    expect(p.cut).toBeLessThanOrEqual(p.bought);
    for (const b of p.best!.bars) expect(b.cuts.reduce((a, c) => a + c.length, 0) + (b.cuts.length - 1) * 3).toBeLessThanOrEqual(b.length);
    expect(p.rows.reduce((a, r) => a + r.count * r.length, 0)).toBe(p.bought);
    expect(p.waste).toBe(p.bought - p.cut);
  });
  it('zu langes Teil wird gemeldet, leere Ausgangslängen ebenso', () => {
    expect(purchaseBattens([{ length: 5000 }], [3000], 3).errors[0]).toMatch(/länger als jede/);
    expect(purchaseBattens([{ length: 1000 }], [], 3).errors.length).toBeGreaterThan(0);
  });
});

describe('Prüfung der Eingaben', () => {
  it('Öffnung außerhalb, Nullmaße, Überschneidung', () => {
    expect(validateBattens({ ...base, openings: [{ ...door, x: 2500 }] }).join(' ')).toMatch(/außerhalb/);
    expect(validateBattens({ ...base, width: 0 }).join(' ')).toMatch(/Breite der Fläche/);
    expect(validateBattens({ ...base, openings: [{ ...door, width: 0 }] }).join(' ')).toMatch(/größer als 0/);
    expect(validateBattens({ ...base, openings: [door, { ...door, id: 'e', x: 1500 }] }).join(' ')).toMatch(/überschneiden/);
    expect(validateBattens({ ...base, spacing: 40 }).join(' ')).toMatch(/Lattenbreite/);
    expect(validateBattens(base)).toEqual([]);
    expect(() => layoutBattens({ ...base, height: NaN })).toThrow(CalcError);
  });
});
