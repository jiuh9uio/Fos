import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc, type CalcDef } from '../../core/calcdef';
import { calcHint } from '../../data/calcHints';
import { ELECTRO_CALCS, ELECTRO_EXTRA, TORQUE_CALCS } from '../technik';
import { DRUCKLUFT_CALCS, HYDRAULIK_CALCS, MECHANIK_CALCS, METALL_CALCS, SCHWEISS_CALCS, TRADES_METALL_ALL, ZERSPANUNG_CALCS } from './metall';

const full = (list: CalcDef[], id: string, v: Record<string, number> = {}) => {
  const def = list.find((c) => c.id === id);
  if (!def) throw new Error(`Rechner ${id} fehlt`);
  return runCalc(def, { ...defaultValues(def), ...v });
};
const run = (list: CalcDef[], id: string, v: Record<string, number> = {}) => {
  const r = full(list, id, v);
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.outputs.map((o) => o.value);
};
const fails = (list: CalcDef[], id: string, v: Record<string, number>) => !full(list, id, v).ok;
const c = (v: number, d = 3) => expect.closeTo(v, d);

describe('Profile & Blech', () => {
  it('Gewichte: Referenzwerte Stahl 7850 kg/m³', () => {
    // Flachstahl 40 × 5: 200 mm² · 7850 / 10⁶ = 1,57 kg/m
    expect(run(METALL_CALCS, 'flachstahl', { b: 40, s: 5 })).toEqual([c(1.57), c(1.57), 200]);
    // Rundstahl Ø 20: 314,159 mm² → 2,466 kg/m; 2 Stück à 3 m = 14,797 kg
    expect(run(METALL_CALCS, 'rundstahl', { d: 20 })[1]).toBeCloseTo(2.466, 3);
    expect(run(METALL_CALCS, 'rundstahl', { d: 20, l: 3000, n: 2 })[0]).toBeCloseTo(14.797, 2);
    // Vierkant 20: 400 mm² → 3,14 kg/m
    expect(run(METALL_CALCS, 'vierkantstahl', { a: 20 })[1]).toBeCloseTo(3.14, 9);
    // Rohr 48,3 × 3,2: π/4 · (48,3² − 41,9²) = 453,4 mm² → 3,559 kg/m
    expect(run(METALL_CALCS, 'rundrohr')[1]).toBeCloseTo(3.559, 2);
    // Rechteckrohr 60 × 40 × 3: 2400 − 54 · 34 = 564 mm² → 4,427 kg/m
    expect(run(METALL_CALCS, 'rechteckrohr')).toEqual([c(4.4274), c(4.4274), 564]);
    // Winkel 40 × 4: (80 − 4) · 4 = 304 mm² → 2,386 kg/m
    expect(run(METALL_CALCS, 'winkelprofil')[1]).toBeCloseTo(2.3864, 3);
    // Blech 1 m² × 1 mm = 7,85 kg; Aluminium 2 mm = 5,4 kg/m²
    expect(run(METALL_CALCS, 'blech')).toEqual([c(7.85), c(7.85), 1]);
    expect(run(METALL_CALCS, 'blech', { s: 2, rho: 2700 })[1]).toBeCloseTo(5.4, 9);
  });
  it('Unmögliche Querschnitte werden abgelehnt', () => {
    expect(fails(METALL_CALCS, 'rundrohr', { da: 20, t: 10 })).toBe(true);
    expect(fails(METALL_CALCS, 'rechteckrohr', { b: 20, h: 10, t: 5 })).toBe(true);
    expect(fails(METALL_CALCS, 'winkelprofil', { a: 4, t: 4 })).toBe(true);
    expect(fails(METALL_CALCS, 'flachstahl', { b: 0 })).toBe(true);
    expect(fails(METALL_CALCS, 'rundstahl', { n: 1.5 })).toBe(true);
  });
  it('Längenausdehnung: Stahl 6 m, 50 K → 3,6 mm', () => {
    // 12e-6 · 6000 · 50 = 3,6 mm = 0,6 mm/m
    expect(run(METALL_CALCS, 'metall-ausdehnung')).toEqual([c(3.6), c(0.6)]);
    expect(run(METALL_CALCS, 'metall-ausdehnung', { alpha: 23, l: 1000, dt: 100 })[0]).toBeCloseTo(2.3, 9);
  });
  it('Teilkreis: 6 Löcher auf Ø 100 → Sehne = Radius = 50; Koordinaten', () => {
    expect(run(METALL_CALCS, 'teilkreis')).toEqual([c(50, 9), 60, 50]);
    // 4 Löcher: Sehne = D · sin 45° = 70,711
    expect(run(METALL_CALCS, 'teilkreis', { n: 4 })[0]).toBeCloseTo(70.711, 3);
    const r = full(METALL_CALCS, 'teilkreis', { n: 4, start: 45 });
    if (!r.ok) throw new Error('teilkreis');
    expect(r.steps).toHaveLength(2 + 4);
    // Loch 1 bei 45°: x = y = 50 · cos 45° = 35,355
    expect(r.steps[2]).toContain('x = 35,355 · y = 35,355');
    expect(r.steps[3]).toContain('x = -35,355 · y = 35,355');
  });
  it('Abwicklung: 90°-Winkel, r 2, s 2, k 0,4', () => {
    // Bogen = π/2 · (2 + 0,8) = 4,398; L = 50 + 30 + 4,398 = 84,398
    expect(run(METALL_CALCS, 'abwicklung')).toEqual([c(84.398), c(4.398)]);
    // k = 0,5, r = 0: Bogen = π/2 · 1 = 1,571
    expect(run(METALL_CALCS, 'abwicklung', { r: 0, k: 0.5 })[1]).toBeCloseTo(1.5708, 3);
    expect(fails(METALL_CALCS, 'abwicklung', { k: 0.7 })).toBe(true);
  });
});

describe('Zerspanung Metall', () => {
  it('Drehen: vc 180, d 50, f 0,2, ap 2, L 120', () => {
    // n = 180000 / (π · 50) = 1145,9; vf = 229,2; th = 120 / 229,2 = 0,5236; Q = 2 · 0,2 · 180 = 72
    const [n, th, vf, q] = run(ZERSPANUNG_CALCS, 'drehen');
    expect(n).toBeCloseTo(1145.92, 1);
    expect(th).toBeCloseTo(0.5236, 3);
    expect(vf).toBeCloseTo(229.18, 1);
    expect(q).toBeCloseTo(72, 9);
    expect(run(ZERSPANUNG_CALCS, 'drehen', { i: 3 })[1]).toBeCloseTo(3 * 0.5236, 3);
  });
  it('Fräsen: vc 120, D 10, z 4, fz 0,05, ae 5, ap 10, L 200', () => {
    // n = 3819,7; vf = 0,05 · 4 · 3819,7 = 763,9; Q = 5 · 10 · 763,9 / 1000 = 38,2; th = 0,2618
    const [n, vf, q, th] = run(ZERSPANUNG_CALCS, 'fraesen-metall');
    expect(n).toBeCloseTo(3819.72, 1);
    expect(vf).toBeCloseTo(763.94, 1);
    expect(q).toBeCloseTo(38.197, 2);
    expect(th).toBeCloseTo(0.2618, 3);
    expect(fails(ZERSPANUNG_CALCS, 'fraesen-metall', { ae: 12 })).toBe(true);
  });
  it('Gewindeschneiden M8: vc 10 → 398 1/min, 497 mm/min, 4,8 s für 20 mm hin und zurück', () => {
    const [n, vf, t] = run(ZERSPANUNG_CALCS, 'gewindeschneiden');
    expect(n).toBeCloseTo(397.89, 1);
    expect(vf).toBeCloseTo(497.36, 1);
    expect(t).toBeCloseTo((40 / 497.36) * 60, 2);
  });
  it('Rautiefe: f 0,1, rε 0,4 → 3,125 µm; Senken: vc 12, d 16 → 239 1/min', () => {
    expect(run(ZERSPANUNG_CALCS, 'rautiefe')[0]).toBeCloseTo(3.125, 9);
    expect(run(ZERSPANUNG_CALCS, 'rautiefe', { fr: 0.2 })[0]).toBeCloseTo(12.5, 9);
    expect(run(ZERSPANUNG_CALCS, 'senken-reiben')[0]).toBeCloseTo(238.73, 1);
  });
});

describe('Schweißen', () => {
  it('Kehlnaht a4, 1 m: 16 mm² → 16 cm³ → 125,6 g; bei 90 % Ausbringung 139,6 g', () => {
    const [filler, mass, vol, area, leg] = run(SCHWEISS_CALCS, 'kehlnaht');
    expect(area).toBe(16);
    expect(vol).toBeCloseTo(16, 9);
    expect(mass).toBeCloseTo(125.6, 9);
    expect(filler).toBeCloseTo(139.556, 2);
    expect(leg).toBeCloseTo(5.657, 3);
  });
  it('V-Naht s 8, 60°, Spalt 2: 64 · tan 30° + 16 = 52,95 mm²', () => {
    const [filler, mass, vol, area] = run(SCHWEISS_CALCS, 'v-naht');
    expect(area).toBeCloseTo(52.950, 2);
    expect(vol).toBeCloseTo(52.950, 2);
    expect(mass).toBeCloseTo(415.66, 1);
    expect(filler).toBeCloseTo(461.84, 1);
    // ohne Spalt, 90°: s² · tan 45° = 64
    expect(run(SCHWEISS_CALCS, 'v-naht', { w: 90, b: 0 })[3]).toBeCloseTo(64, 9);
  });
  it('Wärmeeinbringung: 24 V, 180 A, 5 mm/s → E 0,864 kJ/mm, Q 0,691 kJ/mm (k 0,8)', () => {
    expect(run(SCHWEISS_CALCS, 'streckenenergie')).toEqual([c(0.6912), c(0.864), c(30)]);
    expect(run(SCHWEISS_CALCS, 'streckenenergie', { k: 0.6 })[0]).toBeCloseTo(0.5184, 4);
  });
  it('Schweißzeit: 2 m bei 30 cm/min = 6,67 min Lichtbogen; 30 % ED → 22,2 min', () => {
    expect(run(SCHWEISS_CALCS, 'schweisszeit')).toEqual([c(22.222, 2), c(6.6667, 3)]);
    expect(run(SCHWEISS_CALCS, 'schweisszeit', { n: 3, ed: 100 })[0]).toBeCloseTo(20, 9);
  });
});

describe('Mechanik', () => {
  it('Hebel: 200 N an 800 mm gegen 100 mm → 1600 N', () => {
    expect(run(MECHANIK_CALCS, 'hebel')).toEqual([1600, 8, 160]);
  });

  it('Erklärtexte passen zum Rechner (Hebelgesetz in Mechanik, Drehmoment-Hebel unter Haustechnik)', () => {
    const lever = MECHANIK_CALCS.find((c) => c.id === 'hebel')!;
    const wrench = TORQUE_CALCS.find((c) => c.id === 'drehmoment-hebel')!;
    // Hebelgesetz rechnet die Kraft F2, nicht das Drehmoment am Schlüssel
    expect(calcHint(lever)).not.toBe(calcHint(wrench));
    expect(calcHint(lever)).toMatch(/Kraft/);
    expect(calcHint(lever)).not.toMatch(/Schlüssel/);
    // Ohm und Leistung rechnen nur in eine Richtung – kein „aus zwei Werten den dritten“
    const ohm = ELECTRO_EXTRA.find((c) => c.id === 'ohm')!, power = ELECTRO_CALCS.find((c) => c.id === 'leistung')!;
    expect(calcHint(ohm)).not.toMatch(/dritte/);
    expect(calcHint(power)).not.toMatch(/dritte/);
  });
  it('Drehmoment ↔ Leistung: 9550 Nm bei 1 1/min = 1 kW; 50 Nm bei 1450 1/min = 7,59 kW', () => {
    expect(run(MECHANIK_CALCS, 'moment-leistung', { m: 9550, n: 1 })[0]).toBeCloseTo(1, 9);
    expect(run(MECHANIK_CALCS, 'moment-leistung')[0]).toBeCloseTo(7.5916, 3);
    // Gegenprobe mit ω: P = M · 2π · n / 60 = 50 · 151,84 = 7592 W
    expect(50 * run(MECHANIK_CALCS, 'moment-leistung')[1]).toBeCloseTo(7592.2, 0);
  });
  it('Zahnräder: 20/60 → i 3, 483,3 1/min, 29,4 Nm; Modul 2 → d 40, da 44, a 60', () => {
    expect(run(MECHANIK_CALCS, 'zahnrad-uebersetzung')).toEqual([3, c(483.333), c(29.4)]);
    expect(run(MECHANIK_CALCS, 'zahnrad-modul')).toEqual([40, 44, 35, 80, 60, c(6.2832)]);
  });
  it('Riemen: D 100/250, a 500 → L = 1000 + 549,78 + 11,25 = 1561,0 mm', () => {
    const [len, i, n2, v] = run(MECHANIK_CALCS, 'riemen');
    expect(len).toBeCloseTo(1561.03, 1);
    expect(i).toBe(2.5);
    expect(n2).toBe(580);
    expect(v).toBeCloseTo(7.592, 3);
    expect(fails(MECHANIK_CALCS, 'riemen', { a: 150 })).toBe(true);
  });
  it('Feder: c 10 N/mm, 20 mm → 200 N, 2 J; parallel 25, Reihe 6 N/mm', () => {
    expect(run(MECHANIK_CALCS, 'feder')).toEqual([200, 2, 25, 500, c(6, 9), c(120, 9)]);
  });
  it('Schiefe Ebene: 100 kg, 15°, μ 0,3 → bleibt liegen; bei 30° rutscht es', () => {
    // FG 981; FH = 981 · sin 15° = 253,9; FN = 947,6; FR = 284,3
    const [fh, fn, fr, diff, grenz] = run(MECHANIK_CALCS, 'schiefe-ebene');
    expect(fh).toBeCloseTo(253.9, 1);
    expect(fn).toBeCloseTo(947.57, 1);
    expect(fr).toBeCloseTo(284.27, 1);
    expect(diff).toBeCloseTo(30.37, 1);
    expect(grenz).toBeCloseTo(16.699, 2);
    const flat = full(MECHANIK_CALCS, 'schiefe-ebene');
    const steep = full(MECHANIK_CALCS, 'schiefe-ebene', { w: 30 });
    if (!flat.ok || !steep.ok) throw new Error('schiefe-ebene');
    expect(flat.notes![0]).toMatch(/bleibt liegen/);
    expect(steep.notes![0]).toMatch(/rutscht/);
  });
  it('Gewichtskraft: 100 kg → 981 N = 0,981 kN', () => {
    expect(run(MECHANIK_CALCS, 'gewichtskraft')).toEqual([c(981), c(0.981), c(98.1)]);
  });
});

describe('Hydraulik', () => {
  it('Zylinder Ø 50 bei 100 bar → 19,63 kN; Stange 28 → 13,48 kN', () => {
    // A_K = 1963,5 mm² · 10 N/mm² = 19 635 N; A_R = π/4 · (2500 − 784) = 1347,7 mm²
    const [fa, fe, ak, ar] = run(HYDRAULIK_CALCS, 'zylinderkraft');
    expect(fa).toBeCloseTo(19.635, 3);
    expect(fe).toBeCloseTo(13.477, 2);
    expect(ak).toBeCloseTo(19.635, 3);
    expect(ar).toBeCloseTo(13.477, 2);
    expect(run(HYDRAULIK_CALCS, 'zylinderkraft', { eta: 90 })[0]).toBeCloseTo(17.671, 2);
    expect(fails(HYDRAULIK_CALCS, 'zylinderkraft', { ds: 50 })).toBe(true);
  });
  it('Hubgeschwindigkeit: 20 l/min auf Ø 50 → 169,8 mm/s, 300 mm in 1,77 s', () => {
    // 20 l/min = 333 333 mm³/s; / 1963,5 = 169,77 mm/s
    const [va, ta, ve, te] = run(HYDRAULIK_CALCS, 'hubgeschwindigkeit');
    expect(va).toBeCloseTo(169.77, 1);
    expect(ta).toBeCloseTo(1.767, 2);
    expect(ve).toBeCloseTo(247.33, 0);
    expect(te).toBeLessThan(ta);
  });
  it('Pumpe: 160 bar · 20 l/min / 600 = 5,33 kW; η 85 % → 6,27 kW; 14 cm³ · 1450 · 0,95 = 19,29 l/min', () => {
    expect(run(HYDRAULIK_CALCS, 'pumpenleistung')).toEqual([c(6.2745), c(5.3333)]);
    expect(run(HYDRAULIK_CALCS, 'pumpenleistung', { p: 600, q: 1, eta: 100 })[0]).toBeCloseTo(1, 9);
    expect(run(HYDRAULIK_CALCS, 'pumpen-volumenstrom')).toEqual([c(19.285), c(20.3)]);
  });
});

describe('Druckluft', () => {
  it('Kessel 90 l von 0 auf 10 bar mit 250 l/min → 3,6 min', () => {
    expect(run(DRUCKLUFT_CALCS, 'kesselfuellzeit')).toEqual([c(3.6), c(216), 900]);
    expect(fails(DRUCKLUFT_CALCS, 'kesselfuellzeit', { p1: 10, p2: 8 })).toBe(true);
  });
  it('Nutzluft: 90 l zwischen 10 und 8 bar → 180 l; bei 200 l/min 54 s', () => {
    expect(run(DRUCKLUFT_CALCS, 'kessel-nutzluft')).toEqual([180, c(54)]);
  });
  it('Pneumatikzylinder Ø 50/20, Hub 200, 6 bar', () => {
    // V_aus = 1963,5 mm² · 200 = 0,3927 l; V_ein = π/4 · (2500 − 400) · 200 = 0,3299 l
    // je Doppelhub: (0,3927 + 0,3299) · 7 = 5,058 l; 10/min → 50,58 l/min
    const [per, perMin, va, ve] = run(DRUCKLUFT_CALCS, 'zylinder-luftverbrauch');
    expect(va).toBeCloseTo(0.3927, 4);
    expect(ve).toBeCloseTo(0.3299, 4);
    expect(per).toBeCloseTo(5.058, 2);
    expect(perMin).toBeCloseTo(50.58, 1);
  });
  it('Leitung: 500 l/min (Norm) bei 7 bar in Ø 13 → 62,5 l/min → 7,85 m/s', () => {
    // A = 132,73 mm²; 62,5 l/min = 1,0417e-3 m³/s; v = 7,848 m/s
    expect(run(DRUCKLUFT_CALCS, 'druckluft-geschwindigkeit')).toEqual([c(7.848, 2), c(62.5)]);
  });
});

describe('Alle Rechner', () => {
  it('liefern mit Standardwerten endliche Ergebnisse und Rechenschritte; eindeutige IDs; Nullwerte abgelehnt', () => {
    expect(new Set(TRADES_METALL_ALL.map((d) => d.id)).size).toBe(TRADES_METALL_ALL.length);
    expect([METALL_CALCS, ZERSPANUNG_CALCS, SCHWEISS_CALCS, MECHANIK_CALCS, HYDRAULIK_CALCS, DRUCKLUFT_CALCS].map((l) => l.length)).toEqual([10, 5, 4, 8, 4, 4]);
    for (const def of TRADES_METALL_ALL) {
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
});
