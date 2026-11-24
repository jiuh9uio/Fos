import { describe, expect, it } from 'vitest';
import { CalcError } from '../core/num';
import { FISCHER, WALLS } from '../data/fischerAnchors';
import { advise, checkLoad, classOf } from './anchorAdvisor';

const flat = { wall: 'beton' as const, weight: 20, points: 2, mount: 'flach' as const, depth: 0, front: false, height: 0 };

describe('Dübel-Berater', () => {
  it('flach an der Wand: nur Querlast, gleichmäßig auf die Punkte verteilt', () => {
    const r = advise(flat);
    expect(r.force).toBeCloseTo(196.2, 6);
    expect(r.shear).toBeCloseTo(98.1, 6);
    expect(r.tension).toBe(0);
    expect(r.perPointKg).toBeCloseTo(10, 6);
    expect(r.cls).toBe('leicht');
  });

  it('auskragend: Zug je oberem Punkt = G · a / (h · n_oben), maßgebend ist die Resultierende', () => {
    const r = advise({ ...flat, weight: 40, points: 4, mount: 'ragt', depth: 400, height: 400 });
    // G = 392,4 N; Querlast 98,1 N; Zug = 392,4 · 200 / (400 · 2) = 98,1 N
    expect(r.topPoints).toBe(2);
    expect(r.tension).toBeCloseTo(98.1, 6);
    expect(r.perPoint).toBeCloseTo(98.1 * Math.SQRT2, 6);
    expect(r.cls).toBe('mittel');
  });

  it('Ausladung: Gewicht mittig = halber Hebel, Gewicht vorn = ganzer Hebel; doppelte Tiefe verdoppelt den Zug', () => {
    const base = { ...flat, weight: 30, points: 4, mount: 'ragt' as const, height: 300 };
    const mitte = advise({ ...base, depth: 300 }), vorn = advise({ ...base, depth: 300, front: true }), tief = advise({ ...base, depth: 600 });
    expect(mitte.lever).toBe(150);
    expect(vorn.lever).toBe(300);
    expect(vorn.tension).toBeCloseTo(2 * mitte.tension, 9);
    expect(tief.tension).toBeCloseTo(2 * mitte.tension, 9);
    expect(mitte.leverFactor).toBeCloseTo(0.5, 9);
    expect(advise({ ...base, depth: 800, front: true }).warnings.join(' ')).toContain('Ungünstiger Hebel');
  });

  it('Decke: das ganze Gewicht ist Zug, keine Querlast', () => {
    const r = advise({ ...flat, mount: 'decke', weight: 10, points: 2 });
    expect(r.shear).toBe(0);
    expect(r.tension).toBeCloseTo(49.05, 6);
    expect(r.perPoint).toBeCloseTo(49.05, 6);
    expect(r.warnings.join(' ')).toContain('Über Kopf');
  });

  it('Dübel oben frei wählbar: mehr obere Dübel teilen den Zug', () => {
    const base = { ...flat, weight: 30, points: 6, mount: 'ragt' as const, depth: 300, height: 300 };
    expect(advise(base).topPoints).toBe(3);
    expect(advise({ ...base, top: 2 }).tension).toBeCloseTo(1.5 * advise(base).tension, 9);
    expect(() => advise({ ...base, top: 7 })).toThrow(CalcError);
  });

  it('Decke: Kunststoff-Spreizdübel sind ausgeblendet; Blech hat eigene Befestiger', () => {
    const d = advise({ ...flat, mount: 'decke', weight: 30, points: 2 });
    expect(d.products.map((p) => p.id)).toEqual(expect.arrayContaining(['fna', 'ea', 'faz', 'fbs']));
    expect(d.products.some((p) => ['duopower', 'sx-plus', 'ux', 'n'].includes(p.id))).toBe(false);
    const b = advise({ ...flat, wall: 'blech', weight: 4 });
    expect(b.products.map((p) => p.id)).toEqual(['blindniet', 'nietmutter', 'bohrschraube']);
    expect(b.glue).toEqual([]);
  });

  it('Einteilung: Grenzen bei 100 N und 500 N je Punkt', () => {
    expect(classOf(100)).toBe('leicht');
    expect(classOf(100.1)).toBe('mittel');
    expect(classOf(500)).toBe('mittel');
    expect(classOf(500.1)).toBe('schwer');
  });

  it('Vorschläge passen zu Wand und Last; Einkleben erst ab mittlerer Last und nie in Gipskarton oder Holz', () => {
    const beton = advise({ ...flat, weight: 60, points: 2 });
    expect(beton.cls).toBe('mittel');
    expect(beton.products.map((p) => p.id)).toEqual(expect.arrayContaining(['duopower', 'sx-plus', 'fbs', 'faz', 'ea', 'fur']));
    expect(beton.glue.map((p) => p.id)).toEqual(['fis']);
    expect(advise(flat).glue).toEqual([]);
    const loch = advise({ ...flat, wall: 'lochstein', weight: 60 });
    expect(loch.glue.map((p) => p.id)).toEqual(['fis-sieb']);
    expect(loch.products.some((p) => p.id === 'sx-plus')).toBe(false);
    const gk = advise({ ...flat, wall: 'gipskarton', weight: 60 });
    expect(gk.glue).toEqual([]);
    expect(gk.products.map((p) => p.id)).toEqual(expect.arrayContaining(['duotec', 'duohm']));
    expect(gk.warnings.join(' ')).toContain('Metallständer');
    const holz = advise({ ...flat, wall: 'holz', weight: 200 });
    expect(holz.products.map((p) => p.id)).toEqual(['holzschraube']);
  });

  it('schwer in Gipskarton: kein Produkt, deutliche Warnung', () => {
    const r = advise({ ...flat, wall: 'gipskarton', weight: 150, points: 2 });
    expect(r.cls).toBe('schwer');
    expect(r.products).toEqual([]);
    expect(r.warnings.join(' ')).toContain('kein Dübel hinterlegt');
  });

  it('Datenblatt-Vergleich: Auslastung in Prozent', () => {
    expect(checkLoad(98.1, 0.2)).toEqual({ ok: true, usage: expect.closeTo(49.05, 6) });
    expect(checkLoad(300, 0.2).ok).toBe(false);
    expect(() => checkLoad(100, 0)).toThrow(CalcError);
  });

  it('weist ungültige Eingaben zurück', () => {
    expect(() => advise({ ...flat, weight: 0 })).toThrow(CalcError);
    expect(() => advise({ ...flat, points: 0 })).toThrow(CalcError);
    expect(() => advise({ ...flat, mount: 'ragt', depth: 200, height: 0 })).toThrow(CalcError);
  });

  it('Daten: jede Wand hat für leichte Last einen Vorschlag; keine Lastwerte in den Produkttexten', () => {
    for (const w of WALLS) expect(advise({ ...flat, wall: w.id, weight: 2, points: 2 }).products.length, w.id).toBeGreaterThan(0);
    for (const p of FISCHER) expect(`${p.name} ${p.kind} ${p.how}`, p.id).not.toMatch(/\d+\s*(kN|kg|N)\b/);
  });
});
