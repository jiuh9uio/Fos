import { describe, expect, it } from 'vitest';
import { CalcError } from '../core/num';
import { cabinet, type CabinetInput } from './cabinet';
import { CABINET_SHOP_DEFAULTS as O, cabinetShopping, shopText } from './cabinetShopping';

const input: CabinetInput = {
  width: 800, height: 2000, depth: 580, thickness: 19, backThickness: 8, shelves: 4, doors: 2,
  construction: 'seiten', backType: 'nut', grooveDepth: 8, backInset: 15, backClearance: 1,
  plinthHeight: 100, doorGapOuter: 2, doorGapBetween: 3, shelfClearance: 1, shelfSetback: 10, edgeThickness: 1,
};
const r = cabinet(input);
const q = (res: ReturnType<typeof cabinetShopping>, key: string) => res.items.find((x) => x.key === key)?.qty ?? 0;

describe('Korpus-Einkaufsliste', () => {
  it('zählt Beschläge aus der Geometrie', () => {
    const s = cabinetShopping(input, r, O, 'Spanplatte', 'HDF');
    expect(q(s, 'bodentraeger')).toBe(16);
    expect(q(s, 'verbinder')).toBe((4 + 2) * 2); // mit Sockelblende
    expect(q(s, 'griff')).toBe(2);
    // Türhöhe knapp 1,9 m → Vorschlag 4 je Tür
    expect(q(s, 'scharnier')).toBe(8);
    expect(q(s, 'platte')).toBeGreaterThanOrEqual(1);
    expect(q(s, 'rueckwand')).toBe(1);
  });

  it('Plattenzahl deckt die Zuschnittfläche und wächst mit der Stückzahl', () => {
    const one = cabinetShopping(input, r, O, 'Spanplatte', 'HDF');
    const four = cabinetShopping(input, r, { ...O, qty: 4 }, 'Spanplatte', 'HDF');
    const sheet = (O.boardLength * O.boardWidth);
    expect(q(one, 'platte') * sheet).toBeGreaterThanOrEqual(r.areaBoard);
    expect(q(four, 'platte') * sheet).toBeGreaterThanOrEqual(4 * r.areaBoard);
    expect(q(four, 'platte')).toBeGreaterThan(q(one, 'platte'));
    expect(q(four, 'bodentraeger')).toBe(64);
  });

  it('Kantenband: netto plus Zuschlag, auf 0,1 m aufgerundet', () => {
    const s = cabinetShopping(input, r, { ...O, edgeWastePercent: 10 }, 'Spanplatte', 'HDF');
    expect(q(s, 'kante')).toBe(Math.ceil((r.edgeLength / 1000) * 1.1 * 10) / 10);
  });

  it('Kantenband: glatte Werte werden nicht durch Rundungsrauschen um 0,1 m erhöht', () => {
    // 7 m + 10 % = 7,7 m (Gleitkomma: 7 · 1,1 · 10 = 77,00000000000001 → früher 7,8 m)
    expect(q(cabinetShopping(input, { ...r, edgeLength: 7000 }, { ...O, edgeWastePercent: 10 }, 'Spanplatte', 'HDF'), 'kante')).toBe(7.7);
    expect(q(cabinetShopping(input, { ...r, edgeLength: 6000 }, { ...O, edgeWastePercent: 5 }, 'Spanplatte', 'HDF'), 'kante')).toBe(6.3);
    expect(q(cabinetShopping(input, { ...r, edgeLength: 7001 }, { ...O, edgeWastePercent: 10 }, 'Spanplatte', 'HDF'), 'kante')).toBe(7.8);
  });

  it('ohne Türen und ohne Rückwand entfallen die Positionen', () => {
    const i2 = { ...input, doors: 0, backType: 'ohne' as const };
    const s = cabinetShopping(i2, cabinet(i2), O, 'Spanplatte', 'HDF');
    expect(q(s, 'scharnier')).toBe(0);
    expect(q(s, 'rueckwand')).toBe(0);
  });

  it('zu kleines Plattenformat wird gemeldet', () => {
    expect(() => cabinetShopping(input, r, { ...O, boardLength: 1000, boardWidth: 500 }, 'Spanplatte', 'HDF')).toThrow(CalcError);
    expect(() => cabinetShopping(input, r, { ...O, qty: 0 }, 'Spanplatte', 'HDF')).toThrow(CalcError);
  });

  it('weniger Scharniere als der Orientierungswert erzeugt einen Hinweis', () => {
    const s = cabinetShopping(input, r, { ...O, hingesPerDoor: 2 }, 'Spanplatte', 'HDF');
    expect(q(s, 'scharnier')).toBe(4);
    expect(s.warnings.join(' ')).toContain('mindestens 4');
    expect(shopText('Korpus', s.items)).toContain('☐ 4 Stück');
  });
});
