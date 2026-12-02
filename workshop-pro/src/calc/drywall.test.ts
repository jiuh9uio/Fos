import { describe, expect, it } from 'vitest';
import { CalcError } from '../core/num';
import { drywall, DRYWALL_DEFAULTS as S, shoppingText, studPositions, type CeilingElement, type WallElement } from './drywall';

const wall = (p: Partial<WallElement> = {}): WallElement => ({ id: 'w', kind: 'wand', name: 'Wand', length: 4000, height: 2500, sides: 2, layers: 1, doors: [], insulation: true, ...p });
const ceil = (p: Partial<CeilingElement> = {}): CeilingElement => ({ id: 'd', kind: 'decke', name: 'Decke', length: 5000, width: 4000, layers: 1, ...p });
const qty = (r: ReturnType<typeof drywall>, key: string) => r.items.find((i) => i.key === key)?.qty ?? 0;

describe('Trockenbau-Stückliste', () => {
  it('Ständerraster: Anfang, alle 625 mm, Ende', () => {
    expect(studPositions(4000, 625)).toEqual([0, 625, 1250, 1875, 2500, 3125, 3750, 4000]);
    expect(studPositions(2500, 625)).toEqual([0, 625, 1250, 1875, 2500]);
  });

  it('Ständerwand 4,00 × 2,50 m, beidseitig einlagig', () => {
    const r = drywall([wall()], S);
    expect(r.elements[0].area).toBeCloseTo(10, 6);
    // 20 m² · 1,1 / 2,5 m² = 8,8 → 9 Platten
    expect(qty(r, 'platten')).toBe(9);
    expect(qty(r, 'cw')).toBe(8);
    // UW: 8 m → 2 Profile à 4 m
    expect(qty(r, 'uw')).toBe(2);
    // Schraubreihen je Seite: 8 Ständer + 3 Plattenstöße = 11; je Reihe 2500/250 + 1 = 11 → 2 · 121
    expect(qty(r, 'schr1')).toBe(242);
    expect(qty(r, 'schr2')).toBe(0);
    expect(qty(r, 'daemm')).toBe(10);
    expect(qty(r, 'band')).toBe(13);
    // Dübel: 2 · (4 + 1) für UW + 2 · max(3, 3 + 1) für die Wandanschlüsse
    expect(qty(r, 'duebel')).toBe(18);
    expect(qty(r, 'cd')).toBe(0);
    expect(r.warnings.length).toBe(1); // 2000-mm-Platten bei 2500 mm Höhe
  });

  it('zwei Lagen: untere Lage mit weitem, obere mit engem Schraubenabstand', () => {
    const r = drywall([wall({ layers: 2, sides: 1 })], S);
    // 11 Reihen · (aufrunden(2500/750) + 1 = 5) = 55; obere Lage 11 · 11 = 121
    expect(qty(r, 'schr1')).toBe(55);
    expect(qty(r, 'schr2')).toBe(121);
    expect(qty(r, 'platten')).toBe(9);
  });

  it('Tür: Fläche abgezogen, zwei Türpfosten, Sturzriegel statt Bodenprofil', () => {
    const r = drywall([wall({ doors: [{ width: 885, height: 2010 }] })], S);
    expect(r.elements[0].area).toBeCloseTo(10 - 0.885 * 2.01, 6);
    // 8 Rasterständer + 2 Türpfosten − 1 Rasterständer in der 885-mm-Öffnung (⌊885/625⌋) = 9
    expect(qty(r, 'cw')).toBe(9);
    expect(r.items.find((i) => i.key === 'cw')!.detail).toContain('2 Türpfosten');
    // UW: 8 m − 0,885 + (0,885 + 0,4) = 8,4 m → 3 Profile
    expect(qty(r, 'uw')).toBe(3);
  });

  it('Decke 5 × 4 m: Profile, Abhänger, Kreuzverbinder', () => {
    const r = drywall([ceil()], S);
    const e = r.elements[0];
    expect(e.mainCount).toBe(5); // 4000/1000 + 1
    expect(e.carrierCount).toBe(11); // 5000/500 + 1
    expect(e.hangers).toBe(5 * 7); // aufrunden(5000/900) + 1 = 7
    // Grundprofile 5 m → 2 Stück je Strang, Tragprofile 4 m → 1 Stück
    expect(qty(r, 'cd')).toBe(5 * 2 + 11);
    expect(qty(r, 'cdverb')).toBe(5);
    expect(qty(r, 'kreuz')).toBe(55);
    expect(qty(r, 'ud')).toBe(6); // 18 m / 3 m
    expect(qty(r, 'platten')).toBe(9); // 20 · 1,1 / 2,5
    // (11 Tragprofile + 2 Stirnkantenstöße) · (aufrunden(4000/170) + 1 = 25)
    expect(qty(r, 'schr1')).toBe(325);
    expect(qty(r, 'abhaenger')).toBe(35);
    expect(qty(r, 'blech')).toBe(70);
  });

  it('Decke: an jedem Stirnkantenstoß zweite Schraubreihe (wie an der Wand)', () => {
    // 5000 mm Länge mit 2000-mm-Platten → aufrunden(5000/2000) − 1 = 2 Stoßreihen auf Tragprofilen
    const r = drywall([ceil()], S);
    expect(qty(r, 'schr1')).toBe((11 + 2) * 25);
    // zweilagig: untere Lage mit dreifachem Abstand, obere eng – beide mit Stoßreihen
    const r2 = drywall([ceil({ layers: 2 })], S);
    expect(qty(r2, 'schr1')).toBe((11 + 2) * (Math.ceil(4000 / 510) + 1));
    expect(qty(r2, 'schr2')).toBe((11 + 2) * 25);
    // Decke kürzer als eine Platte: kein Stoß
    expect(qty(drywall([ceil({ length: 2000 })], S), 'schr1')).toBe((Math.ceil(2000 / 500) + 1) * 25);
  });

  it('Befestiger je Abhänger nur als ganze Zahl', () => {
    expect(() => drywall([ceil()], { ...S, anchorsPerHanger: 1.5 })).toThrow(CalcError);
    expect(qty(drywall([ceil()], { ...S, anchorsPerHanger: 2 }), 'abhduebel')).toBe(70);
  });

  it('mehrere Bauteile werden zu einer Liste zusammengefasst', () => {
    const one = drywall([wall()], S), two = drywall([wall(), wall({ id: 'w2' })], S);
    expect(qty(two, 'cw')).toBe(2 * qty(one, 'cw'));
    expect(qty(two, 'platten')).toBe(18); // 40 m² · 1,1 / 2,5 = 17,6
    const both = drywall([wall(), ceil()], S);
    expect(qty(both, 'cw')).toBe(8);
    expect(qty(both, 'cd')).toBe(21);
  });

  it('weist unplausible Eingaben zurück', () => {
    expect(() => drywall([], S)).toThrow(CalcError);
    expect(() => drywall([wall({ height: 3000 })], S)).toThrow(/CW-Profillänge/);
    expect(() => drywall([wall({ doors: [{ width: 5000, height: 2000 }] })], S)).toThrow(CalcError);
    expect(() => drywall([wall()], { ...S, studSpacing: 0 })).toThrow(CalcError);
  });

  it('Einkaufstext enthält jede Position', () => {
    const r = drywall([wall()], S);
    const t = shoppingText('Trockenbau', r.items);
    for (const i of r.items) expect(t).toContain(i.name);
    expect(t).toContain('☐ 9 Stück');
  });
});
