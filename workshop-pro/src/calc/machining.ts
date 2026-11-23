/**
 * Fräs- und Sägetechnik als deklarative Rechner.
 * Schnittgeschwindigkeit bei Holzwerkzeugen in m/s (Fräsen, Sägen), Drehzahl in 1/min, Vorschub in m/min.
 *   vc = π · D · n / 60 000          n = vc · 60 000 / (π · D)
 *   vf = fz · z · n / 1000  [m/min]  fz = vf · 1000 / (z · n)  [mm]
 *   Zahnteilung t = π · D / z
 */
import type { CalcDef, InputDef } from '../core/calcdef';
import { CalcError, fmt } from '../core/num';

const num = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'custom', unit, default: def, min: 0, minExclusive: true, ...extra });
const f = (v: number, d = 2) => fmt(v, d);

export const vcMs = (d: number, n: number) => (Math.PI * d * n) / 60000;
export const rpmFromMs = (vc: number, d: number) => (vc * 60000) / (Math.PI * d);
export const toothFeed = (vfMmin: number, z: number, n: number) => (vfMmin * 1000) / (z * n);

/** Zähne im Eingriff eines Kreissägeblatts: Bogen zwischen Werkstückunter- und -oberkante geteilt durch die Zahnteilung. */
export function teethEngaged(D: number, z: number, thickness: number, protrusion: number): number {
  const R = D / 2;
  const top = R - protrusion; // Abstand Blattmitte → Werkstückoberseite
  const bottom = top - thickness;
  if (protrusion < 0 || top <= 0) throw new CalcError('Der Blattüberstand muss zwischen 0 und dem Blattradius liegen.');
  if (bottom < 0) throw new CalcError('Werkstückdicke plus Überstand ist größer als der Blattradius – diese Schnitthöhe ist nicht möglich.');
  const arc = R * (Math.acos(bottom / R) - Math.acos(top / R));
  return arc / ((Math.PI * D) / z);
}

export const MILL_CALCS: CalcDef[] = [
  {
    id: 'fraes-drehzahl', title: 'Drehzahl und Schnittgeschwindigkeit', group: 'Fräsen',
    description: 'Die Drehzahl wird hart auf die zulässige Höchstdrehzahl des Werkzeugs begrenzt.',
    formula: ['n = vc · 60 000 / (π · D)', 'vc = π · D · n / 60 000'],
    inputs: [num('d', 'Werkzeugdurchmesser D', 'mm', 120), num('vc', 'Gewünschte Schnittgeschwindigkeit', 'm/s', 55), num('nmax', 'Höchstdrehzahl laut Werkzeug (n max)', '1/min', 9000)],
    compute: ({ d, vc, nmax }) => {
      const n = rpmFromMs(vc, d);
      const limited = n > nmax;
      const nn = limited ? nmax : n;
      return {
        outputs: [{ label: 'Drehzahl', value: nn, kind: 'custom', unit: '1/min', decimals: 0, primary: true }, { label: 'Schnittgeschwindigkeit dabei', value: vcMs(d, nn), kind: 'custom', unit: 'm/s', decimals: 1, primary: true }, { label: 'Rechnerische Drehzahl', value: n, kind: 'custom', unit: '1/min', decimals: 0 }],
        steps: [`n = ${f(vc)} · 60 000 / (π · ${f(d)}) = ${f(n, 0)} 1/min`, ...(limited ? [`begrenzt auf n max = ${f(nmax, 0)} 1/min → vc = π · ${f(d)} · ${f(nmax, 0)} / 60 000 = ${f(vcMs(d, nmax), 1)} m/s`] : [])],
        notes: [
          ...(limited ? ['Die rechnerische Drehzahl liegt über der Höchstdrehzahl des Werkzeugs und wurde begrenzt. Die Werkzeugkennzeichnung darf nie überschritten werden.'] : []),
          'Für Tischfräsen mit Handvorschub wird üblicherweise ein Bereich von etwa 40–70 m/s genannt (darunter steigt die Rückschlaggefahr, darüber die Bruchgefahr) – Richtwert aus der Fachliteratur, nicht am Regelwerk geprüft. Oberfräsen mit kleinen Fräsern erreichen diesen Bereich bauartbedingt nicht; dort gilt die Drehzahlempfehlung des Fräserherstellers.',
        ],
      };
    },
  },
  {
    id: 'fraes-vorschub', title: 'Vorschubgeschwindigkeit aus Zahnvorschub', group: 'Fräsen',
    formula: ['vf = fz · z · n / 1000'],
    inputs: [num('fz', 'Zahnvorschub fz', 'mm', 0.5), { key: 'z', label: 'Anzahl Schneiden z', kind: 'count', default: 2, min: 1, integer: true }, num('n', 'Drehzahl', '1/min', 18000)],
    compute: ({ fz, z, n }) => ({
      outputs: [{ label: 'Vorschubgeschwindigkeit', value: (fz * z * n) / 1000, kind: 'custom', unit: 'm/min', decimals: 1, primary: true }, { label: 'entspricht', value: (fz * z * n) / 60, kind: 'custom', unit: 'mm/s', decimals: 0 }],
      steps: [`vf = ${f(fz)} · ${z} · ${f(n, 0)} / 1000 = ${f((fz * z * n) / 1000, 1)} m/min`],
    }),
  },
  {
    id: 'fraes-zahnvorschub', title: 'Zahnvorschub aus Vorschub und Drehzahl', group: 'Fräsen',
    formula: ['fz = vf · 1000 / (z · n)'],
    inputs: [num('vf', 'Vorschubgeschwindigkeit', 'm/min', 6), { key: 'z', label: 'Anzahl Schneiden z', kind: 'count', default: 2, min: 1, integer: true }, num('n', 'Drehzahl', '1/min', 18000)],
    compute: ({ vf, z, n }) => {
      const fz = toothFeed(vf, z, n);
      return {
        outputs: [{ label: 'Zahnvorschub', value: fz, kind: 'custom', unit: 'mm', decimals: 3, primary: true }],
        steps: [`fz = ${f(vf)} · 1000 / (${z} · ${f(n, 0)}) = ${f(fz, 3)} mm`],
        notes: [fz < 0.1 ? 'Sehr kleiner Zahnvorschub: Die Schneide reibt statt zu schneiden – Brandspuren und schneller Verschleiß. Schneller vorschieben oder Drehzahl senken.' : fz > 1.5 ? 'Großer Zahnvorschub: grobe Oberfläche (Messerschläge), hohe Belastung für Werkzeug und Führung.' : 'Für Holz werden häufig etwa 0,3–0,8 mm (Schlichten) bis 1,5 mm (Schruppen) genannt – Erfahrungswerte, Herstellerangabe hat Vorrang.'],
      };
    },
  },
  {
    id: 'fraes-zeit', title: 'Zustellungen und Bearbeitungszeit', group: 'Fräsen',
    formula: ['Durchgänge = aufrunden(Frästiefe / Zustellung)', 't = Fräslänge · Durchgänge / vf'],
    inputs: [num('l', 'Fräslänge', 'mm', 2400), num('t', 'Frästiefe gesamt', 'mm', 18), num('ap', 'Zustellung je Durchgang', 'mm', 6), num('vf', 'Vorschubgeschwindigkeit', 'm/min', 5)],
    compute: ({ l, t, ap, vf }) => {
      const passes = Math.ceil(t / ap - 1e-9);
      const min = (l * passes) / (vf * 1000);
      return {
        outputs: [{ label: 'Durchgänge', value: passes, kind: 'count', primary: true }, { label: 'Fräszeit', value: min * 60, kind: 'custom', unit: 's', decimals: 0, primary: true }, { label: 'Tatsächliche Zustellung', value: t / passes, kind: 'custom', unit: 'mm', decimals: 2 }],
        steps: [`Durchgänge = aufrunden(${f(t)} / ${f(ap)}) = ${passes}`, `t = ${f(l)} mm · ${passes} / ${f(vf * 1000, 0)} mm/min = ${f(min, 3)} min`],
        notes: ['Faustregel für Oberfräsen: Zustellung je Durchgang höchstens etwa gleich dem Fräserdurchmesser, bei harten oder beschichteten Platten weniger (Erfahrungswert).'],
      };
    },
  },
];

export const SAW_CALCS: CalcDef[] = [
  {
    id: 'saege-vc', title: 'Kreissäge: Schnittgeschwindigkeit und Zahnteilung', group: 'Kreissäge',
    formula: ['vc = π · D · n / 60 000', 't = π · D / z'],
    inputs: [num('d', 'Blattdurchmesser D', 'mm', 300), num('n', 'Drehzahl', '1/min', 4000), { key: 'z', label: 'Zähnezahl z', kind: 'count', default: 48, min: 2, integer: true }],
    compute: ({ d, n, z }) => ({
      outputs: [{ label: 'Schnittgeschwindigkeit', value: vcMs(d, n), kind: 'custom', unit: 'm/s', decimals: 1, primary: true }, { label: 'Zahnteilung', value: (Math.PI * d) / z, kind: 'custom', unit: 'mm', decimals: 1 }],
      steps: [`vc = π · ${f(d)} · ${f(n, 0)} / 60 000 = ${f(vcMs(d, n), 1)} m/s`, `t = π · ${f(d)} / ${z} = ${f((Math.PI * d) / z, 1)} mm`],
      notes: ['Für hartmetallbestückte Blätter in Holz und Holzwerkstoffen werden üblicherweise etwa 60–100 m/s genannt (Richtwert). Verbindlich sind die auf dem Blatt angegebene Höchstdrehzahl und die Maschinenangaben.'],
    }),
  },
  {
    id: 'saege-eingriff', title: 'Kreissäge: Zähne im Eingriff', group: 'Kreissäge',
    description: 'Wie viele Zähne gleichzeitig im Holz schneiden – Auswahlhilfe für die Zähnezahl.',
    formula: ['Bogen = R · (arccos((R − ü − s) / R) − arccos((R − ü) / R))', 'Zähne im Eingriff = Bogen / Zahnteilung'],
    inputs: [num('d', 'Blattdurchmesser D', 'mm', 300), { key: 'z', label: 'Zähnezahl z', kind: 'count', default: 48, min: 2, integer: true }, num('s', 'Werkstückdicke s', 'mm', 19), num('u', 'Blattüberstand ü über dem Werkstück', 'mm', 10, { minExclusive: false })],
    compute: ({ d, z, s, u }) => {
      const e = teethEngaged(d, z, s, u);
      return {
        outputs: [{ label: 'Zähne im Eingriff', value: e, kind: 'number', decimals: 1, primary: true }],
        steps: [`Zahnteilung = π · ${f(d)} / ${z} = ${f((Math.PI * d) / z, 1)} mm`, `Zähne im Eingriff = ${f(e, 2)}`],
        notes: [e < 2 ? 'Weniger als 2 Zähne im Eingriff: unruhiger Schnitt, Ausrisse, Hakeln bei dünnem Material – Blatt mit mehr Zähnen wählen.' : e > 4 ? 'Mehr als 4 Zähne im Eingriff: Spanraum kann überfüllen, das Blatt wird heiß (Brandspuren) – bei dicken Längsschnitten Blatt mit weniger Zähnen wählen.' : 'Im üblichen Bereich von etwa 2–4 Zähnen (Faustregel).'],
      };
    },
  },
  {
    id: 'saege-zahnvorschub', title: 'Zahnvorschub beim Sägen', group: 'Kreissäge',
    formula: ['fz = vf · 1000 / (z · n)'],
    inputs: [num('vf', 'Vorschubgeschwindigkeit', 'm/min', 8), { key: 'z', label: 'Zähnezahl z', kind: 'count', default: 48, min: 2, integer: true }, num('n', 'Drehzahl', '1/min', 4000)],
    compute: ({ vf, z, n }) => ({
      outputs: [{ label: 'Zahnvorschub', value: toothFeed(vf, z, n), kind: 'custom', unit: 'mm', decimals: 3, primary: true }],
      steps: [`fz = ${f(vf)} · 1000 / (${z} · ${f(n, 0)}) = ${f(toothFeed(vf, z, n), 3)} mm`],
      notes: ['Größenordnung laut Fachliteratur: Massivholz längs etwa 0,2–0,3 mm, quer und Plattenwerkstoffe etwa 0,05–0,15 mm (Erfahrungswerte, nicht geprüft).'],
    }),
  },
  {
    id: 'bandsaege', title: 'Bandsäge: Schnittgeschwindigkeit und Zähne im Schnitt', group: 'Bandsäge',
    formula: ['vc = π · D_Rolle · n / 60 000', 'Zahnteilung = 25,4 / ZpZ', 'Zähne im Schnitt = s / Zahnteilung'],
    inputs: [num('d', 'Rollendurchmesser', 'mm', 400), num('n', 'Rollendrehzahl', '1/min', 800), num('tpi', 'Zähne pro Zoll (ZpZ)', '1/Zoll', 6), num('s', 'Werkstückdicke', 'mm', 40)],
    compute: ({ d, n, tpi, s }) => {
      const pitch = 25.4 / tpi;
      const e = s / pitch;
      return {
        outputs: [{ label: 'Schnittgeschwindigkeit', value: vcMs(d, n), kind: 'custom', unit: 'm/s', decimals: 1, primary: true }, { label: 'Zähne im Schnitt', value: e, kind: 'number', decimals: 1, primary: true }, { label: 'Zahnteilung', value: pitch, kind: 'custom', unit: 'mm', decimals: 2 }],
        steps: [`vc = π · ${f(d)} · ${f(n, 0)} / 60 000 = ${f(vcMs(d, n), 1)} m/s`, `Zähne im Schnitt = ${f(s)} / ${f(pitch)} = ${f(e, 1)}`],
        notes: [e < 3 ? 'Weniger als 3 Zähne im Schnitt: Zähne können einhaken – feineres Band wählen.' : e > 25 ? 'Sehr viele Zähne im Schnitt: Spanräume setzen sich zu – gröberes Band wählen.' : 'Faustregel: mindestens 3, besser 6–12 Zähne im Schnitt.'],
      };
    },
  },
  {
    id: 'fugenverlust', title: 'Schnittfugenverlust', group: 'Zuschnitt',
    formula: ['Verlust = Schnitte · Fugenbreite', 'Bedarf = Σ Teile + Verlust'],
    inputs: [{ key: 'n', label: 'Anzahl gleicher Teile', kind: 'count', default: 12, min: 1, integer: true }, num('l', 'Teillänge', 'mm', 245), num('k', 'Schnittfuge', 'mm', 3.2, { minExclusive: false }), num('a', 'Anschnitt am Anfang', 'mm', 10, { minExclusive: false })],
    compute: ({ n, l, k, a }) => ({
      outputs: [{ label: 'Benötigte Rohlänge', value: n * l + n * k + a, kind: 'custom', unit: 'mm', decimals: 1, primary: true }, { label: 'davon Fugenverlust', value: n * k, kind: 'custom', unit: 'mm', decimals: 1 }],
      steps: [`${n} · ${f(l)} + ${n} · ${f(k)} + ${f(a)} = ${f(n * l + n * k + a, 1)} mm`],
      notes: ['Ein Trennschnitt je Teil gerechnet (auch nach dem letzten Teil, falls Material übrig bleibt). Für gemischte Längen den Leistenzuschnitt verwenden.'],
    }),
  },
  {
    id: 'rahmenlaenge', title: 'Zuschnittlänge bei Gehrungsschnitt', group: 'Zuschnitt',
    description: 'Rahmenleiste mit Gehrung an beiden Enden: Außenlänge aus dem Lichtmaß (Innenmaß).',
    formula: ['Außenlänge = Lichtmaß + 2 · b · tan(Gehrungswinkel)', 'Gehrungswinkel = 180° / n  (regelmäßiges n-Eck; Rechteck: 45°)'],
    inputs: [num('l', 'Lichtmaß (Innenkante)', 'mm', 500), num('b', 'Leistenbreite b', 'mm', 40), { key: 'w', label: 'Gehrungswinkel an der Säge', kind: 'angle', default: 45, min: 0, max: 80 }],
    compute: ({ l, b, w }) => {
      const add = b * Math.tan((w * Math.PI) / 180);
      return { outputs: [{ label: 'Außenlänge (lange Kante)', value: l + 2 * add, kind: 'custom', unit: 'mm', decimals: 1, primary: true }, { label: 'Zugabe je Gehrung', value: add, kind: 'custom', unit: 'mm', decimals: 1 }], steps: [`Zugabe = ${f(b)} · tan(${f(w)}°) = ${f(add, 2)} mm`, `Außenlänge = ${f(l)} + 2 · ${f(add, 2)} = ${f(l + 2 * add, 1)} mm`], notes: ['Gehrungs- und Schifterwinkel berechnet das Modul „Geometrie“.'] };
    },
  },
];
