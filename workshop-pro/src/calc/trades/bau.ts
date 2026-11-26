/**
 * Bau- und Ausbaurechner als deklarative Rechner: Rohbau, Trockenbau, Maler, Fliesen & Boden,
 * Dach & Fassade, Garten & Außenanlagen.
 * Gerechnet wird ausschließlich Geometrie und Mengenermittlung. Jeder produkt- oder herstellerabhängige
 * Verbrauchswert (Ergiebigkeit, kg/m², Stück/m², Paketinhalt …) ist eine Eingabe – der Vorgabewert ist nur
 * ein Platzhalter in üblicher Größenordnung und muss durch die Angabe auf Gebinde bzw. Datenblatt ersetzt werden.
 * Keine statischen Nachweise, keine Tragfähigkeitsaussagen.
 */
import type { CalcDef, InputDef } from '../../core/calcdef';
import { CalcError, fmt } from '../../core/num';
import { skirtingTiles, tileAdhesive, tileGrout, tilesForArea } from '../tiles';

const num = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'custom', unit, default: def, min: 0, minExclusive: true, ...extra });
const cnt = (key: string, label: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'count', default: def, min: 1, integer: true, ...extra });
const pct = (key: string, label: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'percent', default: def, min: 0, ...extra });
const f = (v: number, d = 3) => fmt(v, d);
const up = (v: number) => Math.ceil(v - 1e-9);
const rad = (deg: number) => (deg * Math.PI) / 180;
const LAGEN = [{ value: 1, label: 'einfach beplankt' }, { value: 2, label: 'doppelt beplankt' }];
const HERSTELLER = 'Verbrauchs- und Ergiebigkeitswerte sind Eingaben: Wert laut Hersteller bzw. Gebinde eintragen – die Vorgabe ist nur ein Platzhalter.';

export const BAU_CALCS: CalcDef[] = [
  {
    id: 'steinbedarf', title: 'Mauerwerk: Steinbedarf', group: 'Rohbau',
    formula: ['Steine je m² = 1 000 000 / ((Steinlänge + Stoßfuge) · (Steinhöhe + Lagerfuge))', 'Bedarf = Wandfläche · Steine je m² · (1 + Zuschlag)'],
    inputs: [num('a', 'Wandfläche (ohne Öffnungen)', 'm²', 20), num('sl', 'Steinlänge', 'mm', 240), num('sh', 'Steinhöhe', 'mm', 113), num('st', 'Stoßfuge', 'mm', 10, { minExclusive: false }), num('la', 'Lagerfuge', 'mm', 12, { minExclusive: false }), pct('z', 'Zuschlag für Bruch und Verschnitt', 5)],
    compute: ({ a, sl, sh, st, la, z }) => {
      const perM2 = 1e6 / ((sl + st) * (sh + la));
      const n = a * perM2;
      return {
        outputs: [{ label: 'Steine inkl. Zuschlag', value: up(n * (1 + z / 100)), kind: 'count', primary: true }, { label: 'Steine je m²', value: perM2, kind: 'custom', unit: 'Stk./m²', decimals: 1 }, { label: 'Steine ohne Zuschlag', value: up(n), kind: 'count' }],
        steps: [`Steine je m² = 1 000 000 / ((${f(sl)} + ${f(st)}) · (${f(sh)} + ${f(la)})) = ${f(perM2, 2)}`, `${f(a)} m² · ${f(perM2, 2)} = ${f(n, 1)} → mit ${f(z)} % Zuschlag ${up(n * (1 + z / 100))} Steine`],
        notes: ['Gilt für einschaliges Mauerwerk im Läuferverband (eine Steinbreite = Wanddicke). Steinformat und Fugendicken laut Hersteller; Plansteine mit Dünnbettmörtel haben nur 1–3 mm Lagerfuge und oft keine vermörtelte Stoßfuge.'],
      };
    },
  },
  {
    id: 'moertel', title: 'Mauerwerk: Mörtelbedarf', group: 'Rohbau',
    formula: ['V_Mörtel = Wandfläche · Wanddicke · (1 − Steinlänge · Steinhöhe / ((Steinlänge + Stoßfuge) · (Steinhöhe + Lagerfuge)))'],
    inputs: [num('a', 'Wandfläche', 'm²', 20), num('d', 'Wanddicke (= Steinbreite)', 'mm', 115), num('sl', 'Steinlänge', 'mm', 240), num('sh', 'Steinhöhe', 'mm', 113), num('st', 'Stoßfuge', 'mm', 10, { minExclusive: false }), num('la', 'Lagerfuge', 'mm', 12, { minExclusive: false }), pct('z', 'Zuschlag (Verlust, Lochanteil)', 10)],
    compute: ({ a, d, sl, sh, st, la, z }) => {
      if (st + la <= 0) throw new CalcError('Ohne Fugen entsteht kein Mörtelbedarf – mindestens eine Fugendicke größer 0 eingeben.');
      const share = 1 - (sl * sh) / ((sl + st) * (sh + la));
      const liter = a * d * share; // m² · mm = Liter
      return {
        outputs: [{ label: 'Mörtel inkl. Zuschlag', value: liter * (1 + z / 100), kind: 'custom', unit: 'l', decimals: 0, primary: true }, { label: 'Mörtel je m² Wand', value: d * share, kind: 'custom', unit: 'l/m²', decimals: 1 }, { label: 'Fugenanteil am Wandvolumen', value: share * 100, kind: 'percent', decimals: 1 }],
        steps: [`Fugenanteil = 1 − ${f(sl)} · ${f(sh)} / (${f(sl + st)} · ${f(sh + la)}) = ${f(share, 4)}`, `V = ${f(a)} m² · ${f(d)} mm · ${f(share, 4)} = ${f(liter, 1)} l`, `mit ${f(z)} % Zuschlag: ${f(liter * (1 + z / 100), 1)} l`],
        notes: ['Rein geometrisches Fugenvolumen für Vollsteine. Lochsteine nehmen zusätzlich Mörtel auf – Zuschlag anpassen oder den Verbrauchswert des Steinherstellers verwenden. Die Ergiebigkeit von Sackware (Liter Frischmörtel je Sack) steht auf dem Gebinde.'],
      };
    },
  },
  {
    id: 'putz', title: 'Putzbedarf', group: 'Rohbau',
    formula: ['V = Fläche · Putzdicke   (1 m² · 1 mm = 1 l)', 'Säcke = aufrunden(V / Ergiebigkeit je Sack)'],
    inputs: [num('a', 'Putzfläche', 'm²', 40), num('d', 'Putzdicke', 'mm', 15), num('e', 'Ergiebigkeit laut Sack', 'l/Sack', 20)],
    compute: ({ a, d, e }) => ({
      outputs: [{ label: 'Frischmörtel', value: a * d, kind: 'custom', unit: 'l', decimals: 0, primary: true }, { label: 'Säcke', value: up((a * d) / e), kind: 'count', primary: true }],
      steps: [`V = ${f(a)} m² · ${f(d)} mm = ${f(a * d, 0)} l`, `Säcke = aufrunden(${f(a * d, 0)} / ${f(e)}) = ${up((a * d) / e)}`],
      notes: [HERSTELLER, 'Unebene Untergründe und Verluste erhöhen den Bedarf.'],
    }),
  },
  {
    id: 'fundament', title: 'Streifenfundament: Betonvolumen', group: 'Rohbau',
    formula: ['V = Länge · Breite · Höhe · (1 + Zuschlag)'],
    inputs: [num('l', 'Gesamtlänge der Fundamentstreifen', 'm', 30), num('b', 'Breite', 'cm', 50), num('h', 'Höhe', 'cm', 80), pct('z', 'Zuschlag', 5)],
    compute: ({ l, b, h, z }) => {
      const v = l * (b / 100) * (h / 100);
      return {
        outputs: [{ label: 'Beton inkl. Zuschlag', value: v * (1 + z / 100), kind: 'custom', unit: 'm³', decimals: 2, primary: true }, { label: 'Beton netto', value: v, kind: 'custom', unit: 'm³', decimals: 2 }],
        steps: [`V = ${f(l)} · ${f(b / 100)} · ${f(h / 100)} = ${f(v, 3)} m³`, `mit ${f(z)} % Zuschlag: ${f(v * (1 + z / 100), 3)} m³`],
        notes: ['Reine Mengenermittlung. Abmessungen, Betongüte, Bewehrung und Gründungstiefe legt die Tragwerksplanung fest. Bei Eckverbindungen die Überschneidungen nicht doppelt zählen (Länge entlang der Achsen messen).'],
      };
    },
  },
  {
    id: 'schalung', title: 'Schalungsfläche', group: 'Rohbau',
    formula: ['A = Schalungslänge · Höhe · Anzahl Seiten'],
    inputs: [num('u', 'Schalungslänge (Umfang bzw. Bauteillänge)', 'm', 30), num('h', 'Schalungshöhe', 'cm', 80), cnt('s', 'Geschalte Seiten', 2, { max: 2 })],
    compute: ({ u, h, s }) => ({
      outputs: [{ label: 'Schalungsfläche', value: u * (h / 100) * s, kind: 'custom', unit: 'm²', decimals: 2, primary: true }],
      steps: [`A = ${f(u)} · ${f(h / 100)} · ${s} = ${f(u * (h / 100) * s, 2)} m²`],
      notes: ['Fläche ohne Zuschlag für Verschnitt, Stirnabschalungen und Aussteifung.'],
    }),
  },
  {
    id: 'bewehrung', title: 'Bewehrung: Stabanzahl und Gewicht (Mengenermittlung)', group: 'Rohbau',
    formula: ['Stäbe = abrunden(Verlegebreite / Stababstand) + 1', 'Gewicht je m = d² · π / 4 · 7850 kg/m³', 'Gesamtgewicht = Stäbe · Stablänge · Gewicht je m'],
    inputs: [num('l', 'Verlegebreite (über die die Stäbe verteilt werden)', 'm', 6), num('ls', 'Stablänge', 'm', 4), num('e', 'Stababstand', 'cm', 15), num('d', 'Stabdurchmesser', 'mm', 10)],
    compute: ({ l, ls, e, d }) => {
      const n = Math.floor((l * 100) / e + 1e-9) + 1;
      const perM = (d * d * Math.PI) / 4 * 7850 / 1e6;
      return {
        outputs: [{ label: 'Stäbe', value: n, kind: 'count', primary: true }, { label: 'Gesamtgewicht', value: n * ls * perM, kind: 'custom', unit: 'kg', decimals: 1, primary: true }, { label: 'Gewicht je Meter', value: perM, kind: 'custom', unit: 'kg/m', decimals: 3 }, { label: 'Gesamtlänge', value: n * ls, kind: 'custom', unit: 'm', decimals: 1 }],
        steps: [`Stäbe = abrunden(${f(l * 100, 0)} / ${f(e)}) + 1 = ${n}`, `Gewicht je m = ${f(d)}² · π / 4 · 7850 / 1 000 000 = ${f(perM, 4)} kg/m`, `Gesamt = ${n} · ${f(ls)} · ${f(perM, 4)} = ${f(n * ls * perM, 1)} kg`],
        notes: ['Nur Mengenermittlung für eine Stablage. Durchmesser, Abstände, Übergreifungslängen und Betondeckung ergeben sich aus dem Bewehrungsplan der Tragwerksplanung – kein statischer Nachweis.', 'Stahldichte 7850 kg/m³.'],
      };
    },
  },
  {
    id: 'treppe', title: 'Treppe: Steigungen und Schrittmaß', group: 'Rohbau',
    formula: ['Steigungen n = runden(Geschosshöhe / Wunschsteigung)', 'Steigungshöhe s = Geschosshöhe / n', 'Schrittmaß = 2 · s + a', 'Lauflänge = (n − 1) · a', 'Neigung = arctan(s / a)'],
    inputs: [num('h', 'Geschosshöhe (Fertigfußboden bis Fertigfußboden)', 'mm', 2750), num('sw', 'Gewünschte Steigungshöhe', 'mm', 180), num('a', 'Auftritt a', 'mm', 270)],
    compute: ({ h, sw, a }) => {
      const n = Math.max(1, Math.round(h / sw));
      const s = h / n;
      const step = 2 * s + a;
      return {
        outputs: [
          { label: 'Steigungen', value: n, kind: 'count', primary: true },
          { label: 'Steigungshöhe', value: s, kind: 'custom', unit: 'mm', decimals: 1, primary: true },
          { label: 'Schrittmaß 2s + a', value: step, kind: 'custom', unit: 'mm', decimals: 0 },
          { label: 'Lauflänge', value: (n - 1) * a, kind: 'custom', unit: 'mm', decimals: 0 },
          { label: 'Neigungswinkel', value: (Math.atan(s / a) * 180) / Math.PI, kind: 'angle' },
        ],
        steps: [`n = runden(${f(h)} / ${f(sw)}) = ${n}`, `s = ${f(h)} / ${n} = ${f(s, 2)} mm`, `Schrittmaß = 2 · ${f(s, 2)} + ${f(a)} = ${f(step, 1)} mm`, `Lauflänge = ${n - 1} · ${f(a)} = ${f((n - 1) * a, 0)} mm`],
        notes: [
          step < 590 || step > 650 ? 'Das Schrittmaß liegt außerhalb des üblicherweise genannten Bereichs von etwa 590–650 mm – Auftritt oder Steigung anpassen.' : 'Das Schrittmaß liegt im üblicherweise genannten Bereich von etwa 590–650 mm (verbreitete Schrittmaßregel).',
          'Zulässige Steigungen, Auftritte, Laufbreiten und Geländerhöhen regeln DIN 18065 und die jeweilige Landesbauordnung – dort prüfen, die Schrittmaßregel allein genügt nicht.',
        ],
      };
    },
  },
  {
    id: 'daemmstoff', title: 'Dämmstoffbedarf', group: 'Rohbau',
    formula: ['Bedarf = Fläche · (1 + Zuschlag)', 'Pakete = aufrunden(Bedarf / Paketinhalt)'],
    inputs: [num('a', 'Zu dämmende Fläche', 'm²', 50), pct('z', 'Verschnittzuschlag', 5), num('pk', 'Paketinhalt laut Etikett', 'm²/Paket', 5.4)],
    compute: ({ a, z, pk }) => {
      const need = a * (1 + z / 100);
      return {
        outputs: [{ label: 'Pakete', value: up(need / pk), kind: 'count', primary: true }, { label: 'Bedarf inkl. Zuschlag', value: need, kind: 'custom', unit: 'm²', decimals: 2 }, { label: 'Einkaufsmenge', value: up(need / pk) * pk, kind: 'custom', unit: 'm²', decimals: 2 }],
        steps: [`Bedarf = ${f(a)} · (1 + ${f(z)} %) = ${f(need, 2)} m²`, `Pakete = aufrunden(${f(need, 2)} / ${f(pk)}) = ${up(need / pk)}`],
        notes: ['Der Paketinhalt hängt von Dämmstoff und Dicke ab – Wert vom Etikett übernehmen. Dämmdicken und Nachweise (GEG, Feuchteschutz) sind nicht Teil dieser Mengenermittlung.'],
      };
    },
  },
];

/** gemeinsame Mengen für einseitig bzw. beidseitig beplankte Ständerkonstruktionen */
function stud(l: number, h: number, pl: number, pb: number, lagen: number, sides: number, z: number, achs: number, schr: number) {
  const area = l * h * sides * lagen;
  const plate = (pl * pb) / 1e6;
  const cw = up((l * 1000) / achs) + 1;
  return { area, plate, plates: up((area * (1 + z / 100)) / plate), cw, cwM: cw * h, uwM: 2 * l, screws: up(area * schr), insulation: l * h };
}
const STUD_INPUTS = (lagenLabel: string): InputDef[] => [
  num('l', 'Wandlänge', 'm', 4), num('h', 'Wandhöhe', 'm', 2.5), num('pl', 'Plattenlänge', 'mm', 2000), num('pb', 'Plattenbreite', 'mm', 1250),
  { key: 'lagen', label: lagenLabel, kind: 'custom', default: 1, min: 1, max: 2, integer: true, options: LAGEN },
  pct('z', 'Verschnittzuschlag Platten', 10), num('achs', 'Achsabstand der Ständerprofile', 'mm', 625), num('schr', 'Schrauben je m² Plattenfläche', 'Stk./m²', 25),
];
const STUD_NOTES = [
  'Achsabstand, Schraubenabstände und Profilgrößen laut Verarbeitungsrichtlinie des Systemherstellers; die Schraubenzahl je m² ist eine Eingabe. Türöffnungen, Auswechslungen und Eckausbildungen sind nicht berücksichtigt.',
  'Brandschutz- und Schallschutzwände nur nach dem geprüften Systemaufbau des Herstellers (Prüfzeugnis) ausführen – dieser Rechner ermittelt ausschließlich Mengen.',
];

export const TROCKENBAU_CALCS: CalcDef[] = [
  {
    id: 'staenderwand', title: 'Ständerwand (beidseitig beplankt)', group: 'Trockenbau',
    formula: ['Plattenfläche = Länge · Höhe · 2 Seiten · Lagen', 'Platten = aufrunden(Plattenfläche · (1 + Zuschlag) / Plattenformat)', 'CW-Profile = aufrunden(Länge / Achsabstand) + 1', 'UW-Profil = 2 · Länge (Boden und Decke)'],
    inputs: STUD_INPUTS('Beplankung je Seite'),
    compute: ({ l, h, pl, pb, lagen, z, achs, schr }) => {
      const r = stud(l, h, pl, pb, lagen, 2, z, achs, schr);
      return {
        outputs: [
          { label: 'Platten', value: r.plates, kind: 'count', primary: true }, { label: 'Plattenfläche netto', value: r.area, kind: 'custom', unit: 'm²', decimals: 2 },
          { label: 'CW-Profile', value: r.cw, kind: 'count', primary: true }, { label: 'CW-Profil gesamt', value: r.cwM, kind: 'custom', unit: 'm', decimals: 1 },
          { label: 'UW-Profil', value: r.uwM, kind: 'custom', unit: 'm', decimals: 1 }, { label: 'Schrauben', value: r.screws, kind: 'count' }, { label: 'Dämmstoff', value: r.insulation, kind: 'custom', unit: 'm²', decimals: 2 },
        ],
        steps: [`Plattenfläche = ${f(l)} · ${f(h)} · 2 · ${lagen} = ${f(r.area, 2)} m²`, `Platten = aufrunden(${f(r.area * (1 + z / 100), 2)} / ${f(r.plate, 3)}) = ${r.plates}`, `CW = aufrunden(${f(l * 1000, 0)} / ${f(achs)}) + 1 = ${r.cw}`, `Schrauben = ${f(r.area, 2)} · ${f(schr)} = ${r.screws}`],
        notes: STUD_NOTES,
      };
    },
  },
  {
    id: 'vorsatzschale', title: 'Vorsatzschale (einseitig beplankt)', group: 'Trockenbau',
    formula: ['Plattenfläche = Länge · Höhe · Lagen', 'CW-Profile = aufrunden(Länge / Achsabstand) + 1', 'UW-Profil = 2 · Länge'],
    inputs: STUD_INPUTS('Beplankung'),
    compute: ({ l, h, pl, pb, lagen, z, achs, schr }) => {
      const r = stud(l, h, pl, pb, lagen, 1, z, achs, schr);
      return {
        outputs: [
          { label: 'Platten', value: r.plates, kind: 'count', primary: true }, { label: 'Plattenfläche netto', value: r.area, kind: 'custom', unit: 'm²', decimals: 2 },
          { label: 'CW-Profile', value: r.cw, kind: 'count', primary: true }, { label: 'CW-Profil gesamt', value: r.cwM, kind: 'custom', unit: 'm', decimals: 1 },
          { label: 'UW-Profil', value: r.uwM, kind: 'custom', unit: 'm', decimals: 1 }, { label: 'Schrauben', value: r.screws, kind: 'count' }, { label: 'Dämmstoff', value: r.insulation, kind: 'custom', unit: 'm²', decimals: 2 },
        ],
        steps: [`Plattenfläche = ${f(l)} · ${f(h)} · ${lagen} = ${f(r.area, 2)} m²`, `Platten = aufrunden(${f(r.area * (1 + z / 100), 2)} / ${f(r.plate, 3)}) = ${r.plates}`, `CW = aufrunden(${f(l * 1000, 0)} / ${f(achs)}) + 1 = ${r.cw}`],
        notes: STUD_NOTES,
      };
    },
  },
  {
    id: 'decke', title: 'Abgehängte Decke (CD-Profile, zwei Ebenen)', group: 'Trockenbau',
    formula: ['Grundprofile = aufrunden(Breite / Grundprofilabstand) + 1, je Raumlänge lang', 'Tragprofile = aufrunden(Länge / Tragprofilabstand) + 1, je Raumbreite lang', 'Abhänger = Grundprofile · (aufrunden(Länge / Abhängerabstand) + 1)', 'Randprofil = 2 · (Länge + Breite)'],
    inputs: [num('l', 'Raumlänge', 'm', 5), num('b', 'Raumbreite', 'm', 4), num('g', 'Abstand der Grundprofile', 'mm', 1000), num('t', 'Abstand der Tragprofile', 'mm', 500), num('ab', 'Abstand der Abhänger', 'mm', 900), num('pl', 'Plattenlänge', 'mm', 2000), num('pb', 'Plattenbreite', 'mm', 1250), pct('z', 'Verschnittzuschlag Platten', 10)],
    compute: ({ l, b, g, t, ab, pl, pb, z }) => {
      const ng = up((b * 1000) / g) + 1;
      const nt = up((l * 1000) / t) + 1;
      const hangers = ng * (up((l * 1000) / ab) + 1);
      const plate = (pl * pb) / 1e6;
      const plates = up((l * b * (1 + z / 100)) / plate);
      return {
        outputs: [
          { label: 'Platten', value: plates, kind: 'count', primary: true }, { label: 'CD-Profil gesamt', value: ng * l + nt * b, kind: 'custom', unit: 'm', decimals: 1, primary: true },
          { label: 'Grundprofile', value: ng, kind: 'count' }, { label: 'Tragprofile', value: nt, kind: 'count' }, { label: 'Abhänger', value: hangers, kind: 'count' },
          { label: 'Randprofil (UD)', value: 2 * (l + b), kind: 'custom', unit: 'm', decimals: 1 }, { label: 'Deckenfläche', value: l * b, kind: 'custom', unit: 'm²', decimals: 2 },
        ],
        steps: [`Grundprofile = aufrunden(${f(b * 1000, 0)} / ${f(g)}) + 1 = ${ng} → ${f(ng * l, 1)} m`, `Tragprofile = aufrunden(${f(l * 1000, 0)} / ${f(t)}) + 1 = ${nt} → ${f(nt * b, 1)} m`, `Abhänger = ${ng} · (aufrunden(${f(l * 1000, 0)} / ${f(ab)}) + 1) = ${hangers}`, `Platten = aufrunden(${f(l * b * (1 + z / 100), 2)} / ${f(plate, 3)}) = ${plates}`],
        notes: ['Profil- und Abhängerabstände hängen von Plattenart, Plattendicke und Deckenlast ab und stehen in der Tabelle des Systemherstellers – alle drei Abstände sind Eingaben. Kreuzverbinder: je Kreuzungspunkt einer (Grundprofile · Tragprofile).', 'Brandschutzdecken nur nach geprüftem Systemaufbau.'],
      };
    },
  },
  {
    id: 'fugen', title: 'Fugenspachtel und Fugenband', group: 'Trockenbau',
    formula: ['Fugenlänge je m² ≈ (Plattenlänge + Plattenbreite) / (Plattenlänge · Plattenbreite)', 'Spachtel = Fugenlänge · Verbrauch je Meter'],
    inputs: [num('a', 'Plattenfläche (oberste Lage)', 'm²', 20), num('pl', 'Plattenlänge', 'mm', 2000), num('pb', 'Plattenbreite', 'mm', 1250), num('v', 'Spachtelverbrauch je Meter Fuge', 'kg/m', 0.3)],
    compute: ({ a, pl, pb, v }) => {
      const perM2 = ((pl + pb) / (pl * pb)) * 1000; // m Fuge je m²
      const len = a * perM2;
      return {
        outputs: [{ label: 'Fugenspachtel', value: len * v, kind: 'custom', unit: 'kg', decimals: 1, primary: true }, { label: 'Fugenlänge / Fugenband', value: len, kind: 'custom', unit: 'm', decimals: 1, primary: true }, { label: 'Fugenlänge je m²', value: perM2, kind: 'custom', unit: 'm/m²', decimals: 2 }],
        steps: [`Fugenlänge je m² = (${f(pl)} + ${f(pb)}) / (${f(pl)} · ${f(pb)}) · 1000 = ${f(perM2, 3)} m/m²`, `Fugenlänge = ${f(a)} · ${f(perM2, 3)} = ${f(len, 1)} m`, `Spachtel = ${f(len, 1)} · ${f(v)} = ${f(len * v, 1)} kg`],
        notes: ['Näherung: Jede Plattenkante wird mit der Nachbarplatte geteilt; Randanschlüsse, Zuschnittfugen und das Überspachteln der Schraubenköpfe kommen hinzu.', HERSTELLER],
      };
    },
  },
];

export const MALER_CALCS: CalcDef[] = [
  {
    id: 'tapete', title: 'Tapetenbedarf', group: 'Maler',
    formula: ['Bahnen = aufrunden(Raumumfang / Rollenbreite)', 'Bahnlänge = Raumhöhe + Zugabe + Rapport', 'Bahnen je Rolle = abrunden(Rollenlänge / Bahnlänge)', 'Rollen = aufrunden(Bahnen / Bahnen je Rolle)'],
    inputs: [num('u', 'Zu tapezierender Umfang (ohne Türen und Fenster)', 'm', 18), num('h', 'Raumhöhe', 'm', 2.5), num('rl', 'Rollenlänge', 'm', 10.05), num('rb', 'Rollenbreite', 'm', 0.53), num('rap', 'Rapport (Musterversatz)', 'cm', 0, { minExclusive: false }), num('zug', 'Zugabe je Bahn', 'cm', 10, { minExclusive: false })],
    compute: ({ u, h, rl, rb, rap, zug }) => {
      const strips = up(u / rb);
      const len = h + zug / 100 + rap / 100;
      const perRoll = Math.floor(rl / len + 1e-9);
      if (perRoll < 1) throw new CalcError('Die Rolle ist kürzer als eine Bahn – Rollenlänge oder Raumhöhe prüfen.');
      return {
        outputs: [{ label: 'Rollen', value: up(strips / perRoll), kind: 'count', primary: true }, { label: 'Bahnen', value: strips, kind: 'count' }, { label: 'Bahnen je Rolle', value: perRoll, kind: 'count' }, { label: 'Bahnlänge', value: len, kind: 'custom', unit: 'm', decimals: 2 }],
        steps: [`Bahnen = aufrunden(${f(u)} / ${f(rb)}) = ${strips}`, `Bahnlänge = ${f(h)} + ${f(zug / 100)} + ${f(rap / 100)} = ${f(len, 2)} m`, `Bahnen je Rolle = abrunden(${f(rl)} / ${f(len, 2)}) = ${perRoll}`, `Rollen = aufrunden(${strips} / ${perRoll}) = ${up(strips / perRoll)}`],
        notes: ['Rollenmaß laut Etikett eintragen (verbreitet 10,05 m × 0,53 m). Beim versetzten Ansatz kann je Bahn bis zu ein voller Rapport Verschnitt entstehen. Alle Rollen aus einer Anfertigung (gleiche Chargennummer) kaufen.'],
      };
    },
  },
  {
    id: 'beschichtung', title: 'Grundierung und Beschichtung aus Verbrauch je m²', group: 'Maler',
    formula: ['Menge = Fläche · Verbrauch · Anzahl Aufträge', 'Gebinde = aufrunden(Menge / Gebindegröße)'],
    inputs: [num('a', 'Fläche', 'm²', 60), num('v', 'Verbrauch je Auftrag laut Datenblatt', 'ml/m²', 150), cnt('n', 'Anzahl Aufträge', 1), num('g', 'Gebindegröße', 'l', 5)],
    compute: ({ a, v, n, g }) => {
      const l = (a * v * n) / 1000;
      return {
        outputs: [{ label: 'Bedarf', value: l, kind: 'custom', unit: 'l', decimals: 2, primary: true }, { label: 'Gebinde', value: up(l / g), kind: 'count', primary: true }],
        steps: [`Menge = ${f(a)} m² · ${f(v)} ml/m² · ${n} / 1000 = ${f(l, 2)} l`, `Gebinde = aufrunden(${f(l, 2)} / ${f(g)}) = ${up(l / g)}`],
        notes: [HERSTELLER, 'Der Verbrauch hängt stark von Saugfähigkeit und Rauheit des Untergrunds ab – im Zweifel Probefläche anlegen.'],
      };
    },
  },
  {
    id: 'schichtdicke', title: 'Theoretische Ergiebigkeit aus Schichtdicke', group: 'Maler',
    description: 'Für Lacke und Beschichtungen mit vorgegebener Trockenschichtdicke.',
    formula: ['Ergiebigkeit [m²/l] = 10 · Festkörpervolumen [%] / Trockenschichtdicke [µm]', 'Nassschichtdicke = Trockenschichtdicke · 100 / Festkörpervolumen', 'Bedarf = Fläche / Ergiebigkeit'],
    inputs: [num('dft', 'Trockenschichtdicke', 'µm', 60), { key: 'fk', label: 'Festkörpervolumen laut Datenblatt', kind: 'percent', default: 45, min: 0, minExclusive: true, max: 100 }, num('a', 'Fläche', 'm²', 20)],
    compute: ({ dft, fk, a }) => {
      const erg = (10 * fk) / dft;
      return {
        outputs: [{ label: 'Theoretische Ergiebigkeit', value: erg, kind: 'custom', unit: 'm²/l', decimals: 2, primary: true }, { label: 'Nassschichtdicke', value: (dft * 100) / fk, kind: 'custom', unit: 'µm', decimals: 0, primary: true }, { label: 'Theoretischer Bedarf', value: a / erg, kind: 'custom', unit: 'l', decimals: 2 }],
        steps: [`Ergiebigkeit = 10 · ${f(fk)} / ${f(dft)} = ${f(erg, 2)} m²/l`, `Nassschichtdicke = ${f(dft)} · 100 / ${f(fk)} = ${f((dft * 100) / fk, 1)} µm`, `Bedarf = ${f(a)} / ${f(erg, 2)} = ${f(a / erg, 2)} l`],
        notes: ['Theoretischer Wert ohne Verluste. Spritznebel, Rauheit und Gebinderest erhöhen den praktischen Bedarf deutlich – Verlustfaktor laut Verarbeitungsverfahren berücksichtigen. Festkörpervolumen (nicht Festkörpergewicht) aus dem technischen Datenblatt verwenden.'],
      };
    },
  },
  {
    id: 'materialkosten', title: 'Materialkosten aus Menge und Gebindepreis', group: 'Maler',
    formula: ['Gebinde = aufrunden(Menge / Gebindegröße)', 'Kosten = Gebinde · Preis'],
    inputs: [num('m', 'Benötigte Menge', 'l', 12), num('g', 'Gebindegröße', 'l', 5), num('p', 'Preis je Gebinde', '€', 39.9, { minExclusive: false })],
    compute: ({ m, g, p }) => {
      const n = up(m / g);
      return {
        outputs: [{ label: 'Materialkosten', value: n * p, kind: 'money', primary: true }, { label: 'Gebinde', value: n, kind: 'count' }, { label: 'Preis je Liter', value: p / g, kind: 'money' }, { label: 'Rest', value: n * g - m, kind: 'custom', unit: 'l', decimals: 2 }],
        steps: [`Gebinde = aufrunden(${f(m)} / ${f(g)}) = ${n}`, `Kosten = ${n} · ${f(p, 2)} € = ${f(n * p, 2)} €`],
        notes: ['Der Preis wird so verrechnet, wie er eingegeben ist (netto oder brutto).'],
      };
    },
  },
];

export const FLIESEN_CALCS: CalcDef[] = [
  {
    id: 'fugenmoertel', title: 'Fugenmörtel', group: 'Fliesen & Boden',
    formula: ['Verbrauch [kg/m²] = (L + B) / (L · B) · Fugenbreite · Fugentiefe · Dichte', 'Maße in mm, Dichte in kg/dm³'],
    inputs: [num('a', 'Fläche', 'm²', 12), num('fl', 'Fliesenlänge L', 'mm', 600), num('fb', 'Fliesenbreite B', 'mm', 300), num('br', 'Fugenbreite', 'mm', 3), num('t', 'Fugentiefe', 'mm', 8), num('rho', 'Dichte des Fugenmörtels', 'kg/dm³', 1.6), pct('z', 'Zuschlag', 10)],
    compute: ({ a, fl, fb, br, t, rho, z }) => {
      const { perM2, kg } = tileGrout({ area: a, length: fl, width: fb, joint: br, depth: t, density: rho, wastePercent: z, bag: 1 });
      return {
        outputs: [{ label: 'Fugenmörtel inkl. Zuschlag', value: kg, kind: 'custom', unit: 'kg', decimals: 2, primary: true }, { label: 'Verbrauch je m²', value: perM2, kind: 'custom', unit: 'kg/m²', decimals: 3 }],
        steps: [`Verbrauch = (${f(fl)} + ${f(fb)}) / (${f(fl)} · ${f(fb)}) · ${f(br)} · ${f(t)} · ${f(rho)} = ${f(perM2, 4)} kg/m²`, `${f(a)} m² · ${f(perM2, 4)} · (1 + ${f(z)} %) = ${f(kg, 2)} kg`],
        notes: ['Die Dichte ist produktabhängig – Wert bzw. Verbrauchstabelle des Herstellers verwenden. Fugentiefe meist etwa gleich der Fliesendicke.'],
      };
    },
  },
  {
    id: 'kleber', title: 'Fliesenkleber', group: 'Fliesen & Boden',
    formula: ['Menge = Fläche · Verbrauch · (1 + Zuschlag)', 'Säcke = aufrunden(Menge / Sackgröße)'],
    inputs: [num('a', 'Fläche', 'm²', 12), num('v', 'Verbrauch laut Datenblatt (zur Zahnung passend)', 'kg/m²', 3.5), pct('z', 'Zuschlag', 5), num('s', 'Sackgröße', 'kg', 25)],
    compute: ({ a, v, z, s }) => {
      const { kg: m, bags } = tileAdhesive({ area: a, perM2: v, wastePercent: z, bag: s });
      return {
        outputs: [{ label: 'Kleber', value: m, kind: 'custom', unit: 'kg', decimals: 1, primary: true }, { label: 'Säcke', value: bags, kind: 'count', primary: true }],
        steps: [`Menge = ${f(a)} · ${f(v)} · (1 + ${f(z)} %) = ${f(m, 2)} kg`, `Säcke = aufrunden(${f(m, 2)} / ${f(s)}) = ${bags}`],
        notes: [HERSTELLER, 'Der Verbrauch hängt von Zahnung, Fliesenformat und Verfahren (Dünnbett, Buttering-Floating) ab.'],
      };
    },
  },
  {
    id: 'sockel', title: 'Sockelfliesen', group: 'Fliesen & Boden',
    formula: ['Sockellänge = Raumumfang − Türbreiten', 'Stück = aufrunden(Sockellänge / Fliesenlänge · (1 + Zuschlag))'],
    inputs: [num('u', 'Raumumfang', 'm', 16), num('t', 'Summe der Türbreiten', 'm', 1.8, { minExclusive: false }), num('fl', 'Länge einer Sockelfliese', 'mm', 600), pct('z', 'Verschnittzuschlag', 10)],
    compute: ({ u, t, fl, z }) => {
      if (t >= u) throw new CalcError('Die Türbreiten sind größer als der Raumumfang.');
      const len = u - t;
      const n = skirtingTiles(len * 1000, fl, z);
      return {
        outputs: [{ label: 'Sockelfliesen', value: n, kind: 'count', primary: true }, { label: 'Sockellänge', value: len, kind: 'custom', unit: 'm', decimals: 2 }],
        steps: [`Sockellänge = ${f(u)} − ${f(t)} = ${f(len, 2)} m`, `Stück = aufrunden(${f((len * 1000) / fl, 2)} · (1 + ${f(z)} %)) = ${n}`],
        notes: ['Fugen zwischen den Sockelfliesen sind vernachlässigt (sichere Seite). Werden Sockel aus Bodenfliesen geschnitten, ergibt eine Fliese mehrere Streifen.'],
      };
    },
  },
  {
    id: 'ausgleich', title: 'Ausgleichsmasse', group: 'Fliesen & Boden',
    formula: ['Menge = Fläche · Schichtdicke · Verbrauch je mm', 'Säcke = aufrunden(Menge / Sackgröße)'],
    inputs: [num('a', 'Fläche', 'm²', 20), num('d', 'Mittlere Schichtdicke', 'mm', 5), num('v', 'Verbrauch laut Datenblatt', 'kg/m² je mm', 1.6), num('s', 'Sackgröße', 'kg', 25)],
    compute: ({ a, d, v, s }) => ({
      outputs: [{ label: 'Ausgleichsmasse', value: a * d * v, kind: 'custom', unit: 'kg', decimals: 0, primary: true }, { label: 'Säcke', value: up((a * d * v) / s), kind: 'count', primary: true }],
      steps: [`Menge = ${f(a)} · ${f(d)} · ${f(v)} = ${f(a * d * v, 1)} kg`, `Säcke = aufrunden(${f(a * d * v, 1)} / ${f(s)}) = ${up((a * d * v) / s)}`],
      notes: [HERSTELLER, 'Bei unebenem Untergrund die mittlere Dicke aus mehreren Messpunkten bilden; zulässige Schichtdicken laut Produkt beachten.'],
    }),
  },
  {
    id: 'diagonal', title: 'Diagonalverlegung', group: 'Fliesen & Boden',
    formula: ['Bedarf = Fläche · (1 + Zuschlag)', 'Fliesen = aufrunden(Bedarf / ((L + Fuge) · (B + Fuge)))', 'Diagonalmaß = √(L² + B²)'],
    inputs: [num('a', 'Fläche', 'm²', 12), num('fl', 'Fliesenlänge L', 'mm', 600), num('fb', 'Fliesenbreite B', 'mm', 600), pct('z', 'Verschnittzuschlag', 15), num('fu', 'Fugenbreite (0 = ohne Fuge, sichere Seite)', 'mm', 0, { minExclusive: false })],
    compute: ({ a, fl, fb, z, fu = 0 }) => {
      const t = tilesForArea({ area: a, length: fl, width: fb, joint: fu, wastePercent: z });
      const need = t.areaWithWaste, tile = t.gridArea;
      return {
        outputs: [{ label: 'Fliesen', value: t.count, kind: 'count', primary: true }, { label: 'Bedarf inkl. Zuschlag', value: need, kind: 'custom', unit: 'm²', decimals: 2 }, { label: 'Diagonalmaß der Fliese', value: Math.hypot(fl, fb), kind: 'custom', unit: 'mm', decimals: 1 }],
        steps: [`Bedarf = ${f(a)} · (1 + ${f(z)} %) = ${f(need, 2)} m²`, `Fliesen = aufrunden(${f(need, 2)} / ${f(tile, 4)}) = ${t.count}`, `Diagonalmaß = √(${f(fl)}² + ${f(fb)}²) = ${f(Math.hypot(fl, fb), 1)} mm`],
        notes: ['Bei diagonaler Verlegung fällt an allen Rändern Verschnitt an; verbreitet werden etwa 15 % Zuschlag angesetzt (Erfahrungswert, raumabhängig). Das Diagonalmaß ist der Achsabstand der Fliesenspitzen in Wandrichtung (ohne Fuge) und hilft beim Einteilen.'],
      };
    },
  },
  {
    id: 'paket', title: 'Laminat, Vinyl, Parkett: Paketbedarf', group: 'Fliesen & Boden',
    formula: ['Bedarf = Fläche · (1 + Zuschlag)', 'Pakete = aufrunden(Bedarf / Paketinhalt)'],
    inputs: [num('a', 'Bodenfläche', 'm²', 22.5), pct('z', 'Verschnittzuschlag', 8), num('pk', 'Paketinhalt laut Etikett', 'm²/Paket', 2.22)],
    compute: ({ a, z, pk }) => {
      const need = a * (1 + z / 100);
      return {
        outputs: [{ label: 'Pakete', value: up(need / pk), kind: 'count', primary: true }, { label: 'Bedarf inkl. Zuschlag', value: need, kind: 'custom', unit: 'm²', decimals: 2 }, { label: 'Einkaufsmenge', value: up(need / pk) * pk, kind: 'custom', unit: 'm²', decimals: 2 }],
        steps: [`Bedarf = ${f(a)} · (1 + ${f(z)} %) = ${f(need, 2)} m²`, `Pakete = aufrunden(${f(need, 2)} / ${f(pk)}) = ${up(need / pk)}`],
        notes: ['Zuschlag je nach Raumform und Verlegeart wählen (Erfahrungswerte: gerade Verlegung im Rechteckraum wenig, verwinkelte Räume und Diagonalverlegung mehr). Einen Verlegeplan mit Reihenaufteilung liefert das Modul „Boden & Terrasse“.'],
      };
    },
  },
];

export const DACH_CALCS: CalcDef[] = [
  {
    id: 'sparren', title: 'Sparrenlänge', group: 'Dach & Fassade',
    formula: ['Sparrenlänge = (Grundmaß + Überstand) / cos(Neigung)', 'Firsthöhe = Grundmaß · tan(Neigung)'],
    inputs: [num('g', 'Grundmaß (waagerecht, Traufe bis First)', 'm', 4.5), { key: 'n', label: 'Dachneigung', kind: 'angle', default: 35, min: 0, max: 85 }, num('ue', 'Dachüberstand (waagerecht)', 'm', 0.5, { minExclusive: false })],
    compute: ({ g, n, ue }) => {
      const len = (g + ue) / Math.cos(rad(n));
      return {
        outputs: [{ label: 'Sparrenlänge', value: len, kind: 'custom', unit: 'm', decimals: 3, primary: true }, { label: 'Firsthöhe über Traufpunkt', value: g * Math.tan(rad(n)), kind: 'custom', unit: 'm', decimals: 3 }, { label: 'Neigung', value: Math.tan(rad(n)) * 100, kind: 'percent', decimals: 1 }],
        steps: [`Sparrenlänge = (${f(g)} + ${f(ue)}) / cos(${f(n)}°) = ${f(len, 3)} m`, `Firsthöhe = ${f(g)} · tan(${f(n)}°) = ${f(g * Math.tan(rad(n)), 3)} m`],
        notes: ['Geometrische Länge der Sparrenachse ohne Abbundzugaben (Kerven, First- und Traufschnitt). Sparrenquerschnitt und -abstand bestimmt die Tragwerksplanung.'],
      };
    },
  },
  {
    id: 'dachflaeche', title: 'Dachfläche Satteldach', group: 'Dach & Fassade',
    formula: ['Sparrenlänge = (Gebäudebreite / 2 + Traufüberstand) / cos(Neigung)', 'Dachfläche = 2 · Sparrenlänge · (Gebäudelänge + 2 · Ortgangüberstand)'],
    inputs: [num('l', 'Gebäudelänge (Trauflänge)', 'm', 10), num('b', 'Gebäudebreite (Giebelseite)', 'm', 9), { key: 'n', label: 'Dachneigung', kind: 'angle', default: 35, min: 0, max: 85 }, num('ue', 'Traufüberstand (waagerecht)', 'm', 0.5, { minExclusive: false }), num('og', 'Ortgangüberstand je Seite', 'm', 0.3, { minExclusive: false })],
    compute: ({ l, b, n, ue, og }) => {
      const sp = (b / 2 + ue) / Math.cos(rad(n));
      const a = 2 * sp * (l + 2 * og);
      return {
        outputs: [{ label: 'Dachfläche', value: a, kind: 'custom', unit: 'm²', decimals: 2, primary: true }, { label: 'Sparrenlänge', value: sp, kind: 'custom', unit: 'm', decimals: 3 }, { label: 'Firstlänge', value: l + 2 * og, kind: 'custom', unit: 'm', decimals: 2 }],
        steps: [`Sparrenlänge = (${f(b / 2)} + ${f(ue)}) / cos(${f(n)}°) = ${f(sp, 3)} m`, `A = 2 · ${f(sp, 3)} · (${f(l)} + 2 · ${f(og)}) = ${f(a, 2)} m²`],
        notes: ['Symmetrisches Satteldach ohne Gauben, Kehlen und Dachfenster.'],
      };
    },
  },
  {
    id: 'ziegel', title: 'Dachziegel- und Dachsteinbedarf', group: 'Dach & Fassade',
    formula: ['Bedarf = Dachfläche · Stück je m² · (1 + Zuschlag)'],
    inputs: [num('a', 'Dachfläche', 'm²', 129.4), num('s', 'Bedarf laut Hersteller', 'Stk./m²', 10), pct('z', 'Zuschlag für Bruch und Anschnitte', 5)],
    compute: ({ a, s, z }) => ({
      outputs: [{ label: 'Ziegel', value: up(a * s * (1 + z / 100)), kind: 'count', primary: true }, { label: 'ohne Zuschlag', value: up(a * s), kind: 'count' }],
      steps: [`${f(a)} · ${f(s)} · (1 + ${f(z)} %) = ${f(a * s * (1 + z / 100), 1)} → ${up(a * s * (1 + z / 100))} Stück`],
      notes: ['Der Stückbedarf je m² hängt von Modell und Decklänge (Lattweite, dachneigungsabhängig) ab – Wert aus dem Datenblatt. Form- und Sonderziegel (First, Ortgang, Lüfter) kommen hinzu.'],
    }),
  },
  {
    id: 'rinne', title: 'Dachrinnengefälle', group: 'Dach & Fassade',
    formula: ['Höhenunterschied = Rinnenlänge · Gefälle je Meter'],
    inputs: [num('l', 'Rinnenlänge bis zum Ablauf', 'm', 10), num('g', 'Gefälle', 'mm/m', 3)],
    compute: ({ l, g }) => ({
      outputs: [{ label: 'Höhenunterschied', value: l * g, kind: 'custom', unit: 'mm', decimals: 0, primary: true }, { label: 'Gefälle', value: g / 10, kind: 'percent', decimals: 2 }],
      steps: [`${f(l)} m · ${f(g)} mm/m = ${f(l * g, 0)} mm`],
      notes: ['Das Gefälle ist eine Eingabe: Wert laut Fachregel des Dachdecker- bzw. Klempnerhandwerks oder Herstellerangabe einsetzen. Bei langen Traufen den Hochpunkt in die Mitte legen und zu zwei Abläufen entwässern.'],
    }),
  },
  {
    id: 'giebel', title: 'Giebelfläche (Dreieck)', group: 'Dach & Fassade',
    formula: ['A = Breite · Firsthöhe / 2'],
    inputs: [num('b', 'Giebelbreite', 'm', 9), num('h', 'Firsthöhe über Traufe', 'm', 3.15)],
    compute: ({ b, h }) => ({
      outputs: [{ label: 'Giebelfläche', value: (b * h) / 2, kind: 'custom', unit: 'm²', decimals: 3, primary: true }, { label: 'Dachneigung (symmetrisch)', value: (Math.atan(h / (b / 2)) * 180) / Math.PI, kind: 'angle' }],
      steps: [`A = ${f(b)} · ${f(h)} / 2 = ${f((b * h) / 2, 3)} m²`],
    }),
  },
  {
    id: 'fassade', title: 'Fassadenfläche', group: 'Dach & Fassade',
    formula: ['A = Umfang · Wandhöhe + Giebelflächen − Öffnungen'],
    inputs: [num('u', 'Gebäudeumfang', 'm', 38), num('h', 'Wandhöhe bis Traufe', 'm', 5.5), num('gi', 'Summe der Giebelflächen', 'm²', 28.35, { minExclusive: false }), num('o', 'Fenster- und Türflächen', 'm²', 24, { minExclusive: false })],
    compute: ({ u, h, gi, o }) => {
      const a = u * h + gi - o;
      if (a <= 0) throw new CalcError('Die Öffnungen sind größer als die Fassadenfläche.');
      return {
        outputs: [{ label: 'Fassadenfläche netto', value: a, kind: 'custom', unit: 'm²', decimals: 2, primary: true }, { label: 'Fläche brutto', value: u * h + gi, kind: 'custom', unit: 'm²', decimals: 2 }],
        steps: [`A = ${f(u)} · ${f(h)} + ${f(gi)} − ${f(o)} = ${f(a, 2)} m²`],
        notes: ['Für die Abrechnung gelten je nach Vertrag eigene Aufmaßregeln (z. B. Übermessen kleiner Öffnungen nach VOB/C) – hier wird die tatsächliche Fläche gerechnet.'],
      };
    },
  },
];

export const GARTEN_CALCS: CalcDef[] = [
  {
    id: 'pflaster', title: 'Pflasterbedarf', group: 'Garten & Außenanlagen',
    formula: ['Steine je m² = 1 000 000 / ((Länge + Fuge) · (Breite + Fuge))', 'Bedarf = Fläche · Steine je m² · (1 + Zuschlag)'],
    inputs: [num('a', 'Fläche', 'm²', 30), num('sl', 'Steinlänge', 'mm', 200), num('sb', 'Steinbreite', 'mm', 100), num('fu', 'Fugenbreite', 'mm', 4, { minExclusive: false }), pct('z', 'Zuschlag für Schnitt und Bruch', 5)],
    compute: ({ a, sl, sb, fu, z }) => {
      const perM2 = 1e6 / ((sl + fu) * (sb + fu));
      return {
        outputs: [{ label: 'Steine inkl. Zuschlag', value: up(a * perM2 * (1 + z / 100)), kind: 'count', primary: true }, { label: 'Steine je m²', value: perM2, kind: 'custom', unit: 'Stk./m²', decimals: 1 }, { label: 'Steinfläche Einkauf', value: (up(a * perM2 * (1 + z / 100)) * sl * sb) / 1e6, kind: 'custom', unit: 'm²', decimals: 2 }],
        steps: [`Steine je m² = 1 000 000 / (${f(sl + fu)} · ${f(sb + fu)}) = ${f(perM2, 2)}`, `${f(a)} · ${f(perM2, 2)} · (1 + ${f(z)} %) = ${f(a * perM2 * (1 + z / 100), 1)} → ${up(a * perM2 * (1 + z / 100))} Steine`],
        notes: ['Viele Hersteller geben das Rastermaß (Stein inklusive Fuge) an – dann Fuge 0 eingeben. Aufbau und Dicke von Trag- und Bettungsschicht richten sich nach Belastung und Untergrund.'],
      };
    },
  },
  {
    id: 'schuettgut', title: 'Schotter, Kies, Sand: Schüttgutbedarf', group: 'Garten & Außenanlagen',
    formula: ['V_fest = Fläche · Schichtdicke (verdichtet)', 'V_lose = V_fest · Verdichtungsfaktor', 'Masse = V_lose · Schüttdichte'],
    inputs: [num('a', 'Fläche', 'm²', 30), num('d', 'Schichtdicke im verdichteten Zustand', 'cm', 20), num('rho', 'Schüttdichte laut Lieferant', 't/m³', 1.8), num('vf', 'Verdichtungsfaktor (lose / verdichtet)', '–', 1.2, { min: 1, minExclusive: false })],
    compute: ({ a, d, rho, vf }) => {
      const v = a * (d / 100);
      return {
        outputs: [{ label: 'Liefermenge', value: v * vf * rho, kind: 'custom', unit: 't', decimals: 2, primary: true }, { label: 'Volumen lose', value: v * vf, kind: 'custom', unit: 'm³', decimals: 2, primary: true }, { label: 'Volumen verdichtet', value: v, kind: 'custom', unit: 'm³', decimals: 2 }],
        steps: [`V_fest = ${f(a)} · ${f(d / 100)} = ${f(v, 2)} m³`, `V_lose = ${f(v, 2)} · ${f(vf)} = ${f(v * vf, 2)} m³`, `Masse = ${f(v * vf, 2)} · ${f(rho)} = ${f(v * vf * rho, 2)} t`],
        notes: ['Schüttdichte und Verdichtungsfaktor sind materialabhängige Eingaben – Werte beim Lieferanten erfragen. Die Vorgaben sind Platzhalter in üblicher Größenordnung.'],
      };
    },
  },
  {
    id: 'aushub', title: 'Erdaushub mit Auflockerung', group: 'Garten & Außenanlagen',
    formula: ['V_fest = Länge · Breite · Tiefe', 'V_lose = V_fest · Auflockerungsfaktor'],
    inputs: [num('l', 'Länge', 'm', 5), num('b', 'Breite', 'm', 3), num('t', 'Tiefe', 'm', 0.8), num('af', 'Auflockerungsfaktor', '–', 1.25, { min: 1, minExclusive: false })],
    compute: ({ l, b, t, af }) => ({
      outputs: [{ label: 'Abfuhrvolumen (lose)', value: l * b * t * af, kind: 'custom', unit: 'm³', decimals: 2, primary: true }, { label: 'Aushub (gewachsener Boden)', value: l * b * t, kind: 'custom', unit: 'm³', decimals: 2 }],
      steps: [`V_fest = ${f(l)} · ${f(b)} · ${f(t)} = ${f(l * b * t, 2)} m³`, `V_lose = ${f(l * b * t, 2)} · ${f(af)} = ${f(l * b * t * af, 2)} m³`],
      notes: ['Der Auflockerungsfaktor hängt von der Bodenart ab und ist eine Eingabe. Senkrechte Grubenwände gerechnet – erforderliche Böschungen oder Verbau (Arbeitsschutz bei Baugruben und Gräben, DIN 4124) vergrößern den Aushub.'],
    }),
  },
  {
    id: 'zaun', title: 'Zaun: Felder und Pfosten', group: 'Garten & Außenanlagen',
    formula: ['Felder = aufrunden(Zaunlänge / Feldbreite)', 'Pfosten = Felder + 1', 'tatsächliche Feldbreite = Zaunlänge / Felder'],
    inputs: [num('l', 'Zaunlänge', 'm', 24), num('fb', 'Feldbreite (Achsmaß Pfosten zu Pfosten)', 'm', 2.5)],
    compute: ({ l, fb }) => {
      const n = up(l / fb);
      return {
        outputs: [{ label: 'Zaunfelder', value: n, kind: 'count', primary: true }, { label: 'Pfosten', value: n + 1, kind: 'count', primary: true }, { label: 'Feldbreite bei gleichmäßiger Teilung', value: l / n, kind: 'custom', unit: 'm', decimals: 3 }],
        steps: [`Felder = aufrunden(${f(l)} / ${f(fb)}) = ${n}`, `Pfosten = ${n} + 1 = ${n + 1}`, `Feldbreite = ${f(l)} / ${n} = ${f(l / n, 3)} m`],
        notes: ['Gerade, offene Zaunflucht mit Anfangs- und Endpfosten. Bei Fertigelementen fester Breite wird das letzte Feld gekürzt statt gleichmäßig geteilt; Ecken und Tore gesondert zählen.'],
      };
    },
  },
  {
    id: 'entwaesserung', title: 'Entwässerungsgefälle', group: 'Garten & Außenanlagen',
    formula: ['Höhenunterschied = Länge · Gefälle / 100'],
    inputs: [num('l', 'Länge der Fläche bzw. Leitung', 'm', 8), num('g', 'Gefälle', '%', 2)],
    compute: ({ l, g }) => ({
      outputs: [{ label: 'Höhenunterschied', value: l * g * 10, kind: 'custom', unit: 'mm', decimals: 0, primary: true }, { label: 'je Meter', value: g * 10, kind: 'custom', unit: 'mm/m', decimals: 1 }, { label: 'Verhältnis 1 : x', value: 100 / g, kind: 'number', decimals: 1 }],
      steps: [`${f(l)} m · ${f(g)} % = ${f(l * g * 10, 0)} mm`],
      notes: ['Das erforderliche Gefälle hängt von Belag und Nutzung ab und ist eine Eingabe (Fachregeln bzw. Herstellerangabe). Wasser immer vom Gebäude wegführen.'],
    }),
  },
];
