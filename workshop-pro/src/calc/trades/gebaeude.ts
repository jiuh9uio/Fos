/**
 * Gebäudetechnik als deklarative Rechner: Schaltungsgrundlagen, Rohrhydraulik, Heizung, Lüftung & Klima.
 * Ausschließlich Physik mit offengelegten Konstanten und Stoffwerten. Richt- und Normzahlen sind in den
 * Hinweisen als solche gekennzeichnet. Alle Ergebnisse sind Vorberechnungen – keine normgerechte
 * Fachplanung (DIN EN 12831, DIN 1988-300, DIN EN 16798 u. a.).
 */
import type { CalcDef, InputDef } from '../../core/calcdef';
import { CalcError, fmt } from '../../core/num';

const num = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'custom', unit, default: def, min: 0, minExclusive: true, ...extra });
/** Eingabe, die 0 sein darf (z. B. „nicht belegt“) */
const opt = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => num(key, label, unit, def, { minExclusive: false, ...extra });
/** Temperatur in °C, auch negativ */
const temp = (key: string, label: string, def: number): InputDef => ({ key, label, kind: 'custom', unit: '°C', default: def, min: -60, max: 150 });
const f = (v: number, d = 3) => fmt(v, d);

const G = 9.80665; // Normfallbeschleunigung in m/s²
const C_WATER = 1.163; // Wh/(kg·K) = 4,19 kJ/(kg·K)
const C_AIR = 0.34; // Wh/(m³·K) – Luft bei ca. 20 °C (ρ · cp ≈ 1,2 kg/m³ · 1,005 kJ/(kg·K))
const RHO_AIR = 1.2; // kg/m³ bei ca. 20 °C

/** Stoffwerte von Wasser (Tabellenwerte): Dichte in kg/m³, kinematische Viskosität in mm²/s */
export const WATER: Record<number, { rho: number; nu: number }> = {
  10: { rho: 999.7, nu: 1.307 },
  20: { rho: 998.2, nu: 1.004 },
  60: { rho: 983.2, nu: 0.474 },
};
const WATER_OPTIONS = [
  { value: 10, label: '10 °C (Kaltwasser) – 999,7 kg/m³ · 1,307 mm²/s' },
  { value: 20, label: '20 °C – 998,2 kg/m³ · 1,004 mm²/s' },
  { value: 60, label: '60 °C (Warmwasser / Heizung) – 983,2 kg/m³ · 0,474 mm²/s' },
];
const waterInput: InputDef = { key: 'temp', label: 'Wassertemperatur', kind: 'custom', unit: '°C', default: 20, min: 0, options: WATER_OPTIONS };
const water = (t: number) => {
  const w = WATER[t];
  if (!w) throw new CalcError('Für diese Wassertemperatur sind keine Stoffwerte hinterlegt.');
  return w;
};

/** Rohrreibungszahl: laminar 64/Re (Re < 2300), sonst Näherung nach Swamee-Jain. d und k in gleicher Einheit. */
export function frictionFactor(re: number, k: number, d: number): number {
  if (!(re > 0)) throw new CalcError('Reynolds-Zahl muss größer als 0 sein.');
  if (re < 2300) return 64 / re;
  return 0.25 / Math.log10(k / (3.7 * d) + 5.74 / re ** 0.9) ** 2;
}

/** Sättigungsdampfdruck über Wasser nach Magnus in hPa */
export const satPressure = (t: number) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));
/** Taupunkt in °C aus Dampfdruck in hPa (Umkehrung der Magnus-Formel) */
export function dewPoint(e: number): number {
  if (!(e > 0)) throw new CalcError('Der Dampfdruck muss größer als 0 sein.');
  const x = Math.log(e / 6.112);
  return (243.12 * x) / (17.62 - x);
}
/** absolute Feuchte in g/m³ aus Dampfdruck (hPa) und Temperatur (°C); R_w = 461,5 J/(kg·K) */
export const absHumidity = (e: number, t: number) => ((e * 100) / (461.5 * (t + 273.15))) * 1000;

const rf: InputDef = { key: 'rf', label: 'Relative Luftfeuchte', kind: 'percent', default: 50, min: 0, minExclusive: true, max: 100 };

/* ------------------------------------------------------------------ */
/* Elektrotechnik – Schaltungen                                         */
/* ------------------------------------------------------------------ */

export const ELEKTRO_GRUND_CALCS: CalcDef[] = [
  {
    id: 'reihenschaltung', title: 'Reihenschaltung', group: 'Schaltungen',
    description: 'Bis zu vier Widerstände in Reihe. 0 = nicht belegt.',
    formula: ['R_ges = R1 + R2 + R3 + R4', 'I = U / R_ges', 'U_n = I · R_n'],
    inputs: [num('u', 'Gesamtspannung', 'V', 230), num('r1', 'R1', 'Ω', 100), opt('r2', 'R2', 'Ω', 220), opt('r3', 'R3', 'Ω', 0), opt('r4', 'R4', 'Ω', 0)],
    compute: ({ u, r1, r2, r3, r4 }) => {
      const rs = [r1, r2, r3, r4];
      const rg = rs.reduce((a, b) => a + b, 0);
      const i = u / rg;
      return {
        outputs: [
          { label: 'Gesamtwiderstand', value: rg, kind: 'custom', unit: 'Ω', decimals: 2, primary: true },
          { label: 'Strom', value: i, kind: 'custom', unit: 'A', decimals: 3, primary: true },
          ...rs.map((r, n) => ({ label: `Teilspannung U${n + 1}`, value: i * r, kind: 'custom' as const, unit: 'V', decimals: 2 })),
        ],
        steps: [`R_ges = ${rs.filter((r) => r > 0).map((r) => f(r)).join(' + ')} = ${f(rg)} Ω`, `I = ${f(u)} / ${f(rg)} = ${f(i, 4)} A`, ...rs.flatMap((r, n) => (r > 0 ? [`U${n + 1} = ${f(i, 4)} · ${f(r)} = ${f(i * r, 2)} V`] : []))],
        notes: ['Die Teilspannungen verhalten sich wie die Widerstände; ihre Summe ergibt die Gesamtspannung.'],
      };
    },
  },
  {
    id: 'parallelschaltung', title: 'Parallelschaltung', group: 'Schaltungen',
    description: 'Bis zu vier Widerstände parallel. 0 = nicht belegt.',
    formula: ['1 / R_ges = 1 / R1 + 1 / R2 + 1 / R3 + 1 / R4', 'I_n = U / R_n', 'I_ges = U / R_ges'],
    inputs: [num('u', 'Spannung', 'V', 230), num('r1', 'R1', 'Ω', 100), opt('r2', 'R2', 'Ω', 100), opt('r3', 'R3', 'Ω', 0), opt('r4', 'R4', 'Ω', 0)],
    compute: ({ u, r1, r2, r3, r4 }) => {
      const rs = [r1, r2, r3, r4];
      const g = rs.reduce((a, r) => a + (r > 0 ? 1 / r : 0), 0);
      const rg = 1 / g;
      return {
        outputs: [
          { label: 'Gesamtwiderstand', value: rg, kind: 'custom', unit: 'Ω', decimals: 3, primary: true },
          { label: 'Gesamtstrom', value: u / rg, kind: 'custom', unit: 'A', decimals: 3, primary: true },
          ...rs.map((r, n) => ({ label: `Teilstrom I${n + 1}`, value: r > 0 ? u / r : 0, kind: 'custom' as const, unit: 'A', decimals: 3 })),
        ],
        steps: [`1 / R_ges = ${rs.filter((r) => r > 0).map((r) => `1/${f(r)}`).join(' + ')} = ${f(g, 6)} S → R_ges = ${f(rg)} Ω`, `I_ges = ${f(u)} / ${f(rg)} = ${f(u / rg, 4)} A`],
        notes: ['Der Gesamtwiderstand ist immer kleiner als der kleinste Einzelwiderstand.'],
      };
    },
  },
  {
    id: 'spannungsteiler', title: 'Spannungsteiler (unbelastet / belastet)', group: 'Schaltungen',
    description: 'Ausgangsspannung an R2. Lastwiderstand 0 = unbelastet.',
    formula: ['unbelastet: U2 = U · R2 / (R1 + R2)', 'belastet: R2L = R2 · RL / (R2 + RL),  U2 = U · R2L / (R1 + R2L)'],
    inputs: [num('u', 'Eingangsspannung', 'V', 12), num('r1', 'R1', 'Ω', 1000), num('r2', 'R2', 'Ω', 1000), opt('rl', 'Lastwiderstand RL', 'Ω', 0)],
    compute: ({ u, r1, r2, rl }) => {
      const u0 = (u * r2) / (r1 + r2);
      const r2l = rl > 0 ? (r2 * rl) / (r2 + rl) : r2;
      const ul = (u * r2l) / (r1 + r2l);
      return {
        outputs: [
          { label: 'Ausgangsspannung unbelastet', value: u0, kind: 'custom', unit: 'V', decimals: 3, primary: true },
          { label: 'Ausgangsspannung belastet', value: ul, kind: 'custom', unit: 'V', decimals: 3, primary: true },
          { label: 'Laststrom', value: rl > 0 ? (ul / rl) * 1000 : 0, kind: 'custom', unit: 'mA', decimals: 3 },
          { label: 'Gesamtstrom', value: (u / (r1 + r2l)) * 1000, kind: 'custom', unit: 'mA', decimals: 3 },
        ],
        steps: [`U2 = ${f(u)} · ${f(r2)} / (${f(r1)} + ${f(r2)}) = ${f(u0)} V`, ...(rl > 0 ? [`R2L = ${f(r2)} · ${f(rl)} / (${f(r2)} + ${f(rl)}) = ${f(r2l)} Ω`, `U2 belastet = ${f(u)} · ${f(r2l)} / (${f(r1)} + ${f(r2l)}) = ${f(ul)} V`] : ['Kein Lastwiderstand: belastete = unbelastete Spannung'])],
        notes: ['Faustregel: Der Querstrom durch den Teiler sollte ein Vielfaches (z. B. das Zehnfache) des Laststroms betragen, damit die Spannung unter Last kaum einbricht.'],
      };
    },
  },
  {
    id: 'stromteiler', title: 'Stromteiler', group: 'Schaltungen',
    formula: ['I1 = I · R2 / (R1 + R2)', 'I2 = I · R1 / (R1 + R2)'],
    inputs: [num('i', 'Gesamtstrom', 'A', 3), num('r1', 'R1', 'Ω', 10), num('r2', 'R2', 'Ω', 20)],
    compute: ({ i, r1, r2 }) => ({
      outputs: [
        { label: 'Strom durch R1', value: (i * r2) / (r1 + r2), kind: 'custom', unit: 'A', decimals: 3, primary: true },
        { label: 'Strom durch R2', value: (i * r1) / (r1 + r2), kind: 'custom', unit: 'A', decimals: 3, primary: true },
        { label: 'Spannung an der Parallelschaltung', value: (i * r1 * r2) / (r1 + r2), kind: 'custom', unit: 'V', decimals: 3 },
      ],
      steps: [`I1 = ${f(i)} · ${f(r2)} / (${f(r1)} + ${f(r2)}) = ${f((i * r2) / (r1 + r2))} A`, `I2 = ${f(i)} · ${f(r1)} / (${f(r1)} + ${f(r2)}) = ${f((i * r1) / (r1 + r2))} A`],
      notes: ['Der größere Strom fließt durch den kleineren Widerstand.'],
    }),
  },
  {
    id: 'wirkungsgrad', title: 'Wirkungsgrad und Verlustleistung', group: 'Schaltungen',
    formula: ['η = P_ab / P_zu', 'P_V = P_zu − P_ab'],
    inputs: [num('pzu', 'Zugeführte Leistung', 'W', 1500), num('pab', 'Abgegebene Leistung', 'W', 1200)],
    compute: ({ pzu, pab }) => {
      if (pab > pzu) throw new CalcError('Die abgegebene Leistung kann nicht größer als die zugeführte sein.');
      return {
        outputs: [{ label: 'Wirkungsgrad', value: (pab / pzu) * 100, kind: 'percent', decimals: 1, primary: true }, { label: 'Verlustleistung', value: pzu - pab, kind: 'custom', unit: 'W', decimals: 1 }],
        steps: [`η = ${f(pab)} / ${f(pzu)} = ${f(pab / pzu, 4)} = ${f((pab / pzu) * 100, 1)} %`, `P_V = ${f(pzu)} − ${f(pab)} = ${f(pzu - pab, 1)} W`],
        notes: ['Gesamtwirkungsgrad mehrerer Stufen = Produkt der Einzelwirkungsgrade.'],
      };
    },
  },
  {
    id: 'stern-dreieck', title: 'Stern- und Dreieckschaltung (symmetrisch)', group: 'Schaltungen',
    description: 'Drei gleiche ohmsche Stränge am Drehstromnetz.',
    formula: ['Stern: U_Str = U / √3, I_L = I_Str = U_Str / R, P = U² / R', 'Dreieck: U_Str = U, I_Str = U / R, I_L = √3 · I_Str, P = 3 · U² / R'],
    inputs: [num('r', 'Strangwiderstand', 'Ω', 40), num('u', 'Außenleiterspannung', 'V', 400)],
    compute: ({ r, u }) => {
      const s3 = Math.sqrt(3);
      const iy = u / s3 / r;
      const istrD = u / r;
      const py = (u * u) / r;
      const pd = (3 * u * u) / r;
      return {
        outputs: [
          { label: 'Leistung Stern', value: py / 1000, kind: 'custom', unit: 'kW', decimals: 3, primary: true },
          { label: 'Leistung Dreieck', value: pd / 1000, kind: 'custom', unit: 'kW', decimals: 3, primary: true },
          { label: 'Verhältnis P_Dreieck / P_Stern', value: pd / py, kind: 'number', decimals: 2 },
          { label: 'Leiterstrom Stern', value: iy, kind: 'custom', unit: 'A', decimals: 2 },
          { label: 'Strangstrom Dreieck', value: istrD, kind: 'custom', unit: 'A', decimals: 2 },
          { label: 'Leiterstrom Dreieck', value: s3 * istrD, kind: 'custom', unit: 'A', decimals: 2 },
        ],
        steps: [`Stern: U_Str = ${f(u)} / 1,732 = ${f(u / s3, 1)} V; I = ${f(u / s3, 1)} / ${f(r)} = ${f(iy, 2)} A; P = ${f(u)}² / ${f(r)} = ${f(py, 0)} W`, `Dreieck: I_Str = ${f(u)} / ${f(r)} = ${f(istrD, 2)} A; I_L = 1,732 · ${f(istrD, 2)} = ${f(s3 * istrD, 2)} A; P = 3 · ${f(u)}² / ${f(r)} = ${f(pd, 0)} W`],
        notes: ['Derselbe Verbraucher nimmt in Dreieckschaltung die dreifache Leistung und den dreifachen Leiterstrom auf wie in Sternschaltung.'],
      };
    },
  },
  {
    id: 'neutralleiterstrom', title: 'Neutralleiterstrom bei unsymmetrischer Last', group: 'Schaltungen',
    description: 'Ohmsche Lasten an L1, L2, L3 (Ströme gleichphasig zu ihrer Strangspannung, 120° versetzt).',
    formula: ['I_N = √(I1² + I2² + I3² − I1·I2 − I2·I3 − I1·I3)'],
    inputs: [opt('i1', 'Strom L1', 'A', 16), opt('i2', 'Strom L2', 'A', 10), opt('i3', 'Strom L3', 'A', 4)],
    compute: ({ i1, i2, i3 }) => {
      const iN = Math.sqrt(Math.max(0, i1 * i1 + i2 * i2 + i3 * i3 - i1 * i2 - i2 * i3 - i1 * i3));
      return {
        outputs: [{ label: 'Neutralleiterstrom', value: iN, kind: 'custom', unit: 'A', decimals: 2, primary: true }],
        steps: [`I_N = √(${f(i1)}² + ${f(i2)}² + ${f(i3)}² − ${f(i1)}·${f(i2)} − ${f(i2)}·${f(i3)} − ${f(i1)}·${f(i3)}) = ${f(iN, 3)} A`],
        notes: ['Gilt nur für rein ohmsche Lasten gleicher Phasenlage. Bei unterschiedlichen Leistungsfaktoren und bei Oberschwingungen (Schaltnetzteile, LED-Treiber) kann der Neutralleiterstrom deutlich höher sein – bis über den Außenleiterstrom.'],
      };
    },
  },
  {
    id: 'transformator', title: 'Transformator (ideal, einphasig)', group: 'Schaltungen',
    formula: ['ü = N1 / N2 = U1 / U2 = I2 / I1', 'I1 = S / U1,  I2 = S / U2'],
    inputs: [num('u1', 'Primärspannung', 'V', 230), num('n1', 'Windungszahl primär N1', '', 1000), num('n2', 'Windungszahl sekundär N2', '', 104), num('s', 'Scheinleistung', 'VA', 100)],
    compute: ({ u1, n1, n2, s }) => {
      const ue = n1 / n2;
      const u2 = u1 / ue;
      return {
        outputs: [
          { label: 'Sekundärspannung (Leerlauf)', value: u2, kind: 'custom', unit: 'V', decimals: 2, primary: true },
          { label: 'Übersetzungsverhältnis ü', value: ue, kind: 'number', decimals: 3 },
          { label: 'Primärstrom', value: s / u1, kind: 'custom', unit: 'A', decimals: 3 },
          { label: 'Sekundärstrom', value: s / u2, kind: 'custom', unit: 'A', decimals: 3 },
        ],
        steps: [`ü = ${f(n1, 0)} / ${f(n2, 0)} = ${f(ue)}`, `U2 = ${f(u1)} / ${f(ue)} = ${f(u2, 2)} V`, `I1 = ${f(s)} / ${f(u1)} = ${f(s / u1)} A; I2 = ${f(s)} / ${f(u2, 2)} = ${f(s / u2)} A`],
        notes: ['Idealer Transformator ohne Verluste und Streuung. Reale Transformatoren haben unter Last eine niedrigere Sekundärspannung (Kurzschlussspannung, Wirkungsgrad laut Typenschild).'],
      };
    },
  },
  {
    id: 'blindwiderstand', title: 'Blindwiderstände und Periodendauer', group: 'Schaltungen',
    formula: ['X_L = 2 · π · f · L', 'X_C = 1 / (2 · π · f · C)', 'T = 1 / f'],
    inputs: [num('fr', 'Frequenz', 'Hz', 50), num('l', 'Induktivität', 'mH', 100), num('c', 'Kapazität', 'µF', 10)],
    compute: ({ fr, l, c }) => {
      const w = 2 * Math.PI * fr;
      const xl = w * (l / 1000);
      const xc = 1 / (w * (c / 1e6));
      return {
        outputs: [
          { label: 'Induktiver Blindwiderstand X_L', value: xl, kind: 'custom', unit: 'Ω', decimals: 2, primary: true },
          { label: 'Kapazitiver Blindwiderstand X_C', value: xc, kind: 'custom', unit: 'Ω', decimals: 2, primary: true },
          { label: 'Periodendauer', value: 1000 / fr, kind: 'custom', unit: 'ms', decimals: 3 },
          { label: 'Resonanzfrequenz von L und C', value: 1 / (2 * Math.PI * Math.sqrt((l / 1000) * (c / 1e6))), kind: 'custom', unit: 'Hz', decimals: 1 },
        ],
        steps: [`X_L = 2 · π · ${f(fr)} · ${f(l / 1000, 4)} H = ${f(xl, 2)} Ω`, `X_C = 1 / (2 · π · ${f(fr)} · ${f(c)} · 10⁻⁶ F) = ${f(xc, 2)} Ω`, `T = 1 / ${f(fr)} = ${f(1000 / fr, 3)} ms`],
      };
    },
  },
  {
    id: 'elektrische-arbeit', title: 'Elektrische Arbeit', group: 'Schaltungen',
    formula: ['W = U · I · t', '1 kWh = 3,6 MJ'],
    inputs: [num('u', 'Spannung', 'V', 230), num('i', 'Strom', 'A', 8.7), num('t', 'Zeit', 'h', 2)],
    compute: ({ u, i, t }) => {
      const wh = u * i * t;
      return {
        outputs: [{ label: 'Arbeit', value: wh / 1000, kind: 'custom', unit: 'kWh', decimals: 3, primary: true }, { label: 'Leistung', value: u * i, kind: 'custom', unit: 'W', decimals: 1 }, { label: 'Arbeit', value: (wh * 3.6) / 1000, kind: 'custom', unit: 'MJ', decimals: 3 }],
        steps: [`W = ${f(u)} V · ${f(i)} A · ${f(t)} h = ${f(wh, 1)} Wh = ${f(wh / 1000)} kWh`],
        notes: ['Gilt für Gleichstrom und rein ohmsche Wechselstromlast (cos φ = 1). Stromkosten: Haustechnik → Elektro-Rechner.'],
      };
    },
  },
];

/* ------------------------------------------------------------------ */
/* Sanitär – Rohrhydraulik                                              */
/* ------------------------------------------------------------------ */

export const SANITAER_CALCS: CalcDef[] = [
  {
    id: 'rohr-druckverlust', title: 'Druckverlust im geraden Rohr (Darcy-Weisbach)', group: 'Rohrhydraulik',
    formula: ['v = Q / A,  Re = v · d / ν', 'λ = 64 / Re  (laminar, Re < 2300)', 'λ = 0,25 / [log10(k / (3,7 · d) + 5,74 / Re^0,9)]²  (turbulent, Swamee-Jain)', 'Δp = λ · L / d · ρ / 2 · v²'],
    inputs: [num('q', 'Volumenstrom', 'l/min', 12), num('di', 'Innendurchmesser', 'mm', 16), num('l', 'Rohrlänge', 'm', 10), opt('k', 'Rohrrauheit k', 'mm', 0.0015, { help: 'Herstellerwert, z. B. Kupfer/Kunststoff sehr glatt' }), waterInput],
    compute: ({ q, di, l, k, temp: t }) => {
      const w = water(t);
      const d = di / 1000;
      const v = q / 60000 / ((Math.PI * d * d) / 4);
      const re = (v * d) / (w.nu * 1e-6);
      const lam = frictionFactor(re, k, di);
      const dp = ((lam * l) / d) * (w.rho / 2) * v * v;
      return {
        outputs: [
          { label: 'Druckverlust', value: dp / 100, kind: 'custom', unit: 'mbar', decimals: 1, primary: true },
          { label: 'Druckverlust je Meter', value: dp / 100 / l, kind: 'custom', unit: 'mbar/m', decimals: 2, primary: true },
          { label: 'Druckverlust', value: dp, kind: 'custom', unit: 'Pa', decimals: 0 },
          { label: 'Fließgeschwindigkeit', value: v, kind: 'custom', unit: 'm/s', decimals: 2 },
          { label: 'Reynolds-Zahl', value: re, kind: 'number', decimals: 0 },
          { label: 'Rohrreibungszahl λ', value: lam, kind: 'number', decimals: 4 },
        ],
        steps: [`v = ${f(q)} l/min / A = ${f(v, 3)} m/s`, `Re = ${f(v, 3)} · ${f(d, 4)} / ${f(w.nu, 3)}·10⁻⁶ = ${f(re, 0)} → ${re < 2300 ? 'laminar' : 'turbulent'}`, `λ = ${f(lam, 5)}`, `Δp = ${f(lam, 5)} · ${f(l)} / ${f(d, 4)} · ${f(w.rho, 1)} / 2 · ${f(v, 3)}² = ${f(dp, 0)} Pa`],
        notes: [
          'Nur gerades Rohr, ohne Einzelwiderstände (Bögen, Armaturen, Fittings) – diese mit dem Rechner „Einzelwiderstände“ ergänzen. Keine Auslegung nach DIN 1988-300 / DIN EN 806-3.',
          'Rauheit k: Herstellerwert, z. B. Kupfer/Kunststoff sehr glatt (Größenordnung 0,0015 mm), Stahlrohr deutlich rauer. Stoffwerte von Wasser sind Tabellenwerte.',
          ...(re >= 2300 && re < 4000 ? ['Re liegt im Übergangsbereich (2300–4000): Die Strömung ist instabil, das Ergebnis unsicher.'] : []),
        ],
      };
    },
  },
  {
    id: 'einzelwiderstaende', title: 'Druckverlust durch Einzelwiderstände', group: 'Rohrhydraulik',
    formula: ['Δp = Σζ · ρ / 2 · v²'],
    inputs: [num('z', 'Summe der Widerstandsbeiwerte Σζ', '', 5), num('v', 'Fließgeschwindigkeit', 'm/s', 1), waterInput],
    compute: ({ z, v, temp: t }) => {
      const w = water(t);
      const dp = z * (w.rho / 2) * v * v;
      return {
        outputs: [{ label: 'Druckverlust', value: dp / 100, kind: 'custom', unit: 'mbar', decimals: 1, primary: true }, { label: 'Druckverlust', value: dp, kind: 'custom', unit: 'Pa', decimals: 0 }],
        steps: [`Δp = ${f(z)} · ${f(w.rho, 1)} / 2 · ${f(v)}² = ${f(dp, 0)} Pa = ${f(dp / 100, 1)} mbar`],
        notes: ['ζ-Werte von Bögen, Abzweigen, Ventilen und Fittings den Herstellerunterlagen entnehmen – sie unterscheiden sich je System stark und sind hier bewusst nicht hinterlegt.'],
      };
    },
  },
  {
    id: 'pumpe', title: 'Förderhöhe, Druck und Pumpenleistung', group: 'Rohrhydraulik',
    formula: ['p = ρ · g · H', 'P_hyd = ρ · g · Q · H', 'P_Antrieb = P_hyd / η'],
    inputs: [num('q', 'Förderstrom', 'm³/h', 3.6), num('h', 'Förderhöhe', 'm', 10), { key: 'eta', label: 'Wirkungsgrad der Pumpe', kind: 'percent', default: 50, min: 1, max: 100 }, num('rho', 'Dichte des Mediums', 'kg/m³', 1000)],
    compute: ({ q, h, eta, rho }) => {
      const p = rho * G * h;
      const ph = p * (q / 3600);
      return {
        outputs: [
          { label: 'Hydraulische Leistung', value: ph, kind: 'custom', unit: 'W', decimals: 1, primary: true },
          { label: 'Antriebsleistung', value: ph / (eta / 100), kind: 'custom', unit: 'W', decimals: 1, primary: true },
          { label: 'Druck', value: p / 1e5, kind: 'custom', unit: 'bar', decimals: 3 },
        ],
        steps: [`p = ${f(rho, 0)} · 9,80665 · ${f(h)} = ${f(p, 0)} Pa = ${f(p / 1e5)} bar`, `P_hyd = ${f(p, 0)} Pa · ${f(q / 3600, 5)} m³/s = ${f(ph, 1)} W`, `P_Antrieb = ${f(ph, 1)} / ${f(eta / 100, 2)} = ${f(ph / (eta / 100), 1)} W`],
        notes: ['Der Betriebspunkt ergibt sich aus dem Schnitt von Pumpen- und Anlagenkennlinie; Wirkungsgrad laut Pumpendatenblatt. g = 9,80665 m/s².'],
      };
    },
  },
  {
    id: 'fuellzeit', title: 'Füllzeit eines Behälters', group: 'Rohrhydraulik',
    formula: ['t = V / Q'],
    inputs: [num('v', 'Behältervolumen', 'l', 300), num('q', 'Volumenstrom', 'l/min', 12)],
    compute: ({ v, q }) => ({
      outputs: [{ label: 'Füllzeit', value: v / q, kind: 'custom', unit: 'min', decimals: 1, primary: true }, { label: 'Füllzeit', value: (v / q) * 60, kind: 'custom', unit: 's', decimals: 0 }, { label: 'Füllzeit', value: v / q / 60, kind: 'custom', unit: 'h', decimals: 2 }],
      steps: [`t = ${f(v)} l / ${f(q)} l/min = ${f(v / q, 2)} min`],
      notes: ['Volumenstrom vor Ort messen: Eimer mit bekanntem Volumen füllen und die Zeit stoppen.'],
    }),
  },
  {
    id: 'rohrbogen', title: 'Rohrbogenlänge und Etage (Versprung)', group: 'Rohrhydraulik',
    formula: ['Bogenlänge = π · R · α / 180', 'Schräglänge = Versatz / sin β', 'Längsmaß = Versatz / tan β'],
    inputs: [num('r', 'Biegeradius (Rohrmitte)', 'mm', 60), { key: 'alpha', label: 'Biegewinkel α', kind: 'angle', default: 90, min: 0, minExclusive: true, max: 180 }, num('a', 'Versatz der Etage (Mitte–Mitte)', 'mm', 200), { key: 'beta', label: 'Winkel der Etage β', kind: 'angle', default: 45, min: 0, minExclusive: true, max: 90 }],
    compute: ({ r, alpha, a, beta }) => {
      const arc = (Math.PI * r * alpha) / 180;
      const b = (beta * Math.PI) / 180;
      const diag = a / Math.sin(b);
      const run = beta >= 90 ? 0 : a / Math.tan(b);
      return {
        outputs: [
          { label: 'Bogenlänge (gestreckte Länge)', value: arc, kind: 'custom', unit: 'mm', decimals: 1, primary: true },
          { label: 'Schräglänge der Etage', value: diag, kind: 'custom', unit: 'mm', decimals: 1, primary: true },
          { label: 'Längsmaß der Etage', value: run, kind: 'custom', unit: 'mm', decimals: 1 },
        ],
        steps: [`Bogenlänge = π · ${f(r)} · ${f(alpha)} / 180 = ${f(arc, 1)} mm`, `Schräglänge = ${f(a)} / sin(${f(beta)}°) = ${f(diag, 1)} mm`, `Längsmaß = ${f(a)} / tan(${f(beta)}°) = ${f(run, 1)} mm`],
        notes: ['Die Schräglänge ist das Mittenmaß zwischen den Bogenmittelpunkten. Für den Rohrzuschnitt die Einbaumaße der Fittings (z-Maße) bzw. Einstecktiefen laut Hersteller abziehen bzw. zugeben.'],
      };
    },
  },
  {
    id: 'rohrquerschnitt', title: 'Rohrquerschnitt und erforderlicher Innendurchmesser', group: 'Rohrhydraulik',
    formula: ['A = Q / v', 'd = √(4 · A / π)'],
    inputs: [num('q', 'Volumenstrom', 'l/min', 12), num('v', 'Gewünschte Fließgeschwindigkeit', 'm/s', 1)],
    compute: ({ q, v }) => {
      const a = q / 60000 / v; // m²
      const d = Math.sqrt((4 * a) / Math.PI) * 1000;
      return {
        outputs: [{ label: 'Erforderlicher Innendurchmesser', value: d, kind: 'custom', unit: 'mm', decimals: 1, primary: true }, { label: 'Querschnittsfläche', value: a * 1e6, kind: 'custom', unit: 'mm²', decimals: 1 }],
        steps: [`A = (${f(q)} / 60 000) m³/s / ${f(v)} m/s = ${f(a * 1e6, 1)} mm²`, `d = √(4 · ${f(a * 1e6, 1)} / π) = ${f(d, 2)} mm`],
        notes: ['Nächstgrößere lieferbare Nennweite wählen. Zulässige Fließgeschwindigkeiten und die Rohrdimensionierung von Trinkwasseranlagen regeln DIN 1988-300 / DIN EN 806-3 – hier wird nur gerechnet, nicht ausgelegt.'],
      };
    },
  },
];

/* ------------------------------------------------------------------ */
/* Heizung                                                              */
/* ------------------------------------------------------------------ */

export const HEIZUNG_CALCS: CalcDef[] = [
  {
    id: 'heizlast', title: 'Heizlast eines Raums (überschlägig)', group: 'Heizung',
    description: 'Transmission über bis zu drei Bauteile plus Lüftungswärmeverlust. Fläche 0 = Bauteil nicht vorhanden.',
    formula: ['Φ_T = Σ U · A · (ti − ta)', 'Φ_V = 0,34 · n · V · (ti − ta)', 'Φ = Φ_T + Φ_V'],
    inputs: [
      opt('u1', 'U-Wert Bauteil 1 (z. B. Außenwand)', 'W/(m²·K)', 0.28), opt('a1', 'Fläche Bauteil 1', 'm²', 12),
      opt('u2', 'U-Wert Bauteil 2 (z. B. Fenster)', 'W/(m²·K)', 1.3), opt('a2', 'Fläche Bauteil 2', 'm²', 3),
      opt('u3', 'U-Wert Bauteil 3 (z. B. Decke/Dach)', 'W/(m²·K)', 0.2), opt('a3', 'Fläche Bauteil 3', 'm²', 0),
      num('v', 'Raumvolumen', 'm³', 50), opt('n', 'Luftwechsel', '1/h', 0.5), temp('ti', 'Raumtemperatur', 20), temp('ta', 'Außentemperatur (Auslegung)', -12),
    ],
    compute: ({ u1, a1, u2, a2, u3, a3, v, n, ti, ta }) => {
      const dt = ti - ta;
      if (dt <= 0) throw new CalcError('Die Raumtemperatur muss über der Außentemperatur liegen.');
      const pt = (u1 * a1 + u2 * a2 + u3 * a3) * dt;
      const pv = C_AIR * n * v * dt;
      return {
        outputs: [
          { label: 'Heizlast gesamt', value: pt + pv, kind: 'custom', unit: 'W', decimals: 0, primary: true },
          { label: 'Transmissionswärmeverlust', value: pt, kind: 'custom', unit: 'W', decimals: 0 },
          { label: 'Lüftungswärmeverlust', value: pv, kind: 'custom', unit: 'W', decimals: 0 },
        ],
        steps: [`ΔT = ${f(ti)} − (${f(ta)}) = ${f(dt)} K`, `Φ_T = (${f(u1)}·${f(a1)} + ${f(u2)}·${f(a2)} + ${f(u3)}·${f(a3)}) · ${f(dt)} = ${f(pt, 0)} W`, `Φ_V = 0,34 · ${f(n)} · ${f(v)} · ${f(dt)} = ${f(pv, 0)} W`],
        notes: [
          'Vorabschätzung – keine Heizlastberechnung nach DIN EN 12831. Wärmebrücken, Aufheizzuschläge, angrenzende unbeheizte Räume und Erdreich sind nicht berücksichtigt.',
          '0,34 Wh/(m³·K) ist die volumenbezogene Wärmekapazität von Luft bei ca. 20 °C. Die Auslegungs-Außentemperatur ist standortabhängig.',
        ],
      };
    },
  },
  {
    id: 'u-wert', title: 'U-Wert eines mehrschichtigen Bauteils', group: 'Heizung',
    description: 'Bis zu drei Schichten. Dicke 0 = Schicht nicht vorhanden.',
    formula: ['R = R_si + Σ d / λ + R_se', 'U = 1 / R'],
    inputs: [
      num('d1', 'Dicke Schicht 1', 'mm', 240), num('l1', 'Wärmeleitfähigkeit λ1', 'W/(m·K)', 0.8),
      opt('d2', 'Dicke Schicht 2', 'mm', 160), num('l2', 'Wärmeleitfähigkeit λ2', 'W/(m·K)', 0.035),
      opt('d3', 'Dicke Schicht 3', 'mm', 0), num('l3', 'Wärmeleitfähigkeit λ3', 'W/(m·K)', 0.7),
    ],
    compute: ({ d1, l1, d2, l2, d3, l3 }) => {
      const rs = [d1 / 1000 / l1, d2 / 1000 / l2, d3 / 1000 / l3];
      const r = 0.13 + rs[0] + rs[1] + rs[2] + 0.04;
      return {
        outputs: [{ label: 'U-Wert', value: 1 / r, kind: 'custom', unit: 'W/(m²·K)', decimals: 3, primary: true }, { label: 'Wärmedurchgangswiderstand R', value: r, kind: 'custom', unit: 'm²·K/W', decimals: 3 }],
        steps: [`R = 0,13 + ${rs.map((x) => f(x, 4)).join(' + ')} + 0,04 = ${f(r, 4)} m²·K/W`, `U = 1 / ${f(r, 4)} = ${f(1 / r, 4)} W/(m²·K)`],
        notes: [
          'Übergangswiderstände R_si = 0,13 und R_se = 0,04 m²·K/W sind die üblichen Werte für eine Außenwand (horizontaler Wärmestrom) nach DIN EN ISO 6946 – hier nicht am Normtext geprüft. Für Dach, Decke und Boden gelten andere Werte.',
          'λ ist der Bemessungswert laut Hersteller. Inhomogene Schichten (Sparren, Ständer), Luftschichten und Wärmebrücken sind nicht berücksichtigt.',
        ],
      };
    },
  },
  {
    id: 'heizkoerper', title: 'Heizkörperleistung bei anderen Systemtemperaturen', group: 'Heizung',
    formula: ['ΔT = (t_V + t_R) / 2 − t_i  (arithmetische Übertemperatur)', 'Φ = Φ_n · (ΔT / ΔT_n)^n   mit ΔT_n = 50 K (75/65/20)'],
    inputs: [num('pn', 'Normleistung bei 75/65/20', 'W', 1000), temp('tv', 'Vorlauftemperatur', 55), temp('tr', 'Rücklauftemperatur', 45), temp('ti', 'Raumtemperatur', 20), num('n', 'Heizkörperexponent n', '', 1.3)],
    compute: ({ pn, tv, tr, ti, n }) => {
      if (tr > tv) throw new CalcError('Die Rücklauftemperatur darf nicht über der Vorlauftemperatur liegen.');
      const dt = (tv + tr) / 2 - ti;
      if (dt <= 0) throw new CalcError('Die mittlere Heizwassertemperatur muss über der Raumtemperatur liegen.');
      const p = pn * (dt / 50) ** n;
      return {
        outputs: [{ label: 'Leistung', value: p, kind: 'custom', unit: 'W', decimals: 0, primary: true }, { label: 'Anteil der Normleistung', value: (p / pn) * 100, kind: 'percent', decimals: 1 }, { label: 'Übertemperatur', value: dt, kind: 'custom', unit: 'K', decimals: 1 }],
        steps: [`ΔT = (${f(tv)} + ${f(tr)}) / 2 − ${f(ti)} = ${f(dt, 1)} K`, `Φ = ${f(pn)} · (${f(dt, 1)} / 50)^${f(n, 2)} = ${f(p, 0)} W`],
        notes: [
          'Der Exponent n ist ein Herstellerwert (Plattenheizkörper typisch um 1,3 – Richtwert, Datenblatt verwenden). Normbedingung 75/65/20 nach DIN EN 442.',
          'Vereinfachung mit arithmetischer Übertemperatur; bei großer Spreizung ist die logarithmische Übertemperatur genauer.',
        ],
      };
    },
  },
  {
    id: 'waermemenge', title: 'Wärmemenge und Aufheizzeit (Wasser)', group: 'Heizung',
    formula: ['Q = m · c · ΔT   mit c = 1,163 Wh/(kg·K)', 't = Q / P'],
    inputs: [num('m', 'Wassermenge', 'kg (≈ l)', 100), num('dt', 'Temperaturerhöhung', 'K', 40), num('p', 'Heizleistung', 'kW', 2)],
    compute: ({ m, dt, p }) => {
      const q = (m * C_WATER * dt) / 1000;
      return {
        outputs: [{ label: 'Wärmemenge', value: q, kind: 'custom', unit: 'kWh', decimals: 3, primary: true }, { label: 'Aufheizzeit', value: (q / p) * 60, kind: 'custom', unit: 'min', decimals: 0, primary: true }, { label: 'Wärmemenge', value: q * 3.6, kind: 'custom', unit: 'MJ', decimals: 2 }],
        steps: [`Q = ${f(m)} · 1,163 · ${f(dt)} = ${f(q * 1000, 0)} Wh = ${f(q)} kWh`, `t = ${f(q)} kWh / ${f(p)} kW = ${f(q / p, 3)} h = ${f((q / p) * 60, 0)} min`],
        notes: ['Ohne Wärmeverluste des Behälters und der Leitungen – die reale Aufheizzeit ist länger.'],
      };
    },
  },
  {
    id: 'pufferspeicher', title: 'Energieinhalt eines Pufferspeichers', group: 'Heizung',
    formula: ['Q = V · 1,163 · (t_max − t_min) / 1000'],
    inputs: [num('v', 'Speichervolumen', 'l', 500), temp('tmax', 'Temperatur geladen', 80), temp('tmin', 'Temperatur entladen (nutzbar bis)', 40)],
    compute: ({ v, tmax, tmin }) => {
      if (tmax <= tmin) throw new CalcError('Die Ladetemperatur muss über der Entladetemperatur liegen.');
      const q = (v * C_WATER * (tmax - tmin)) / 1000;
      return {
        outputs: [{ label: 'Nutzbarer Energieinhalt', value: q, kind: 'custom', unit: 'kWh', decimals: 2, primary: true }],
        steps: [`Q = ${f(v)} · 1,163 · (${f(tmax)} − ${f(tmin)}) / 1000 = ${f(q, 2)} kWh`],
        notes: ['Dichte 1 kg/l angenommen (bei 80 °C ca. 3 % weniger). Ideale Schichtung ohne Stillstandsverluste – die Dimensionierung von Pufferspeichern richtet sich nach Wärmeerzeuger und Herstellerangaben.'],
      };
    },
  },
  {
    id: 'fussbodenheizung', title: 'Fußbodenheizung: Rohrlänge und Heizkreise', group: 'Heizung',
    formula: ['Rohr je m² = 100 / Verlegeabstand [cm]', 'Kreise = aufrunden(Rohr in der Fläche / (max. Kreislänge − Anbindung))', 'Gesamtlänge = Rohr in der Fläche + Kreise · Anbindung'],
    inputs: [num('a', 'Beheizte Fläche', 'm²', 20), num('va', 'Verlegeabstand', 'cm', 15), opt('an', 'Anbindeleitung je Kreis (hin und zurück)', 'm', 10), num('lmax', 'Maximale Kreislänge', 'm', 100)],
    compute: ({ a, va, an, lmax }) => {
      if (an >= lmax) throw new CalcError('Die Anbindeleitung ist länger als die maximale Kreislänge.');
      const lf = (a * 100) / va;
      const kreise = Math.ceil(lf / (lmax - an) - 1e-9);
      const total = lf + kreise * an;
      return {
        outputs: [
          { label: 'Rohrlänge gesamt', value: total, kind: 'custom', unit: 'm', decimals: 1, primary: true },
          { label: 'Heizkreise', value: kreise, kind: 'count', primary: true },
          { label: 'Länge je Kreis', value: total / kreise, kind: 'custom', unit: 'm', decimals: 1 },
          { label: 'Rohr in der Fläche', value: lf, kind: 'custom', unit: 'm', decimals: 1 },
        ],
        steps: [`Rohr in der Fläche = ${f(a)} m² · 100 / ${f(va)} cm = ${f(lf, 1)} m`, `Kreise = aufrunden(${f(lf, 1)} / (${f(lmax)} − ${f(an)})) = ${kreise}`, `Gesamt = ${f(lf, 1)} + ${kreise} · ${f(an)} = ${f(total, 1)} m`],
        notes: [
          'Mengenermittlung. Die maximale Kreislänge hängt von Rohrdimension und zulässigem Druckverlust ab (häufig genannt: rund 100–120 m bei 16/17-mm-Rohr – Richtwert, Herstellerangabe verwenden).',
          'Verlegeabstand und Heizkreisauslegung ergeben sich aus der Heizlast und der Systemtemperatur (Auslegung nach DIN EN 1264 durch die Fachplanung). Randzonen mit engerem Abstand sind nicht berücksichtigt.',
        ],
      };
    },
  },
  {
    id: 'waermepumpe', title: 'Wärmepumpe: COP, Strombedarf und Kosten', group: 'Heizung',
    formula: ['COP = Heizleistung / elektrische Leistung', 'Strombedarf = Wärmebedarf / JAZ', 'Kosten = Strombedarf · Strompreis'],
    inputs: [num('ph', 'Heizleistung im Betriebspunkt', 'kW', 8), num('pel', 'Elektrische Leistungsaufnahme', 'kW', 2), num('q', 'Jahreswärmebedarf', 'kWh', 12000), num('jaz', 'Jahresarbeitszahl (JAZ / SCOP)', '', 3.5), opt('preis', 'Strompreis', 'ct/kWh', 30)],
    compute: ({ ph, pel, q, jaz, preis }) => {
      const strom = q / jaz;
      return {
        outputs: [
          { label: 'COP im Betriebspunkt', value: ph / pel, kind: 'number', decimals: 2, primary: true },
          { label: 'Strombedarf je Jahr', value: strom, kind: 'custom', unit: 'kWh', decimals: 0, primary: true },
          { label: 'Stromkosten je Jahr', value: (strom * preis) / 100, kind: 'money' },
          { label: 'Umweltwärme je Jahr', value: q - strom, kind: 'custom', unit: 'kWh', decimals: 0 },
        ],
        steps: [`COP = ${f(ph)} / ${f(pel)} = ${f(ph / pel, 2)}`, `Strombedarf = ${f(q, 0)} / ${f(jaz, 2)} = ${f(strom, 0)} kWh`, `Kosten = ${f(strom, 0)} kWh · ${f(preis)} ct = ${f((strom * preis) / 100, 2)} €`],
        notes: ['Der COP gilt nur für einen Betriebspunkt (z. B. A2/W35 laut Datenblatt). Für Jahreskosten zählt die Jahresarbeitszahl der gesamten Anlage; sie hängt von Quellen- und Vorlauftemperatur ab und ist hier eine Eingabe, kein Ergebnis.'],
      };
    },
  },
  {
    id: 'heizkosten', title: 'Heizkosten aus Brennstoffverbrauch', group: 'Heizung',
    formula: ['Energie = Verbrauch · Heizwert', 'Nutzwärme = Energie · η', 'Kosten = Verbrauch · Preis'],
    inputs: [num('v', 'Verbrauch je Jahr', 'Einheiten', 2000), num('hw', 'Heizwert je Einheit', 'kWh', 10), opt('preis', 'Preis je Einheit', '€', 1), { key: 'eta', label: 'Nutzungsgrad der Anlage', kind: 'percent', default: 90, min: 1, max: 110 }],
    compute: ({ v, hw, preis, eta }) => {
      const e = v * hw;
      const nutz = (e * eta) / 100;
      return {
        outputs: [
          { label: 'Brennstoffkosten je Jahr', value: v * preis, kind: 'money', primary: true },
          { label: 'Brennstoffenergie', value: e, kind: 'custom', unit: 'kWh', decimals: 0 },
          { label: 'Nutzwärme', value: nutz, kind: 'custom', unit: 'kWh', decimals: 0 },
          { label: 'Kosten je kWh Nutzwärme', value: ((v * preis) / nutz) * 100, kind: 'custom', unit: 'ct/kWh', decimals: 2 },
        ],
        steps: [`Energie = ${f(v, 0)} · ${f(hw)} = ${f(e, 0)} kWh`, `Nutzwärme = ${f(e, 0)} · ${f(eta / 100, 2)} = ${f(nutz, 0)} kWh`, `Kosten = ${f(v, 0)} · ${f(preis)} € = ${f(v * preis, 2)} €`],
        notes: ['Heizwert je Einheit laut Lieferant bzw. Abrechnung eintragen. Größenordnung: Heizöl und Erdgas rund 10 kWh je Liter bzw. m³ (Richtwert; bei Gas den abgerechneten Brennwert und die Zustandszahl beachten), Holzpellets rund 4,8 kWh je kg (Richtwert).'],
      };
    },
  },
];

/* ------------------------------------------------------------------ */
/* Lüftung & Klima                                                      */
/* ------------------------------------------------------------------ */

export const LUEFTUNG_CALCS: CalcDef[] = [
  {
    id: 'luftwechsel', title: 'Volumenstrom und Luftwechsel', group: 'Lüftung & Klima',
    description: 'Erforderlicher Volumenstrom aus Raumvolumen und Luftwechsel – und umgekehrt der Luftwechsel bei vorhandenem Volumenstrom (0 = nicht prüfen).',
    formula: ['V = L · B · H', 'V̇ = n · V', 'n = V̇ / V'],
    inputs: [num('l', 'Raumlänge', 'm', 6), num('b', 'Raumbreite', 'm', 4), num('h', 'Raumhöhe', 'm', 2.5), num('n', 'Gewünschter Luftwechsel', '1/h', 2), opt('q', 'Vorhandener Volumenstrom', 'm³/h', 0)],
    compute: ({ l, b, h, n, q }) => {
      const v = l * b * h;
      return {
        outputs: [
          { label: 'Erforderlicher Volumenstrom', value: n * v, kind: 'custom', unit: 'm³/h', decimals: 0, primary: true },
          { label: 'Raumvolumen', value: v, kind: 'custom', unit: 'm³', decimals: 1 },
          { label: 'Luftwechsel bei vorhandenem Volumenstrom', value: q / v, kind: 'custom', unit: '1/h', decimals: 2 },
        ],
        steps: [`V = ${f(l)} · ${f(b)} · ${f(h)} = ${f(v, 1)} m³`, `V̇ = ${f(n)} · ${f(v, 1)} = ${f(n * v, 0)} m³/h`, ...(q > 0 ? [`n = ${f(q)} / ${f(v, 1)} = ${f(q / v, 2)} 1/h`] : [])],
        notes: ['Erforderliche Luftwechsel bzw. Außenluftvolumenströme hängen von Nutzung, Personenzahl und Lasten ab und sind in Regelwerken festgelegt (z. B. DIN 1946-6 für Wohnungen, DIN EN 16798, VDI 2052 für Küchen, Arbeitsstättenregel ASR A3.6) – dort nachschlagen; hier sind bewusst keine Richtwerte hinterlegt.'],
      };
    },
  },
  {
    id: 'kanal-rund', title: 'Luftkanal rund: Querschnitt und Geschwindigkeit', group: 'Lüftung & Klima',
    formula: ['A = π · d² / 4', 'v = V̇ / A'],
    inputs: [num('q', 'Volumenstrom', 'm³/h', 300), num('d', 'Innendurchmesser', 'mm', 160)],
    compute: ({ q, d }) => {
      const a = (Math.PI * (d / 1000) ** 2) / 4;
      return {
        outputs: [{ label: 'Strömungsgeschwindigkeit', value: q / 3600 / a, kind: 'custom', unit: 'm/s', decimals: 2, primary: true }, { label: 'Querschnitt', value: a * 1e4, kind: 'custom', unit: 'cm²', decimals: 1 }],
        steps: [`A = π · (${f(d / 1000, 3)} m)² / 4 = ${f(a, 5)} m²`, `v = (${f(q)} / 3600) m³/s / ${f(a, 5)} m² = ${f(q / 3600 / a, 2)} m/s`],
        notes: ['Hohe Geschwindigkeiten erzeugen Strömungsgeräusche und Druckverlust; zulässige Werte je nach Anlagenart und Schallschutzanforderung der Fachplanung entnehmen.'],
      };
    },
  },
  {
    id: 'kanal-rechteck', title: 'Luftkanal rechteckig: Querschnitt, Geschwindigkeit, hydraulischer Durchmesser', group: 'Lüftung & Klima',
    formula: ['A = a · b', 'v = V̇ / A', 'd_h = 2 · a · b / (a + b)'],
    inputs: [num('q', 'Volumenstrom', 'm³/h', 1000), num('a', 'Kanalbreite a', 'mm', 400), num('b', 'Kanalhöhe b', 'mm', 200)],
    compute: ({ q, a, b }) => {
      const area = (a / 1000) * (b / 1000);
      const dh = (2 * a * b) / (a + b);
      return {
        outputs: [
          { label: 'Strömungsgeschwindigkeit', value: q / 3600 / area, kind: 'custom', unit: 'm/s', decimals: 2, primary: true },
          { label: 'Hydraulischer Durchmesser', value: dh, kind: 'custom', unit: 'mm', decimals: 1, primary: true },
          { label: 'Querschnitt', value: area * 1e4, kind: 'custom', unit: 'cm²', decimals: 0 },
        ],
        steps: [`A = ${f(a / 1000, 3)} · ${f(b / 1000, 3)} = ${f(area, 4)} m²`, `v = (${f(q)} / 3600) / ${f(area, 4)} = ${f(q / 3600 / area, 2)} m/s`, `d_h = 2 · ${f(a)} · ${f(b)} / (${f(a)} + ${f(b)}) = ${f(dh, 1)} mm`],
        notes: ['Der hydraulische Durchmesser wird für die Druckverlustberechnung anstelle des Rohrdurchmessers eingesetzt.'],
      };
    },
  },
  {
    id: 'kanal-druckverlust', title: 'Druckverlust im Luftkanal', group: 'Lüftung & Klima',
    formula: ['Δp = (λ · L / d + Σζ) · ρ / 2 · v²   mit ρ = 1,2 kg/m³'],
    inputs: [num('v', 'Strömungsgeschwindigkeit', 'm/s', 5), num('l', 'Kanallänge', 'm', 10), num('d', 'Durchmesser bzw. hydraulischer Durchmesser', 'mm', 200), num('lam', 'Rohrreibungszahl λ', '', 0.02), opt('z', 'Summe der Widerstandsbeiwerte Σζ', '', 2)],
    compute: ({ v, l, d, lam, z }) => {
      const dyn = (RHO_AIR / 2) * v * v;
      const dr = ((lam * l) / (d / 1000)) * dyn;
      const dz = z * dyn;
      return {
        outputs: [
          { label: 'Druckverlust gesamt', value: dr + dz, kind: 'custom', unit: 'Pa', decimals: 1, primary: true },
          { label: 'davon Rohrreibung', value: dr, kind: 'custom', unit: 'Pa', decimals: 1 },
          { label: 'davon Einzelwiderstände', value: dz, kind: 'custom', unit: 'Pa', decimals: 1 },
          { label: 'Staudruck', value: dyn, kind: 'custom', unit: 'Pa', decimals: 1 },
        ],
        steps: [`Staudruck = 1,2 / 2 · ${f(v)}² = ${f(dyn, 2)} Pa`, `Δp = (${f(lam, 3)} · ${f(l)} / ${f(d / 1000, 3)} + ${f(z)}) · ${f(dyn, 2)} = ${f(dr + dz, 1)} Pa`],
        notes: [
          'λ = 0,02 ist ein gebräuchlicher Überschlagswert für glatte Blechkanäle (Richtwert, nicht geprüft); Flexschläuche liegen deutlich höher. ζ-Werte von Bögen, Abzweigen, Gittern und Filtern den Herstellerunterlagen entnehmen.',
          'Luftdichte 1,2 kg/m³ bei ca. 20 °C. Vorabschätzung, keine Kanalnetzberechnung.',
        ],
      };
    },
  },
  {
    id: 'ventilatorleistung', title: 'Ventilatorleistung', group: 'Lüftung & Klima',
    formula: ['P = V̇ · Δp / η'],
    inputs: [num('q', 'Volumenstrom', 'm³/h', 1000), num('dp', 'Gesamtdruckerhöhung', 'Pa', 200), { key: 'eta', label: 'Gesamtwirkungsgrad', kind: 'percent', default: 50, min: 1, max: 100 }],
    compute: ({ q, dp, eta }) => {
      const pl = (q / 3600) * dp;
      return {
        outputs: [{ label: 'Elektrische Leistungsaufnahme', value: pl / (eta / 100), kind: 'custom', unit: 'W', decimals: 0, primary: true }, { label: 'Luftleistung', value: pl, kind: 'custom', unit: 'W', decimals: 1 }, { label: 'Spezifische Ventilatorleistung', value: pl / (eta / 100) / (q / 3600), kind: 'custom', unit: 'W/(m³/s)', decimals: 0 }],
        steps: [`Luftleistung = (${f(q)} / 3600) m³/s · ${f(dp)} Pa = ${f(pl, 1)} W`, `P = ${f(pl, 1)} / ${f(eta / 100, 2)} = ${f(pl / (eta / 100), 0)} W`],
        notes: ['Wirkungsgrad von Ventilator, Motor und Regelung zusammen laut Datenblatt. Der Betriebspunkt ergibt sich aus Ventilator- und Anlagenkennlinie.'],
      };
    },
  },
  {
    id: 'lufterwaermung', title: 'Luft erwärmen oder kühlen', group: 'Lüftung & Klima',
    formula: ['Q = 0,34 · V̇ · (t2 − t1)   mit 0,34 Wh/(m³·K)'],
    inputs: [num('q', 'Volumenstrom', 'm³/h', 500), temp('t1', 'Eintrittstemperatur', -10), temp('t2', 'Austrittstemperatur', 20)],
    compute: ({ q, t1, t2 }) => {
      const p = C_AIR * q * (t2 - t1);
      return {
        outputs: [{ label: p >= 0 ? 'Heizleistung' : 'Kühlleistung (sensibel)', value: Math.abs(p), kind: 'custom', unit: 'W', decimals: 0, primary: true }, { label: 'Temperaturdifferenz', value: t2 - t1, kind: 'custom', unit: 'K', decimals: 1 }],
        steps: [`Q = 0,34 · ${f(q)} · (${f(t2)} − (${f(t1)})) = ${f(p, 0)} W`],
        notes: ['Nur fühlbare (sensible) Wärme. Beim Kühlen unter den Taupunkt kommt die Entfeuchtungsleistung (latente Wärme) hinzu – sie ist hier nicht enthalten. Heiz- und Kühllast eines Gebäudes ist damit nicht bestimmt.'],
      };
    },
  },
  {
    id: 'waermerueckgewinnung', title: 'Wärmerückgewinnung', group: 'Lüftung & Klima',
    formula: ['t_Zu = t_a + η · (t_i − t_a)', 'Q_WRG = 0,34 · V̇ · (t_Zu − t_a)'],
    inputs: [num('q', 'Volumenstrom', 'm³/h', 200), temp('ta', 'Außenlufttemperatur', -5), temp('ti', 'Ablufttemperatur', 20), { key: 'eta', label: 'Rückwärmzahl (Temperaturwirkungsgrad)', kind: 'percent', default: 80, min: 0, max: 100 }],
    compute: ({ q, ta, ti, eta }) => {
      const tz = ta + (eta / 100) * (ti - ta);
      const p = C_AIR * q * (tz - ta);
      const rest = C_AIR * q * (ti - tz);
      return {
        outputs: [
          { label: 'Zulufttemperatur nach WRG', value: tz, kind: 'custom', unit: '°C', decimals: 1, primary: true },
          { label: 'Zurückgewonnene Leistung', value: p, kind: 'custom', unit: 'W', decimals: 0, primary: true },
          { label: 'Restliche Nachheizleistung bis Raumtemperatur', value: rest, kind: 'custom', unit: 'W', decimals: 0 },
        ],
        steps: [`t_Zu = ${f(ta)} + ${f(eta / 100, 2)} · (${f(ti)} − (${f(ta)})) = ${f(tz, 1)} °C`, `Q_WRG = 0,34 · ${f(q)} · (${f(tz, 1)} − (${f(ta)})) = ${f(p, 0)} W`],
        notes: ['Gleiche Zu- und Abluftvolumenströme angenommen, ohne Kondensation und Frostschutzbetrieb. Rückwärmzahl laut Gerätedatenblatt.'],
      };
    },
  },
  {
    id: 'mischluft', title: 'Mischlufttemperatur', group: 'Lüftung & Klima',
    formula: ['t_M = (V̇1 · t1 + V̇2 · t2) / (V̇1 + V̇2)'],
    inputs: [num('q1', 'Volumenstrom 1', 'm³/h', 300), temp('t1', 'Temperatur 1', -5), num('q2', 'Volumenstrom 2', 'm³/h', 700), temp('t2', 'Temperatur 2', 22)],
    compute: ({ q1, t1, q2, t2 }) => {
      const tm = (q1 * t1 + q2 * t2) / (q1 + q2);
      return {
        outputs: [{ label: 'Mischtemperatur', value: tm, kind: 'custom', unit: '°C', decimals: 1, primary: true }, { label: 'Gesamtvolumenstrom', value: q1 + q2, kind: 'custom', unit: 'm³/h', decimals: 0 }, { label: 'Anteil Strom 1', value: (q1 / (q1 + q2)) * 100, kind: 'percent', decimals: 1 }],
        steps: [`t_M = (${f(q1)} · ${f(t1)} + ${f(q2)} · ${f(t2)}) / (${f(q1)} + ${f(q2)}) = ${f(tm, 2)} °C`],
        notes: ['Näherung über Volumenströme mit gleicher Dichte; genau genommen mischen sich Massenströme.'],
      };
    },
  },
  {
    id: 'taupunkt', title: 'Taupunkt (Magnus-Formel)', group: 'Lüftung & Klima',
    formula: ['e_s = 6,112 · exp(17,62 · t / (243,12 + t))  [hPa]', 'e = e_s · φ / 100', 't_d = 243,12 · ln(e / 6,112) / (17,62 − ln(e / 6,112))'],
    inputs: [temp('t', 'Lufttemperatur', 20), rf],
    compute: ({ t, rf: phi }) => {
      const es = satPressure(t);
      const e = (es * phi) / 100;
      const td = dewPoint(e);
      return {
        outputs: [{ label: 'Taupunkt', value: td, kind: 'custom', unit: '°C', decimals: 1, primary: true }, { label: 'Sättigungsdampfdruck', value: es, kind: 'custom', unit: 'hPa', decimals: 2 }, { label: 'Dampfdruck', value: e, kind: 'custom', unit: 'hPa', decimals: 2 }],
        steps: [`e_s = 6,112 · exp(17,62 · ${f(t)} / (243,12 + ${f(t)})) = ${f(es, 3)} hPa`, `e = ${f(es, 3)} · ${f(phi)} / 100 = ${f(e, 3)} hPa`, `t_d = ${f(td, 2)} °C`],
        notes: ['Magnus-Formel über Wasser mit den Koeffizienten 6,112 hPa / 17,62 / 243,12 °C (gebräuchlicher Parametersatz, etwa −45 bis +60 °C).'],
      };
    },
  },
  {
    id: 'luftfeuchte', title: 'Absolute Feuchte und Sättigungsfeuchte', group: 'Lüftung & Klima',
    formula: ['ρ_w = e / (R_w · T)   mit R_w = 461,5 J/(kg·K), T in K', 'Sättigungsfeuchte = ρ_w bei 100 % relativer Feuchte'],
    inputs: [temp('t', 'Lufttemperatur', 20), rf],
    compute: ({ t, rf: phi }) => {
      const es = satPressure(t);
      const sat = absHumidity(es, t);
      const abs = absHumidity((es * phi) / 100, t);
      return {
        outputs: [{ label: 'Absolute Feuchte', value: abs, kind: 'custom', unit: 'g/m³', decimals: 2, primary: true }, { label: 'Sättigungsfeuchte', value: sat, kind: 'custom', unit: 'g/m³', decimals: 2 }, { label: 'Noch aufnehmbar bis zur Sättigung', value: sat - abs, kind: 'custom', unit: 'g/m³', decimals: 2 }],
        steps: [`e = ${f(es, 3)} hPa · ${f(phi)} % = ${f((es * phi) / 100, 3)} hPa`, `ρ_w = ${f(es * phi, 1)} Pa / (461,5 · ${f(t + 273.15, 2)} K) = ${f(abs / 1000, 5)} kg/m³ = ${f(abs, 2)} g/m³`],
        notes: ['Ideales Gasgesetz für Wasserdampf; Sättigungsdampfdruck nach Magnus. Wassermenge in einem Raum = absolute Feuchte · Raumvolumen.'],
      };
    },
  },
  {
    id: 'kondensation', title: 'Kondensationsprüfung an einer Oberfläche', group: 'Lüftung & Klima',
    formula: ['Kondensat fällt aus, wenn t_Oberfläche ≤ t_d (Taupunkt der Raumluft)', 'φ_Oberfläche = e / e_s(t_Oberfläche) · 100'],
    inputs: [temp('t', 'Raumlufttemperatur', 20), rf, temp('to', 'Oberflächentemperatur', 12)],
    compute: ({ t, rf: phi, to }) => {
      const e = (satPressure(t) * phi) / 100;
      const td = dewPoint(e);
      const phiO = Math.min(100, (e / satPressure(to)) * 100);
      const margin = to - td;
      return {
        outputs: [
          { label: 'Abstand zum Taupunkt', value: margin, kind: 'custom', unit: 'K', decimals: 1, primary: true },
          { label: 'Taupunkt der Raumluft', value: td, kind: 'custom', unit: '°C', decimals: 1 },
          { label: 'Relative Feuchte an der Oberfläche', value: phiO, kind: 'percent', decimals: 0 },
        ],
        steps: [`Taupunkt = ${f(td, 2)} °C`, `Abstand = ${f(to)} − ${f(td, 2)} = ${f(margin, 2)} K`, `φ an der Oberfläche = ${f(e, 2)} / ${f(satPressure(to), 2)} · 100 = ${f(phiO, 0)} %`],
        notes: [
          margin <= 0 ? 'Die Oberfläche ist kälter als der Taupunkt: Es fällt Tauwasser aus.' : phiO >= 80 ? 'Kein Tauwasser, aber die relative Feuchte an der Oberfläche liegt bei 80 % oder darüber – ab diesem häufig genannten Richtwert besteht bei längerer Dauer Schimmelgefahr.' : 'Kein Tauwasser; die relative Feuchte an der Oberfläche liegt unter 80 % (häufig genannter Richtwert für Schimmelgefahr).',
          'Momentaufnahme mit gemessenen oder angenommenen Werten – kein Feuchteschutznachweis nach DIN 4108.',
        ],
      };
    },
  },
];
