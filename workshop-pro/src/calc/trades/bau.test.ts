import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc, type CalcDef } from '../../core/calcdef';
import { BAU_CALCS, DACH_CALCS, FLIESEN_CALCS, GARTEN_CALCS, MALER_CALCS, TROCKENBAU_CALCS } from './bau';

const run = (list: CalcDef[], id: string, v: Record<string, number> = {}) => {
  const def = list.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.outputs.map((o) => o.value);
};
const errors = (list: CalcDef[], id: string, v: Record<string, number>) => {
  const def = list.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  return r.ok ? [] : r.errors;
};
const c = (v: number, d = 6) => expect.closeTo(v, d);

describe('Rohbau', () => {
  it('Steinbedarf 2DF', () => {
    // (240 + 10) · (113 + 12) = 31 250 mm² → 32 Steine/m²; 20 m² → 640; + 5 % = 672
    expect(run(BAU_CALCS, 'steinbedarf')).toEqual([672, c(32), 640]);
  });
  it('Mörtelbedarf', () => {
    // Fugenanteil = 1 − 240·113 / 31 250 = 1 − 0,86784 = 0,13216
    // V = 20 m² · 115 mm · 0,13216 = 303,968 l; + 10 % = 334,365 l; je m² 15,198 l
    expect(run(BAU_CALCS, 'moertel')).toEqual([c(334.3648, 3), c(15.1984, 3), c(13.216, 3)]);
    expect(errors(BAU_CALCS, 'moertel', { st: 0, la: 0 })).toHaveLength(1);
  });
  it('Putz', () => {
    // 40 m² · 15 mm = 600 l; 600 / 20 l je Sack = 30 Säcke
    expect(run(BAU_CALCS, 'putz')).toEqual([600, 30]);
    // 610 l / 20 = 30,5 → 31
    expect(run(BAU_CALCS, 'putz', { a: 61, d: 10 })[1]).toBe(31);
  });
  it('Streifenfundament und Schalung', () => {
    // 30 · 0,5 · 0,8 = 12 m³; + 5 % = 12,6 m³
    expect(run(BAU_CALCS, 'fundament')).toEqual([c(12.6), c(12)]);
    // 30 · 0,8 · 2 Seiten = 48 m²
    expect(run(BAU_CALCS, 'schalung')[0]).toBeCloseTo(48, 9);
    expect(run(BAU_CALCS, 'schalung', { s: 1 })[0]).toBeCloseTo(24, 9);
  });
  it('Bewehrung: Stäbe und Gewicht', () => {
    // 600 cm / 15 cm = 40 Felder → 41 Stäbe; Ø 10: 100 mm² · π/4 · 7850 / 1e6 = 0,61654 kg/m
    // 41 · 4 m = 164 m · 0,61654 = 101,11 kg
    expect(run(BAU_CALCS, 'bewehrung')).toEqual([41, c(101.112, 2), c(0.61654, 4), 164]);
    // Ø 12: 0,888 kg/m (bekannter Tabellenwert)
    expect(run(BAU_CALCS, 'bewehrung', { d: 12 })[2]).toBeCloseTo(0.888, 3);
  });
  it('Treppe', () => {
    // 2750 / 180 = 15,28 → 15 Steigungen; s = 183,33 mm; 2s + a = 636,67 mm
    // Lauflänge = 14 · 270 = 3780 mm; Neigung = arctan(183,33 / 270) = 34,18°
    expect(run(BAU_CALCS, 'treppe')).toEqual([15, c(183.3333, 3), c(636.6667, 3), 3780, c(34.177, 2)]);
  });
  it('Dämmstoff', () => {
    // 50 · 1,05 = 52,5 m² / 5,4 = 9,72 → 10 Pakete = 54 m²
    expect(run(BAU_CALCS, 'daemmstoff')).toEqual([10, c(52.5), c(54)]);
  });
});

describe('Trockenbau', () => {
  it('Ständerwand 4 × 2,5 m, einfach beplankt', () => {
    // Plattenfläche 4 · 2,5 · 2 · 1 = 20 m²; · 1,1 = 22 / 2,5 m² = 8,8 → 9 Platten
    // CW: 4000 / 625 = 6,4 → 7 + 1 = 8 Stück = 20 m; UW 2 · 4 = 8 m; Schrauben 20 · 25 = 500; Dämmung 10 m²
    expect(run(TROCKENBAU_CALCS, 'staenderwand')).toEqual([9, c(20), 8, c(20), c(8), 500, c(10)]);
    // doppelt beplankt: 40 m² · 1,1 = 44 / 2,5 = 17,6 → 18; 1000 Schrauben
    const d = run(TROCKENBAU_CALCS, 'staenderwand', { lagen: 2 });
    expect([d[0], d[5]]).toEqual([18, 1000]);
  });
  it('Vorsatzschale', () => {
    // 10 m² · 1,1 = 11 / 2,5 = 4,4 → 5 Platten; CW 8; Schrauben 250
    expect(run(TROCKENBAU_CALCS, 'vorsatzschale')).toEqual([5, c(10), 8, c(20), c(8), 250, c(10)]);
  });
  it('Abgehängte Decke 5 × 4 m', () => {
    // Grundprofile: 4000 / 1000 = 4 + 1 = 5 → 25 m; Tragprofile: 5000 / 500 = 10 + 1 = 11 → 44 m; Summe 69 m
    // Abhänger: 5 · (aufrunden(5000 / 900 = 5,56) = 6 + 1) = 35; Platten: 20 · 1,1 = 22 / 2,5 = 8,8 → 9; Rand 18 m
    expect(run(TROCKENBAU_CALCS, 'decke')).toEqual([9, c(69), 5, 11, 35, c(18), c(20)]);
  });
  it('Fugen', () => {
    // (2000 + 1250) / (2000 · 1250) · 1000 = 1,3 m/m²; 20 m² → 26 m; · 0,3 kg/m = 7,8 kg
    expect(run(TROCKENBAU_CALCS, 'fugen')).toEqual([c(7.8), c(26), c(1.3)]);
  });
});

describe('Maler', () => {
  it('Tapete', () => {
    // Bahnen: 18 / 0,53 = 33,96 → 34; Bahnlänge 2,5 + 0,10 = 2,6 m; 10,05 / 2,6 = 3,87 → 3 je Rolle; 34 / 3 = 11,3 → 12
    expect(run(MALER_CALCS, 'tapete')).toEqual([12, 34, 3, c(2.6)]);
    // Rapport 64 cm: Bahn 3,24 m → 3 je Rolle (10,05 / 3,24 = 3,10) → 12; Rapport 100 cm: 3,6 m → 2 je Rolle → 17
    expect(run(MALER_CALCS, 'tapete', { rap: 100 })[0]).toBe(17);
    expect(errors(MALER_CALCS, 'tapete', { h: 12 })[0]).toMatch(/kürzer/);
  });
  it('Beschichtung, Schichtdicke, Kosten', () => {
    // 60 m² · 150 ml = 9 l → 2 Gebinde à 5 l
    expect(run(MALER_CALCS, 'beschichtung')).toEqual([c(9), 2]);
    // 1 l mit 45 % Festkörper = 450 cm³ trocken; bei 60 µm = 0,006 cm → 75 000 cm² = 7,5 m²/l
    // Nassschicht 60 · 100 / 45 = 133,3 µm; 20 m² / 7,5 = 2,667 l
    expect(run(MALER_CALCS, 'schichtdicke')).toEqual([c(7.5), c(133.3333, 3), c(2.66667, 4)]);
    // 12 l / 5 l = 2,4 → 3 Gebinde · 39,90 = 119,70 €; 7,98 €/l; Rest 3 l
    expect(run(MALER_CALCS, 'materialkosten')).toEqual([c(119.7), 3, c(7.98), c(3)]);
  });
});

describe('Fliesen & Boden', () => {
  it('Fugenmörtel', () => {
    // (600 + 300) / (600 · 300) = 0,005 1/mm · 3 · 8 mm² = 0,12 l/m² · 1,6 = 0,192 kg/m²
    // 12 m² → 2,304 kg; + 10 % = 2,5344 kg
    expect(run(FLIESEN_CALCS, 'fugenmoertel')).toEqual([c(2.5344), c(0.192)]);
  });
  it('Kleber, Sockel, Ausgleichsmasse', () => {
    // 12 · 3,5 · 1,05 = 44,1 kg → 2 Säcke
    expect(run(FLIESEN_CALCS, 'kleber')).toEqual([c(44.1), 2]);
    // 16 − 1,8 = 14,2 m / 0,6 = 23,67 · 1,1 = 26,03 → 27 Stück
    expect(run(FLIESEN_CALCS, 'sockel')).toEqual([27, c(14.2)]);
    expect(errors(FLIESEN_CALCS, 'sockel', { t: 20 })).toHaveLength(1);
    // 20 · 5 · 1,6 = 160 kg / 25 = 6,4 → 7 Säcke
    expect(run(FLIESEN_CALCS, 'ausgleich')).toEqual([c(160), 7]);
  });
  it('Diagonalverlegung und Paketbedarf', () => {
    // 12 · 1,15 = 13,8 m² / 0,36 = 38,33 → 39 Fliesen; Diagonale 600 · √2 = 848,53 mm
    expect(run(FLIESEN_CALCS, 'diagonal')).toEqual([39, c(13.8), c(848.528, 2)]);
    // 22,5 · 1,08 = 24,3 / 2,22 = 10,95 → 11 Pakete = 24,42 m²
    expect(run(FLIESEN_CALCS, 'paket')).toEqual([11, c(24.3), c(24.42)]);
  });
});

describe('Dach & Fassade', () => {
  it('Sparren und Dachfläche', () => {
    // (4,5 + 0,5) / cos 35° = 5 / 0,819152 = 6,1039 m; Firsthöhe 4,5 · tan 35° = 3,1509 m; 70,02 %
    expect(run(DACH_CALCS, 'sparren')).toEqual([c(6.10387, 4), c(3.15093, 4), c(70.0208, 3)]);
    // flach: Neigung 0 → Sparren = Grundmaß + Überstand
    expect(run(DACH_CALCS, 'sparren', { n: 0 })[0]).toBeCloseTo(5, 9);
    // Sparren (4,5 + 0,5) / cos 35° = 6,1039; A = 2 · 6,1039 · (10 + 0,6) = 129,40 m²
    expect(run(DACH_CALCS, 'dachflaeche')).toEqual([c(129.402, 2), c(6.10387, 4), c(10.6)]);
  });
  it('Ziegel, Rinne, Giebel, Fassade', () => {
    // 129,4 · 10 = 1294; · 1,05 = 1358,7 → 1359
    expect(run(DACH_CALCS, 'ziegel')).toEqual([1359, 1294]);
    // 10 m · 3 mm/m = 30 mm = 0,3 %
    expect(run(DACH_CALCS, 'rinne')).toEqual([c(30), c(0.3)]);
    // 9 · 3,15 / 2 = 14,175 m²; Neigung arctan(3,15 / 4,5) = 34,99°
    expect(run(DACH_CALCS, 'giebel')).toEqual([c(14.175), c(34.992, 2)]);
    // 38 · 5,5 = 209 + 28,35 − 24 = 213,35 m²
    expect(run(DACH_CALCS, 'fassade')).toEqual([c(213.35), c(237.35)]);
    expect(errors(DACH_CALCS, 'fassade', { o: 500 })).toHaveLength(1);
  });
});

describe('Garten & Außenanlagen', () => {
  it('Pflaster', () => {
    // 1e6 / (204 · 104) = 47,134 Steine/m²; 30 m² = 1414,03; · 1,05 = 1484,7 → 1485; 1485 · 0,02 m² = 29,7 m²
    expect(run(GARTEN_CALCS, 'pflaster')).toEqual([1485, c(47.1342, 3), c(29.7)]);
    // Rastermaß 200 × 100 ohne Fuge: genau 50 Steine/m²
    expect(run(GARTEN_CALCS, 'pflaster', { fu: 0, z: 0 })[0]).toBe(1500);
  });
  it('Schüttgut, Aushub, Zaun, Gefälle', () => {
    // 30 · 0,2 = 6 m³ fest · 1,2 = 7,2 m³ lose · 1,8 = 12,96 t
    expect(run(GARTEN_CALCS, 'schuettgut')).toEqual([c(12.96), c(7.2), c(6)]);
    // 5 · 3 · 0,8 = 12 m³ · 1,25 = 15 m³
    expect(run(GARTEN_CALCS, 'aushub')).toEqual([c(15), c(12)]);
    // 24 / 2,5 = 9,6 → 10 Felder, 11 Pfosten, Teilung 2,4 m
    expect(run(GARTEN_CALCS, 'zaun')).toEqual([10, 11, c(2.4)]);
    expect(run(GARTEN_CALCS, 'zaun', { l: 25, fb: 2.5 })).toEqual([10, 11, c(2.5)]);
    // 8 m · 2 % = 160 mm; 20 mm/m; 1 : 50
    expect(run(GARTEN_CALCS, 'entwaesserung')).toEqual([c(160), c(20), c(50)]);
  });
});

describe('Alle Bau- und Ausbaurechner', () => {
  const all = [...BAU_CALCS, ...TROCKENBAU_CALCS, ...MALER_CALCS, ...FLIESEN_CALCS, ...DACH_CALCS, ...GARTEN_CALCS];
  it('laufen mit Standardwerten, liefern Schritte und lehnen Nullwerte ab', () => {
    expect(all).toHaveLength(33);
    expect(new Set(all.map((d) => d.id)).size).toBe(all.length);
    for (const def of all) {
      const r = runCalc(def, defaultValues(def));
      expect(r.ok, def.id).toBe(true);
      if (r.ok) {
        expect(r.steps.length, def.id).toBeGreaterThan(0);
        expect(r.outputs.some((o) => o.primary), def.id).toBe(true);
      }
      expect(def.formula.length, def.id).toBeGreaterThan(0);
      const first = def.inputs.find((i) => i.minExclusive && i.min === 0 && !i.options);
      if (first) {
        expect(runCalc(def, { ...defaultValues(def), [first.key]: 0 }).ok, def.id).toBe(false);
        expect(runCalc(def, { ...defaultValues(def), [first.key]: NaN }).ok, def.id).toBe(false);
      }
    }
  });
  it('Gruppen sind korrekt zugeordnet', () => {
    const groups: [CalcDef[], string][] = [[BAU_CALCS, 'Rohbau'], [TROCKENBAU_CALCS, 'Trockenbau'], [MALER_CALCS, 'Maler'], [FLIESEN_CALCS, 'Fliesen & Boden'], [DACH_CALCS, 'Dach & Fassade'], [GARTEN_CALCS, 'Garten & Außenanlagen']];
    for (const [list, g] of groups) for (const d of list) expect(d.group, d.id).toBe(g);
  });
});
