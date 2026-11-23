import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc, type CalcDef } from '../../core/calcdef';
import { absHumidity, dewPoint, ELEKTRO_GRUND_CALCS, frictionFactor, HEIZUNG_CALCS, LUEFTUNG_CALCS, SANITAER_CALCS, satPressure } from './gebaeude';

const run = (list: CalcDef[], id: string, v: Record<string, number> = {}) => {
  const def = list.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.outputs.map((o) => o.value);
};
const fails = (list: CalcDef[], id: string, v: Record<string, number>) => {
  const def = list.find((c) => c.id === id)!;
  return !runCalc(def, { ...defaultValues(def), ...v }).ok;
};

describe('Elektro – Schaltungen', () => {
  it('Reihenschaltung: 230 V an 100 Ω + 130 Ω → 230 Ω, 1 A, 100 V / 130 V', () => {
    expect(run(ELEKTRO_GRUND_CALCS, 'reihenschaltung', { u: 230, r1: 100, r2: 130, r3: 0, r4: 0 })).toEqual([230, 1, 100, 130, 0, 0]);
    const out = run(ELEKTRO_GRUND_CALCS, 'reihenschaltung', { u: 24, r1: 10, r2: 20, r3: 30, r4: 60 });
    // 120 Ω → 0,2 A → 2 / 4 / 6 / 12 V, Summe 24 V
    expect(out[0]).toBe(120);
    expect(out.slice(2).reduce((a, b) => a + b, 0)).toBeCloseTo(24, 9);
  });
  it('Parallelschaltung: 100 Ω ‖ 100 Ω = 50 Ω; 10 ‖ 20 ‖ 20 = 5 Ω', () => {
    const [rg, ig, i1, i2, i3, i4] = run(ELEKTRO_GRUND_CALCS, 'parallelschaltung', { u: 230, r1: 100, r2: 100, r3: 0, r4: 0 });
    expect(rg).toBeCloseTo(50, 9);
    expect(ig).toBeCloseTo(4.6, 9); // 230 / 50
    expect([i1, i2, i3, i4]).toEqual([2.3, 2.3, 0, 0]);
    // 1/10 + 1/20 + 1/20 = 0,2 S → 5 Ω
    expect(run(ELEKTRO_GRUND_CALCS, 'parallelschaltung', { u: 10, r1: 10, r2: 20, r3: 20, r4: 0 })[0]).toBeCloseTo(5, 9);
  });
  it('Spannungsteiler: 12 V, 1 kΩ / 1 kΩ → 6 V; mit 1 kΩ Last → 4 V', () => {
    expect(run(ELEKTRO_GRUND_CALCS, 'spannungsteiler', { u: 12, r1: 1000, r2: 1000, rl: 0 }).slice(0, 3)).toEqual([6, 6, 0]);
    // R2 ‖ RL = 500 Ω → 12 · 500 / 1500 = 4 V; Laststrom 4 mA; Gesamtstrom 8 mA
    const [u0, ul, il, ig] = run(ELEKTRO_GRUND_CALCS, 'spannungsteiler', { u: 12, r1: 1000, r2: 1000, rl: 1000 });
    expect(u0).toBe(6);
    expect(ul).toBeCloseTo(4, 9);
    expect(il).toBeCloseTo(4, 9);
    expect(ig).toBeCloseTo(8, 9);
  });
  it('Stromteiler: 3 A auf 10 Ω ‖ 20 Ω → 2 A / 1 A, 20 V', () => {
    expect(run(ELEKTRO_GRUND_CALCS, 'stromteiler', { i: 3, r1: 10, r2: 20 })).toEqual([2, 1, expect.closeTo(20, 9)]);
  });
  it('Wirkungsgrad: 1200 W von 1500 W = 80 %, 300 W Verlust', () => {
    expect(run(ELEKTRO_GRUND_CALCS, 'wirkungsgrad', { pzu: 1500, pab: 1200 })).toEqual([80, 300]);
    expect(fails(ELEKTRO_GRUND_CALCS, 'wirkungsgrad', { pzu: 100, pab: 120 })).toBe(true);
  });
  it('Stern/Dreieck: 40 Ω an 400 V → 4 kW / 12 kW, Verhältnis 3', () => {
    const [py, pd, ratio, iy, istr, il] = run(ELEKTRO_GRUND_CALCS, 'stern-dreieck', { r: 40, u: 400 });
    expect(py).toBeCloseTo(4, 9); // 400² / 40 = 4000 W
    expect(pd).toBeCloseTo(12, 9);
    expect(ratio).toBeCloseTo(3, 9);
    expect(iy).toBeCloseTo(5.7735, 4); // 230,94 V / 40 Ω
    expect(istr).toBe(10);
    expect(il).toBeCloseTo(17.3205, 4);
    expect(il / iy).toBeCloseTo(3, 9);
  });
  it('Neutralleiterstrom: symmetrisch 0 A; nur ein Leiter belastet = dessen Strom; 16/10/4 A → 10,39 A', () => {
    expect(run(ELEKTRO_GRUND_CALCS, 'neutralleiterstrom', { i1: 16, i2: 16, i3: 16 })[0]).toBeCloseTo(0, 9);
    expect(run(ELEKTRO_GRUND_CALCS, 'neutralleiterstrom', { i1: 16, i2: 0, i3: 0 })[0]).toBeCloseTo(16, 9);
    // √(256 + 100 + 16 − 160 − 40 − 64) = √108 = 10,392
    expect(run(ELEKTRO_GRUND_CALCS, 'neutralleiterstrom', { i1: 16, i2: 10, i3: 4 })[0]).toBeCloseTo(10.392, 3);
  });
  it('Transformator: 230 V, 1000 : 100 Windungen, 100 VA → 23 V, 0,435 A / 4,348 A', () => {
    const [u2, ue, i1, i2] = run(ELEKTRO_GRUND_CALCS, 'transformator', { u1: 230, n1: 1000, n2: 100, s: 100 });
    expect(u2).toBeCloseTo(23, 9);
    expect(ue).toBe(10);
    expect(i1).toBeCloseTo(0.43478, 4);
    expect(i2).toBeCloseTo(4.3478, 3);
    expect(i2 / i1).toBeCloseTo(ue, 9);
  });
  it('Blindwiderstände bei 50 Hz: 100 mH → 31,42 Ω; 10 µF → 318,31 Ω; T = 20 ms', () => {
    const [xl, xc, t, f0] = run(ELEKTRO_GRUND_CALCS, 'blindwiderstand', { fr: 50, l: 100, c: 10 });
    expect(xl).toBeCloseTo(31.416, 3); // 2π · 50 · 0,1
    expect(xc).toBeCloseTo(318.31, 2); // 1 / (2π · 50 · 10⁻⁵)
    expect(t).toBe(20);
    expect(f0).toBeCloseTo(159.155, 2); // 1 / (2π · √(0,1 · 10⁻⁵)) = 1 / (2π · 0,001)
  });
  it('Elektrische Arbeit: 230 V · 10 A · 2 h = 4,6 kWh = 16,56 MJ', () => {
    expect(run(ELEKTRO_GRUND_CALCS, 'elektrische-arbeit', { u: 230, i: 10, t: 2 })).toEqual([expect.closeTo(4.6, 9), 2300, expect.closeTo(16.56, 9)]);
  });
});

describe('Sanitär – Rohrhydraulik', () => {
  it('Rohrreibungszahl: laminar λ = 64 / Re; turbulent glatt bei Re 10⁵ ≈ 0,018', () => {
    expect(frictionFactor(640, 0.0015, 16)).toBeCloseTo(0.1, 12);
    expect(frictionFactor(2299, 0, 16)).toBeCloseTo(64 / 2299, 12);
    // Swamee-Jain, hydraulisch glatt, Re = 100 000: 5,74 / 10^4,5 = 1,815·10⁻⁴ → log10 = −3,741 → λ = 0,25 / 13,996 = 0,01786
    expect(frictionFactor(1e5, 0, 16)).toBeCloseTo(0.01786, 4);
    // rauer → größeres λ
    expect(frictionFactor(1e5, 0.15, 16)).toBeGreaterThan(frictionFactor(1e5, 0.0015, 16));
    expect(() => frictionFactor(0, 0, 16)).toThrow();
  });
  it('Druckverlust laminar: 0,5 l/min durch di 16 mm, 10 m, 20 °C', () => {
    // v = 8,333·10⁻⁶ / 2,0106·10⁻⁴ = 0,04145 m/s; Re = 0,04145 · 0,016 / 1,004·10⁻⁶ = 660,5; λ = 0,0969
    // Δp = 0,0969 · 10 / 0,016 · 499,1 · 0,04145² = 51,9 Pa
    const [mbar, perM, pa, v, re, lam] = run(SANITAER_CALCS, 'rohr-druckverlust', { q: 0.5, di: 16, l: 10, k: 0.0015, temp: 20 });
    expect(v).toBeCloseTo(0.04145, 4);
    expect(re).toBeCloseTo(660.5, 0);
    expect(lam).toBeCloseTo(64 / re, 12);
    expect(pa).toBeCloseTo(51.9, 0);
    expect(mbar).toBeCloseTo(pa / 100, 12);
    expect(perM).toBeCloseTo(mbar / 10, 12);
  });
  it('Druckverlust turbulent: 12 l/min durch di 16 mm, 20 °C ≈ 8,5 mbar/m', () => {
    // v = 0,9947 m/s; Re = 15 852; k/(3,7d) = 2,53·10⁻⁵; 5,74/Re^0,9 = 9,52·10⁻⁴ → λ = 0,0276
    // Δp/m = 0,0276 / 0,016 · 499,1 · 0,9947² ≈ 852 Pa/m
    const [, perM, , v, re, lam] = run(SANITAER_CALCS, 'rohr-druckverlust');
    expect(v).toBeCloseTo(0.9947, 3);
    expect(re).toBeCloseTo(15852, -1);
    expect(lam).toBeCloseTo(0.0276, 3);
    expect(perM).toBeGreaterThan(8.4);
    expect(perM).toBeLessThan(8.65);
    // wärmeres Wasser ist dünnflüssiger → geringerer Druckverlust
    expect(run(SANITAER_CALCS, 'rohr-druckverlust', { temp: 60 })[1]).toBeLessThan(perM);
  });
  it('Einzelwiderstände: Σζ = 5, v = 1 m/s, 20 °C → 2495,5 Pa', () => {
    // 5 · 998,2 / 2 · 1² = 2495,5 Pa
    expect(run(SANITAER_CALCS, 'einzelwiderstaende', { z: 5, v: 1, temp: 20 })).toEqual([expect.closeTo(24.955, 9), expect.closeTo(2495.5, 9)]);
  });
  it('Pumpe: 3,6 m³/h auf 10 m, η 50 % → 98,07 W hydraulisch, 196,1 W Antrieb, 0,981 bar', () => {
    // 1000 · 9,80665 · 10 = 98 066,5 Pa; · 0,001 m³/s = 98,07 W
    const [ph, pa, bar] = run(SANITAER_CALCS, 'pumpe', { q: 3.6, h: 10, eta: 50, rho: 1000 });
    expect(ph).toBeCloseTo(98.0665, 4);
    expect(pa).toBeCloseTo(196.133, 3);
    expect(bar).toBeCloseTo(0.980665, 6);
  });
  it('Füllzeit: 300 l bei 12 l/min = 25 min', () => {
    expect(run(SANITAER_CALCS, 'fuellzeit', { v: 300, q: 12 })).toEqual([25, 1500, expect.closeTo(0.41667, 4)]);
  });
  it('Rohrbogen 90° mit R 60 = 94,25 mm; Etage 200 mm bei 45° = 282,84 mm schräg, 200 mm längs', () => {
    const [arc, diag, runLen] = run(SANITAER_CALCS, 'rohrbogen', { r: 60, alpha: 90, a: 200, beta: 45 });
    expect(arc).toBeCloseTo(94.248, 3); // π · 60 / 2
    expect(diag).toBeCloseTo(282.843, 3); // 200 · √2
    expect(runLen).toBeCloseTo(200, 9);
    // 30°: Schräglänge = 2 · Versatz
    expect(run(SANITAER_CALCS, 'rohrbogen', { a: 100, beta: 30 })[1]).toBeCloseTo(200, 9);
  });
  it('Erforderlicher Innendurchmesser: 12 l/min bei 1 m/s → 200 mm², 15,96 mm', () => {
    // A = 0,0002 m³/s / 1 m/s = 200 mm²; d = √(4 · 200 / π) = 15,958 mm
    const [d, a] = run(SANITAER_CALCS, 'rohrquerschnitt', { q: 12, v: 1 });
    expect(a).toBeCloseTo(200, 9);
    expect(d).toBeCloseTo(15.958, 3);
  });
});

describe('Heizung', () => {
  it('Heizlast: Wand 0,28 · 12, Fenster 1,3 · 3, ΔT 32 K, 50 m³ bei 0,5 1/h → 232 + 272 = 504 W', () => {
    // Φ_T = (3,36 + 3,9) · 32 = 232,32 W; Φ_V = 0,34 · 0,5 · 50 · 32 = 272 W
    const [ges, pt, pv] = run(HEIZUNG_CALCS, 'heizlast');
    expect(pt).toBeCloseTo(232.32, 6);
    expect(pv).toBeCloseTo(272, 6);
    expect(ges).toBeCloseTo(504.32, 6);
    expect(fails(HEIZUNG_CALCS, 'heizlast', { ti: 5, ta: 10 })).toBe(true);
  });
  it('U-Wert: 240 mm Mauerwerk λ 0,8 + 160 mm Dämmung λ 0,035 → 0,198 W/(m²·K)', () => {
    // R = 0,13 + 0,30 + 4,5714 + 0,04 = 5,0414 → U = 0,19836
    const [u, r] = run(HEIZUNG_CALCS, 'u-wert');
    expect(r).toBeCloseTo(5.0414, 4);
    expect(u).toBeCloseTo(0.19836, 4);
    // nur Mauerwerk: R = 0,47 → U = 2,128
    expect(run(HEIZUNG_CALCS, 'u-wert', { d2: 0 })[0]).toBeCloseTo(1 / 0.47, 9);
  });
  it('Heizkörper: 1000 W Normleistung bei 55/45/20 → 0,6^1,3 = 51,5 %', () => {
    // ΔT = 50 − 20 = 30 K; (30/50)^1,3 = exp(1,3 · ln 0,6) = exp(−0,66407) = 0,5147
    const [p, pct, dt] = run(HEIZUNG_CALCS, 'heizkoerper');
    expect(dt).toBe(30);
    expect(p).toBeCloseTo(514.7, 0);
    expect(pct).toBeCloseTo(51.47, 1);
    expect(run(HEIZUNG_CALCS, 'heizkoerper', { tv: 75, tr: 65, ti: 20 })[0]).toBeCloseTo(1000, 9);
    expect(fails(HEIZUNG_CALCS, 'heizkoerper', { tv: 40, tr: 50 })).toBe(true);
    expect(fails(HEIZUNG_CALCS, 'heizkoerper', { tv: 20, tr: 18, ti: 22 })).toBe(true);
  });
  it('Wärmemenge: 100 kg Wasser um 40 K = 4,652 kWh; mit 2 kW in 139,6 min', () => {
    const [q, min, mj] = run(HEIZUNG_CALCS, 'waermemenge', { m: 100, dt: 40, p: 2 });
    expect(q).toBeCloseTo(4.652, 9);
    expect(min).toBeCloseTo(139.56, 6);
    expect(mj).toBeCloseTo(16.7472, 6);
  });
  it('Pufferspeicher: 500 l von 80 auf 40 °C = 23,26 kWh', () => {
    expect(run(HEIZUNG_CALCS, 'pufferspeicher')[0]).toBeCloseTo(23.26, 9);
    expect(fails(HEIZUNG_CALCS, 'pufferspeicher', { tmax: 40, tmin: 40 })).toBe(true);
  });
  it('Fußbodenheizung: 20 m² bei 15 cm → 133,3 m Rohr, 2 Kreise, 153,3 m gesamt', () => {
    // 20 · 100 / 15 = 133,33 m; 133,33 / (100 − 10) = 1,48 → 2 Kreise; 133,33 + 2 · 10 = 153,33 m; 76,67 m je Kreis
    const [total, kreise, je, flaeche] = run(HEIZUNG_CALCS, 'fussbodenheizung');
    expect(flaeche).toBeCloseTo(133.333, 3);
    expect(kreise).toBe(2);
    expect(total).toBeCloseTo(153.333, 3);
    expect(je).toBeCloseTo(76.667, 3);
    expect(je).toBeLessThanOrEqual(100);
    expect(run(HEIZUNG_CALCS, 'fussbodenheizung', { a: 13.5 })[1]).toBe(1); // genau 90 m in der Fläche → 1 Kreis mit 100 m
    expect(fails(HEIZUNG_CALCS, 'fussbodenheizung', { an: 100 })).toBe(true);
  });
  it('Wärmepumpe: 8 kW / 2 kW → COP 4; 12 000 kWh bei JAZ 3,5 → 3429 kWh, 1028,57 €', () => {
    const [cop, strom, kosten, umwelt] = run(HEIZUNG_CALCS, 'waermepumpe');
    expect(cop).toBe(4);
    expect(strom).toBeCloseTo(3428.571, 3);
    expect(kosten).toBeCloseTo(1028.571, 3);
    expect(umwelt).toBeCloseTo(8571.429, 3);
  });
  it('Heizkosten: 2000 Einheiten · 10 kWh, η 90 %, 1 €/Einheit → 2000 €, 11,11 ct/kWh', () => {
    const [kosten, e, nutz, ct] = run(HEIZUNG_CALCS, 'heizkosten');
    expect(kosten).toBe(2000);
    expect(e).toBe(20000);
    expect(nutz).toBe(18000);
    expect(ct).toBeCloseTo(11.111, 3);
  });
});

describe('Lüftung & Klima', () => {
  it('Luftwechsel: 6 × 4 × 2,5 m = 60 m³; 2-fach → 120 m³/h; 90 m³/h vorhanden → 1,5-fach', () => {
    expect(run(LUEFTUNG_CALCS, 'luftwechsel', { q: 90 })).toEqual([120, 60, 1.5]);
    expect(run(LUEFTUNG_CALCS, 'luftwechsel')[2]).toBe(0);
  });
  it('Rundkanal DN 160 bei 300 m³/h → 4,14 m/s', () => {
    // A = π · 0,16² / 4 = 0,020106 m²; v = 0,08333 / 0,020106 = 4,145 m/s
    const [v, a] = run(LUEFTUNG_CALCS, 'kanal-rund');
    expect(a).toBeCloseTo(201.06, 2);
    expect(v).toBeCloseTo(4.145, 3);
  });
  it('Rechteckkanal 400 × 200 bei 1000 m³/h → 3,47 m/s, d_h = 266,7 mm', () => {
    // A = 0,08 m²; v = 0,27778 / 0,08 = 3,472 m/s; d_h = 2 · 400 · 200 / 600 = 266,67 mm
    const [v, dh, a] = run(LUEFTUNG_CALCS, 'kanal-rechteck');
    expect(v).toBeCloseTo(3.4722, 4);
    expect(dh).toBeCloseTo(266.667, 3);
    expect(a).toBeCloseTo(800, 9);
    // quadratischer Kanal: d_h = Kantenlänge
    expect(run(LUEFTUNG_CALCS, 'kanal-rechteck', { a: 300, b: 300 })[1]).toBeCloseTo(300, 9);
  });
  it('Kanal-Druckverlust: 5 m/s, 10 m, d 200, λ 0,02, Σζ 2 → 15 + 30 = 45 Pa', () => {
    // Staudruck = 0,6 · 25 = 15 Pa; λ · L / d = 0,02 · 10 / 0,2 = 1 → 15 Pa; Σζ 2 → 30 Pa
    const out = run(LUEFTUNG_CALCS, 'kanal-druckverlust');
    [45, 15, 30, 15].forEach((v, i) => expect(out[i]).toBeCloseTo(v, 9));
  });
  it('Ventilator: 1000 m³/h gegen 200 Pa bei η 50 % → 111 W', () => {
    // 0,27778 m³/s · 200 Pa = 55,56 W Luftleistung; / 0,5 = 111,1 W; SFP = 400 W/(m³/s)
    const [p, pl, sfp] = run(LUEFTUNG_CALCS, 'ventilatorleistung');
    expect(pl).toBeCloseTo(55.556, 3);
    expect(p).toBeCloseTo(111.111, 3);
    expect(sfp).toBeCloseTo(400, 6);
  });
  it('Lufterwärmung: 500 m³/h von −10 auf 20 °C → 5100 W; Kühlen liefert positiven Betrag', () => {
    expect(run(LUEFTUNG_CALCS, 'lufterwaermung')).toEqual([expect.closeTo(5100, 6), 30]);
    expect(run(LUEFTUNG_CALCS, 'lufterwaermung', { t1: 30, t2: 20 })).toEqual([expect.closeTo(1700, 6), -10]);
  });
  it('Wärmerückgewinnung: −5 / 20 °C, 80 % → 15 °C Zuluft, 1360 W zurück, 340 W Nachheizung', () => {
    // t_Zu = −5 + 0,8 · 25 = 15 °C; Q = 0,34 · 200 · 20 = 1360 W; Rest = 0,34 · 200 · 5 = 340 W
    const out = run(LUEFTUNG_CALCS, 'waermerueckgewinnung');
    [15, 1360, 340].forEach((v, i) => expect(out[i]).toBeCloseTo(v, 6));
  });
  it('Mischluft: 300 m³/h mit −5 °C + 700 m³/h mit 22 °C → 13,9 °C', () => {
    // (−1500 + 15 400) / 1000 = 13,9
    expect(run(LUEFTUNG_CALCS, 'mischluft')).toEqual([expect.closeTo(13.9, 9), 1000, expect.closeTo(30, 9)]);
  });
  it('Taupunkt: 20 °C / 50 % rF ≈ 9,3 °C; bei 100 % = Lufttemperatur', () => {
    // e_s(20) = 6,112 · exp(1,33931) = 23,33 hPa; e = 11,66 hPa; ln(1,9082) = 0,6462 → t_d = 157,1 / 16,974 = 9,26 °C
    const [td, es, e] = run(LUEFTUNG_CALCS, 'taupunkt', { t: 20, rf: 50 });
    expect(es).toBeCloseTo(23.33, 1);
    expect(e).toBeCloseTo(es / 2, 9);
    expect(td).toBeCloseTo(9.26, 1);
    expect(run(LUEFTUNG_CALCS, 'taupunkt', { t: 20, rf: 100 })[0]).toBeCloseTo(20, 9);
    expect(dewPoint(satPressure(-7.5))).toBeCloseTo(-7.5, 9);
    expect(satPressure(0)).toBeCloseTo(6.112, 9);
    expect(() => dewPoint(0)).toThrow();
  });
  it('Absolute Feuchte: 20 °C / 100 % ≈ 17,3 g/m³; 50 % = die Hälfte', () => {
    // 2332,6 Pa / (461,5 · 293,15 K) = 0,01724 kg/m³
    expect(absHumidity(satPressure(20), 20)).toBeCloseTo(17.24, 1);
    const [abs, sat, rest] = run(LUEFTUNG_CALCS, 'luftfeuchte', { t: 20, rf: 50 });
    expect(sat).toBeCloseTo(17.24, 1);
    expect(abs).toBeCloseTo(sat / 2, 9);
    expect(rest).toBeCloseTo(sat / 2, 9);
  });
  it('Kondensation: 20 °C / 50 % → Taupunkt 9,3 °C; Oberfläche 12 °C trocken, 8 °C nass', () => {
    const [margin, td, phiO] = run(LUEFTUNG_CALCS, 'kondensation', { t: 20, rf: 50, to: 12 });
    expect(td).toBeCloseTo(9.26, 1);
    expect(margin).toBeCloseTo(12 - td, 9);
    // e = 11,66 hPa; e_s(12) = 6,112 · exp(0,8288) = 14,00 hPa → 83 %
    expect(phiO).toBeCloseTo(83.3, 0);
    const wet = run(LUEFTUNG_CALCS, 'kondensation', { t: 20, rf: 50, to: 8 });
    expect(wet[0]).toBeLessThan(0);
    expect(wet[2]).toBe(100);
  });
});

describe('Alle Rechner', () => {
  const all = [...ELEKTRO_GRUND_CALCS, ...SANITAER_CALCS, ...HEIZUNG_CALCS, ...LUEFTUNG_CALCS];
  it('laufen mit Standardwerten, liefern Schritte, Formeln und eindeutige IDs', () => {
    for (const def of all) {
      const r = runCalc(def, defaultValues(def));
      expect(r.ok, def.id).toBe(true);
      if (r.ok) {
        expect(r.steps.length, def.id).toBeGreaterThan(0);
        expect(r.outputs.some((o) => o.primary), def.id).toBe(true);
      }
      expect(def.formula.length, def.id).toBeGreaterThan(0);
    }
    expect(new Set(all.map((d) => d.id)).size).toBe(all.length);
    expect([ELEKTRO_GRUND_CALCS.length, SANITAER_CALCS.length, HEIZUNG_CALCS.length, LUEFTUNG_CALCS.length]).toEqual([10, 6, 8, 11]);
  });
  it('lehnen Null- und ungültige Eingaben ab statt NaN zu liefern', () => {
    for (const def of all) {
      const first = def.inputs.find((i) => i.minExclusive && i.min === 0 && !i.options);
      if (!first) continue;
      expect(runCalc(def, { ...defaultValues(def), [first.key]: 0 }).ok, def.id).toBe(false);
      expect(runCalc(def, { ...defaultValues(def), [first.key]: NaN }).ok, def.id).toBe(false);
    }
  });
});
