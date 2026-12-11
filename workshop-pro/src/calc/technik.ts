/**
 * Haustechnik- und Ausbaurechner als deklarative Rechner: SHK, Drehmoment, Elektro, Ausbau.
 * Physikalische Formeln mit offengelegten Stoffwerten. Keine Auslegungstabellen aus Normen
 * (z. B. Strombelastbarkeit, Rohrdimensionierung) – diese erfordern die jeweils gültige Norm.
 */
import type { CalcDef, InputDef } from '../core/calcdef';
import { CalcError, fmt } from '../core/num';
import { COARSE_THREADS } from '../data/threadData';
import { tilesForArea } from './tiles';
import { boltTorque, STRENGTH_CLASSES } from './torque';

const num = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'custom', unit, default: def, min: 0, minExclusive: true, ...extra });
const f = (v: number, d = 3) => fmt(v, d);

/** Längenausdehnungskoeffizienten in mm/(m·K) – übliche Tabellenwerte; Kunststoffe stark typabhängig. */
export const EXPANSION = [
  { label: 'Kupfer – 0,0166', value: 0.0166 },
  { label: 'Stahl – 0,012', value: 0.012 },
  { label: 'Edelstahl (austenitisch) – 0,016', value: 0.016 },
  { label: 'Mehrschichtverbundrohr – ca. 0,025', value: 0.025 },
  { label: 'PVC-U – ca. 0,08', value: 0.08 },
  { label: 'PP – ca. 0,15', value: 0.15 },
  { label: 'PE-X / PE – ca. 0,18', value: 0.18 },
];

const TORQUE_THREADS = COARSE_THREADS.filter((t) => t.d >= 4 && t.d <= 30);

export const SHK_CALCS: CalcDef[] = [
  {
    id: 'rohrinhalt', title: 'Rohrinhalt (Wassermenge)', group: 'Sanitär & Heizung',
    formula: ['V = π · di² / 4 · L'],
    inputs: [num('di', 'Innendurchmesser', 'mm', 16), num('l', 'Rohrlänge', 'm', 25)],
    compute: ({ di, l }) => {
      const perM = (Math.PI * di * di) / 4 / 1000; // l/m
      return {
        outputs: [{ label: 'Inhalt gesamt', value: perM * l, kind: 'custom', unit: 'l', decimals: 2, primary: true }, { label: 'Inhalt je Meter', value: perM, kind: 'custom', unit: 'l/m', decimals: 3 }],
        steps: [`je Meter: π · ${f(di)}² / 4 = ${f((Math.PI * di * di) / 4, 1)} mm² ≙ ${f(perM)} l/m`, `V = ${f(perM)} · ${f(l)} = ${f(perM * l, 2)} l`],
        notes: ['Innendurchmesser = Außendurchmesser − 2 · Wandstärke (z. B. Kupferrohr 18 × 1 → 16 mm).'],
      };
    },
  },
  {
    id: 'fliessgeschwindigkeit', title: 'Fließgeschwindigkeit im Rohr', group: 'Sanitär & Heizung',
    formula: ['v = Q / A', 'A = π · di² / 4'],
    inputs: [num('q', 'Volumenstrom', 'l/min', 12), num('di', 'Innendurchmesser', 'mm', 16)],
    compute: ({ q, di }) => {
      const a = (Math.PI * (di / 1000) ** 2) / 4;
      const v = q / 60000 / a;
      return {
        outputs: [{ label: 'Fließgeschwindigkeit', value: v, kind: 'custom', unit: 'm/s', decimals: 2, primary: true }, { label: 'Volumenstrom', value: q * 0.06, kind: 'custom', unit: 'm³/h', decimals: 3 }],
        steps: [`A = π · (${f(di / 1000, 4)} m)² / 4 = ${f(a * 1e6, 1)} mm²`, `v = (${f(q)} / 60000) m³/s / A = ${f(v, 2)} m/s`],
        notes: ['Zulässige Fließgeschwindigkeiten und die Rohrdimensionierung richten sich nach den Regelwerken (Trinkwasser: DIN 1988-300 / DIN EN 806-3). Hier wird nur gerechnet, nicht ausgelegt.'],
      };
    },
  },
  {
    id: 'heizleistung', title: 'Heizleistung ↔ Volumenstrom', group: 'Sanitär & Heizung',
    description: 'Wasser als Wärmeträger. Aus Leistung und Spreizung folgt der nötige Volumenstrom.',
    formula: ['Q̇ = ṁ · c · ΔT', 'V̇ [l/h] = Q̇ [W] / (1,163 Wh/(l·K) · ΔT)'],
    inputs: [num('p', 'Heizleistung', 'W', 1500), num('dt', 'Spreizung Vorlauf − Rücklauf', 'K', 10)],
    compute: ({ p, dt }) => {
      const v = p / (1.163 * dt);
      return {
        outputs: [{ label: 'Volumenstrom', value: v, kind: 'custom', unit: 'l/h', decimals: 1, primary: true }, { label: 'Volumenstrom', value: v / 60, kind: 'custom', unit: 'l/min', decimals: 2 }],
        steps: [`V̇ = ${f(p)} / (1,163 · ${f(dt)}) = ${f(v, 1)} l/h`],
        notes: ['c = 4,19 kJ/(kg·K) = 1,163 Wh/(kg·K), Dichte ≈ 1 kg/l (Wasser, ohne Frostschutz).'],
      };
    },
  },
  {
    id: 'laengenausdehnung', title: 'Längenausdehnung von Rohren', group: 'Sanitär & Heizung',
    formula: ['ΔL = α · L · ΔT'],
    inputs: [
      { key: 'alpha', label: 'Rohrwerkstoff – α in mm/(m·K)', kind: 'custom', unit: 'mm/(m·K)', default: 0.0166, min: 0, minExclusive: true, options: EXPANSION },
      num('l', 'Rohrlänge', 'm', 10), num('dt', 'Temperaturdifferenz', 'K', 50),
    ],
    compute: ({ alpha, l, dt }) => ({
      outputs: [{ label: 'Längenänderung', value: alpha * l * dt, kind: 'custom', unit: 'mm', decimals: 1, primary: true }],
      steps: [`ΔL = ${f(alpha, 4)} · ${f(l)} · ${f(dt)} = ${f(alpha * l * dt, 2)} mm`],
      notes: ['α sind übliche Tabellenwerte; bei Kunststoffrohren stark typ- und temperaturabhängig – Herstellerwert verwenden. Dehnungsausgleich (Biegeschenkel, Kompensatoren) nach Herstellerangabe bemessen.'],
    }),
  },
  {
    id: 'gefaelle', title: 'Gefälle von Leitungen', group: 'Sanitär & Heizung',
    formula: ['h = L · Gefälle / 100', 'Verhältnis 1 : (100 / Gefälle)'],
    inputs: [num('l', 'Leitungslänge', 'm', 6), num('g', 'Gefälle', '%', 1.5)],
    compute: ({ l, g }) => ({
      outputs: [{ label: 'Höhenunterschied', value: l * g * 10, kind: 'custom', unit: 'mm', decimals: 0, primary: true }, { label: 'je Meter', value: g * 10, kind: 'custom', unit: 'mm/m', decimals: 1 }, { label: 'Verhältnis 1 : x', value: 100 / g, kind: 'number', decimals: 1 }],
      steps: [`h = ${f(l)} m · ${f(g)} % = ${f(l * g * 10, 0)} mm`],
      notes: ['Das erforderliche Mindestgefälle von Abwasserleitungen hängt von Nennweite und Leitungsart ab und ist in DIN 1986-100 / DIN EN 12056 geregelt – dort nachschlagen.'],
    }),
  },
  {
    id: 'druck', title: 'Druck umrechnen', group: 'Sanitär & Heizung',
    formula: ['1 bar = 100 kPa = 14,5038 psi = 10,1972 m Wassersäule'],
    inputs: [num('bar', 'Druck', 'bar', 3, { minExclusive: false })],
    compute: ({ bar }) => ({
      outputs: [{ label: 'Kilopascal', value: bar * 100, kind: 'custom', unit: 'kPa', decimals: 1, primary: true }, { label: 'psi', value: bar * 14.5038, kind: 'custom', unit: 'psi', decimals: 1 }, { label: 'Wassersäule', value: bar * 10.1972, kind: 'custom', unit: 'mWS', decimals: 2 }],
      steps: [`${f(bar)} bar · 100 = ${f(bar * 100, 1)} kPa`],
      notes: ['Faustwert: 10 m Höhenunterschied ≈ 1 bar statischer Druck.'],
    }),
  },
];

export const TORQUE_CALCS: CalcDef[] = [
  {
    id: 'anzugsmoment', title: 'Anzugsmoment Stahlschraube (Regelgewinde)', group: 'Drehmoment',
    description: 'Berechnung nach dem Ansatz der VDI 2230 aus Festigkeitsklasse und Reibungszahl – keine pauschale Tabelle.',
    formula: ['F_M = ν · Rp0,2 · A_0 / √(1 + 3 · [1,5 · (d2/d0) · (P/(π·d2) + 1,155·μ)]²)', 'M_A = F_M · (0,16·P + 0,58·d2·μ + 0,65·d·μ)'],
    inputs: [
      { key: 'd', label: 'Gewinde', kind: 'custom', default: 8, min: 0, minExclusive: true, options: TORQUE_THREADS.map((t) => ({ value: t.d, label: `M${t.d} (P = ${String(t.p).replace('.', ',')} mm)` })) },
      { key: 'cls', label: 'Festigkeitsklasse', kind: 'custom', default: 2, min: 0, options: STRENGTH_CLASSES.map((c, i) => ({ value: i, label: c.label })) },
      { key: 'mu', label: 'Reibungszahl μ (Gewinde und Kopf)', kind: 'number', default: 0.12, min: 0.04, max: 0.4, help: 'ca. 0,08 geschmiert (MoS₂) · 0,12 leicht geölt · 0,14–0,20 trocken/verzinkt' },
      { key: 'nu', label: 'Ausnutzung der Streckgrenze', kind: 'percent', default: 90, min: 1, max: 100 },
    ],
    compute: ({ d, cls, mu, nu }) => {
      const t = TORQUE_THREADS.find((x) => x.d === d);
      const c = STRENGTH_CLASSES[cls];
      if (!t || !c) throw new CalcError('Unbekannte Gewindegröße oder Festigkeitsklasse.');
      const r = boltTorque(t.d, t.p, c.rp(t.d), mu, mu, nu / 100);
      const lo = boltTorque(t.d, t.p, c.rp(t.d), Math.max(0.04, mu - 0.02), Math.max(0.04, mu - 0.02), nu / 100);
      return {
        outputs: [
          { label: `Anzugsmoment M${t.d} – ${c.label}`, value: r.torque, kind: 'custom', unit: 'Nm', decimals: r.torque < 20 ? 1 : 0, primary: true },
          { label: 'Montagevorspannkraft', value: r.preload / 1000, kind: 'custom', unit: 'kN', decimals: 1 },
          { label: 'Moment bei μ − 0,02', value: lo.torque, kind: 'custom', unit: 'Nm', decimals: lo.torque < 20 ? 1 : 0 },
        ],
        steps: [`Rp0,2 = ${f(r.rp, 0)} N/mm²; d0 = (d2 + d3) / 2 = ${f(r.d0)} mm`, `F_M = ${f(r.preload / 1000, 2)} kN`, `M_A = ${f(r.preload, 0)} N · (0,16 · ${f(t.p)} + 0,58 · d2 · ${f(mu)} + 0,65 · ${t.d} · ${f(mu)}) mm = ${f(r.torque, 1)} Nm`],
        notes: [
          'Gilt für Stahlschrauben mit Regelgewinde in metallischen Bauteilen. Die Reibungszahl ist die größte Unsicherheit: ±0,02 ändern das Moment bereits deutlich (siehe dritter Wert).',
          'Vorgaben des Herstellers oder der Konstruktion haben immer Vorrang. Nicht anwenden für Holz, Kunststoff, Sanitärverschraubungen, Radschrauben oder sicherheitsrelevante Verbindungen ohne Herstellerangabe.',
          'Edelstahl (A2/A4): Die Reibungszahl ist meist deutlich höher als bei verzinktem Stahl, und es neigt zum Fressen – Reibungszahl laut Hersteller/Schmierstoff eintragen. Die Festigkeitsklassen 70/80 gelten nur bis zu einer begrenzten Gewindegröße (Herstellerangabe).',
        ],
      };
    },
  },
  {
    id: 'drehmoment-hebel', title: 'Drehmoment aus Kraft und Hebelarm', group: 'Drehmoment',
    description: 'Welches Drehmoment du mit Kraft und Schlüssellänge erreichst.',
    formula: ['M = F · l', 'F [N] = m [kg] · 9,81'],
    inputs: [num('f', 'Kraft am Schlüssel', 'N', 200), num('l', 'Hebelarm (Schlüssellänge)', 'mm', 250)],
    compute: (v) => ({
      outputs: [{ label: 'Drehmoment', value: (v.f * v.l) / 1000, kind: 'custom', unit: 'Nm', decimals: 1, primary: true }, { label: 'Kraft entspricht ca.', value: v.f / 9.81, kind: 'custom', unit: 'kg', decimals: 1 }],
      steps: [`M = ${f(v.f)} N · ${f(v.l / 1000, 3)} m = ${f((v.f * v.l) / 1000, 1)} Nm`],
    }),
  },
  {
    id: 'verlaengerung', title: 'Drehmomentschlüssel mit Verlängerung (Hahnenfuß)', group: 'Drehmoment',
    description: 'Verlängert ein Einsteckwerkzeug den Schlüssel in Längsrichtung, muss ein kleinerer Wert eingestellt werden.',
    formula: ['M_Einstellung = M_Soll · L / (L + E)'],
    inputs: [num('m', 'Soll-Anzugsmoment', 'Nm', 40), num('l', 'Wirksame Schlüssellänge L (Griffmitte bis Vierkant)', 'mm', 300), num('e', 'Verlängerung E in Schlüsselrichtung', 'mm', 40, { minExclusive: false })],
    compute: ({ m, l, e }) => ({
      outputs: [{ label: 'Am Schlüssel einstellen', value: (m * l) / (l + e), kind: 'custom', unit: 'Nm', decimals: 1, primary: true }],
      steps: [`M = ${f(m)} · ${f(l)} / (${f(l)} + ${f(e)}) = ${f((m * l) / (l + e), 2)} Nm`],
      notes: ['Gilt nur, wenn die Verlängerung in Verlängerung der Schlüsselachse steht. Bei 90° zur Schlüsselachse ist keine Korrektur nötig.'],
    }),
  },
  {
    id: 'moment-einheiten', title: 'Drehmoment umrechnen', group: 'Drehmoment',
    formula: ['1 Nm = 0,737562 lbf·ft = 8,85075 lbf·in = 0,101972 kp·m'],
    inputs: [num('nm', 'Drehmoment', 'Nm', 25)],
    compute: ({ nm }) => ({
      outputs: [{ label: 'lbf·ft', value: nm * 0.737562, kind: 'custom', unit: 'lbf·ft', decimals: 2, primary: true }, { label: 'lbf·in', value: nm * 8.85075, kind: 'custom', unit: 'lbf·in', decimals: 1 }, { label: 'kp·m', value: nm * 0.101972, kind: 'custom', unit: 'kp·m', decimals: 3 }],
      steps: [`${f(nm)} Nm · 0,737562 = ${f(nm * 0.737562, 2)} lbf·ft`],
    }),
  },
];

const KAPPA = [{ label: 'Kupfer – 56 m/(Ω·mm²)', value: 56 }, { label: 'Aluminium – 35 m/(Ω·mm²)', value: 35 }];
const PHASES = [{ label: 'Wechselstrom 230 V (1-phasig)', value: 1 }, { label: 'Drehstrom 400 V (3-phasig)', value: 3 }];
const CROSS = [1.5, 2.5, 4, 6, 10, 16, 25, 35].map((a) => ({ label: `${String(a).replace('.', ',')} mm²`, value: a }));

/** Spannungsfall in V. 1-phasig: 2·L·I·cosφ/(κ·A); 3-phasig: √3·L·I·cosφ/(κ·A). */
export function voltageDrop(phases: number, length: number, current: number, cosPhi: number, kappa: number, area: number): number {
  return ((phases === 3 ? Math.sqrt(3) : 2) * length * current * cosPhi) / (kappa * area);
}

export const ELECTRO_CALCS: CalcDef[] = [
  {
    id: 'leistung', title: 'Leistung, Strom, Spannung', group: 'Leistung',
    formula: ['1-phasig: I = P / (U · cos φ)', '3-phasig: I = P / (√3 · U · cos φ)'],
    inputs: [
      { key: 'ph', label: 'Netz', kind: 'custom', default: 1, min: 1, options: PHASES },
      num('p', 'Wirkleistung', 'W', 2300),
      { key: 'cos', label: 'Leistungsfaktor cos φ', kind: 'number', default: 1, min: 0.1, max: 1, help: '1 bei Heizgeräten; Motoren typ. 0,8–0,9 (Typenschild)' },
    ],
    compute: ({ ph, p, cos }) => {
      const u = ph === 3 ? 400 : 230;
      const i = p / ((ph === 3 ? Math.sqrt(3) : 1) * u * cos);
      return {
        outputs: [{ label: 'Strom je Außenleiter', value: i, kind: 'custom', unit: 'A', decimals: 2, primary: true }, { label: 'Scheinleistung', value: p / cos, kind: 'custom', unit: 'VA', decimals: 0 }],
        steps: [`I = ${f(p)} / (${ph === 3 ? '1,732 · ' : ''}${u} · ${f(cos)}) = ${f(i, 2)} A`],
        notes: ['Nennspannungen 230 V / 400 V. Das Ergebnis ist der Betriebsstrom – nicht die zulässige Belastung einer Leitung oder Absicherung.'],
      };
    },
  },
  {
    id: 'spannungsfall', title: 'Spannungsfall auf einer Leitung', group: 'Leitung',
    formula: ['1-phasig: ΔU = 2 · L · I · cos φ / (κ · A)', '3-phasig: ΔU = √3 · L · I · cos φ / (κ · A)', 'Δu % = ΔU / U · 100'],
    inputs: [
      { key: 'ph', label: 'Netz', kind: 'custom', default: 1, min: 1, options: PHASES },
      num('l', 'Einfache Leitungslänge', 'm', 20), num('i', 'Strom', 'A', 16),
      { key: 'a', label: 'Leiterquerschnitt', kind: 'custom', unit: 'mm²', default: 1.5, min: 0, minExclusive: true, options: CROSS },
      { key: 'k', label: 'Leitermaterial', kind: 'custom', default: 56, min: 0, minExclusive: true, options: KAPPA },
      { key: 'cos', label: 'Leistungsfaktor cos φ', kind: 'number', default: 1, min: 0.1, max: 1 },
    ],
    compute: ({ ph, l, i, a, k, cos }) => {
      const u = ph === 3 ? 400 : 230;
      const du = voltageDrop(ph, l, i, cos, k, a);
      return {
        outputs: [{ label: 'Spannungsfall', value: (du / u) * 100, kind: 'percent', decimals: 2, primary: true }, { label: 'Spannungsfall', value: du, kind: 'custom', unit: 'V', decimals: 2 }, { label: 'Verlustleistung', value: (ph === 3 ? 3 : 2) * i * i * (l / (k * a)), kind: 'custom', unit: 'W', decimals: 0 }],
        steps: [`ΔU = ${ph === 3 ? '1,732' : '2'} · ${f(l)} · ${f(i)} · ${f(cos)} / (${k} · ${f(a)}) = ${f(du, 2)} V`, `Δu = ${f(du, 2)} / ${u} · 100 = ${f((du / u) * 100, 2)} %`],
        notes: [
          'κ = 56 m/(Ω·mm²) ist der übliche Rechenwert für Kupfer bei Raumtemperatur (genau bei 20 °C etwa 58). Betriebswarme Leiter (70 °C) haben rund 20–25 % mehr Widerstand (κ ≈ 46–48; IEC 60364-5-52 Anhang G rechnet mit 1,25 · ρ20) – für den ungünstigen Fall κ = 46 eintragen. Induktiver Anteil vernachlässigt (für kleine Querschnitte üblich).',
          'Zulässige Grenzwerte (häufig 3 % zwischen Zähler und Verbraucher) ergeben sich aus DIN 18015-1, DIN VDE 0100-520 und den Anschlussbedingungen des Netzbetreibers. Für die vollständige Bemessung den Reiter „Leitungsdimensionierung“ verwenden.',
        ],
      };
    },
  },
  {
    id: 'querschnitt', title: 'Mindestquerschnitt aus zulässigem Spannungsfall', group: 'Leitung',
    formula: ['A = k · L · I · cos φ / (κ · ΔU_zul)   mit k = 2 (1-phasig) bzw. √3 (3-phasig)'],
    inputs: [
      { key: 'ph', label: 'Netz', kind: 'custom', default: 1, min: 1, options: PHASES },
      num('l', 'Einfache Leitungslänge', 'm', 35), num('i', 'Strom', 'A', 16),
      { key: 'pct', label: 'Zulässiger Spannungsfall', kind: 'percent', default: 3, min: 0, minExclusive: true, max: 20 },
      { key: 'k', label: 'Leitermaterial', kind: 'custom', default: 56, min: 0, minExclusive: true, options: KAPPA },
    ],
    compute: ({ ph, l, i, pct, k }) => {
      const u = ph === 3 ? 400 : 230;
      const a = ((ph === 3 ? Math.sqrt(3) : 2) * l * i) / (k * ((pct / 100) * u));
      const next = CROSS.find((c) => c.value >= a - 1e-9);
      return {
        outputs: [{ label: 'Rechnerischer Querschnitt', value: a, kind: 'custom', unit: 'mm²', decimals: 2, primary: true }, { label: 'Nächster Normquerschnitt', value: next ? next.value : 0, kind: 'custom', unit: 'mm²', decimals: 1 }],
        steps: [`A = ${ph === 3 ? '1,732' : '2'} · ${f(l)} · ${f(i)} / (${k} · ${f((pct / 100) * u, 2)} V) = ${f(a, 2)} mm² (cos φ = 1)`],
        notes: [
          next ? 'Nur das Kriterium Spannungsfall. Strombelastbarkeit und Abschaltbedingung prüft der Reiter „Leitungsdimensionierung“.' : 'Größer als 35 mm² – außerhalb des hier abgebildeten Bereichs (Anzeige 0).',
        ],
      };
    },
  },
  {
    id: 'energiekosten', title: 'Energieverbrauch und Stromkosten', group: 'Leistung',
    formula: ['E = P · t', 'Kosten = E · Preis'],
    inputs: [num('p', 'Leistung des Geräts', 'W', 60), num('h', 'Betriebsstunden je Tag', 'h', 8, { max: 24 }), num('d', 'Tage je Jahr', 'd', 365, { max: 366 }), num('preis', 'Strompreis brutto', 'ct/kWh', 35, { minExclusive: false })],
    compute: ({ p, h, d, preis }) => {
      const kwh = (p * h * d) / 1000;
      return {
        outputs: [{ label: 'Kosten je Jahr', value: (kwh * preis) / 100, kind: 'money', primary: true }, { label: 'Verbrauch je Jahr', value: kwh, kind: 'custom', unit: 'kWh', decimals: 1 }, { label: 'Kosten je Tag', value: (p * h * preis) / 100000, kind: 'money' }],
        steps: [`E = ${f(p)} W · ${f(h)} h · ${f(d)} d / 1000 = ${f(kwh, 1)} kWh`, `Kosten = ${f(kwh, 1)} kWh · ${f(preis)} ct = ${f((kwh * preis) / 100, 2)} €`],
      };
    },
  },
];


const BREAK = [{ label: 'B (5 · In)', value: 5 }, { label: 'C (10 · In)', value: 10 }, { label: 'D (20 · In)', value: 20 }];

export const ELECTRO_EXTRA: CalcDef[] = [
  {
    id: 'ohm', title: 'Ohmsches Gesetz', group: 'Grundlagen',
    formula: ['I = U / R', 'P = U · I = U² / R'],
    inputs: [num('u', 'Spannung', 'V', 230), num('r', 'Widerstand', 'Ω', 46)],
    compute: ({ u, r }) => ({
      outputs: [{ label: 'Strom', value: u / r, kind: 'custom', unit: 'A', decimals: 3, primary: true }, { label: 'Leistung', value: (u * u) / r, kind: 'custom', unit: 'W', decimals: 1 }],
      steps: [`I = ${f(u)} / ${f(r)} = ${f(u / r)} A`, `P = ${f(u)}² / ${f(r)} = ${f((u * u) / r, 1)} W`],
    }),
  },
  {
    id: 'leitungswiderstand', title: 'Leiterwiderstand', group: 'Grundlagen',
    formula: ['R = L / (κ · A)', 'warm: R_ϑ = R_20 · (1 + 0,00393 · (ϑ − 20))'],
    inputs: [num('l', 'Leiterlänge (einfach)', 'm', 25), { key: 'a', label: 'Querschnitt', kind: 'custom', unit: 'mm²', default: 2.5, min: 0, minExclusive: true, options: CROSS }, { key: 'k', label: 'Material', kind: 'custom', default: 56, min: 0, minExclusive: true, options: KAPPA }, num('t', 'Leitertemperatur', '°C', 20, { minExclusive: false, max: 200 })],
    compute: ({ l, a, k, t }) => {
      const r20 = l / (k * a);
      const rt = r20 * (1 + 0.00393 * (t - 20));
      return {
        outputs: [{ label: 'Widerstand je Leiter', value: rt * 1000, kind: 'custom', unit: 'mΩ', decimals: 1, primary: true }, { label: 'Hin- und Rückleiter', value: 2 * rt * 1000, kind: 'custom', unit: 'mΩ', decimals: 1 }],
        steps: [`R_20 = ${f(l)} / (${k} · ${f(a)}) = ${f(r20, 4)} Ω`, `R bei ${f(t)} °C = ${f(r20, 4)} · (1 + 0,00393 · ${f(t - 20)}) = ${f(rt, 4)} Ω`],
        notes: ['Ausgangswert ist der übliche Rechenwert κ = 56 (Kupfer) bzw. 35 (Aluminium); der genaue Wert bei 20 °C ist für Kupfer etwa 58 – das Ergebnis liegt damit leicht auf der sicheren Seite.', 'Temperaturbeiwert 0,00393 1/K gilt für Kupfer (Aluminium ≈ 0,0040 1/K).'],
      };
    },
  },
  {
    id: 'motorstrom', title: 'Motornennstrom (Drehstrom)', group: 'Leistung',
    formula: ['I = P_mech / (√3 · U · cos φ · η)'],
    inputs: [num('p', 'Abgegebene Leistung', 'kW', 4), num('u', 'Spannung', 'V', 400), { key: 'cos', label: 'cos φ', kind: 'number', default: 0.82, min: 0.1, max: 1 }, { key: 'eta', label: 'Wirkungsgrad η', kind: 'percent', default: 86, min: 10, max: 100 }],
    compute: ({ p, u, cos, eta }) => {
      const i = (p * 1000) / (Math.sqrt(3) * u * cos * (eta / 100));
      return {
        outputs: [{ label: 'Nennstrom', value: i, kind: 'custom', unit: 'A', decimals: 2, primary: true }, { label: 'Aufgenommene Wirkleistung', value: p / (eta / 100), kind: 'custom', unit: 'kW', decimals: 2 }],
        steps: [`I = ${f(p * 1000, 0)} / (1,732 · ${f(u)} · ${f(cos)} · ${f(eta / 100)}) = ${f(i, 2)} A`],
        notes: ['Maßgeblich ist das Typenschild. Anlaufstrom (typisch ein Vielfaches des Nennstroms) bei der Wahl der Auslösecharakteristik beachten.'],
      };
    },
  },
  {
    id: 'typenschild', title: 'Motor-Typenschild auswerten (Drehstrom)', group: 'Leistung',
    description: 'Werte vom Typenschild abschreiben: Daraus folgen Wirkungsgrad, Nennmoment, Polzahl und Schlupf – und ob die Angaben zusammenpassen.',
    formula: ['η = P / (√3 · U · I · cos φ)', 'M = P / (2π · n / 60)', 'n_s = 60 · f / p  (p = Polpaarzahl)', 's = (n_s − n) / n_s'],
    inputs: [num('p', 'Leistung P (Schild, abgegeben)', 'kW', 4), num('u', 'Spannung U (zur Schaltung passend)', 'V', 400), num('i', 'Strom I (zur selben Spannung)', 'A', 8.2), { key: 'cos', label: 'cos φ', kind: 'number', default: 0.82, min: 0.1, max: 1 }, num('n', 'Drehzahl n', '1/min', 1440), num('fr', 'Frequenz f', 'Hz', 50)],
    compute: ({ p, u, i, cos, n, fr }) => {
      const pin = Math.sqrt(3) * u * i * cos, eta = (p * 1000) / pin;
      const m = (p * 1000) / (2 * Math.PI * n / 60);
      // Synchrondrehzahl: kleinste n_s = 60 f / p, die über der Nenndrehzahl liegt
      let pp = 1; while (pp < 12 && (60 * fr) / pp > n * 1.15) pp++;
      const ns = (60 * fr) / pp, slip = (ns - n) / ns;
      const notes: string[] = [];
      if (eta > 1) notes.push(`Die Angaben passen nicht zusammen: Der Motor würde mehr Leistung abgeben (${f(p, 2)} kW), als er bei ${f(u, 0)} V und ${f(i, 2)} A aufnimmt (${f(pin / 1000, 2)} kW). Spannung und Strom derselben Schaltung (Stern oder Dreieck) eintragen.`);
      else if (eta < 0.5) notes.push('Der Wirkungsgrad wäre unter 50 % – das ist für einen Drehstrommotor ungewöhnlich. Abgeschriebene Werte prüfen (Strom zur richtigen Spannung?).');
      if (slip < 0 || slip > 0.15) notes.push('Drehzahl und Frequenz ergeben keinen üblichen Schlupf – Frequenz und Drehzahl vom Schild prüfen.');
      notes.push('Auf vielen Schildern stehen zwei Spannungen, z. B. 230/400 V ∆/Y: Zum Strom gehört immer die Spannung derselben Schaltung. Welche Schaltung am Netz richtig ist, entscheidet die Netzspannung – im Zweifel die Elektrofachkraft fragen.');
      return {
        outputs: [
          { label: 'Wirkungsgrad η (aus den Schildwerten)', value: eta * 100, kind: 'custom', unit: '%', decimals: 1, primary: true },
          { label: 'Aufgenommene Wirkleistung', value: pin / 1000, kind: 'custom', unit: 'kW', decimals: 2 },
          { label: 'Nennmoment', value: m, kind: 'custom', unit: 'Nm', decimals: 1 },
          { label: 'Polzahl', value: 2 * pp, kind: 'custom', unit: '', decimals: 0 },
          { label: 'Schlupf', value: slip * 100, kind: 'custom', unit: '%', decimals: 1 },
        ],
        steps: [`P_auf = 1,732 · ${f(u, 0)} · ${f(i, 2)} · ${f(cos, 2)} = ${f(pin, 0)} W`, `η = ${f(p * 1000, 0)} / ${f(pin, 0)} = ${f(eta * 100, 1)} %`, `M = ${f(p * 1000, 0)} / (2π · ${f(n, 0)} / 60) = ${f(m, 1)} Nm`, `n_s = 60 · ${f(fr, 0)} / ${pp} = ${f(ns, 0)} 1/min → ${2 * pp}-polig`, `s = (${f(ns, 0)} − ${f(n, 0)}) / ${f(ns, 0)} = ${f(slip * 100, 1)} %`],
        notes,
      };
    },
  },
  {
    id: 'scheinleistung', title: 'Wirk-, Blind- und Scheinleistung', group: 'Leistung',
    formula: ['S = k · U · I   (k = 1 bzw. √3)', 'P = S · cos φ', 'Q = S · sin φ'],
    inputs: [{ key: 'ph', label: 'Netz', kind: 'custom', default: 3, min: 1, options: PHASES }, num('i', 'Strom', 'A', 16), { key: 'cos', label: 'cos φ', kind: 'number', default: 0.85, min: 0.01, max: 1 }],
    compute: ({ ph, i, cos }) => {
      const s = (ph === 3 ? Math.sqrt(3) * 400 : 230) * i;
      return {
        outputs: [{ label: 'Wirkleistung P', value: (s * cos) / 1000, kind: 'custom', unit: 'kW', decimals: 2, primary: true }, { label: 'Scheinleistung S', value: s / 1000, kind: 'custom', unit: 'kVA', decimals: 2 }, { label: 'Blindleistung Q', value: (s * Math.sqrt(1 - cos * cos)) / 1000, kind: 'custom', unit: 'kvar', decimals: 2 }],
        steps: [`S = ${ph === 3 ? '1,732 · 400' : '230'} · ${f(i)} = ${f(s, 0)} VA`, `P = S · ${f(cos)} = ${f(s * cos, 0)} W`],
      };
    },
  },
  {
    id: 'kompensation', title: 'Blindleistungskompensation', group: 'Leistung',
    formula: ['Qc = P · (tan φ1 − tan φ2)'],
    inputs: [num('p', 'Wirkleistung', 'kW', 20), { key: 'c1', label: 'cos φ vorhanden', kind: 'number', default: 0.75, min: 0.1, max: 1 }, { key: 'c2', label: 'cos φ Ziel', kind: 'number', default: 0.95, min: 0.1, max: 1 }],
    compute: ({ p, c1, c2 }) => {
      if (c2 < c1) throw new CalcError('Der Ziel-cos φ muss größer als der vorhandene sein.');
      const q = p * (Math.tan(Math.acos(c1)) - Math.tan(Math.acos(c2)));
      return { outputs: [{ label: 'Erforderliche Kondensatorleistung', value: q, kind: 'custom', unit: 'kvar', decimals: 2, primary: true }], steps: [`Qc = ${f(p)} · (${f(Math.tan(Math.acos(c1)))} − ${f(Math.tan(Math.acos(c2)))}) = ${f(q, 2)} kvar`] };
    },
  },
  {
    id: 'max-laenge', title: 'Maximale Leitungslänge (Spannungsfall)', group: 'Leitung',
    formula: ['L_max = Δu · U · κ · A / (k · I · cos φ)   (k = 2 bzw. √3)'],
    inputs: [{ key: 'ph', label: 'Netz', kind: 'custom', default: 1, min: 1, options: PHASES }, num('i', 'Strom', 'A', 16), { key: 'a', label: 'Querschnitt', kind: 'custom', unit: 'mm²', default: 2.5, min: 0, minExclusive: true, options: CROSS }, { key: 'pct', label: 'Zulässiger Spannungsfall', kind: 'percent', default: 3, min: 0, minExclusive: true, max: 20 }, { key: 'cos', label: 'cos φ', kind: 'number', default: 1, min: 0.1, max: 1 }, { key: 'k', label: 'Leitfähigkeit κ (Kupfer 56, Aluminium 35)', kind: 'custom', unit: 'm/(Ω·mm²)', default: 56, min: 0, minExclusive: true }],
    compute: ({ ph, i, a, pct, cos, k }) => {
      const u = ph === 3 ? 400 : 230;
      const l = ((pct / 100) * u * k * a) / ((ph === 3 ? Math.sqrt(3) : 2) * i * cos);
      return { outputs: [{ label: 'Maximale einfache Länge', value: l, kind: 'custom', unit: 'm', decimals: 1, primary: true }], steps: [`L = ${f((pct / 100) * u, 2)} V · ${f(k)} · ${f(a)} / (${ph === 3 ? '1,732' : '2'} · ${f(i)} · ${f(cos)}) = ${f(l, 1)} m`], notes: ['κ = 56 (Kupfer) bzw. 35 (Aluminium) sind übliche Rechenwerte bei Raumtemperatur. Betriebswarme Leiter haben rund 20–25 % mehr Widerstand – die zulässige Länge ist dann entsprechend kürzer.'] };
    },
  },
  {
    id: 'abschaltbedingung', title: 'Schleifenimpedanz und Abschaltbedingung (TN)', group: 'Schutz',
    description: 'Prüfung eines gemessenen oder berechneten Zs gegen den Abschaltstrom des LS-Schalters.',
    formula: ['Ik = U0 / Zs', 'Bedingung: Zs ≤ U0 / Ia   mit Ia = 5 / 10 / 20 · In', 'Messwert: Zs,mess ≤ 2/3 · U0 / Ia'],
    inputs: [num('zs', 'Schleifenimpedanz Zs', 'Ω', 0.8), { key: 'inn', label: 'Nennstrom In', kind: 'custom', unit: 'A', default: 16, min: 0, minExclusive: true, options: [6, 10, 13, 16, 20, 25, 32, 40, 50, 63].map((v) => ({ label: `${v} A`, value: v })) }, { key: 'm', label: 'Charakteristik', kind: 'custom', default: 5, min: 1, options: BREAK }],
    compute: ({ zs, inn, m }) => {
      const ia = m * inn;
      const ik = 230 / zs;
      return {
        outputs: [
          { label: 'Kurzschlussstrom Ik', value: ik, kind: 'custom', unit: 'A', decimals: 0, primary: true },
          { label: 'Erforderlicher Abschaltstrom Ia', value: ia, kind: 'custom', unit: 'A', decimals: 0 },
          { label: 'Zs zulässig (rechnerisch)', value: 230 / ia, kind: 'custom', unit: 'Ω', decimals: 3 },
          { label: 'Zs zulässig (Messwert, 2/3)', value: (2 / 3) * (230 / ia), kind: 'custom', unit: 'Ω', decimals: 3 },
        ],
        steps: [`Ik = 230 / ${f(zs)} = ${f(ik, 0)} A`, `Ia = ${m} · ${inn} = ${ia} A → Zs ≤ 230 / ${ia} = ${f(230 / ia)} Ω`],
        notes: [ik >= ia * 1.5 ? 'Abschaltbedingung erfüllt – auch mit dem 2/3-Faktor für Messwerte.' : ik >= ia ? 'Rechnerisch erfüllt, als Messwert (2/3-Faktor für Leitererwärmung und Messabweichung) jedoch NICHT ausreichend.' : 'Abschaltbedingung NICHT erfüllt: Der Kurzschlussstrom reicht für die Schnellauslösung nicht aus.', 'U0 = 230 V; Abschaltzeiten und Faktoren nach DIN VDE 0100-410 / -600 prüfen.'],
      };
    },
  },
  {
    id: 'erdungswiderstand', title: 'Erdungswiderstand mit RCD (TT-System)', group: 'Schutz',
    formula: ['R_A ≤ U_L / I_Δn'],
    inputs: [{ key: 'idn', label: 'Bemessungsdifferenzstrom', kind: 'custom', unit: 'mA', default: 30, min: 0, minExclusive: true, options: [10, 30, 100, 300, 500].map((v) => ({ label: `${v} mA`, value: v })) }, { key: 'ul', label: 'Zulässige Berührungsspannung', kind: 'custom', unit: 'V', default: 50, min: 0, minExclusive: true, options: [{ label: '50 V AC', value: 50 }, { label: '25 V AC', value: 25 }] }],
    compute: ({ idn, ul }) => ({
      outputs: [{ label: 'Maximaler Erdungswiderstand R_A', value: ul / (idn / 1000), kind: 'custom', unit: 'Ω', decimals: 0, primary: true }],
      steps: [`R_A = ${ul} V / ${f(idn / 1000)} A = ${f(ul / (idn / 1000), 0)} Ω`],
      notes: ['Rechnerischer Grenzwert. In der Praxis werden deutlich niedrigere Werte angestrebt (jahreszeitliche Schwankung des Erdungswiderstands).'],
    }),
  },
];

export const AUSBAU_CALCS: CalcDef[] = [
  {
    id: 'farbe', title: 'Farb- und Lackbedarf', group: 'Ausbau',
    formula: ['Menge = Fläche · Anstriche / Ergiebigkeit'],
    inputs: [num('a', 'Fläche', 'm²', 45), { key: 'n', label: 'Anzahl Anstriche', kind: 'count', default: 2, min: 1, integer: true }, num('e', 'Ergiebigkeit laut Gebinde', 'm²/l', 7), num('g', 'Gebindegröße', 'l', 10)],
    compute: ({ a, n, e, g }) => ({
      outputs: [{ label: 'Bedarf', value: (a * n) / e, kind: 'custom', unit: 'l', decimals: 1, primary: true }, { label: 'Gebinde', value: Math.ceil((a * n) / e / g - 1e-9), kind: 'count' }],
      steps: [`${f(a)} m² · ${n} / ${f(e)} m²/l = ${f((a * n) / e, 2)} l`],
      notes: ['Ergiebigkeit vom Etikett übernehmen; raue oder saugende Untergründe brauchen deutlich mehr.'],
    }),
  },
  {
    id: 'wandflaeche', title: 'Wandfläche eines Raums', group: 'Ausbau',
    formula: ['A = 2 · (L + B) · H − Öffnungen'],
    inputs: [num('l', 'Raumlänge', 'm', 5), num('b', 'Raumbreite', 'm', 4), num('h', 'Raumhöhe', 'm', 2.5), num('o', 'Fenster- und Türflächen', 'm²', 5, { minExclusive: false })],
    compute: ({ l, b, h, o }) => {
      const a = 2 * (l + b) * h - o;
      if (a <= 0) throw new CalcError('Die Öffnungen sind größer als die Wandfläche.');
      return { outputs: [{ label: 'Wandfläche', value: a, kind: 'custom', unit: 'm²', decimals: 2, primary: true }, { label: 'Deckenfläche', value: l * b, kind: 'custom', unit: 'm²', decimals: 2 }], steps: [`A = 2 · (${f(l)} + ${f(b)}) · ${f(h)} − ${f(o)} = ${f(a, 2)} m²`] };
    },
  },
  {
    id: 'fliesen', title: 'Fliesenbedarf', group: 'Ausbau',
    formula: ['Fliesen = Fläche / ((Länge + Fuge) · (Breite + Fuge)) · (1 + Zuschlag)'],
    inputs: [num('a', 'Fläche', 'm²', 12), num('fl', 'Fliesenlänge', 'mm', 600), num('fb', 'Fliesenbreite', 'mm', 300), num('fu', 'Fugenbreite', 'mm', 3, { minExclusive: false }), { key: 'z', label: 'Verschnittzuschlag', kind: 'percent', default: 10, min: 0 }, num('pk', 'Fliesen je Paket', 'Stk.', 8)],
    compute: ({ a, fl, fb, fu, z, pk }) => {
      const t = tilesForArea({ area: a, length: fl, width: fb, joint: fu, wastePercent: z });
      const per = t.gridArea, nn = t.count;
      return {
        outputs: [{ label: 'Fliesen', value: nn, kind: 'count', primary: true }, { label: 'Pakete', value: Math.ceil(nn / pk - 1e-9), kind: 'count' }, { label: 'Fliesenfläche Einkauf', value: t.purchaseArea, kind: 'custom', unit: 'm²', decimals: 2 }],
        steps: [`Fläche je Fliese inkl. Fuge = ${f(per, 4)} m²`, `${f(a)} / ${f(per, 4)} · (1 + ${f(z)} %) = ${nn} Fliesen`],
        notes: ['Üblich sind ca. 10 % Zuschlag bei gerader, 15 % bei diagonaler Verlegung (Erfahrungswerte).'],
      };
    },
  },
  {
    id: 'beton', title: 'Beton-, Estrich- und Schüttmenge', group: 'Ausbau',
    formula: ['V = L · B · Dicke', 'm = V · ρ'],
    inputs: [num('l', 'Länge', 'm', 4), num('b', 'Breite', 'm', 3), num('d', 'Dicke', 'cm', 10), num('rho', 'Dichte des Materials', 'kg/m³', 2400), num('sack', 'Sackgröße', 'kg', 25)],
    compute: ({ l, b, d, rho, sack }) => {
      const v = l * b * (d / 100);
      return {
        outputs: [{ label: 'Volumen', value: v, kind: 'custom', unit: 'm³', decimals: 3, primary: true }, { label: 'Masse', value: v * rho, kind: 'custom', unit: 'kg', decimals: 0 }, { label: 'Säcke (Masse / Sackgröße)', value: Math.ceil((v * rho) / sack - 1e-9), kind: 'count' }],
        steps: [`V = ${f(l)} · ${f(b)} · ${f(d / 100, 3)} = ${f(v, 3)} m³`, `m = ${f(v, 3)} · ${f(rho, 0)} = ${f(v * rho, 0)} kg`],
        notes: ['Dichte: Festbeton ca. 2400 kg/m³ (Richtwert). Für Fertigmischungen die Ergiebigkeit laut Sack verwenden – sie weicht von „Masse / Sackgröße“ ab.'],
      };
    },
  },
];

/**
 * Umbenannte Rechner-IDs unter Haustechnik (alt → neu). „hebel“ war doppelt vergeben (Drehmoment hier und
 * Hebelgesetz unter Metall & Mechanik); der Drehmoment-Rechner heißt jetzt „drehmoment-hebel“.
 */
export const RENAMED_TECH_CALC_IDS: Record<string, string> = { hebel: 'drehmoment-hebel' };

/** Ältere Arbeitsstände und gespeicherte Berechnungen ({ calcId, values }) auf die neuen IDs umschreiben. */
export function renameCalcIds<T>(raw: T, map: Record<string, string> = RENAMED_TECH_CALC_IDS): T {
  if (!raw || typeof raw !== 'object') return raw;
  const r = raw as { calcId?: unknown; values?: unknown };
  const out: Record<string, unknown> = { ...(raw as object) };
  if (typeof r.calcId === 'string' && map[r.calcId]) out.calcId = map[r.calcId];
  if (r.values && typeof r.values === 'object') {
    const values: Record<string, unknown> = {};
    // neue ID gewinnt, falls beide vorhanden sind
    for (const [k, v] of Object.entries(r.values as Record<string, unknown>)) if (!map[k]) values[k] = v;
    for (const [k, v] of Object.entries(r.values as Record<string, unknown>)) if (map[k] && !(map[k] in values)) values[map[k]] = v;
    out.values = values;
  }
  return out as T;
}
