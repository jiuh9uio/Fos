import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc } from '../core/calcdef';
import { div, parseNum, round } from '../core/num';
import { convert, fmtArea, fmtLength, fmtVolume } from '../core/units';
import { COARSE_THREADS, FINE_THREADS } from '../data/threadData';
import { VC_TABLE } from '../data/drillingData';
import { angleToRatio, dovetail, dovetailVariants, fingerJoint, ratioToAngle } from './dovetail';
import { countersinkDepth, drillTime, feedRate, holeVolume, rpmFromVc, tipLength, vcFromRpm } from './drilling';
import { GEOMETRY_CALCS } from './geometry';
import { threadEngagement, threadGeometry } from './threads';

const calc = (id: string, v: Record<string, number>) => {
  const def = GEOMETRY_CALCS.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.outputs.map((o) => o.value);
};
const calcErr = (id: string, v: Record<string, number>) => {
  const def = GEOMETRY_CALCS.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  return r.ok ? [] : r.errors;
};

describe('Kern: Zahlen und Einheiten', () => {
  it('Rundung ohne Binärfehler', () => {
    expect(round(1.005, 2)).toBe(1.01);
    expect(round(2.675, 2)).toBe(2.68);
    expect(round(-1.005, 2)).toBe(-1.01);
    expect(round(0.1 + 0.2, 10)).toBe(0.3);
    expect(Object.is(round(-0.0001, 2), 0)).toBe(true);
  });
  it('Zahleneingabe deutsch/englisch', () => {
    expect(parseNum('12,5')).toBe(12.5);
    expect(parseNum('12.5')).toBe(12.5);
    expect(parseNum('1.234,5')).toBe(1234.5);
    expect(parseNum(' 19 ')).toBe(19);
    expect(parseNum('')).toBeNaN();
    expect(parseNum('abc')).toBeNaN();
    expect(parseNum('1e5')).toBeNaN();
  });
  it('Division durch null wird verhindert', () => {
    expect(() => div(1, 0)).toThrow();
    expect(div(6, 3)).toBe(2);
  });
  it('Einheitenumrechnung (exakte Definitionen)', () => {
    expect(convert(1, 'length', 'in', 'mm')).toBe(25.4);
    expect(convert(1, 'length', 'ft', 'in')).toBeCloseTo(12, 12);
    expect(convert(1, 'area', 'm2', 'cm2')).toBe(10000);
    expect(convert(1, 'volume', 'm3', 'l')).toBe(1000);
    expect(convert(1, 'mass', 'lb', 'kg')).toBe(0.45359237);
    expect(convert(180, 'angle', 'deg', 'rad')).toBeCloseTo(Math.PI, 12);
    expect(convert(100, 'angle', 'gon', 'deg')).toBe(90);
    expect(fmtLength(2800, 'm')).toBe('2,8 m');
    expect(fmtArea(5796000)).toBe('5,796 m²');
    expect(fmtVolume(2e6)).toBe('2 l');
  });
});

describe('Bohrtechnik', () => {
  it('Drehzahl: vc 25 m/min, d 10 mm → 796 1/min', () => {
    expect(rpmFromVc(25, 10)).toBeCloseTo(795.77, 2);
    expect(vcFromRpm(rpmFromVc(25, 10), 10)).toBeCloseTo(25, 10);
  });
  it('Vorschub und Hauptzeit', () => {
    expect(feedRate(800, 0.1)).toBeCloseTo(80, 10);
    expect(drillTime(40, 80)).toBeCloseTo(0.5, 10); // 30 s
    expect(drillTime(37, 80, 3)).toBeCloseTo(0.5, 10);
  });
  it('Hauptzeit enthält die Länge der Bohrerspitze (118°, d 10 → l ≈ 3 mm)', () => {
    // Weg = 30 mm voller Durchmesser + 3,004 mm Spitze + 2 mm Anlauf
    expect(drillTime(30, 80, 2, tipLength(10, 118))).toBeCloseTo((32 + 3.0043) / 80, 4);
    expect(drillTime(30, 80, 2, 0)).toBeCloseTo(32 / 80, 10);
    expect(() => drillTime(30, 80, 2, -1)).toThrow();
  });
  it('Bohrerspitze 118°, d 10 → 3,00 mm', () => {
    expect(tipLength(10, 118)).toBeCloseTo(3.004, 3);
    expect(tipLength(10, 180)).toBe(0);
  });
  it('Senktiefe 90°: (D − d) / 2', () => {
    expect(countersinkDepth(8, 4, 90)).toBeCloseTo(2, 10);
    expect(countersinkDepth(10, 0, 60)).toBeCloseTo(8.660, 3);
    expect(() => countersinkDepth(4, 4, 90)).toThrow();
  });
  it('Bohrlochvolumen', () => {
    expect(holeVolume(10, 20)).toBeCloseTo(1570.796, 3);
    expect(holeVolume(10, 20, 118)).toBeCloseTo(1570.796 + (Math.PI * 25 * 3.0043) / 3, 2);
  });
  it('Ungültige Eingaben', () => {
    expect(() => rpmFromVc(25, 0)).toThrow();
    expect(() => rpmFromVc(-1, 5)).toThrow();
    expect(() => drillTime(10, 0)).toThrow();
  });
  it('Richtwerttabelle ist konsistent (min < max, positiv)', () => {
    for (const row of Object.values(VC_TABLE)) for (const r of Object.values(row)) {
      expect(r!.min).toBeGreaterThan(0);
      expect(r!.max).toBeGreaterThan(r!.min);
    }
  });
});

describe('Metrisches ISO-Gewinde', () => {
  it('M10: Referenzwerte d2 9,026 · d1 8,376 · d3 8,160 · As 58,0 mm²', () => {
    const g = threadGeometry(10, 1.5);
    expect(g.d2).toBeCloseTo(9.026, 3);
    expect(g.d1).toBeCloseTo(8.376, 3);
    expect(g.d3).toBeCloseTo(8.160, 3);
    expect(g.As).toBeCloseTo(58.0, 1);
    expect(g.tapDrillFormula).toBe(8.5);
  });
  it('Spannungsquerschnitte M6 20,1 · M8 36,6 · M12 84,3 · M16 157 · M20 245', () => {
    expect(threadGeometry(6, 1).As).toBeCloseTo(20.1, 1);
    expect(threadGeometry(8, 1.25).As).toBeCloseTo(36.6, 1);
    expect(threadGeometry(12, 1.75).As).toBeCloseTo(84.3, 1);
    expect(threadGeometry(16, 2).As).toBeCloseTo(157, 0);
    expect(threadGeometry(20, 2.5).As).toBeCloseTo(245, 0);
  });
  it('Tabellen-Kernlochbohrer weichen höchstens 0,05 mm von d − P ab', () => {
    for (const t of COARSE_THREADS) expect(Math.abs(t.drill! - (t.d - t.p))).toBeLessThanOrEqual(0.0500001);
  });
  it('Tabellen sind aufsteigend und plausibel', () => {
    for (const list of [COARSE_THREADS, FINE_THREADS]) for (const t of list) expect(() => threadGeometry(t.d, t.p)).not.toThrow();
    for (const t of FINE_THREADS) expect(t.p).toBeLessThan(COARSE_THREADS.find((c) => c.d === t.d)!.p);
  });
  it('Flankenüberdeckung: Kernloch = D1 → 100 %', () => {
    const g = threadGeometry(8, 1.25);
    expect(threadEngagement(8, 1.25, g.d1)).toBeCloseTo(100, 8);
    expect(threadEngagement(8, 1.25, 6.8)).toBeCloseTo(88.7, 1);
    expect(() => threadGeometry(4, 3)).toThrow();
  });
});

describe('Geometrie', () => {
  it('Rechteck 800 × 600: Diagonale 1000', () => {
    expect(calc('rechteck', { a: 800, b: 600 })).toEqual([480000, 2800, 1000]);
  });
  it('Pythagoras 3-4-5', () => {
    const [c, alpha, beta, A] = calc('pythagoras', { a: 300, b: 400 });
    expect(c).toBeCloseTo(500, 9);
    expect(alpha).toBeCloseTo(36.8699, 4);
    expect(beta).toBeCloseTo(53.1301, 4);
    expect(A).toBe(60000);
  });
  it('Dreieck 3-4-5 nach Heron; Dreiecksungleichung', () => {
    const [A, U, al, be, ga, h] = calc('dreieck', { a: 300, b: 400, c: 500 });
    expect(A).toBeCloseTo(60000, 6);
    expect(U).toBe(1200);
    expect(al + be + ga).toBeCloseTo(180, 9);
    expect(ga).toBeCloseTo(90, 6);
    expect(h).toBeCloseTo(240, 6);
    expect(calcErr('dreieck', { a: 100, b: 200, c: 300 })[0]).toMatch(/Dreiecksungleichung/);
  });
  it('Kreis d = 100', () => {
    const [A, U] = calc('kreis', { d: 100 });
    expect(A).toBeCloseTo(7853.98, 2);
    expect(U).toBeCloseTo(314.159, 3);
  });
  it('Kreissegment: Halbkreis (s = 2r, h = r)', () => {
    const [r, b, phi, A] = calc('kreissegment', { s: 200, h: 100 });
    expect(r).toBeCloseTo(100, 9);
    expect(b).toBeCloseTo(Math.PI * 100, 6);
    expect(phi).toBeCloseTo(180, 6);
    expect(A).toBeCloseTo((Math.PI * 1e4) / 2, 4);
    // Bogen größer als Halbkreis: s = r·√3, h = 1,5 r → φ = 240°
    const big = calc('kreissegment', { s: 100 * Math.sqrt(3), h: 150 });
    expect(big[0]).toBeCloseTo(100, 6);
    expect(big[2]).toBeCloseTo(240, 5);
  });
  it('Körper: Zylinder, Kegel, Kugel', () => {
    expect(calc('zylinder', { d: 100, h: 200 })[0]).toBeCloseTo(1570796.33, 1);
    expect(calc('kegel', { d: 100, h: 150 })[0]).toBeCloseTo(392699.08, 1);
    expect(calc('kugel', { d: 100 })[0]).toBeCloseTo(523598.78, 1);
    expect(calc('kugel', { d: 100 })[1]).toBeCloseTo(31415.93, 1);
  });
  it('Neigung: 2 % Gefälle = 1,146°', () => {
    const [pct, deg] = calc('neigung', { h: 20, l: 1000 });
    expect(pct).toBeCloseTo(2, 9);
    expect(deg).toBeCloseTo(1.1458, 3);
    expect(calc('neigung', { h: 1000, l: 1000 })[1]).toBeCloseTo(45, 9);
  });
  it('Gehrung: Viereck 45°, Sechseck 30°, Achteck 22,5°', () => {
    expect(calc('gehrung', { n: 4 })[0]).toBeCloseTo(45, 9);
    expect(calc('gehrung', { n: 6 })[0]).toBeCloseTo(30, 9);
    expect(calc('gehrung', { n: 8 })[0]).toBeCloseTo(22.5, 9);
    expect(calc('gehrung', { n: 0, eck: 120 })[0]).toBeCloseTo(30, 9);
    expect(calc('gehrung', { n: 4, b: 60 })[3]).toBeCloseTo(60, 9);
    expect(calcErr('gehrung', { n: 2 }).length).toBe(1);
  });
  it('Schifterschnitt: Referenz Kranzprofil 52°/38° im 90°-Eck → 31,62° / 33,86°', () => {
    const [g, v] = calc('schifter', { n: 4, beta: 52 });
    expect(g).toBeCloseTo(31.62, 2);
    expect(v).toBeCloseTo(33.86, 2);
    // Grenzfälle: senkrechte Wand → reine Neigung 45°; flacher Rahmen → reine Gehrung 45°
    expect(calc('schifter', { n: 4, beta: 90 })).toEqual([expect.closeTo(0, 9), expect.closeTo(45, 9)]);
    expect(calc('schifter', { n: 4, beta: 0 })).toEqual([expect.closeTo(45, 9), expect.closeTo(0, 9)]);
  });
  it('Gewicht: Spanplatte 2800 × 2070 × 19, 650 kg/m³ → 71,58 kg', () => {
    expect(calc('gewicht', { l: 2800, b: 2070, h: 19, rho: 650, n: 1 })[0]).toBeCloseTo(71.58, 2);
    expect(calc('dichte', { l: 1000, b: 200, h: 30, m: 4.2 })[0]).toBeCloseTo(700, 6);
  });
  it('Materialbedarf: 15 % Zuschlag', () => {
    const [brutto, waste, share] = calc('bedarf', { netto: 12, z: 15 });
    expect(brutto).toBeCloseTo(13.8, 9);
    expect(waste).toBeCloseTo(1.8, 9);
    expect(share).toBeCloseTo(13.043, 3);
  });
  it('Alle Rechner: Standardwerte ergeben endliche Ergebnisse, Nullwerte werden abgelehnt', () => {
    for (const def of GEOMETRY_CALCS) {
      const ok = runCalc(def, defaultValues(def));
      expect(ok.ok, def.id).toBe(true);
      if (ok.ok) expect(ok.steps.length, def.id).toBeGreaterThan(0);
      const first = def.inputs.find((i) => i.minExclusive && i.min === 0);
      if (!first) continue;
      expect(runCalc(def, { ...defaultValues(def), [first.key]: 0 }).ok, def.id).toBe(false);
      expect(runCalc(def, { ...defaultValues(def), [first.key]: NaN }).ok, def.id).toBe(false);
    }
  });
});

describe('Zinken', () => {
  const base = { width: 150, pinBoardThickness: 18, tailBoardThickness: 18, tails: 3, ratio: 6, pinNarrow: 6, edgePinNarrow: 6, allowance: 0 };
  it('Winkel: 1:6 = 9,46°, 1:8 = 7,13°', () => {
    expect(ratioToAngle(6)).toBeCloseTo(9.462, 3);
    expect(ratioToAngle(8)).toBeCloseTo(7.125, 3);
    expect(angleToRatio(ratioToAngle(7))).toBeCloseTo(7, 9);
  });
  it('Handrechnung: B 150, t 18, 3 Schwalben, 1:6, Zinken 6', () => {
    const r = dovetail(base);
    expect(r.slopeOffset).toBeCloseTo(3, 9);
    expect(r.tailWide).toBeCloseTo((150 - 12 - 12) / 3, 9); // 42
    expect(r.tailNarrow).toBeCloseTo(36, 9);
    expect(r.pinWide).toBeCloseTo(12, 9);
    expect(r.edgePinWide).toBeCloseTo(9, 9);
  });
  it('Aufteilung ist lückenlos an Stirn und Grund', () => {
    for (const tails of [1, 2, 5]) {
      const r = dovetail({ ...base, tails, allowance: 0.5 });
      expect(r.segments[0].x0End).toBe(0);
      expect(r.segments.at(-1)!.x1End).toBeCloseTo(150, 9);
      for (let i = 1; i < r.segments.length; i++) {
        expect(r.segments[i].x0End).toBeCloseTo(r.segments[i - 1].x1End, 9);
        expect(r.segments[i].x0Base).toBeCloseTo(r.segments[i - 1].x1Base, 9);
      }
      expect(r.segments.filter((s) => s.type === 'schwalbe')).toHaveLength(tails);
      expect(r.depth).toBe(18.5);
    }
  });
  it('Unmögliche Geometrie wird abgelehnt', () => {
    expect(() => dovetail({ ...base, tails: 12 })).toThrow();
    expect(() => dovetail({ ...base, tails: 2.5 })).toThrow();
    expect(() => dovetail({ ...base, width: 0 })).toThrow();
    const v = dovetailVariants({ ...base, tails: 10 }, 2);
    expect(v).toHaveLength(5);
    expect(v.some((x) => x.result === null)).toBe(true);
  });
  it('Fingerzinken: ungerade Teilung, exakt über die Breite', () => {
    const r = fingerJoint(100, 12, 10);
    expect(r.count % 2).toBe(1);
    expect(r.count * r.fingerWidth).toBeCloseTo(100, 9);
    expect(r.fingersBoardA + r.fingersBoardB).toBe(r.count);
    expect(fingerJoint(90, 12, 10).count).toBe(9);
    expect(() => fingerJoint(20, 12, 10)).toThrow();
  });
});

import { pinBoardSegments, tiles } from './template';
describe('Anreißschablone 1:1', () => {
  it('Aufteilung auf Seiten: lückenlos, mit Überlappung, nie breiter als die Seite', () => {
    expect(tiles(150, 180)).toEqual([{ index: 0, x0: 0, x1: 150 }]);
    const t = tiles(400, 180, 10); // Schritt 170: 0–180, 170–350, 340–400
    expect(t.map((x) => [x.x0, x.x1])).toEqual([[0, 180], [170, 350], [340, 400]]);
    for (const w of [181, 300, 555.5, 1200]) {
      const parts = tiles(w, 180, 10);
      expect(parts[0].x0).toBe(0);
      expect(parts.at(-1)!.x1).toBeCloseTo(w, 9);
      parts.forEach((x, i) => { expect(x.x1 - x.x0).toBeLessThanOrEqual(180 + 1e-9); if (i > 0) expect(parts[i - 1].x1 - x.x0).toBeCloseTo(10, 9); });
    }
    expect(() => tiles(0, 180)).toThrow();
    expect(() => tiles(100, 180, 180)).toThrow();
  });
  it('Zinkenbrett-Riss: an der Innenfläche identisch zur Grundlinie, an der Außenfläche um den Überstand entlang der Flanke versetzt', () => {
    const base = { width: 150, pinBoardThickness: 18, tailBoardThickness: 18, tails: 3, ratio: 6, pinNarrow: 6, edgePinNarrow: 6 };
    const r0 = dovetail({ ...base, allowance: 0 });
    expect(pinBoardSegments(r0, 18)).toEqual(r0.segments); // ohne Überstand deckungsgleich
    const r = dovetail({ ...base, allowance: 2 }); // Tiefe 20, Versatz 20/6
    const p = pinBoardSegments(r, 18);
    const tail = p.find((s) => s.type === 'schwalbe')!;
    const orig = r.segments.find((s) => s.type === 'schwalbe')!;
    // Grundlinie des Schwalbenbretts liegt an der Innenfläche des Zinkenbretts → dort exakt gleiche Breite (Passung)
    expect(tail.x0Base).toBeCloseTo(orig.x0Base, 9);
    expect(tail.x1Base - tail.x0Base).toBeCloseTo(r.tailNarrow, 9);
    // Außenfläche liegt 2 mm (Überstand) hinter der Brettstirn: Flanke dort schon 2/6 mm eingerückt
    expect(tail.x0End).toBeCloseTo(orig.x0End + 2 / 6, 9);
    expect(tail.x1End - tail.x0End).toBeCloseTo(r.tailWide - 4 / 6, 9);
    // Flanke 1:6 → nach 18 mm Tiefe 3 mm Versatz
    expect(tail.x0Base - tail.x0End).toBeCloseTo(3, 9);
    expect(tail.x1End - tail.x1Base).toBeCloseTo(3, 9);
    for (let i = 1; i < p.length; i++) expect(p[i].x0Base).toBeCloseTo(p[i - 1].x1Base, 9);
  });
});
