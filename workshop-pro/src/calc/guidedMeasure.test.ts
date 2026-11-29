import { describe, expect, it } from 'vitest';
import { DOOR_PLAN, measureResult, NICHE_PLAN, WALL_PLAN, WINDOW_PLAN } from './guidedMeasure';

describe('Geführt messen: Wand, Nische, Öffnungen', () => {
  it('Wand: je drei Messstellen, größtes Maß, Unterschied wird gemeldet', () => {
    expect(WALL_PLAN.steps.map((s) => s.label)).toEqual(['Breite unten', 'Breite in der Mitte', 'Breite oben', 'Höhe links', 'Höhe in der Mitte', 'Höhe rechts']);
    expect(measureResult(WALL_PLAN, { b1: 3480, b2: 3492, b3: 3486, h1: 2510, h2: 2505, h3: 2521 })).toMatchObject({ width: 3492, height: 2521, spreadW: 12, spreadH: 16 });
  });
  it('Nische: kleinstes Maß, mit Tiefe', () => {
    expect(measureResult(NICHE_PLAN, { b1: 1203, b2: 1198, b3: 1201, h1: 2400, h2: 2396, h3: 2402, t1: 610, t2: 604 })).toMatchObject({ width: 1198, height: 2396, depth: 604, spreadD: 6 });
  });
  it('Tür steht auf dem Boden, Fenster mit Brüstung', () => {
    expect(measureResult(DOOR_PLAN, { w: 885, hh: 2010, x: 640 })).toMatchObject({ width: 885, height: 2010, x: 640, y: 0 });
    expect(measureResult(WINDOW_PLAN, { w: 1180, hh: 1350, x: 900, y: 880 })).toMatchObject({ y: 880 });
  });
});
