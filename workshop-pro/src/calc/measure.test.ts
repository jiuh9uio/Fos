import { describe, expect, it } from 'vitest';
import { emptyMeasurement, figures, FLOOR_PLAN, measureError, skewHint, targetsFor, transferDrafts, type Measurement } from './measure';
import { measureResult } from './guidedMeasure';

const mk = (p: Partial<Measurement>): Measurement => ({ ...emptyMeasurement(p.kind ?? 'wand'), id: 'm1', date: '2026-12-01', ...p });
const wand = mk({ kind: 'wand', name: 'Flur links', a: 4200, b: 2500, openings: [{ id: 'o1', kind: 'tuer', w: 900, h: 2100, count: 1 }] });
const boden = mk({ kind: 'boden', name: 'Küche', a: 4500, b: 3600, d1: 5763, d2: 5770 });
const raum = mk({ kind: 'raum', name: 'Büro', a: 5000, b: 4000, height: 2500, openings: [{ id: 'o1', kind: 'tuer', w: 900, h: 2100, count: 1 }, { id: 'o2', kind: 'fenster', w: 1200, h: 1300, count: 2 }] });
const none = () => null;

describe('Messen: Aufmaß und Kennzahlen', () => {
  it('Wand: Fläche abzüglich Öffnungen', () => {
    const f = figures(wand);
    expect(f.area).toBeCloseTo(10.5); expect(f.net).toBeCloseTo(10.5 - 1.89); expect(f.wall).toBeNull();
  });
  it('Boden: Fläche, Umfang, Diagonalen-Kontrolle', () => {
    const f = figures(boden);
    expect(f.area).toBeCloseTo(16.2); expect(f.perimeter).toBeCloseTo(16.2);
    expect(f.skew).toBe(7); expect(skewHint(f)!.level).toBe('ok');
    expect(skewHint(figures({ ...boden, d2: 5820 }))!.level).toBe('warn');
    expect(skewHint(figures({ ...boden, d1: NaN }))).toBeNull();
  });
  it('Raum: Boden, Wände ohne Öffnungen, Decke', () => {
    const f = figures(raum);
    expect(f.area).toBeCloseTo(20); expect(f.ceiling).toBeCloseTo(20);
    expect(f.wall).toBeCloseTo(18 * 2.5 - (0.9 * 2.1 + 2 * 1.2 * 1.3));
  });
  it('fehlende oder unsinnige Angaben', () => {
    expect(measureError(mk({ kind: 'wand' }))).toMatch(/Breite/);
    expect(measureError(mk({ kind: 'raum', a: 5000, b: 4000 }))).toMatch(/Raumhöhe/);
    expect(measureError({ ...wand, openings: [{ id: 'x', kind: 'tuer', w: 5000, h: 3000, count: 1 }] })).toMatch(/größer als die Wand/);
    expect(measureError(boden)).toBeNull();
  });
  it('geführtes Messen des Bodens: größtes Maß zählt', () => {
    const r = measureResult(FLOOR_PLAN, { b1: 4490, b2: 4500, b3: 4495, h1: 3600, h2: 3590, h3: 3598 });
    expect([r.width, r.height, r.spreadW]).toEqual([4500, 3600, 10]);
  });
});

describe('Messen: Werte übertragen – nur in passende Rechner', () => {
  it('Ziele je Art: Wand nur Wand-Rechner, Boden nur Boden-Rechner, Raum beides', () => {
    expect(targetsFor('wand').map((t) => t.id)).toEqual(['verkleiden', 'trennwand', 'wandfarbe', 'wandfliesen', 'wandtapete']);
    expect(targetsFor('boden').map((t) => t.id)).toEqual(['boden', 'terrasse', 'abhaengen', 'bodenfarbe', 'sockel']);
    expect(targetsFor('raum').map((t) => t.id)).toEqual(['boden', 'terrasse', 'abhaengen', 'bodenfarbe', 'sockel', 'waende', 'decke', 'tapete']);
    expect(() => transferDrafts(wand, 'boden', none)).toThrow(/passt nicht/);
    expect(() => transferDrafts(boden, 'verkleiden', none)).toThrow(/passt nicht/);
  });
  it('Wand → Unterkonstruktion: Wand mit Maßen und Türöffnung; vorhandene Wände bleiben', () => {
    const [[id, d]] = transferDrafts(wand, 'verkleiden', () => ({ walls: [{ id: 'wand-1', name: 'Wand 1', width: 3000, height: 2500, openings: [] }], spacing: 400 }));
    const dr = d as { walls: { name: string; width: number; height: number; openings: { kind: string; width: number }[] }[]; spacing: number };
    expect(id).toBe('unterkonstruktion'); expect(dr.spacing).toBe(400);
    const w = dr.walls.find((x) => x.name === 'Flur links')!;
    expect([w.width, w.height]).toEqual([4200, 2500]);
    expect(w.openings).toMatchObject([{ kind: 'tuer', width: 900 }]);
  });
  it('Wand → Trockenbau, Farbe, Fliesen, Tapete', () => {
    const tb = transferDrafts(wand, 'trennwand', () => ({ elements: [{ id: 'tw1', kind: 'wand' }] }))[0][1] as { elements: { id: string; length?: number; doors?: unknown[] }[]; selected: string };
    expect(tb.elements.length).toBe(2); expect(tb.elements[1]).toMatchObject({ length: 4200, height: 2500, doors: [{ width: 900, height: 2100 }] }); expect(tb.selected).toBe(tb.elements[1].id);
    const farbe = transferDrafts(wand, 'wandfarbe', none)[0][1] as { calcId: string; values: Record<string, Record<string, number>> };
    expect(farbe.calcId).toBe('farbe'); expect(farbe.values.farbe.a).toBe(8.61);
    expect((transferDrafts(wand, 'wandfliesen', none)[0][1] as typeof farbe).values.fliesen.a).toBe(8.61);
    expect((transferDrafts(wand, 'wandtapete', none)[0][1] as typeof farbe).values.tapete).toEqual({ u: 3.3, h: 2.5 });
  });
  it('Boden → Bodenplaner, Terrasse, Decke, Sockel', () => {
    const bp = transferDrafts(boden, 'boden', none);
    expect(bp.map(([id]) => id)).toEqual(['boden-planer', 'boden']);
    expect((bp[0][1] as { plan: { rooms: { w: number; h: number }[] } }).plan.rooms[0]).toMatchObject({ w: 4500, h: 3600 });
    const t = transferDrafts(boden, 'terrasse', () => ({ deck: { boardWidth: 145, length: 1, width: 1 } }))[0][1] as { tab: string; deck: Record<string, number> };
    expect(t).toMatchObject({ tab: 'terrasse', deck: { boardWidth: 145, length: 4500, width: 3600 } });
    expect((transferDrafts(boden, 'abhaengen', none)[0][1] as { elements: { kind: string; length: number; width: number }[] }).elements[0]).toMatchObject({ kind: 'decke', length: 4500, width: 3600 });
    expect((transferDrafts(boden, 'sockel', none)[0][1] as { values: Record<string, Record<string, number>> }).values.sockel.u).toBe(16.2);
  });
  it('Raum → Wände streichen und tapezieren mit den Raumwerten', () => {
    const w = transferDrafts(raum, 'waende', none)[0][1] as { values: Record<string, Record<string, number>> };
    expect(w.values.farbe.a).toBe(39.99);
    const tp = transferDrafts(raum, 'tapete', none)[0][1] as typeof w;
    // Tapete: nur Türen abziehen, Fenster nicht (über/unter dem Fenster werden Bahnen gebraucht) → 17,1 m statt 14,7 m
    expect(tp.values.tapete).toEqual({ u: 17.1, h: 2.5 });
  });
});

describe('Messen: Lage von Türen und Fenstern', () => {
  it('gemessene Lage kommt in der Unterkonstruktion an; ohne Lage nebeneinander', () => {
    const w = mk({ kind: 'wand', name: 'Küche Nord', a: 4000, b: 2500, openings: [{ id: 't', kind: 'tuer', w: 900, h: 2100, count: 1, x: 2800 }, { id: 'f', kind: 'fenster', w: 1200, h: 1300, count: 1, x: 600, y: 950 }] });
    const d = transferDrafts(w, 'verkleiden', none)[0][1] as { walls: { name: string; openings: { kind: string; x: number; y: number }[] }[] };
    expect(d.walls.find((x) => x.name === 'Küche Nord')!.openings).toMatchObject([{ kind: 'tuer', x: 2800, y: 0 }, { kind: 'fenster', x: 600, y: 950 }]);
    const ohne = transferDrafts({ ...w, openings: w.openings.map(({ x: _x, y: _y, ...o }) => o) }, 'verkleiden', none)[0][1] as typeof d;
    expect(ohne.walls.find((x) => x.name === 'Küche Nord')!.openings).toMatchObject([{ x: 300, y: 0 }, { x: 1500, y: 900 }]);
  });
  it('Öffnung außerhalb der Wand wird gemeldet', () => {
    expect(measureError(mk({ kind: 'wand', a: 3000, b: 2500, openings: [{ id: 't', kind: 'tuer', w: 900, h: 2100, count: 1, x: 2500 }] }))).toMatch(/außerhalb der Wand/);
    expect(measureError(mk({ kind: 'wand', a: 3000, b: 2500, openings: [{ id: 'f', kind: 'fenster', w: 900, h: 1300, count: 1, x: 500, y: 1400 }] }))).toMatch(/Wandhöhe/);
  });
});
