/**
 * Geometrie- und Werkstattmathematik als deklarative Rechner (siehe core/calcdef.ts).
 * Einheiten intern: Längen mm, Flächen mm², Volumen mm³, Winkel Grad, Masse kg.
 */
import type { CalcDef, InputDef } from '../core/calcdef';
import { CalcError, deg2rad, fmt, rad2deg } from '../core/num';
import { DENSITIES } from '../data/materials';

const len = (key: string, label: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({
  key, label, kind: 'length', default: def, min: 0, minExclusive: true, ...extra,
});
const f = (v: number, d = 3) => fmt(v, d);
const sq = (x: number) => x * x;

export const GEOMETRY_CALCS: CalcDef[] = [
  {
    id: 'rechteck', title: 'Rechteck', group: 'Flächen',
    formula: ['A = a · b', 'U = 2 · (a + b)', 'd = √(a² + b²)'],
    inputs: [len('a', 'Länge a', 800), len('b', 'Breite b', 600)],
    compute: ({ a, b }) => ({
      outputs: [
        { label: 'Fläche', value: a * b, kind: 'area', primary: true },
        { label: 'Umfang', value: 2 * (a + b), kind: 'length' },
        { label: 'Diagonale', value: Math.hypot(a, b), kind: 'length' },
      ],
      steps: [`A = ${f(a)} · ${f(b)} = ${f(a * b)} mm²`, `U = 2 · (${f(a)} + ${f(b)}) = ${f(2 * (a + b))} mm`, `d = √(${f(a)}² + ${f(b)}²) = ${f(Math.hypot(a, b))} mm`],
      notes: ['Winkelkontrolle: Ein Rahmen ist rechtwinklig, wenn beide Diagonalen gleich lang sind.'],
    }),
  },
  {
    id: 'pythagoras', title: 'Pythagoras (rechtwinkliges Dreieck)', group: 'Dreiecke',
    formula: ['c = √(a² + b²)', 'α = arctan(a / b)', 'A = a · b / 2'],
    inputs: [len('a', 'Kathete a', 300), len('b', 'Kathete b', 400)],
    compute: ({ a, b }) => {
      const c = Math.hypot(a, b);
      const alpha = rad2deg(Math.atan2(a, b));
      return {
        outputs: [
          { label: 'Hypotenuse c', value: c, kind: 'length', primary: true },
          { label: 'Winkel α (gegenüber a)', value: alpha, kind: 'angle' },
          { label: 'Winkel β (gegenüber b)', value: 90 - alpha, kind: 'angle' },
          { label: 'Fläche', value: (a * b) / 2, kind: 'area' },
        ],
        steps: [`c = √(${f(a)}² + ${f(b)}²) = ${f(c)} mm`, `α = arctan(${f(a)} / ${f(b)}) = ${f(alpha)}°`, `β = 90° − α = ${f(90 - alpha)}°`],
      };
    },
  },
  {
    id: 'dreieck', title: 'Dreieck aus drei Seiten', group: 'Dreiecke',
    formula: ['s = (a + b + c) / 2', 'A = √(s·(s−a)·(s−b)·(s−c))  (Heron)', 'α = arccos((b² + c² − a²) / (2bc))  (Kosinussatz)'],
    inputs: [len('a', 'Seite a', 300), len('b', 'Seite b', 400), len('c', 'Seite c', 500)],
    compute: ({ a, b, c }) => {
      if (a + b <= c || a + c <= b || b + c <= a) throw new CalcError('Dreiecksungleichung verletzt: Jede Seite muss kürzer sein als die Summe der beiden anderen.');
      const s = (a + b + c) / 2;
      const A = Math.sqrt(s * (s - a) * (s - b) * (s - c));
      const ang = (x: number, y: number, z: number) => rad2deg(Math.acos(Math.min(1, Math.max(-1, (sq(y) + sq(z) - sq(x)) / (2 * y * z)))));
      const al = ang(a, b, c), be = ang(b, a, c);
      return {
        outputs: [
          { label: 'Fläche', value: A, kind: 'area', primary: true },
          { label: 'Umfang', value: a + b + c, kind: 'length' },
          { label: 'Winkel α (gegenüber a)', value: al, kind: 'angle' },
          { label: 'Winkel β (gegenüber b)', value: be, kind: 'angle' },
          { label: 'Winkel γ (gegenüber c)', value: 180 - al - be, kind: 'angle' },
          { label: 'Höhe auf c', value: (2 * A) / c, kind: 'length' },
        ],
        steps: [`s = (${f(a)} + ${f(b)} + ${f(c)}) / 2 = ${f(s)} mm`, `A = √(${f(s)} · ${f(s - a)} · ${f(s - b)} · ${f(s - c)}) = ${f(A)} mm²`, `α = ${f(al)}°, β = ${f(be)}°, γ = 180° − α − β = ${f(180 - al - be)}°`],
      };
    },
  },
  {
    id: 'trapez', title: 'Trapez', group: 'Flächen',
    formula: ['A = (a + c) / 2 · h'],
    inputs: [len('a', 'Grundseite a', 800), len('c', 'Parallele Seite c', 500), len('h', 'Höhe h', 300)],
    compute: ({ a, c, h }) => ({
      outputs: [{ label: 'Fläche', value: ((a + c) / 2) * h, kind: 'area', primary: true }, { label: 'Mittellinie', value: (a + c) / 2, kind: 'length' }],
      steps: [`A = (${f(a)} + ${f(c)}) / 2 · ${f(h)} = ${f(((a + c) / 2) * h)} mm²`],
    }),
  },
  {
    id: 'kreis', title: 'Kreis', group: 'Kreis',
    formula: ['A = π · d² / 4', 'U = π · d'],
    inputs: [len('d', 'Durchmesser d', 500)],
    compute: ({ d }) => ({
      outputs: [{ label: 'Fläche', value: (Math.PI * d * d) / 4, kind: 'area', primary: true }, { label: 'Umfang', value: Math.PI * d, kind: 'length' }, { label: 'Radius', value: d / 2, kind: 'length' }],
      steps: [`A = π · ${f(d)}² / 4 = ${f((Math.PI * d * d) / 4)} mm²`, `U = π · ${f(d)} = ${f(Math.PI * d)} mm`],
    }),
  },
  {
    id: 'kreissegment', title: 'Kreissegment / Bogen (Sehne und Stichhöhe)', group: 'Kreis',
    description: 'Radius eines Bogens aus Sehnenlänge und Stichhöhe – z. B. für Bogenschablonen.',
    formula: ['r = (s² / 4 + h²) / (2h)', 'φ = 2 · arcsin(s / (2r))', 'b = r · φ (φ im Bogenmaß)', 'A = r² / 2 · (φ − sin φ)'],
    inputs: [len('s', 'Sehnenlänge s', 1000), len('h', 'Stichhöhe h', 150)],
    compute: ({ s, h }) => {
      const r = (sq(s) / 4 + sq(h)) / (2 * h);
      // h ≤ r: kleiner Bogen; h > r: Bogen größer als Halbkreis
      const half = Math.asin(Math.min(1, s / (2 * r)));
      const phi = h <= r ? 2 * half : 2 * Math.PI - 2 * half;
      return {
        outputs: [
          { label: 'Radius', value: r, kind: 'length', primary: true },
          { label: 'Bogenlänge', value: r * phi, kind: 'length' },
          { label: 'Mittelpunktswinkel', value: rad2deg(phi), kind: 'angle' },
          { label: 'Segmentfläche', value: (sq(r) / 2) * (phi - Math.sin(phi)), kind: 'area' },
        ],
        steps: [`r = (${f(s)}² / 4 + ${f(h)}²) / (2 · ${f(h)}) = ${f(r)} mm`, `φ = ${f(rad2deg(phi))}° = ${f(phi, 5)} rad`, `b = ${f(r)} · ${f(phi, 5)} = ${f(r * phi)} mm`],
      };
    },
  },
  {
    id: 'quader', title: 'Quader / Brett', group: 'Körper',
    formula: ['V = l · b · h', 'O = 2 · (l·b + l·h + b·h)'],
    inputs: [len('l', 'Länge', 2000), len('b', 'Breite', 200), len('h', 'Dicke / Höhe', 27)],
    compute: ({ l, b, h }) => ({
      outputs: [{ label: 'Volumen', value: l * b * h, kind: 'volume', primary: true }, { label: 'Oberfläche', value: 2 * (l * b + l * h + b * h), kind: 'area' }, { label: 'Raumdiagonale', value: Math.hypot(l, b, h), kind: 'length' }],
      steps: [`V = ${f(l)} · ${f(b)} · ${f(h)} = ${f(l * b * h)} mm³`],
    }),
  },
  {
    id: 'zylinder', title: 'Zylinder', group: 'Körper',
    formula: ['V = π · d² / 4 · h', 'M = π · d · h', 'O = M + 2 · π · d² / 4'],
    inputs: [len('d', 'Durchmesser d', 100), len('h', 'Höhe h', 200)],
    compute: ({ d, h }) => {
      const G = (Math.PI * d * d) / 4;
      return {
        outputs: [{ label: 'Volumen', value: G * h, kind: 'volume', primary: true }, { label: 'Mantelfläche', value: Math.PI * d * h, kind: 'area' }, { label: 'Oberfläche', value: Math.PI * d * h + 2 * G, kind: 'area' }],
        steps: [`G = π · ${f(d)}² / 4 = ${f(G)} mm²`, `V = G · h = ${f(G)} · ${f(h)} = ${f(G * h)} mm³`],
      };
    },
  },
  {
    id: 'kegel', title: 'Kegel', group: 'Körper',
    formula: ['V = π · d² / 12 · h', 's = √((d/2)² + h²)', 'M = π · d/2 · s'],
    inputs: [len('d', 'Durchmesser d', 100), len('h', 'Höhe h', 150)],
    compute: ({ d, h }) => {
      const s = Math.hypot(d / 2, h);
      return {
        outputs: [{ label: 'Volumen', value: (Math.PI * d * d * h) / 12, kind: 'volume', primary: true }, { label: 'Mantellinie s', value: s, kind: 'length' }, { label: 'Mantelfläche', value: (Math.PI * d * s) / 2, kind: 'area' }],
        steps: [`V = π · ${f(d)}² / 12 · ${f(h)} = ${f((Math.PI * d * d * h) / 12)} mm³`, `s = √(${f(d / 2)}² + ${f(h)}²) = ${f(s)} mm`],
      };
    },
  },
  {
    id: 'kugel', title: 'Kugel', group: 'Körper',
    formula: ['V = π · d³ / 6', 'O = π · d²'],
    inputs: [len('d', 'Durchmesser d', 100)],
    compute: ({ d }) => ({
      outputs: [{ label: 'Volumen', value: (Math.PI * d ** 3) / 6, kind: 'volume', primary: true }, { label: 'Oberfläche', value: Math.PI * d * d, kind: 'area' }],
      steps: [`V = π · ${f(d)}³ / 6 = ${f((Math.PI * d ** 3) / 6)} mm³`, `O = π · ${f(d)}² = ${f(Math.PI * d * d)} mm²`],
    }),
  },
  {
    id: 'neigung', title: 'Neigung, Gefälle, Steigung', group: 'Winkel',
    description: 'Aus Höhenunterschied und waagerechter Länge.',
    formula: ['Steigung % = h / l · 100', 'α = arctan(h / l)', 'schräge Länge = √(h² + l²)'],
    inputs: [len('h', 'Höhenunterschied h', 50, { min: 0, minExclusive: false }), len('l', 'Waagerechte Länge l', 2000)],
    compute: ({ h, l }) => ({
      outputs: [
        { label: 'Steigung / Gefälle', value: (h / l) * 100, kind: 'percent', primary: true },
        { label: 'Neigungswinkel', value: rad2deg(Math.atan(h / l)), kind: 'angle' },
        { label: 'Schräge Länge', value: Math.hypot(h, l), kind: 'length' },
        { label: 'Verhältnis 1 : x', value: h > 0 ? l / h : NaN, kind: 'number' },
      ],
      steps: [`${f(h)} / ${f(l)} · 100 = ${f((h / l) * 100)} %`, `α = arctan(${f(h)} / ${f(l)}) = ${f(rad2deg(Math.atan(h / l)))}°`],
      notes: h === 0 ? ['Kein Höhenunterschied – Verhältnis nicht definiert (als 0 angezeigt).'] : undefined,
    }),
  },
  {
    id: 'gehrung', title: 'Gehrungswinkel (Rahmen, Vieleck)', group: 'Winkel',
    description: 'Flach liegender Rahmen. Entweder Eckenzahl eines regelmäßigen Vielecks oder beliebiger Eckwinkel.',
    formula: ['Eckwinkel regelmäßiges n-Eck: ε = 180° · (n − 2) / n', 'Gehrungswinkel (ab 90°-Kappschnitt): γ = 90° − ε / 2', 'Längenzugabe je Gehrung: Δ = b · tan γ'],
    inputs: [
      { key: 'n', label: 'Eckenzahl n (0 = Eckwinkel verwenden)', kind: 'count', default: 4, min: 0, integer: true },
      { key: 'eck', label: 'Eckwinkel ε (nur bei n = 0)', kind: 'angle', default: 90, min: 0, minExclusive: true, max: 180, maxExclusive: true },
      len('b', 'Leistenbreite b', 60),
    ],
    compute: ({ n, eck, b }) => {
      if (n !== 0 && n < 3) throw new CalcError('Ein Vieleck benötigt mindestens 3 Ecken.');
      const e = n === 0 ? eck : (180 * (n - 2)) / n;
      const g = 90 - e / 2;
      return {
        outputs: [
          { label: 'Gehrungswinkel an der Säge', value: g, kind: 'angle', primary: true },
          { label: 'Eckwinkel', value: e, kind: 'angle' },
          { label: 'Schnittwinkel am Werkstück (ε / 2)', value: e / 2, kind: 'angle' },
          { label: 'Längenversatz je Gehrung', value: b * Math.tan(deg2rad(g)), kind: 'length' },
        ],
        steps: [n === 0 ? `ε = ${f(e)}° (Eingabe)` : `ε = 180° · (${n} − 2) / ${n} = ${f(e)}°`, `γ = 90° − ${f(e)}° / 2 = ${f(g)}°`, `Δ = ${f(b)} · tan(${f(g)}°) = ${f(b * Math.tan(deg2rad(g)))} mm`],
        notes: ['Gehrungswinkel gemessen als Abweichung vom rechtwinkligen Kappschnitt (0° = gerader Schnitt) – so sind Kappsägen skaliert.'],
      };
    },
  },
  {
    id: 'schifter', title: 'Schifterschnitt (Doppelgehrung)', group: 'Winkel',
    description: 'Für geneigte Wände, z. B. Pyramidenstumpf, Trichter, Pflanzkübel, Kranzprofile. Werkstück liegt flach auf dem Sägetisch.',
    formula: ['halber Eckwinkel-Ergänzung: δ = 180° / n', 'Gehrungswinkel (Tischdrehung): γ = arctan(cos β · tan δ)', 'Neigungswinkel (Sägeblatt): ν = arcsin(sin β · sin δ)'],
    inputs: [
      { key: 'n', label: 'Anzahl Seiten n', kind: 'count', default: 4, min: 3, integer: true },
      { key: 'beta', label: 'Wandneigung β gegen die Waagerechte (90° = senkrecht)', kind: 'angle', default: 75, min: 0, max: 90 },
    ],
    compute: ({ n, beta }) => {
      const delta = 180 / n;
      const g = rad2deg(Math.atan(Math.cos(deg2rad(beta)) * Math.tan(deg2rad(delta))));
      const v = rad2deg(Math.asin(Math.sin(deg2rad(beta)) * Math.sin(deg2rad(delta))));
      return {
        outputs: [{ label: 'Gehrungswinkel (Tischdrehung)', value: g, kind: 'angle', primary: true }, { label: 'Neigungswinkel (Sägeblatt)', value: v, kind: 'angle', primary: true }],
        steps: [`δ = 180° / ${n} = ${f(delta)}°`, `γ = arctan(cos ${f(beta)}° · tan ${f(delta)}°) = ${f(g)}°`, `ν = arcsin(sin ${f(beta)}° · sin ${f(delta)}°) = ${f(v)}°`],
        notes: ['Beide Winkel als Abweichung von der 0°-Stellung (gerader, senkrechter Schnitt).', 'Vor dem Zuschnitt des Originalmaterials immer einen Probeschnitt an Restholz ausführen.'],
      };
    },
  },
  {
    id: 'gewicht', title: 'Gewicht aus Abmessungen und Dichte', group: 'Material',
    formula: ['m = l · b · h · ρ · n'],
    inputs: [
      len('l', 'Länge', 2800), len('b', 'Breite', 2070), len('h', 'Dicke', 19),
      { key: 'rho', label: 'Material (Rohdichte, Richtwert)', kind: 'custom', unit: 'kg/m³', default: 650, min: 0, minExclusive: true, // gleiche Dichte → ein Eintrag (sonst springt die Auswahl auf den ersten mit diesem Wert)
        options: [...new Set(DENSITIES.map((d) => d.density))].map((rho) => ({ value: rho, label: `${DENSITIES.filter((d) => d.density === rho).map((d) => d.label).join(' / ')} – ${rho} kg/m³` })) },
      { key: 'n', label: 'Stückzahl', kind: 'count', default: 1, min: 1, integer: true },
    ],
    compute: ({ l, b, h, rho, n }) => {
      const v = (l * b * h) / 1e9;
      return {
        outputs: [{ label: 'Gewicht gesamt', value: v * rho * n, kind: 'mass', primary: true }, { label: 'Gewicht je Stück', value: v * rho, kind: 'mass' }, { label: 'Volumen je Stück', value: l * b * h, kind: 'volume' }],
        steps: [`V = ${f(l)} · ${f(b)} · ${f(h)} mm³ = ${f(v, 5)} m³`, `m = ${f(v, 5)} m³ · ${f(rho)} kg/m³ · ${n} = ${f(v * rho * n)} kg`],
        notes: ['Dichte ist ein Richtwert: Holz bei ca. 12 % Holzfeuchte mit natürlicher Streuung; Holzwerkstoffe herstellerabhängig.'],
      };
    },
  },
  {
    id: 'dichte', title: 'Dichte aus Gewicht und Abmessungen', group: 'Material',
    formula: ['ρ = m / (l · b · h)'],
    inputs: [len('l', 'Länge', 1000), len('b', 'Breite', 200), len('h', 'Dicke', 30), { key: 'm', label: 'Gewicht', kind: 'mass', default: 4.2, min: 0, minExclusive: true }],
    compute: ({ l, b, h, m }) => {
      const v = (l * b * h) / 1e9;
      return { outputs: [{ label: 'Dichte', value: m / v, kind: 'custom', unit: 'kg/m³', decimals: 0, primary: true }], steps: [`ρ = ${f(m)} kg / ${f(v, 5)} m³ = ${f(m / v, 0)} kg/m³`] };
    },
  },
  {
    id: 'bedarf', title: 'Materialbedarf mit Verschnittzuschlag', group: 'Material',
    formula: ['Bedarf = Nettomenge · (1 + Zuschlag / 100)', 'Verschnittanteil am Einkauf = Zuschlag / (100 + Zuschlag)'],
    inputs: [
      { key: 'netto', label: 'Nettomenge (m, m² oder m³)', kind: 'number', default: 12, min: 0, minExclusive: true },
      { key: 'z', label: 'Verschnittzuschlag', kind: 'percent', default: 15, min: 0 },
    ],
    compute: ({ netto, z }) => ({
      outputs: [{ label: 'Bruttobedarf', value: netto * (1 + z / 100), kind: 'number', primary: true }, { label: 'davon Verschnitt', value: (netto * z) / 100, kind: 'number' }, { label: 'Verschnittanteil am Einkauf', value: (z / (100 + z)) * 100, kind: 'percent' }],
      steps: [`${f(netto)} · (1 + ${f(z)} / 100) = ${f(netto * (1 + z / 100))}`],
      notes: ['Der Zuschlag bezieht sich auf die Nettomenge; der Anteil am Einkauf ist deshalb kleiner als der Zuschlag.'],
    }),
  },
];
