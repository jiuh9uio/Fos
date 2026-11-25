/**
 * Metallbearbeitung, Schweißen, Mechanik, Hydraulik und Druckluft als deklarative Rechner.
 * Nur Geometrie und Physik. Werkstoff- und Verfahrenskennwerte (Dichte, Ausdehnung, k-Faktor,
 * thermischer Wirkungsgrad) sind gekennzeichnete Richtwerte oder Eingaben; Schnittwerte sind
 * immer Eingaben laut Werkzeughersteller. Keine Tragfähigkeits- oder Festigkeitsnachweise.
 */
import type { CalcDef, InputDef, OutputValue } from '../../core/calcdef';
import { CalcError, fmt } from '../../core/num';

const num = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'custom', unit, default: def, min: 0, minExclusive: true, ...extra });
const cnt = (key: string, label: string, def: number, min = 1): InputDef => ({ key, label, kind: 'count', default: def, min, integer: true });
const f = (v: number, d = 3) => fmt(v, d);
const out = (label: string, value: number, unit: string, decimals: number, primary = false): OutputValue => ({ label, value, kind: 'custom', unit, decimals, primary });
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Dichten in kg/m³ – übliche Tabellenwerte (Richtwerte, legierungsabhängig). */
export const METAL_DENSITIES = [
  { label: 'Stahl – 7850 kg/m³', value: 7850 },
  { label: 'Edelstahl – 7900 kg/m³', value: 7900 },
  { label: 'Aluminium – 2700 kg/m³', value: 2700 },
  { label: 'Kupfer – 8960 kg/m³', value: 8960 },
  { label: 'Messing – 8500 kg/m³', value: 8500 },
];
/** Längenausdehnungskoeffizienten in 10⁻⁶/K – übliche Tabellenwerte (Richtwerte). */
export const METAL_EXPANSION = [
  { label: 'Stahl – 12 · 10⁻⁶/K', value: 12 },
  { label: 'Edelstahl (austenitisch) – 16 · 10⁻⁶/K', value: 16 },
  { label: 'Aluminium – 23 · 10⁻⁶/K', value: 23 },
  { label: 'Kupfer – 16,5 · 10⁻⁶/K', value: 16.5 },
  { label: 'Messing – 19 · 10⁻⁶/K', value: 19 },
];
const RHO: InputDef = { key: 'rho', label: 'Werkstoff (Dichte, Richtwert)', kind: 'custom', unit: 'kg/m³', default: 7850, min: 0, minExclusive: true, options: METAL_DENSITIES };
const DENSITY_NOTE = 'Dichte ist ein üblicher Tabellenwert (Richtwert); je nach Legierung weicht sie um einige Prozent ab.';

/** Gewichtsrechner für ein Profil mit Querschnittsfläche A (mm²): m′ = A · ρ / 10⁶ kg/m. */
function profile(id: string, title: string, dims: InputDef[], area: (v: Record<string, number>) => number, areaFormula: string, areaStep: (v: Record<string, number>) => string, notes: string[] = []): CalcDef {
  return {
    id, title, group: 'Profile & Blech',
    formula: [areaFormula, 'm′ = A · ρ / 10⁶  [kg/m]', 'm = m′ · L · Stückzahl'],
    inputs: [...dims, RHO, num('l', 'Länge', 'mm', 1000), cnt('n', 'Stückzahl', 1)],
    compute: (v) => {
      const a = area(v);
      const perM = (a * v.rho) / 1e6;
      const total = perM * (v.l / 1000) * v.n;
      return {
        outputs: [out('Gesamtgewicht', total, 'kg', 2, true), out('Gewicht je Meter', perM, 'kg/m', 3), out('Querschnittsfläche', a, 'mm²', 1)],
        steps: [`${areaStep(v)} = ${f(a, 1)} mm²`, `m′ = ${f(a, 1)} · ${f(v.rho, 0)} / 10⁶ = ${f(perM)} kg/m`, `m = ${f(perM)} · ${f(v.l / 1000)} m · ${v.n} = ${f(total, 2)} kg`],
        notes: [...notes, DENSITY_NOTE],
      };
    },
  };
}

export const METALL_CALCS: CalcDef[] = [
  profile('flachstahl', 'Flachstahl – Gewicht', [num('b', 'Breite', 'mm', 40), num('s', 'Dicke', 'mm', 5)], (v) => v.b * v.s, 'A = b · s', (v) => `A = ${f(v.b)} · ${f(v.s)}`),
  profile('rundstahl', 'Rundstahl – Gewicht', [num('d', 'Durchmesser', 'mm', 20)], (v) => (Math.PI * v.d * v.d) / 4, 'A = π · d² / 4', (v) => `A = π · ${f(v.d)}² / 4`),
  profile('vierkantstahl', 'Vierkantstahl – Gewicht', [num('a', 'Kantenlänge', 'mm', 20)], (v) => v.a * v.a, 'A = a²', (v) => `A = ${f(v.a)}²`),
  profile('rundrohr', 'Rundrohr – Gewicht', [num('da', 'Außendurchmesser', 'mm', 48.3), num('t', 'Wandstärke', 'mm', 3.2)], (v) => {
    if (2 * v.t >= v.da) throw new CalcError('Die Wandstärke muss kleiner als der halbe Außendurchmesser sein.');
    return (Math.PI / 4) * (v.da * v.da - (v.da - 2 * v.t) ** 2);
  }, 'A = π / 4 · (D² − (D − 2t)²)', (v) => `A = π / 4 · (${f(v.da)}² − ${f(v.da - 2 * v.t)}²)`),
  profile('rechteckrohr', 'Rechteck- und Quadratrohr – Gewicht', [num('b', 'Breite', 'mm', 60), num('h', 'Höhe', 'mm', 40), num('t', 'Wandstärke', 'mm', 3)], (v) => {
    if (2 * v.t >= Math.min(v.b, v.h)) throw new CalcError('Die Wandstärke muss kleiner als die halbe kleinere Seite sein.');
    return v.b * v.h - (v.b - 2 * v.t) * (v.h - 2 * v.t);
  }, 'A = b · h − (b − 2t) · (h − 2t)', (v) => `A = ${f(v.b)} · ${f(v.h)} − ${f(v.b - 2 * v.t)} · ${f(v.h - 2 * v.t)}`, ['Ohne Eckradien gerechnet – reale Hohlprofile sind wegen der gerundeten Ecken einige Prozent leichter.']),
  profile('winkelprofil', 'Winkelprofil gleichschenklig – Gewicht', [num('a', 'Schenkellänge', 'mm', 40), num('t', 'Schenkeldicke', 'mm', 4)], (v) => {
    if (v.t >= v.a) throw new CalcError('Die Schenkeldicke muss kleiner als die Schenkellänge sein.');
    return (2 * v.a - v.t) * v.t;
  }, 'A = (2a − t) · t', (v) => `A = (2 · ${f(v.a)} − ${f(v.t)}) · ${f(v.t)}`, ['Ohne Ausrundungen gerechnet – Tabellenwerte gewalzter Winkel weichen geringfügig ab.']),
  {
    id: 'blech', title: 'Blech – Gewicht', group: 'Profile & Blech',
    formula: ['m = l · b · s · ρ · Stückzahl', 'm″ = s · ρ  [kg/m²]'],
    inputs: [num('l', 'Länge', 'mm', 1000), num('b', 'Breite', 'mm', 1000), num('s', 'Dicke', 'mm', 1), RHO, cnt('n', 'Stückzahl', 1)],
    compute: ({ l, b, s, rho, n }) => {
      const perM2 = (s / 1000) * rho;
      const total = (l / 1000) * (b / 1000) * perM2 * n;
      return {
        outputs: [out('Gesamtgewicht', total, 'kg', 2, true), out('Flächengewicht', perM2, 'kg/m²', 2), out('Fläche gesamt', (l * b * n) / 1e6, 'm²', 3)],
        steps: [`m″ = ${f(s / 1000, 4)} m · ${f(rho, 0)} = ${f(perM2, 2)} kg/m²`, `m = ${f(l / 1000)} · ${f(b / 1000)} · ${f(perM2, 2)} · ${n} = ${f(total, 2)} kg`],
        notes: [DENSITY_NOTE],
      };
    },
  },
  {
    id: 'metall-ausdehnung', title: 'Längenausdehnung von Metallen', group: 'Profile & Blech',
    formula: ['ΔL = α · L · ΔT'],
    inputs: [
      { key: 'alpha', label: 'Werkstoff – α in 10⁻⁶/K (Richtwert)', kind: 'custom', unit: '10⁻⁶/K', default: 12, min: 0, minExclusive: true, options: METAL_EXPANSION },
      num('l', 'Länge', 'mm', 6000), num('dt', 'Temperaturdifferenz', 'K', 50),
    ],
    compute: ({ alpha, l, dt }) => {
      const dl = alpha * 1e-6 * l * dt;
      return {
        outputs: [out('Längenänderung', dl, 'mm', 2, true), out('je Meter', (dl / l) * 1000, 'mm/m', 3)],
        steps: [`ΔL = ${f(alpha, 1)} · 10⁻⁶ · ${f(l, 0)} · ${f(dt, 1)} = ${f(dl)} mm`],
        notes: ['α sind übliche Tabellenwerte für den Bereich um Raumtemperatur (Richtwerte, legierungsabhängig).'],
      };
    },
  },
  {
    id: 'teilkreis', title: 'Teilkreis – Lochbild', group: 'Profile & Blech',
    description: 'Gleichmäßig verteilte Bohrungen auf einem Teilkreis; Koordinaten bezogen auf den Kreismittelpunkt.',
    formula: ['Teilung φ = 360° / n', 'Sehne s = D · sin(180° / n)', 'x = D/2 · cos(φ₀ + i · φ),  y = D/2 · sin(φ₀ + i · φ)'],
    inputs: [num('d', 'Teilkreisdurchmesser D', 'mm', 100), cnt('n', 'Anzahl Löcher', 6, 2), { key: 'start', label: 'Startwinkel φ₀', kind: 'angle', default: 0, min: -360, max: 360 }],
    compute: ({ d, n, start }) => {
      if (n > 360) throw new CalcError('Höchstens 360 Löcher.');
      const phi = 360 / n;
      const chord = d * Math.sin(Math.PI / n);
      const holes = Array.from({ length: n }, (_, i) => {
        const a = rad(start + i * phi);
        return `Loch ${i + 1}: ${f(start + i * phi, 2)}° → x = ${f((d / 2) * Math.cos(a))} · y = ${f((d / 2) * Math.sin(a))} mm`;
      });
      return {
        outputs: [out('Sehnenlänge (Lochabstand)', chord, 'mm', 3, true), { label: 'Winkelteilung', value: phi, kind: 'angle', decimals: 3 }, out('Teilkreisradius', d / 2, 'mm', 3)],
        steps: [`φ = 360° / ${n} = ${f(phi)}°`, `s = ${f(d)} · sin(180° / ${n}) = ${f(chord)} mm`, ...holes],
        notes: ['Winkel gegen den Uhrzeigersinn ab der positiven x-Achse. Kontrolle am Werkstück: Der Abstand benachbarter Körnerpunkte muss die Sehnenlänge ergeben.'],
      };
    },
  },
  {
    id: 'abwicklung', title: 'Biegen – gestreckte Länge (Abwicklung)', group: 'Profile & Blech',
    description: 'Schenkel a und b sind die geraden Stücke bis zum Beginn des Bogens.',
    formula: ['Bogenlänge der neutralen Faser: l_B = π · α / 180 · (r + k · s)', 'L = a + b + l_B'],
    inputs: [
      num('a', 'Gerader Schenkel a', 'mm', 50, { minExclusive: false }), num('b', 'Gerader Schenkel b', 'mm', 30, { minExclusive: false }),
      num('r', 'Innenradius r', 'mm', 2, { minExclusive: false }), num('s', 'Blechdicke s', 'mm', 2),
      { key: 'k', label: 'k-Faktor (Lage der neutralen Faser)', kind: 'number', default: 0.4, min: 0, minExclusive: true, max: 0.5, help: 'typisch 0,3–0,5; laut Biegeversuch oder Tabelle des Maschinenherstellers' },
      { key: 'w', label: 'Biegewinkel α', kind: 'angle', default: 90, min: 0, minExclusive: true, max: 180 },
    ],
    compute: ({ a, b, r, s, k, w }) => {
      const arc = rad(w) * (r + k * s);
      return {
        outputs: [out('Gestreckte Länge', a + b + arc, 'mm', 2, true), out('Bogenlänge neutrale Faser', arc, 'mm', 3)],
        steps: [`l_B = π · ${f(w, 1)} / 180 · (${f(r)} + ${f(k)} · ${f(s)}) = ${f(arc)} mm`, `L = ${f(a)} + ${f(b)} + ${f(arc)} = ${f(a + b + arc, 2)} mm`],
        notes: ['Der k-Faktor hängt von Werkstoff, Verhältnis r/s und Biegeverfahren ab – für Serien mit einem Probeteil ermitteln. Mindestbiegeradien des Werkstoffs beachten.'],
      };
    },
  },
];

const VC_NOTE = 'Die Schnittgeschwindigkeit vc ist eine Eingabe: Wert laut Werkzeughersteller für Schneidstoff und Werkstoff verwenden. Höchstdrehzahl von Maschine und Spannmittel beachten.';
const rpm = (vc: number, d: number) => (vc * 1000) / (Math.PI * d);

export const ZERSPANUNG_CALCS: CalcDef[] = [
  {
    id: 'drehen', title: 'Drehen – Drehzahl, Vorschub, Hauptzeit', group: 'Zerspanung Metall',
    formula: ['n = vc · 1000 / (π · d)', 'vf = f · n', 'th = L · i / (f · n)', 'Q = ap · f · vc  [cm³/min]'],
    inputs: [num('vc', 'Schnittgeschwindigkeit vc', 'm/min', 180), num('d', 'Drehdurchmesser d', 'mm', 50), num('fr', 'Vorschub f', 'mm/U', 0.2), num('ap', 'Schnitttiefe ap', 'mm', 2), num('l', 'Drehlänge L inkl. An- und Überlauf', 'mm', 120), cnt('i', 'Anzahl Schnitte i', 1)],
    compute: ({ vc, d, fr, ap, l, i }) => {
      const n = rpm(vc, d);
      const th = (l * i) / (fr * n);
      return {
        outputs: [out('Drehzahl', n, '1/min', 0, true), out('Hauptzeit', th, 'min', 2, true), out('Vorschubgeschwindigkeit', fr * n, 'mm/min', 0), out('Zeitspanvolumen', ap * fr * vc, 'cm³/min', 1)],
        steps: [`n = ${f(vc, 1)} · 1000 / (π · ${f(d)}) = ${f(n, 0)} 1/min`, `vf = ${f(fr)} · ${f(n, 0)} = ${f(fr * n, 0)} mm/min`, `th = ${f(l, 1)} · ${i} / (${f(fr)} · ${f(n, 0)}) = ${f(th)} min`, `Q = ${f(ap)} · ${f(fr)} · ${f(vc, 1)} = ${f(ap * fr * vc, 1)} cm³/min`],
        notes: [VC_NOTE, 'Konstante Drehzahl angenommen; beim Plandrehen ändert sich vc mit dem Durchmesser.'],
      };
    },
  },
  {
    id: 'fraesen-metall', title: 'Fräsen (Metall) – Vorschub, Zeitspanvolumen, Hauptzeit', group: 'Zerspanung Metall',
    formula: ['n = vc · 1000 / (π · D)', 'vf = fz · z · n', 'Q = ae · ap · vf / 1000  [cm³/min]', 'th = L / vf'],
    inputs: [num('vc', 'Schnittgeschwindigkeit vc', 'm/min', 120), num('d', 'Fräserdurchmesser D', 'mm', 10), cnt('z', 'Zähnezahl z', 4), num('fz', 'Zahnvorschub fz', 'mm', 0.05), num('ae', 'Eingriffsbreite ae', 'mm', 5), num('ap', 'Schnitttiefe ap', 'mm', 10), num('l', 'Fräsweg L inkl. An- und Überlauf', 'mm', 200)],
    compute: ({ vc, d, z, fz, ae, ap, l }) => {
      if (ae > d) throw new CalcError('Die Eingriffsbreite kann nicht größer als der Fräserdurchmesser sein.');
      const n = rpm(vc, d);
      const vf = fz * z * n;
      return {
        outputs: [out('Drehzahl', n, '1/min', 0, true), out('Vorschubgeschwindigkeit', vf, 'mm/min', 0, true), out('Zeitspanvolumen', (ae * ap * vf) / 1000, 'cm³/min', 1), out('Hauptzeit', l / vf, 'min', 2)],
        steps: [`n = ${f(vc, 1)} · 1000 / (π · ${f(d)}) = ${f(n, 0)} 1/min`, `vf = ${f(fz)} · ${z} · ${f(n, 0)} = ${f(vf, 0)} mm/min`, `Q = ${f(ae)} · ${f(ap)} · ${f(vf, 0)} / 1000 = ${f((ae * ap * vf) / 1000, 1)} cm³/min`, `th = ${f(l, 1)} / ${f(vf, 0)} = ${f(l / vf)} min`],
        notes: [VC_NOTE],
      };
    },
  },
  {
    id: 'gewindeschneiden', title: 'Gewindeschneiden – Drehzahl und Zeit', group: 'Zerspanung Metall',
    formula: ['n = vc · 1000 / (π · d)', 'vf = P · n', 't = 2 · Tiefe / vf  (Schneiden und Rücklauf)'],
    inputs: [num('vc', 'Schnittgeschwindigkeit vc', 'm/min', 10), num('d', 'Gewinde-Nenndurchmesser d', 'mm', 8), num('p', 'Steigung P', 'mm', 1.25), num('t', 'Gewindetiefe inkl. Anschnitt', 'mm', 20)],
    compute: ({ vc, d, p, t }) => {
      const n = rpm(vc, d);
      const vf = p * n;
      return {
        outputs: [out('Drehzahl', n, '1/min', 0, true), out('Vorschubgeschwindigkeit', vf, 'mm/min', 0), out('Zeit je Gewinde', ((2 * t) / vf) * 60, 's', 1, true)],
        steps: [`n = ${f(vc, 1)} · 1000 / (π · ${f(d)}) = ${f(n, 0)} 1/min`, `vf = ${f(p)} · ${f(n, 0)} = ${f(vf, 0)} mm/min`, `t = 2 · ${f(t, 1)} / ${f(vf, 0)} = ${f((2 * t) / vf, 4)} min`],
        notes: [VC_NOTE, 'Der Vorschub muss exakt der Steigung entsprechen (Ausgleichsfutter oder Synchronspindel). Rücklauf mit gleicher Drehzahl angenommen, ohne Umschaltzeit.'],
      };
    },
  },
  {
    id: 'rautiefe', title: 'Theoretische Rautiefe beim Drehen', group: 'Zerspanung Metall',
    formula: ['Rt ≈ f² / (8 · rε)'],
    inputs: [num('fr', 'Vorschub f', 'mm/U', 0.1), num('re', 'Eckenradius rε', 'mm', 0.4)],
    compute: ({ fr, re }) => {
      const rt = ((fr * fr) / (8 * re)) * 1000;
      return {
        outputs: [out('Theoretische Rautiefe Rt', rt, 'µm', 2, true)],
        steps: [`Rt = ${f(fr)}² / (8 · ${f(re)}) = ${f(rt / 1000, 5)} mm = ${f(rt, 2)} µm`],
        notes: ['Rein geometrischer Wert. Die tatsächliche Oberfläche ist durch Schwingungen, Aufbauschneide und Verschleiß rauer. Näherung gültig für f deutlich kleiner als rε.'],
      };
    },
  },
  {
    id: 'senken-reiben', title: 'Senken und Reiben – Drehzahl', group: 'Zerspanung Metall',
    formula: ['n = vc · 1000 / (π · d)'],
    inputs: [num('vc', 'Schnittgeschwindigkeit vc', 'm/min', 12), num('d', 'Werkzeugdurchmesser d (größter schneidender Durchmesser)', 'mm', 16)],
    compute: ({ vc, d }) => ({
      outputs: [out('Drehzahl', rpm(vc, d), '1/min', 0, true)],
      steps: [`n = ${f(vc, 1)} · 1000 / (π · ${f(d)}) = ${f(rpm(vc, d), 0)} 1/min`],
      notes: [VC_NOTE, 'Bei Kegelsenkern den größten Durchmesser der Senkung einsetzen. Reiben und Senken laufen mit deutlich niedrigerem vc als Bohren – Wert dem Werkzeugdatenblatt entnehmen.'],
    }),
  },
];

const WELD_NOTE = 'Reine Mengenermittlung. Die Bemessung tragender Schweißnähte (Nahtdicke, Nachweis) ist Fachplanung und nicht Gegenstand dieses Rechners.';
const WELD_K = [{ label: 'UP-Schweißen – k = 1,0', value: 1.0 }, { label: 'E-Hand – k = 0,8', value: 0.8 }, { label: 'MAG / MIG – k = 0,8', value: 0.8 }, { label: 'WIG – k = 0,6', value: 0.6 }];

function weldMass(areaMm2: number, lengthMm: number, yieldPct: number) {
  const vol = (areaMm2 * lengthMm) / 1000; // cm³
  const mass = vol * 7.85; // g
  return { vol, mass, filler: mass / (yieldPct / 100) };
}
const YIELD: InputDef = { key: 'aus', label: 'Ausbringung des Zusatzwerkstoffs', kind: 'percent', default: 90, min: 1, max: 100, help: 'laut Hersteller; Stabelektroden deutlich niedriger als Massivdraht' };

export const SCHWEISS_CALCS: CalcDef[] = [
  {
    id: 'kehlnaht', title: 'Kehlnaht – Volumen und Zusatzwerkstoff', group: 'Schweißen',
    formula: ['A = a²  (gleichschenklige Kehlnaht, a = Nahtdicke)', 'V = A · L', 'm = V · 7,85 g/cm³', 'Zusatzwerkstoff = m / Ausbringung'],
    inputs: [num('a', 'Nahtdicke a (a-Maß)', 'mm', 4), num('l', 'Nahtlänge gesamt', 'mm', 1000), YIELD],
    compute: ({ a, l, aus }) => {
      const r = weldMass(a * a, l, aus);
      return {
        outputs: [out('Zusatzwerkstoffbedarf', r.filler, 'g', 0, true), out('Masse Schweißgut', r.mass, 'g', 0), out('Nahtvolumen', r.vol, 'cm³', 2), out('Nahtquerschnitt', a * a, 'mm²', 1), out('Schenkellänge z', a * Math.SQRT2, 'mm', 2)],
        steps: [`A = ${f(a)}² = ${f(a * a, 1)} mm²`, `V = ${f(a * a, 1)} · ${f(l, 0)} / 1000 = ${f(r.vol, 2)} cm³`, `m = ${f(r.vol, 2)} · 7,85 = ${f(r.mass, 1)} g`, `Zusatzwerkstoff = ${f(r.mass, 1)} / ${f(aus / 100, 2)} = ${f(r.filler, 1)} g`],
        notes: ['Flache Naht ohne Überwölbung und ohne Einbrand gerechnet; reale Nähte brauchen eher mehr. Dichte 7,85 g/cm³ gilt für Stahl.', WELD_NOTE],
      };
    },
  },
  {
    id: 'v-naht', title: 'V-Naht – Volumen und Zusatzwerkstoff', group: 'Schweißen',
    formula: ['A = s² · tan(β / 2) + b · s  (β = Öffnungswinkel, b = Spalt)', 'V = A · L', 'm = V · 7,85 g/cm³'],
    inputs: [num('s', 'Blechdicke s', 'mm', 8), { key: 'w', label: 'Öffnungswinkel β', kind: 'angle', default: 60, min: 0, minExclusive: true, max: 120 }, num('b', 'Spalt b', 'mm', 2, { minExclusive: false }), num('l', 'Nahtlänge gesamt', 'mm', 1000), YIELD],
    compute: ({ s, w, b, l, aus }) => {
      const area = s * s * Math.tan(rad(w / 2)) + b * s;
      const r = weldMass(area, l, aus);
      return {
        outputs: [out('Zusatzwerkstoffbedarf', r.filler, 'g', 0, true), out('Masse Schweißgut', r.mass, 'g', 0), out('Nahtvolumen', r.vol, 'cm³', 2), out('Nahtquerschnitt', area, 'mm²', 1)],
        steps: [`A = ${f(s)}² · tan(${f(w / 2, 1)}°) + ${f(b)} · ${f(s)} = ${f(area, 2)} mm²`, `V = ${f(area, 2)} · ${f(l, 0)} / 1000 = ${f(r.vol, 2)} cm³`, `m = ${f(r.vol, 2)} · 7,85 = ${f(r.mass, 1)} g`, `Zusatzwerkstoff = ${f(r.mass, 1)} / ${f(aus / 100, 2)} = ${f(r.filler, 1)} g`],
        notes: ['Ohne Nahtüberhöhung, Wurzelüberhöhung und Steghöhe gerechnet – in der Praxis einen Zuschlag einplanen. Dichte 7,85 g/cm³ gilt für Stahl.', WELD_NOTE],
      };
    },
  },
  {
    id: 'streckenenergie', title: 'Streckenenergie und Wärmeeinbringung', group: 'Schweißen',
    formula: ['E = U · I / v  [J/mm]', 'Q = k · E / 1000  [kJ/mm]'],
    inputs: [num('u', 'Lichtbogenspannung U', 'V', 24), num('i', 'Schweißstrom I', 'A', 180), num('v', 'Schweißgeschwindigkeit v', 'mm/s', 5), { key: 'k', label: 'Verfahren – thermischer Wirkungsgrad k', kind: 'number', default: 0.8, min: 0, minExclusive: true, max: 1, options: WELD_K }],
    compute: ({ u, i, v, k }) => {
      const e = (u * i) / v;
      return {
        outputs: [out('Wärmeeinbringung Q', (k * e) / 1000, 'kJ/mm', 3, true), out('Streckenenergie E', e / 1000, 'kJ/mm', 3), out('Schweißgeschwindigkeit', v * 6, 'cm/min', 1)],
        steps: [`E = ${f(u, 1)} · ${f(i, 0)} / ${f(v, 2)} = ${f(e, 1)} J/mm`, `Q = ${f(k, 2)} · ${f(e, 1)} / 1000 = ${f((k * e) / 1000)} kJ/mm`],
        notes: ['Die Wirkungsgrade k sind übliche Werte, wie sie nach EN 1011-1 verwendet werden – hier nicht am Normtext geprüft. Zulässige Wärmeeinbringung laut Schweißanweisung (WPS) bzw. Werkstoffhersteller.'],
      };
    },
  },
  {
    id: 'schweisszeit', title: 'Schweißzeit abschätzen', group: 'Schweißen',
    formula: ['Lichtbogenzeit = Nahtlänge · Lagen / v', 'Gesamtzeit = Lichtbogenzeit / Einschaltdauer'],
    inputs: [num('l', 'Nahtlänge gesamt', 'mm', 2000), cnt('n', 'Anzahl Lagen / Raupen', 1), num('v', 'Schweißgeschwindigkeit v', 'cm/min', 30), { key: 'ed', label: 'Einschaltdauer (Anteil Lichtbogenzeit)', kind: 'percent', default: 30, min: 1, max: 100, help: 'betriebsabhängiger Erfahrungswert – selbst ermitteln' }],
    compute: ({ l, n, v, ed }) => {
      const arc = (l * n) / (v * 10);
      return {
        outputs: [out('Gesamtzeit', arc / (ed / 100), 'min', 1, true), out('Reine Lichtbogenzeit', arc, 'min', 1)],
        steps: [`Lichtbogenzeit = ${f(l, 0)} mm · ${n} / ${f(v * 10, 0)} mm/min = ${f(arc, 2)} min`, `Gesamtzeit = ${f(arc, 2)} / ${f(ed / 100, 2)} = ${f(arc / (ed / 100), 1)} min`],
        notes: ['Abschätzung. Die Einschaltdauer (Heften, Schlacke entfernen, Umspannen, Pausen) streut stark und ist eine Eingabe, kein Kennwert.'],
      };
    },
  },
];

export const MECHANIK_CALCS: CalcDef[] = [
  {
    id: 'hebel', title: 'Hebelgesetz', group: 'Mechanik',
    description: 'Welche Kraft am anderen Ende eines Hebels ankommt – z. B. bei Brechstange oder Zange.',
    formula: ['F1 · l1 = F2 · l2', 'F2 = F1 · l1 / l2'],
    inputs: [num('f1', 'Kraft F1', 'N', 200), num('l1', 'Hebelarm l1', 'mm', 800), num('l2', 'Hebelarm l2', 'mm', 100)],
    compute: ({ f1, l1, l2 }) => ({
      outputs: [out('Kraft F2', (f1 * l1) / l2, 'N', 1, true), out('Kraftübersetzung', l1 / l2, '', 2), out('Drehmoment am Drehpunkt', (f1 * l1) / 1000, 'Nm', 1)],
      steps: [`F2 = ${f(f1, 1)} · ${f(l1, 1)} / ${f(l2, 1)} = ${f((f1 * l1) / l2, 1)} N`],
      notes: ['Hebelarme senkrecht zur Kraftrichtung gemessen; Reibung im Lager vernachlässigt.'],
    }),
  },
  {
    id: 'moment-leistung', title: 'Drehmoment ↔ Leistung', group: 'Mechanik',
    formula: ['P [kW] = M [Nm] · n [1/min] / 9550', 'M = 9550 · P / n'],
    inputs: [num('m', 'Drehmoment M', 'Nm', 50), num('n', 'Drehzahl n', '1/min', 1450)],
    compute: ({ m, n }) => ({
      outputs: [out('Leistung', (m * n) / 9550, 'kW', 3, true), out('Winkelgeschwindigkeit', (2 * Math.PI * n) / 60, 'rad/s', 2)],
      steps: [`P = ${f(m, 2)} · ${f(n, 0)} / 9550 = ${f((m * n) / 9550)} kW`],
      notes: ['9550 = 60 000 / (2π), gerundet. Umgekehrt: M = 9550 · P / n.'],
    }),
  },
  {
    id: 'zahnrad-uebersetzung', title: 'Zahnradübersetzung', group: 'Mechanik',
    formula: ['i = z2 / z1', 'n2 = n1 / i', 'M2 = M1 · i · η'],
    inputs: [cnt('z1', 'Zähnezahl treibendes Rad z1', 20, 3), cnt('z2', 'Zähnezahl getriebenes Rad z2', 60, 3), num('n1', 'Antriebsdrehzahl n1', '1/min', 1450), num('m1', 'Antriebsmoment M1', 'Nm', 10), { key: 'eta', label: 'Wirkungsgrad der Stufe', kind: 'percent', default: 98, min: 1, max: 100 }],
    compute: ({ z1, z2, n1, m1, eta }) => {
      const i = z2 / z1;
      return {
        outputs: [out('Übersetzung i', i, '', 3, true), out('Abtriebsdrehzahl n2', n1 / i, '1/min', 1, true), out('Abtriebsmoment M2', m1 * i * (eta / 100), 'Nm', 2)],
        steps: [`i = ${z2} / ${z1} = ${f(i)}`, `n2 = ${f(n1, 0)} / ${f(i)} = ${f(n1 / i, 1)} 1/min`, `M2 = ${f(m1, 2)} · ${f(i)} · ${f(eta / 100, 2)} = ${f(m1 * i * (eta / 100), 2)} Nm`],
        notes: ['i > 1 = Übersetzung ins Langsame. Der Wirkungsgrad ist eine Eingabe (Annahme), kein hinterlegter Kennwert.'],
      };
    },
  },
  {
    id: 'zahnrad-modul', title: 'Zahnradmaße aus Modul (Geradverzahnung)', group: 'Mechanik',
    formula: ['d = m · z', 'da = d + 2 · m', 'df = d − 2,5 · m', 'p = π · m', 'a = m · (z1 + z2) / 2'],
    inputs: [num('m', 'Modul m', 'mm', 2), cnt('z1', 'Zähnezahl z1', 20, 3), cnt('z2', 'Zähnezahl Gegenrad z2', 40, 3)],
    compute: ({ m, z1, z2 }) => ({
      outputs: [out('Teilkreis d1', m * z1, 'mm', 2, true), out('Kopfkreis da1', m * z1 + 2 * m, 'mm', 2), out('Fußkreis df1', m * z1 - 2.5 * m, 'mm', 2), out('Teilkreis d2', m * z2, 'mm', 2), out('Achsabstand a', (m * (z1 + z2)) / 2, 'mm', 2, true), out('Teilung p', Math.PI * m, 'mm', 3)],
      steps: [`d1 = ${f(m)} · ${z1} = ${f(m * z1, 2)} mm; da1 = ${f(m * z1, 2)} + 2 · ${f(m)} = ${f(m * z1 + 2 * m, 2)} mm`, `a = ${f(m)} · (${z1} + ${z2}) / 2 = ${f((m * (z1 + z2)) / 2, 2)} mm`],
      notes: ['Stirnrad ohne Profilverschiebung. Fußkreis mit Kopfspiel 0,25 · m gerechnet (übliches Bezugsprofil).'],
    }),
  },
  {
    id: 'riemen', title: 'Riemenantrieb', group: 'Mechanik',
    formula: ['i = D2 / D1', 'v = π · D1 · n1 / 60 000  [m/s]', 'L ≈ 2a + π/2 · (D1 + D2) + (D2 − D1)² / (4a)'],
    inputs: [num('d1', 'Durchmesser treibende Scheibe D1', 'mm', 100), num('d2', 'Durchmesser getriebene Scheibe D2', 'mm', 250), num('a', 'Achsabstand a', 'mm', 500), num('n1', 'Antriebsdrehzahl n1', '1/min', 1450)],
    compute: ({ d1, d2, a, n1 }) => {
      if (a <= (d1 + d2) / 2) throw new CalcError('Der Achsabstand muss größer als die Summe der Scheibenradien sein.');
      const len = 2 * a + (Math.PI / 2) * (d1 + d2) + (d2 - d1) ** 2 / (4 * a);
      return {
        outputs: [out('Riemenlänge (offen)', len, 'mm', 0, true), out('Übersetzung i', d2 / d1, '', 3), out('Abtriebsdrehzahl n2', (n1 * d1) / d2, '1/min', 0), out('Riemengeschwindigkeit', (Math.PI * d1 * n1) / 60000, 'm/s', 2)],
        steps: [`L = 2 · ${f(a, 1)} + π/2 · (${f(d1, 1)} + ${f(d2, 1)}) + (${f(d2, 1)} − ${f(d1, 1)})² / (4 · ${f(a, 1)}) = ${f(len, 1)} mm`, `i = ${f(d2, 1)} / ${f(d1, 1)} = ${f(d2 / d1)}; n2 = ${f((n1 * d1) / d2, 0)} 1/min`, `v = π · ${f(d1, 1)} · ${f(n1, 0)} / 60 000 = ${f((Math.PI * d1 * n1) / 60000, 2)} m/s`],
        notes: ['Näherungsformel für den offenen Riementrieb, ohne Schlupf. Bei Keil- und Zahnriemen mit Wirkdurchmessern rechnen und die nächste lieferbare Länge wählen.'],
      };
    },
  },
  {
    id: 'feder', title: 'Feder – Kraft, Arbeit, Schaltungen', group: 'Mechanik',
    formula: ['F = c · s', 'W = c · s² / 2', 'parallel: c = c1 + c2', 'in Reihe: c = c1 · c2 / (c1 + c2)'],
    inputs: [num('c1', 'Federrate c1', 'N/mm', 10), num('c2', 'Federrate zweite Feder c2', 'N/mm', 15), num('s', 'Federweg s', 'mm', 20)],
    compute: ({ c1, c2, s }) => {
      const par = c1 + c2, ser = (c1 * c2) / (c1 + c2);
      return {
        outputs: [out('Kraft Feder 1', c1 * s, 'N', 1, true), out('Federarbeit Feder 1', (c1 * s * s) / 2000, 'J', 3), out('Gesamtrate parallel', par, 'N/mm', 3), out('Kraft parallel', par * s, 'N', 1), out('Gesamtrate in Reihe', ser, 'N/mm', 3), out('Kraft in Reihe', ser * s, 'N', 1)],
        steps: [`F = ${f(c1)} · ${f(s)} = ${f(c1 * s, 1)} N; W = ${f(c1)} · ${f(s)}² / 2 = ${f((c1 * s * s) / 2, 1)} N·mm`, `parallel: c = ${f(c1)} + ${f(c2)} = ${f(par)} N/mm`, `Reihe: c = ${f(c1)} · ${f(c2)} / (${f(c1)} + ${f(c2)}) = ${f(ser)} N/mm`],
        notes: ['Lineare Kennlinie (Hooke) vorausgesetzt; Federweg jeweils als Gesamtweg der Anordnung.'],
      };
    },
  },
  {
    id: 'schiefe-ebene', title: 'Reibung und schiefe Ebene', group: 'Mechanik',
    formula: ['FG = m · g', 'FH = FG · sin α', 'FN = FG · cos α', 'FR = μ · FN', 'bleibt liegen, wenn tan α ≤ μ'],
    inputs: [num('m', 'Masse', 'kg', 100), { key: 'w', label: 'Neigungswinkel α', kind: 'angle', default: 15, min: 0, max: 89 }, { key: 'mu', label: 'Reibungszahl μ', kind: 'number', default: 0.3, min: 0, max: 2, help: 'Haftreibungszahl der Paarung – Eingabe' }],
    compute: ({ m, w, mu }) => {
      const fg = m * 9.81, fh = fg * Math.sin(rad(w)), fn = fg * Math.cos(rad(w)), fr = mu * fn;
      const stays = fh <= fr + 1e-9;
      return {
        outputs: [out('Hangabtriebskraft', fh, 'N', 1, true), out('Normalkraft', fn, 'N', 1), out('Maximale Reibkraft', fr, 'N', 1), out('Kraft zum Halten bzw. Überschuss', Math.abs(fh - fr), 'N', 1), { label: 'Grenzwinkel (arctan μ)', value: (Math.atan(mu) * 180) / Math.PI, kind: 'angle', decimals: 2 }],
        steps: [`FG = ${f(m, 2)} · 9,81 = ${f(fg, 1)} N`, `FH = ${f(fg, 1)} · sin ${f(w, 1)}° = ${f(fh, 1)} N`, `FN = ${f(fg, 1)} · cos ${f(w, 1)}° = ${f(fn, 1)} N; FR = ${f(mu, 2)} · ${f(fn, 1)} = ${f(fr, 1)} N`],
        notes: [stays ? 'FH ≤ FR: Der Körper bleibt liegen (Selbsthemmung) – der vierte Wert ist die Reserve.' : 'FH > FR: Der Körper rutscht – der vierte Wert ist die zusätzlich nötige Haltekraft.', 'Reibungszahlen streuen stark (Oberfläche, Feuchte, Schmierung). Keine Grundlage für Ladungssicherung oder Standsicherheitsnachweise.'],
      };
    },
  },
  {
    id: 'gewichtskraft', title: 'Gewichtskraft und Kraft umrechnen', group: 'Mechanik',
    formula: ['FG = m · g  mit g = 9,81 m/s²', '1 kN = 1000 N', '1 kp = 9,80665 N'],
    inputs: [num('m', 'Masse', 'kg', 100)],
    compute: ({ m }) => ({
      outputs: [out('Gewichtskraft', m * 9.81, 'N', 1, true), out('Gewichtskraft', (m * 9.81) / 1000, 'kN', 3), out('in daN', (m * 9.81) / 10, 'daN', 1)],
      steps: [`FG = ${f(m, 2)} · 9,81 = ${f(m * 9.81, 1)} N = ${f((m * 9.81) / 1000)} kN`],
      notes: ['Umgekehrt: m = F / 9,81. Faustwert: 1 kg drückt mit rund 10 N (1 daN).'],
    }),
  },
];

export const HYDRAULIK_CALCS: CalcDef[] = [
  {
    id: 'zylinderkraft', title: 'Hydraulikzylinder – Kraft', group: 'Hydraulik',
    formula: ['A_K = π · D² / 4', 'A_R = π · (D² − d²) / 4', 'F = p · A · η   (1 bar = 0,1 N/mm²)'],
    inputs: [num('p', 'Betriebsdruck p', 'bar', 100), num('dk', 'Kolbendurchmesser D', 'mm', 50), num('ds', 'Kolbenstangendurchmesser d', 'mm', 28, { minExclusive: false }), { key: 'eta', label: 'Wirkungsgrad (Reibung)', kind: 'percent', default: 100, min: 1, max: 100, help: 'Annahme; häufig 90–95 % angesetzt' }],
    compute: ({ p, dk, ds, eta }) => {
      if (ds >= dk) throw new CalcError('Die Kolbenstange muss dünner als der Kolben sein.');
      const ak = (Math.PI * dk * dk) / 4, ar = (Math.PI * (dk * dk - ds * ds)) / 4;
      const k = (p * 0.1 * (eta / 100)) / 1000;
      return {
        outputs: [out('Kraft Ausfahren (Druck)', ak * k, 'kN', 2, true), out('Kraft Einfahren (Zug)', ar * k, 'kN', 2, true), out('Kolbenfläche', ak / 100, 'cm²', 2), out('Ringfläche', ar / 100, 'cm²', 2)],
        steps: [`A_K = π · ${f(dk, 1)}² / 4 = ${f(ak, 1)} mm²; A_R = π · (${f(dk, 1)}² − ${f(ds, 1)}²) / 4 = ${f(ar, 1)} mm²`, `F_aus = ${f(p, 1)} bar · 0,1 · ${f(ak, 1)} · ${f(eta / 100, 2)} = ${f(ak * k * 1000, 0)} N = ${f(ak * k, 2)} kN`, `F_ein = ${f(p, 1)} · 0,1 · ${f(ar, 1)} · ${f(eta / 100, 2)} = ${f(ar * k, 2)} kN`],
        notes: ['Statische Kraft ohne Gegendruck auf der Abflussseite. Knicksicherheit der Kolbenstange und zulässiger Betriebsdruck laut Hersteller.'],
      };
    },
  },
  {
    id: 'hubgeschwindigkeit', title: 'Hydraulikzylinder – Hubgeschwindigkeit und Hubzeit', group: 'Hydraulik',
    formula: ['v = Q / A', 't = Hub / v'],
    inputs: [num('q', 'Volumenstrom Q', 'l/min', 20), num('dk', 'Kolbendurchmesser D', 'mm', 50), num('ds', 'Kolbenstangendurchmesser d', 'mm', 28, { minExclusive: false }), num('h', 'Hub', 'mm', 300)],
    compute: ({ q, dk, ds, h }) => {
      if (ds >= dk) throw new CalcError('Die Kolbenstange muss dünner als der Kolben sein.');
      const ak = (Math.PI * dk * dk) / 4, ar = (Math.PI * (dk * dk - ds * ds)) / 4;
      const qmm = (q * 1e6) / 60; // mm³/s
      const va = qmm / ak, ve = qmm / ar;
      return {
        outputs: [out('Geschwindigkeit Ausfahren', va, 'mm/s', 1, true), out('Hubzeit Ausfahren', h / va, 's', 2, true), out('Geschwindigkeit Einfahren', ve, 'mm/s', 1), out('Hubzeit Einfahren', h / ve, 's', 2)],
        steps: [`Q = ${f(q, 2)} l/min = ${f(qmm, 0)} mm³/s`, `v_aus = ${f(qmm, 0)} / ${f(ak, 1)} = ${f(va, 1)} mm/s → t = ${f(h, 0)} / ${f(va, 1)} = ${f(h / va, 2)} s`, `v_ein = ${f(qmm, 0)} / ${f(ar, 1)} = ${f(ve, 1)} mm/s → t = ${f(h / ve, 2)} s`],
        notes: ['Ohne Leckverluste; gleicher Volumenstrom in beide Richtungen angenommen.'],
      };
    },
  },
  {
    id: 'pumpenleistung', title: 'Hydraulikpumpe – Antriebsleistung', group: 'Hydraulik',
    formula: ['P [kW] = p [bar] · Q [l/min] / (600 · η)'],
    inputs: [num('p', 'Druck p', 'bar', 160), num('q', 'Volumenstrom Q', 'l/min', 20), { key: 'eta', label: 'Gesamtwirkungsgrad η', kind: 'percent', default: 85, min: 1, max: 100, help: 'laut Pumpendatenblatt' }],
    compute: ({ p, q, eta }) => ({
      outputs: [out('Antriebsleistung', (p * q) / (600 * (eta / 100)), 'kW', 2, true), out('Hydraulische Leistung', (p * q) / 600, 'kW', 2)],
      steps: [`P_hyd = ${f(p, 1)} · ${f(q, 2)} / 600 = ${f((p * q) / 600, 2)} kW`, `P_an = ${f((p * q) / 600, 2)} / ${f(eta / 100, 2)} = ${f((p * q) / (600 * (eta / 100)), 2)} kW`],
      notes: ['Der Wirkungsgrad ist eine Eingabe. Motor mit Reserve und nach Betriebsart auswählen.'],
    }),
  },
  {
    id: 'pumpen-volumenstrom', title: 'Hydraulikpumpe – Volumenstrom', group: 'Hydraulik',
    formula: ['Q [l/min] = Vg [cm³/U] · n [1/min] · η_vol / 1000'],
    inputs: [num('vg', 'Verdrängungsvolumen Vg', 'cm³/U', 14), num('n', 'Drehzahl n', '1/min', 1450), { key: 'eta', label: 'Volumetrischer Wirkungsgrad', kind: 'percent', default: 95, min: 1, max: 100 }],
    compute: ({ vg, n, eta }) => ({
      outputs: [out('Volumenstrom', (vg * n * (eta / 100)) / 1000, 'l/min', 2, true), out('theoretisch', (vg * n) / 1000, 'l/min', 2)],
      steps: [`Q = ${f(vg, 2)} · ${f(n, 0)} · ${f(eta / 100, 2)} / 1000 = ${f((vg * n * (eta / 100)) / 1000, 2)} l/min`],
      notes: ['Der volumetrische Wirkungsgrad ist eine Eingabe laut Datenblatt; er sinkt mit Druck und Verschleiß.'],
    }),
  },
];

export const DRUCKLUFT_CALCS: CalcDef[] = [
  {
    id: 'kesselfuellzeit', title: 'Druckluftkessel – Füllzeit', group: 'Druckluft',
    formula: ['t = V · (p2 − p1) / (Q · 1 bar)'],
    inputs: [num('v', 'Kesselvolumen V', 'l', 90), num('p1', 'Anfangsdruck p1 (Überdruck)', 'bar', 0, { minExclusive: false }), num('p2', 'Enddruck p2 (Überdruck)', 'bar', 10), num('q', 'Liefermenge Q des Kompressors', 'l/min', 250)],
    compute: ({ v, p1, p2, q }) => {
      if (p2 <= p1) throw new CalcError('Der Enddruck muss größer als der Anfangsdruck sein.');
      const t = (v * (p2 - p1)) / q;
      return {
        outputs: [out('Füllzeit', t, 'min', 2, true), out('entspricht', t * 60, 's', 0), out('Eingefüllte Luftmenge', v * (p2 - p1), 'l (Normzustand)', 0)],
        steps: [`t = ${f(v, 1)} · (${f(p2, 1)} − ${f(p1, 1)}) / ${f(q, 1)} = ${f(t, 2)} min`],
        notes: ['Liefermenge auf den Ansaugzustand bezogen (nicht die höhere Ansaugleistung des Prospekts), isotherm und mit konstanter Liefermenge gerechnet – die reale Füllzeit ist etwas länger.'],
      };
    },
  },
  {
    id: 'kessel-nutzluft', title: 'Druckluftkessel – nutzbare Luftmenge', group: 'Druckluft',
    formula: ['V_nutz = V · (p_aus − p_ein) / 1 bar', 'Überbrückungszeit = V_nutz / Verbrauch'],
    inputs: [num('v', 'Kesselvolumen V', 'l', 90), num('pmax', 'Ausschaltdruck', 'bar', 10), num('pmin', 'Einschaltdruck bzw. Mindestdruck', 'bar', 8), num('q', 'Luftverbrauch der Verbraucher', 'l/min', 200)],
    compute: ({ v, pmax, pmin, q }) => {
      if (pmax <= pmin) throw new CalcError('Der Ausschaltdruck muss größer als der Einschaltdruck sein.');
      const vn = v * (pmax - pmin);
      return {
        outputs: [out('Nutzbare Luftmenge', vn, 'l (Normzustand)', 0, true), out('Überbrückungszeit ohne Kompressor', (vn / q) * 60, 's', 0)],
        steps: [`V_nutz = ${f(v, 1)} · (${f(pmax, 1)} − ${f(pmin, 1)}) = ${f(vn, 0)} l`, `t = ${f(vn, 0)} / ${f(q, 1)} = ${f(vn / q, 2)} min`],
        notes: ['Isotherm gerechnet. Der Verbrauch bezieht sich auf entspannte Luft (Normzustand).'],
      };
    },
  },
  {
    id: 'zylinder-luftverbrauch', title: 'Pneumatikzylinder – Luftverbrauch', group: 'Druckluft',
    formula: ['V_Hub = A · Hub', 'Normvolumen = V · (p + 1 bar) / 1 bar', 'je Doppelhub: Kolbenseite + Stangenseite'],
    inputs: [num('dk', 'Kolbendurchmesser', 'mm', 50), num('ds', 'Kolbenstangendurchmesser', 'mm', 20, { minExclusive: false }), num('h', 'Hub', 'mm', 200), num('p', 'Betriebsdruck (Überdruck)', 'bar', 6), num('n', 'Doppelhübe je Minute', '1/min', 10)],
    compute: ({ dk, ds, h, p, n }) => {
      if (ds >= dk) throw new CalcError('Die Kolbenstange muss dünner als der Kolben sein.');
      const va = ((Math.PI * dk * dk) / 4) * h / 1e6, ve = ((Math.PI * (dk * dk - ds * ds)) / 4) * h / 1e6; // Liter
      const per = (va + ve) * (p + 1);
      return {
        outputs: [out('Luftverbrauch je Doppelhub', per, 'l (Normzustand)', 2, true), out('Luftverbrauch je Minute', per * n, 'l/min', 1, true), out('Hubvolumen Kolbenseite', va, 'l', 3), out('Hubvolumen Stangenseite', ve, 'l', 3)],
        steps: [`V_aus = π · ${f(dk, 1)}² / 4 · ${f(h, 0)} = ${f(va)} l; V_ein = ${f(ve)} l`, `je Doppelhub: (${f(va)} + ${f(ve)}) · (${f(p, 1)} + 1) = ${f(per, 2)} l`, `je Minute: ${f(per, 2)} · ${f(n, 1)} = ${f(per * n, 1)} l/min`],
        notes: ['Absolutdruck = Überdruck + 1 bar (Umgebungsdruck gerundet). Ohne Totvolumen von Schläuchen und Ventilen – in der Praxis einen Zuschlag einplanen.'],
      };
    },
  },
  {
    id: 'druckluft-geschwindigkeit', title: 'Druckluftleitung – Strömungsgeschwindigkeit', group: 'Druckluft',
    formula: ['Q_Betrieb = Q_Norm · 1 bar / (p + 1 bar)', 'v = Q_Betrieb / A'],
    inputs: [num('q', 'Volumenstrom im Normzustand', 'l/min', 500), num('p', 'Betriebsdruck (Überdruck)', 'bar', 7), num('di', 'Innendurchmesser der Leitung', 'mm', 13)],
    compute: ({ q, p, di }) => {
      const qb = q / (p + 1);
      const a = (Math.PI * (di / 1000) ** 2) / 4;
      const v = qb / 60000 / a;
      return {
        outputs: [out('Strömungsgeschwindigkeit', v, 'm/s', 2, true), out('Volumenstrom bei Betriebsdruck', qb, 'l/min', 1)],
        steps: [`Q_Betrieb = ${f(q, 1)} / (${f(p, 1)} + 1) = ${f(qb, 2)} l/min`, `A = π · (${f(di / 1000, 4)} m)² / 4 = ${f(a * 1e6, 1)} mm²`, `v = ${f(qb / 60000, 6)} m³/s / A = ${f(v, 2)} m/s`],
        notes: ['Isotherm, Umgebungsdruck 1 bar. Zulässige Geschwindigkeiten und der Druckverlust der Leitung sind der Auslegungsunterlage des Herstellers zu entnehmen – hier wird nur gerechnet.'],
      };
    },
  },
];

export const TRADES_METALL_ALL: CalcDef[] = [...METALL_CALCS, ...ZERSPANUNG_CALCS, ...SCHWEISS_CALCS, ...MECHANIK_CALCS, ...HYDRAULIK_CALCS, ...DRUCKLUFT_CALCS];
