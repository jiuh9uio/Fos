import { describe, expect, it } from 'vitest';
import { cabinet, type CabinetInput } from './cabinet';
import { deck, type DeckInput } from './deck';
import { drywall, DRYWALL_DEFAULTS, type WallElement } from './drywall';
import { drawer, hinges } from './furniture';

const cab: CabinetInput = {
  width: 800, height: 2000, depth: 580, thickness: 19, backThickness: 8, shelves: 4, doors: 2,
  construction: 'seiten', backType: 'nut', grooveDepth: 8, backInset: 15, backClearance: 1,
  plinthHeight: 0, doorGapOuter: 2, doorGapBetween: 3, shelfClearance: 1, shelfSetback: 10, edgeThickness: 0,
};
const dk: DeckInput = { length: 4000, width: 3000, boardWidth: 145, boardLength: 4000, gap: 5, joistSpacing: 500, overhang: 30, supportSpacing: 600, screwsPerCrossing: 2, slopePercent: 1.5, wastePercent: 5 };
const wall: WallElement = { id: 'w', kind: 'wand', name: 'Wand', length: 3000, height: 2500, sides: 2, layers: 1, doors: [], insulation: false };

describe('frei gesetzte Lagen', () => {
  it('Korpus: Fachböden einzeln, lichte Fächer stimmen', () => {
    const r = cabinet({ ...cab, shelfPositions: [600, 1200] });
    expect(r.manualShelves).toBe(true);
    expect(r.shelfHeights).toEqual([600, 1200]);
    // unten: 600 − 19 (Boden) − 19 (Fachboden) = 562; oben: 2000 − 19 − 1200 = 781
    expect(r.compartments.map(Math.round)).toEqual([562, 581, 781]);
    expect(r.parts.find((p) => p.key === 'fachboden')!.qty).toBe(2);
  });
  it('Korpus: Türbreiten teilweise vorgegeben', () => {
    const r = cabinet({ ...cab, doors: 2, doorWidths: [300] });
    expect(r.doorWidths[0]).toBe(300);
    expect(r.doorWidths[1]).toBeCloseTo(800 - 4 - 3 - 300);
    expect(r.parts.filter((p) => p.key === 'tuer').length).toBe(2);
    expect(cabinet(cab).doorWidths).toEqual([396.5, 396.5]);
  });
  it('Terrasse: Balken einzeln, Warnung bei zu großem Abstand', () => {
    const r = deck({ ...dk, joistPositions: [30, 500, 1700, 3970] });
    expect(r.joists).toBe(4);
    expect(r.joistSpacingActual).toBe(2270);
    expect(r.warnings.some((w) => w.includes('Größter Balkenabstand'))).toBe(true);
    expect(deck(dk).joistAt[0]).toBe(30);
  });
  it('Scharniere einzeln', () => {
    const r = hinges({ doorHeight: 1800, edgeDistance: 100, count: 0, cupDiameter: 35, cupEdgeDistance: 3, positions: [100, 600, 1700] });
    expect(r.manual).toBe(true);
    expect(r.count).toBe(3);
    expect(r.warnings.some((w) => w.includes('mindestens 4'))).toBe(true);
  });
  it('Schubkasten: abgestufte Blenden', () => {
    const r = drawer({ openingWidth: 562, slideClearance: 12.7, depth: 500, height: 120, sideThickness: 15, bottomThickness: 6, grooveDepth: 6, bottomInset: 10, count: 3, frontHeightTotal: 716, frontGap: 3, frontHeights: [300] });
    expect(r.frontHeights[0]).toBe(300);
    expect(r.frontHeights[1]).toBeCloseTo((716 - 6 - 300) / 2);
    expect(r.parts.filter((p) => p.name === 'Frontblende').map((p) => p.qty)).toEqual([1, 2]);
  });
  it('Trockenbau: eigener Abstand und einzelne Ständer je Wand', () => {
    const own = drywall([{ ...wall, studSpacing: 400 }], DRYWALL_DEFAULTS).elements[0];
    expect(own.studs).toBe(Math.ceil(3000 / 400) + 1);
    const man = drywall([{ ...wall, studs: [500, 2000] }], DRYWALL_DEFAULTS);
    expect(man.elements[0].studPositions).toEqual([0, 500, 2000, 3000]);
    expect(man.warnings.some((w) => w.includes('Größter Ständerabstand'))).toBe(true);
  });
});
