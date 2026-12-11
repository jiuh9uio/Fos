/** Energie/Betriebskosten sowie Türen und Fenster – kleine Ergänzungsrechner. */
import type { CalcDef, InputDef } from '../../core/calcdef';
import { fmt } from '../../core/num';

const num = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'custom', unit, default: def, min: 0, minExclusive: true, ...extra });
const f = (v: number, d = 2) => fmt(v, d);

export const ENERGIE_CALCS: CalcDef[] = [
  {
    id: 'amortisation', title: 'Amortisationsrechnung (statisch)', group: 'Energie & Betriebskosten',
    formula: ['Amortisationszeit = Investition / jährliche Einsparung'],
    inputs: [num('inv', 'Investition', '€', 1200), num('alt', 'Bisherige Kosten je Jahr', '€', 600), num('neu', 'Künftige Kosten je Jahr', '€', 250, { minExclusive: false })],
    compute: ({ inv, alt, neu }) => {
      const save = alt - neu;
      return {
        outputs: [{ label: 'Amortisationszeit', value: save > 0 ? inv / save : NaN, kind: 'custom', unit: 'Jahre', decimals: 1, primary: true }, { label: 'Einsparung je Jahr', value: save, kind: 'money' }],
        steps: [`Einsparung = ${f(alt)} − ${f(neu)} = ${f(save)} €/Jahr`, save > 0 ? `${f(inv)} / ${f(save)} = ${f(inv / save, 1)} Jahre` : 'Keine Einsparung – die Investition amortisiert sich nicht.'],
        notes: [save > 0 ? 'Statische Betrachtung ohne Zinsen, Preissteigerungen, Wartung und Förderung.' : 'Die künftigen Kosten sind nicht niedriger als die bisherigen – es gibt keine Amortisationszeit.'],
      };
    },
  },
  {
    id: 'wasserkosten', title: 'Wasserverbrauch und -kosten', group: 'Energie & Betriebskosten',
    formula: ['Kosten = Verbrauch · (Wasserpreis + Abwasserpreis)'],
    inputs: [num('l', 'Verbrauch je Tag', 'l', 120), num('d', 'Tage', 'd', 365), num('pw', 'Wasserpreis', '€/m³', 2, { minExclusive: false }), num('pa', 'Abwasserpreis', '€/m³', 2.5, { minExclusive: false })],
    compute: ({ l, d, pw, pa }) => {
      const m3 = (l * d) / 1000;
      return { outputs: [{ label: 'Kosten', value: m3 * (pw + pa), kind: 'money', primary: true }, { label: 'Verbrauch', value: m3, kind: 'custom', unit: 'm³', decimals: 1 }], steps: [`${f(l)} l · ${f(d, 0)} / 1000 = ${f(m3, 1)} m³`, `${f(m3, 1)} · (${f(pw)} + ${f(pa)}) = ${f(m3 * (pw + pa))} €`], notes: ['Preise laut Gebührenbescheid des Versorgers.'] };
    },
  },
  {
    id: 'tropfverlust', title: 'Tropfender Hahn / laufender Spülkasten', group: 'Energie & Betriebskosten',
    formula: ['Jahresmenge = gemessene Menge / Messzeit · Minuten je Jahr'],
    inputs: [num('ml', 'Aufgefangene Menge', 'ml', 100), num('min', 'Messzeit', 'min', 10), num('p', 'Wasser- und Abwasserpreis', '€/m³', 4.5, { minExclusive: false })],
    compute: ({ ml, min, p }) => {
      const m3 = ((ml / min) * 525600) / 1e6;
      return { outputs: [{ label: 'Verlust je Jahr', value: m3, kind: 'custom', unit: 'm³', decimals: 1, primary: true }, { label: 'Kosten je Jahr', value: m3 * p, kind: 'money' }], steps: [`${f(ml)} ml / ${f(min)} min · 525 600 min = ${f(m3 * 1000, 0)} l`] };
    },
  },
];

export const FENSTER_CALCS: CalcDef[] = [
  {
    id: 'glasgewicht', title: 'Glasgewicht', group: 'Türen & Fenster',
    formula: ['m = Breite · Höhe · Glasdicke gesamt · 2,5 kg/(m² · mm)'],
    inputs: [num('b', 'Breite', 'mm', 1000), num('h', 'Höhe', 'mm', 1200), num('d', 'Glasdicke gesamt (alle Scheiben)', 'mm', 8), { key: 'n', label: 'Stückzahl', kind: 'count', default: 1, min: 1, integer: true }],
    compute: ({ b, h, d, n }) => {
      const a = (b * h) / 1e6;
      return {
        outputs: [{ label: 'Gewicht gesamt', value: a * d * 2.5 * n, kind: 'mass', primary: true }, { label: 'Fläche je Scheibe', value: a, kind: 'custom', unit: 'm²', decimals: 2 }],
        steps: [`A = ${f(b, 0)} · ${f(h, 0)} mm = ${f(a)} m²`, `m = ${f(a)} · ${f(d)} · 2,5 · ${n} = ${f(a * d * 2.5 * n)} kg`],
        notes: ['Dichte von Floatglas 2500 kg/m³, also 2,5 kg je m² und mm Dicke (üblicher Tabellenwert). Bei Isolierglas die Dicken aller Scheiben addieren, z. B. 4 + 4 mm; Rahmen und Abstandhalter kommen hinzu.'],
      };
    },
  },
  {
    id: 'tuermass', title: 'Türblatt- und Durchgangsmaß aus der Wandöffnung', group: 'Türen & Fenster',
    description: 'Reine Maßkette mit frei einstellbaren Abzügen – die Werte hängen von Zarge und Türsystem ab.',
    formula: ['Durchgangsbreite = Öffnungsbreite − 2 · Zargenabzug', 'Durchgangshöhe = Öffnungshöhe − Zargenabzug oben'],
    inputs: [num('b', 'Wandöffnung Breite', 'mm', 885), num('h', 'Wandöffnung Höhe ab Fertigfußboden', 'mm', 2005), num('zs', 'Zargenabzug je Seite', 'mm', 37.5), num('zo', 'Zargenabzug oben', 'mm', 20)],
    compute: ({ b, h, zs, zo }) => ({
      outputs: [{ label: 'Lichte Durchgangsbreite', value: b - 2 * zs > 0 ? b - 2 * zs : NaN, kind: 'custom', unit: 'mm', decimals: 0, primary: true }, { label: 'Lichte Durchgangshöhe', value: h - zo > 0 ? h - zo : NaN, kind: 'custom', unit: 'mm', decimals: 0 }],
      steps: [`${f(b, 0)} − 2 · ${f(zs, 1)} = ${f(b - 2 * zs, 0)} mm`, `${f(h, 0)} − ${f(zo, 1)} = ${f(h - zo, 0)} mm`],
      notes: [...(b - 2 * zs <= 0 || h - zo <= 0 ? ['Die Abzüge sind größer als die Wandöffnung – so bleibt kein Durchgang. Eingaben prüfen.'] : []), 'Die Abzüge sind Eingabewerte (vorbelegt ist nur ein Beispiel): Sie unterscheiden sich je Zargentyp und Hersteller – Maßblatt verwenden. Normmaße für Türen und Wandöffnungen regelt DIN 18101 (dort nachschlagen).'],
    }),
  },
];
