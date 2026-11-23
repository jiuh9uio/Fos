import { describe, expect, it } from 'vitest';
import { CalcError } from '../core/num';
import { area, clipConvex, complement, segInConvex, subtractConvex, triangulate, unionIntervals } from './polygeo';

const sq = (x: number, y: number, s: number) => [{ x, y }, { x: x + s, y }, { x: x + s, y: y + s }, { x, y: y + s }];

describe('Vieleck-Geometrie', () => {
  it('Schnitt zweier Quadrate', () => {
    expect(area(clipConvex(sq(0, 0, 2), sq(1, 1, 2)))).toBeCloseTo(1, 9);
    expect(clipConvex(sq(0, 0, 1), sq(5, 5, 1))).toEqual([]);
  });
  it('Abzug: Flächen addieren sich wieder zum Ganzen, Stücke überdecken sich nicht mit dem Abzug', () => {
    const p = sq(0, 0, 10), c = [{ x: 3, y: 2 }, { x: 8, y: 4 }, { x: 6, y: 9 }, { x: 2, y: 7 }];
    const rest = subtractConvex(p, c);
    expect(rest.reduce((s, r) => s + area(r), 0)).toBeCloseTo(100 - area(c), 6);
    for (const r of rest) expect(area(clipConvex(r, c))).toBeLessThan(1e-6);
    expect(subtractConvex(p, sq(20, 20, 1))).toEqual([p]);
    expect(subtractConvex(sq(1, 1, 2), p)).toEqual([]);
  });
  it('Zerlegung in Dreiecke erhält die Fläche, auch bei einspringenden Ecken', () => {
    const l = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 4 }, { x: 0, y: 4 }];
    const t = triangulate(l);
    expect(t.reduce((s, x) => s + area(x), 0)).toBeCloseTo(12, 9);
    expect(triangulate([...l].reverse()).reduce((s, x) => s + area(x), 0)).toBeCloseTo(12, 9);
    expect(() => triangulate([{ x: 0, y: 0 }, { x: 4, y: 4 }, { x: 4, y: 0 }, { x: 0, y: 4 }])).toThrow(CalcError);
    expect(() => triangulate([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }])).toThrow(CalcError);
  });
  it('Streckenabschnitt im Vieleck und Abschnittsrechnung', () => {
    expect(segInConvex({ x: -1, y: 1 }, { x: 3, y: 1 }, sq(0, 0, 2))).toEqual([0.25, 0.75]);
    expect(segInConvex({ x: -1, y: 5 }, { x: 3, y: 5 }, sq(0, 0, 2))).toBeNull();
    expect(complement([[0.2, 0.4], [0.3, 0.6]])).toEqual([[0, 0.2], [0.6, 1]]);
    expect(unionIntervals([[0.2, 0.4], [0.3, 0.6], [0.8, 1]])).toEqual([[0.2, 0.6], [0.8, 1]]);
  });
});
