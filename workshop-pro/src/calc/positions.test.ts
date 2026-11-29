import { describe, expect, it } from 'vitest';
import { cleanPositions, insertInLargestGap, maxGap, splitSizes } from './positions';

describe('positions', () => {
  it('räumt Lagen auf', () => {
    expect(cleanPositions([500, -10, 100, 102, 3000], 0, 2000, 10)).toEqual([100, 500]);
  });
  it('setzt in die größte Lücke', () => {
    expect(insertInLargestGap([400, 600], 0, 2000)).toEqual([400, 600, 1300]);
    expect(insertInLargestGap([], 0, 1000)).toEqual([500]);
  });
  it('größte Lücke', () => { expect(maxGap([0, 400, 1000])).toBe(600); });
  it('teilt Restmaß auf', () => {
    expect(splitSizes(1000, 3, 5, [])).toEqual([330, 330, 330]);
    expect(splitSizes(1000, 3, 5, [200])).toEqual([200, 395, 395]);
    expect(() => splitSizes(1000, 2, 0, [600, 600])).toThrow(/zu viel/);
    expect(() => splitSizes(1000, 3, 0, [600, 500])).toThrow(/kein Platz/);
  });
});
