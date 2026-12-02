import { describe, expect, it } from 'vitest';
import { CalcError } from '../core/num';
import { deck } from './deck';
import { deckShopping, FLOOR_SHOP_DEFAULTS, floorShopping, mergeItems, shopText, TILE_SHOP_DEFAULTS, tileShopping } from './shopping';

const room = { length: 4500, width: 3600 };
const q = (items: ReturnType<typeof floorShopping>, key: string) => items.find((i) => i.key === key)?.qty ?? 0;

describe('Einkaufslisten', () => {
  it('Boden: Stäbe je Sorte, Pakete, Sockelleisten ohne Türbreite', () => {
    const items = floorShopping([{ label: 'Stab links', length: 500, width: 100, need: 180 }, { label: 'Stab rechts', length: 500, width: 100, need: 181 }], 16e6, room, { ...FLOOR_SHOP_DEFAULTS, perPack: 20, underlay: true });
    expect(q(items, 'stab0')).toBe(180);
    expect(q(items, 'paket')).toBe(19); // 361 / 20
    // (16,2 m − 0,9 m) · 1,1 = 16,83 m → 8 Leisten à 2,4 m
    expect(q(items, 'sockel')).toBe(8);
    expect(q(items, 'unterlage')).toBe(16);
    expect(() => floorShopping([], 1, room, { ...FLOOR_SHOP_DEFAULTS, doorWidth: 20000 })).toThrow(CalcError);
  });

  it('Fliesen: Kleber und Fugenmörtel aus Fläche und Verbrauch', () => {
    const items = tileShopping(100, 16e6, room, { ...TILE_SHOP_DEFAULTS, perPack: 8, skirtingTileLength: 600 });
    expect(q(items, 'fliese')).toBe(100);
    expect(q(items, 'paket')).toBe(13);
    expect(q(items, 'kleber')).toBe(3); // 16 · 3,5 = 56 kg → 3 Säcke à 25
    // (600 + 300) / (600 · 300) · 3 · 8 · 1,6 = 0,192 kg/m² → 3,07 kg → 1 Gebinde à 5 kg
    expect(q(items, 'fuge')).toBe(1);
    expect(items.find((i) => i.key === 'fuge')!.detail).toContain('0,192');
    expect(q(items, 'sockel')).toBe(Math.ceil((15300 / 600) * 1.1));
    expect(q(tileShopping(100, 16e6, room, { ...TILE_SHOP_DEFAULTS, jointWidth: 0 }), 'fuge')).toBe(0);
  });

  it('Terrasse: Positionen entsprechen dem Rechenergebnis', () => {
    const d = { length: 4000, width: 3000, boardWidth: 140, boardLength: 4000, gap: 5, joistSpacing: 500, overhang: 50, supportSpacing: 800, screwsPerCrossing: 2, slopePercent: 2, wastePercent: 5 };
    const r = deck(d);
    const items = deckShopping(d, r);
    expect(q(items, 'diele')).toBe(r.boardsNeed);
    expect(q(items, 'uk')).toBe(r.joists + r.jointJoists);
    expect(q(items, 'lager')).toBe(r.supports);
    expect(q(items, 'schraube')).toBe(r.screws);
  });

  it('Terrasse: Text zur Dielenzahl nennt die tatsächliche Rechengrundlage', () => {
    // 4,5 m mit 4-m-Dielen: je Reihe 1 ganze Diele + Passstück 500 mm; 21 ganze · 1,05 → 23, Passstücke 8 je Diele → 3 Dielen = 26
    const d = { length: 4500, width: 3000, boardWidth: 140, boardLength: 4000, gap: 5, joistSpacing: 500, overhang: 50, supportSpacing: 800, screwsPerCrossing: 2, slopePercent: 2, wastePercent: 5 };
    const r = deck(d);
    const diele = deckShopping(d, r).find((i) => i.key === 'diele')!;
    expect(diele.qty).toBe(26);
    expect(diele.detail).toContain('ohne Restverwertung 42');
    expect(diele.detail).toContain(`mind. ${r.boardsMin}`);
  });

  it('Zusammenfassen addiert gleiche Positionen', () => {
    const a = [{ key: 'x', group: 'Befestigung', name: 'Schrauben 4 × 40', qty: 100, unit: 'Stück', detail: '' }];
    const b = [{ key: 'y', group: 'Befestigung', name: 'Schrauben 4 × 40', qty: 50, unit: 'Stück', detail: '' }, { key: 'z', group: 'Platten', name: 'OSB', qty: 2, unit: 'Stück', detail: '' }];
    const m = mergeItems([a, b]);
    expect(m).toHaveLength(2);
    expect(m.find((i) => i.name.startsWith('Schrauben'))!.qty).toBe(150);
    expect(shopText('Liste', m)).toContain('☐ 150 Stück – Schrauben 4 × 40');
  });
});
