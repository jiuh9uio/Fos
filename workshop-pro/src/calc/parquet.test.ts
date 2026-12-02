import { describe, expect, it } from 'vitest';
import { CalcError } from '../core/num';
import { polyArea } from './flooring';
import { layPattern, patternGeometry, PATTERNS, type PatternInput } from './parquet';

const base: Omit<PatternInput, 'pattern'> = {
  room: { length: 4500, width: 3600, cutLength: 0, cutWidth: 0 }, gap: 10,
  plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10,
};

describe('Verlegemuster: Geometrie', () => {
  it.each(PATTERNS.map((p) => p.id))('%s: Zellfläche = Gitterfläche (lückenlos, ohne Überdeckung)', (id) => {
    const g = patternGeometry(id, 500, 100);
    for (const l of g.layers) {
      const cell = Math.abs(l.t1.x * l.t2.y - l.t1.y * l.t2.x);
      const sum = l.polys.reduce((a, p) => a + polyArea(p.pts), 0);
      // Mehrlagige Muster (Leiter) teilen sich die Fläche; je Lage gilt: Polygonfläche ≤ Zellfläche
      expect(sum).toBeLessThanOrEqual(cell + 1e-6);
      if (g.layers.length === 1) expect(sum).toBeCloseTo(cell, 6);
    }
  });

  it('Stabflächen: Schrägschnitt-Stab hat Fläche L · B', () => {
    for (const id of ['chevron45', 'chevron60'] as const) {
      const g = patternGeometry(id, 600, 90);
      for (const p of g.layers[0].polys) expect(polyArea(p.pts)).toBeCloseTo(600 * 90, 6);
    }
  });

  it('Bahnbreiten: Fischgrät L/√2, Chevron L·sin(α)', () => {
    expect(patternGeometry('fischgraet2', 500, 100).info[0].value).toBeCloseTo(353.553, 2);
    expect(patternGeometry('chevron45', 500, 100).info[0].value).toBeCloseTo(353.553, 2);
    expect(patternGeometry('chevron60', 500, 100).info[0].value).toBeCloseTo(433.013, 2);
  });

  it('weist ungeeignete Stabmaße zurück', () => {
    expect(() => patternGeometry('wuerfel', 480, 100)).toThrow(CalcError);
    expect(() => patternGeometry('fischgraet3', 300, 100)).toThrow(CalcError);
    expect(() => patternGeometry('flecht', 100, 100)).toThrow(CalcError);
    expect(() => patternGeometry('englisch', 100, 100)).not.toThrow(); // quadratische Fliesen
  });
});

describe('Verlegemuster: Verlegeplan', () => {
  const rooms = [
    { length: 4500, width: 3600, cutLength: 0, cutWidth: 0 },
    { length: 5230, width: 3170, cutLength: 1400, cutWidth: 900 },
  ];
  for (const p of PATTERNS) {
    for (const diagonal of [false, true]) {
      for (const direction of ['laenge', 'breite'] as const) {
        it(`${p.id} ${direction}${diagonal ? ' diagonal' : ''}: Stabflächen decken die Verlegefläche genau`, () => {
          for (const room of rooms) {
            const r = layPattern({ ...base, pattern: p.id, room, diagonal, direction, offsetX: 37, offsetY: -21 });
            expect(r.warnings).toEqual([]);
            expect(r.laidArea).toBeCloseTo(r.netArea, 0);
            expect(r.full + r.cut).toBe(r.pieces.length);
            expect(r.full).toBeGreaterThan(0);
            // Untergrenze: gekaufte Fläche je Sorte ≥ verlegte Fläche dieser Sorte; Zuschnitte dürfen bei Reihenverbänden aus Resten kommen
            for (const k of r.kinds) { const laid = r.pieces.filter((x) => x.kind === k.key).reduce((s2, x) => s2 + x.area, 0); expect(k.need * k.area).toBeGreaterThanOrEqual(laid - 1); expect(k.need).toBeGreaterThanOrEqual(k.full); if (!['englisch', 'drittel', 'parallel'].includes(p.id) || diagonal) expect(k.need).toBeGreaterThanOrEqual(k.full + k.cut); }
          }
        });
      }
    }
  }

  it('Parallelverband, Raum geht genau auf: nur ganze Stäbe', () => {
    const r = layPattern({ ...base, pattern: 'parallel', room: { length: 2020, width: 1020, cutLength: 0, cutWidth: 0 }, wastePercent: 0, offsetX: 250, offsetY: 50 });
    expect(r.full).toBe(40);
    expect(r.cut).toBe(0);
    expect(r.kinds[0].need).toBe(40);
    expect(r.purchaseArea).toBeCloseTo(2e6, 3);
  });

  it('Würfelmuster 2 × 2 Felder: 20 ganze Stäbe', () => {
    const r = layPattern({ ...base, pattern: 'wuerfel', room: { length: 1000, width: 1000, cutLength: 0, cutWidth: 0 }, gap: 0, wastePercent: 0 });
    expect(r.full).toBe(20);
    expect(r.cut).toBe(0);
  });

  it('Flechtmuster: ein Rapport enthält 4 Stäbe und 1 Würfel', () => {
    const r = layPattern({ ...base, pattern: 'flecht', room: { length: 1200, width: 1200, cutLength: 0, cutWidth: 0 }, gap: 0, wastePercent: 0, offsetX: 300, offsetY: 300 });
    // Rapport 600 mm; um einen halben Rapport verschoben liegen genau 4 Rapporte im Raum
    expect(r.kinds.find((k) => k.key === 'A')!.full).toBe(16);
    expect(r.kinds.find((k) => k.key === 'C')!.full).toBe(4);
    expect(r.cut).toBe(0);
  });

  it('Altdeutscher Verband: Riegel ist 2 × Stabbreite lang', () => {
    const r = layPattern({ ...base, pattern: 'altdeutsch' });
    const c = r.kinds.find((k) => k.key === 'C')!;
    expect(c.length).toBe(200);
    expect(c.width).toBe(100);
    expect(c.full + c.cut).toBeGreaterThan(0);
  });

  it('Verschnittzuschlag wird je Sorte aufgerundet', () => {
    const r = layPattern({ ...base, pattern: 'chevron45' });
    // Zuschlag nur auf ganze Stäbe; Zuschnitte sind schon einzeln gezählt (Fischgrät: keine Restverwertung)
    for (const k of r.kinds) expect(k.need).toBe(Math.ceil(k.full * 1.1 - 1e-9) + k.cut);
  });

  it('Diagonalverlegung dreht das Muster um 45°', () => {
    expect(layPattern({ ...base, pattern: 'englisch', diagonal: true }).angle).toBe(45);
    expect(layPattern({ ...base, pattern: 'englisch', direction: 'breite' }).angle).toBe(90);
  });
});
