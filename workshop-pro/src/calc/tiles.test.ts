import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc, type CalcDef } from '../core/calcdef';
import { layPattern } from './parquet';
import { TILE_SHOP_DEFAULTS, tileShopping } from './shopping';
import * as Technik from './technik';
import { AUSBAU_CALCS, renameCalcIds, TORQUE_CALCS } from './technik';
import { groutPerM2, skirtingTiles, tileAdhesive, tileGrout, tilesForArea, withWaste } from './tiles';
import * as Bau from './trades/bau';
import { FLIESEN_CALCS } from './trades/bau';
import * as Gebaeude from './trades/gebaeude';
import * as Metall from './trades/metall';
import { MECHANIK_CALCS } from './trades/metall';
import * as Sonstiges from './trades/sonstiges';

const run = (list: CalcDef[], id: string, v: Record<string, number> = {}) => {
  const def = list.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.outputs.map((o) => o.value);
};
const q = (items: ReturnType<typeof tileShopping>, key: string) => items.find((i) => i.key === key)?.qty ?? 0;
const room = { length: 4000, width: 3000, cutLength: 0, cutWidth: 0 };

describe('Fliesen: eine gemeinsame Rechnung (calc/tiles.ts)', () => {
  it('Stückzahl aus der Fläche: Raster inkl. Fuge, Zuschlag, aufgerundet', () => {
    // 12 m² / (0,603 · 0,303) = 65,68 · 1,1 = 72,2 → 73
    const t = tilesForArea({ area: 12, length: 600, width: 300, joint: 3, wastePercent: 10 });
    expect(t.count).toBe(73);
    expect(t.gridArea).toBeCloseTo(0.182709, 6);
    expect(withWaste(100, 10)).toBe(110); // kein Aufrunden durch Gleitkomma-Rauschen
  });

  it('Bau-Schnellrechner „Fliesenbedarf“ und „Diagonalverlegung“ rechnen mit derselben Funktion', () => {
    for (const v of [{ a: 12, fl: 600, fb: 300, fu: 3, z: 10 }, { a: 7.35, fl: 300, fb: 300, fu: 2, z: 15 }, { a: 20, fl: 1200, fb: 600, fu: 0, z: 8 }]) {
      const expected = tilesForArea({ area: v.a, length: v.fl, width: v.fb, joint: v.fu, wastePercent: v.z }).count;
      expect(run(AUSBAU_CALCS, 'fliesen', v)[0]).toBe(expected);
      expect(run(FLIESEN_CALCS, 'diagonal', v)[0]).toBe(expected);
    }
    // ohne Fugenbreite bleibt die Diagonalverlegung beim bisherigen Ergebnis (sichere Seite)
    expect(run(FLIESEN_CALCS, 'diagonal')[0]).toBe(39);
  });

  it('Kleber, Fugenmörtel und Sockel: Schnellrechner = Einkaufsliste bei gleichen Eingaben', () => {
    const area = 12; // m²
    const o = { ...TILE_SHOP_DEFAULTS, adhesiveWastePercent: 5, groutWastePercent: 10, skirtingTileLength: 600, doorWidth: 1800 };
    const items = tileShopping(73, area * 1e6, room, o);
    const glue = tileAdhesive({ area, perM2: o.adhesivePerM2, wastePercent: 5, bag: o.adhesiveBag });
    expect(run(FLIESEN_CALCS, 'kleber', { a: area, v: o.adhesivePerM2, z: 5, s: o.adhesiveBag })).toEqual([glue.kg, glue.bags]);
    expect(q(items, 'kleber')).toBe(glue.bags);
    expect(items.find((i) => i.key === 'kleber')!.detail).toContain('44,1 kg');

    const grout = tileGrout({ area, length: o.tileLength, width: o.tileWidth, joint: o.jointWidth, depth: o.jointDepth, density: o.groutDensity, wastePercent: 10, bag: o.groutBag });
    expect(run(FLIESEN_CALCS, 'fugenmoertel', { a: area, fl: o.tileLength, fb: o.tileWidth, br: o.jointWidth, t: o.jointDepth, rho: o.groutDensity, z: 10 })).toEqual([grout.kg, grout.perM2]);
    expect(q(items, 'fuge')).toBe(grout.units);
    expect(items.find((i) => i.key === 'fuge')!.detail).toContain('2,53 kg');
    expect(groutPerM2({ length: 600, width: 300, joint: 3, depth: 8, density: 1.6 })).toBeCloseTo(0.192, 9);

    // Umfang 14 m − 1,8 m Tür = 12,2 m
    const sockel = run(FLIESEN_CALCS, 'sockel', { u: 14, t: 1.8, fl: 600, z: 10 })[0];
    expect(sockel).toBe(skirtingTiles(12200, 600, 10));
    expect(q(items, 'sockel')).toBe(sockel);
  });

  it('Vorgaben der Einkaufsliste bleiben unverändert (kein Zuschlag auf Datenblattverbrauch, Sockel + 10 %)', () => {
    const items = tileShopping(100, 16e6, { length: 4500, width: 3600 }, { ...TILE_SHOP_DEFAULTS, skirtingTileLength: 600 });
    expect(q(items, 'kleber')).toBe(3); // 16 · 3,5 = 56 kg
    expect(q(items, 'sockel')).toBe(Math.ceil((15300 / 600) * 1.1));
  });

  it('Verlegeplan (Boden → Einzelraum: Fliesen) nutzt dieselbe Zuschlagsregel', () => {
    const r = layPattern({ pattern: 'parallel', room: { length: 3000, width: 2000, cutLength: 0, cutWidth: 0 }, gap: 0, plankLength: 603, plankWidth: 303, direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10 });
    const k = r.kinds[0];
    // Zuschlag nur auf ganze Fliesen; Randstücke einer Reihe werden – wenn nur in der Länge gekürzt – aus Resten geschnitten
    expect(k.need).toBeGreaterThanOrEqual(withWaste(k.full, 10));
    expect(k.need).toBeLessThanOrEqual(withWaste(k.full, 10) + k.cut);
    expect(k.need * k.area).toBeGreaterThanOrEqual(r.laidArea - 1);
  });
});

describe('Rechner-IDs', () => {
  it('„hebel“ ist nur noch das Hebelgesetz; der Drehmoment-Rechner heißt „drehmoment-hebel“', () => {
    expect(TORQUE_CALCS.some((c) => c.id === 'hebel')).toBe(false);
    expect(run(TORQUE_CALCS, 'drehmoment-hebel', { f: 200, l: 250 })[0]).toBe(50);
    expect(MECHANIK_CALCS.find((c) => c.id === 'hebel')!.title).toBe('Hebelgesetz');
  });

  it('keine Rechner-ID ist in zwei Rechnerlisten doppelt vergeben', () => {
    const lists = [Technik, Bau, Metall, Gebaeude, Sonstiges].flatMap((m) => Object.entries(m).filter(([k, v]) => !k.endsWith('_ALL') && Array.isArray(v) && !!(v[0] as CalcDef | undefined)?.compute).map(([, v]) => v as CalcDef[]));
    const ids = lists.flat().map((c) => c.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('ältere Arbeitsstände mit „hebel“ werden übernommen', () => {
    expect(renameCalcIds({ tab: 'moment', calcId: 'hebel', values: { hebel: { f: 300, l: 400 }, rohrinhalt: { d: 20 } } })).toEqual({ tab: 'moment', calcId: 'drehmoment-hebel', values: { 'drehmoment-hebel': { f: 300, l: 400 }, rohrinhalt: { d: 20 } } });
    // neue ID hat Vorrang, andere Rechner bleiben unberührt
    expect(renameCalcIds({ calcId: 'rohrinhalt', values: { hebel: { f: 1 }, 'drehmoment-hebel': { f: 2 } } })).toEqual({ calcId: 'rohrinhalt', values: { 'drehmoment-hebel': { f: 2 } } });
    expect(renameCalcIds(null)).toBe(null);
  });
});
