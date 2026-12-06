import { describe, expect, it } from 'vitest';
import { mergeWallLayouts, wallLayout, type WallLayoutInput } from './wallLayout';

const base: WallLayoutInput = { width: 3000, height: 2500, openings: [], edgeGap: 3, pattern: 'parallel', pieceLength: 600, pieceWidth: 300, joint: 3, direction: 'waagrecht', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10 };
const need = (r: { plan: { kinds: { need: number }[] } }) => r.plan.kinds.reduce((a, k) => a + k.need, 0);

describe('mergeWallLayouts', () => {
  it('zählt Stück, Fläche und Anschlusslänge zusammen und zieht gemeinsame Ecken einmal ab', () => {
    const a = wallLayout(base), b = wallLayout({ ...base, width: 4000 });
    const m = mergeWallLayouts([a, b, a, b], 4, 2500);
    expect(need(m)).toBe(2 * need(a) + 2 * need(b));
    expect(m.netArea).toBeCloseTo(2 * a.netArea + 2 * b.netArea);
    expect(m.grossArea).toBe(2 * 3000 * 2500 + 2 * 4000 * 2500);
    // Raum 3 × 4 m: Boden + Decke je 14 m, vier Ecken je 2,5 m = 38 m (statt 48 m bei doppelt gezählten Ecken)
    expect(m.edgeLength).toBeCloseTo(38000);
  });
  it('ohne Wand gibt es einen Fehler statt einer Null-Liste', () => {
    expect(() => mergeWallLayouts([], 0, 2500)).toThrow();
  });
});
