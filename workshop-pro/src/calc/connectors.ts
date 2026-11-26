/**
 * Klemmen & Crimpen: Was passt zum Leiter? Aderendhülse, Verbindungsklemme oder isolierter Kabelschuh.
 *
 * Quellen (Recherche 11/2026, Herstellerangaben – Packung/Datenblatt hat Vorrang):
 * - Aderendhülsen, Farbreihe nach DIN 46228-4 („deutsche Farbreihe“): 0,5 weiß, 0,75 grau, 1 rot, 1,5 schwarz,
 *   2,5 blau, 4 grau, 6 gelb, 10 rot, 16 blau. Belegt in Datenblättern (Hardy-Schmitz, DEHA, Helukabel, Conrad/Cimco);
 *   6/10/16 mm² nur aus Herstellertabellen. Es gibt andere Farbreihen (z. B. französisch NF C 63-023) – darum immer
 *   den aufgedruckten Querschnitt lesen.
 * - Isolierte Quetsch-Kabelschuhe/-verbinder: rot ca. 0,5–1,5 mm², blau ca. 1,5–2,5 mm², gelb ca. 4–6 mm²
 *   (RS PRO, Cimco). Grenzen unterscheiden sich je Hersteller (gelb teils ab 2,5 mm²).
 * - WAGO 221: 4-mm²-Reihe (221-41x) eindrähtig 0,2–4 mm², feindrähtig 0,14–4 mm²; 6-mm²-Reihe (221-61x)
 *   ein-, mehr- und feindrähtig 0,5–6 mm² (WAGO-Datenblätter 221-412, 221-612).
 * - WAGO 2273: nur eindrähtig 0,5–2,5 mm²; Deckel 2273-202 weiß, -203 orange, -204 rot, -205 gelb, -208 grau.
 */
import { CalcError } from '../core/num';

export type Conductor = 'starr' | 'fein';
export type Job = 'klemme' | 'verbinden' | 'crimp';
export type CrimpKind = 'ring' | 'gabel' | 'flach' | 'stoss' | 'stift';

export const CROSS_SECTIONS = [0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16] as const;
export const CONDUCTOR_TEXT: Record<Conductor, { title: string; text: string }> = {
  starr: { title: 'Starr (eindrähtig)', text: 'Ein einzelner fester Draht – z. B. NYM-Installationsleitung in der Wand.' },
  fein: { title: 'Flexibel (feindrähtig)', text: 'Viele dünne Drähtchen – z. B. Geräteanschlussleitung (H05VV-F), Litze.' },
};
export const CRIMP_KIND: Record<CrimpKind, string> = { ring: 'Ringkabelschuh', gabel: 'Gabelkabelschuh', flach: 'Flachsteckhülse', stoss: 'Stoßverbinder', stift: 'Stiftkabelschuh' };

export interface Swatch { name: string; hex: string }
const C = {
  weiss: { name: 'weiß', hex: '#f4f4f4' }, grau: { name: 'grau', hex: '#8a8f98' }, rot: { name: 'rot', hex: '#d32f2f' }, schwarz: { name: 'schwarz', hex: '#222222' },
  blau: { name: 'blau', hex: '#1e63c6' }, gelb: { name: 'gelb', hex: '#f2c200' }, orange: { name: 'orange', hex: '#f07c00' },
} satisfies Record<string, Swatch>;

/** Aderendhülsen, deutsche Farbreihe (DIN 46228-4). */
export const FERRULE_DIN: { mm2: number; color: Swatch }[] = [
  { mm2: 0.5, color: C.weiss }, { mm2: 0.75, color: C.grau }, { mm2: 1, color: C.rot }, { mm2: 1.5, color: C.schwarz }, { mm2: 2.5, color: C.blau },
  { mm2: 4, color: C.grau }, { mm2: 6, color: C.gelb }, { mm2: 10, color: C.rot }, { mm2: 16, color: C.blau },
];
/** Isolierte Kabelschuhe/Verbinder – übliche Farbbereiche. */
export const CRIMP_COLORS: { color: Swatch; min: number; max: number }[] = [
  { color: C.rot, min: 0.5, max: 1.5 }, { color: C.blau, min: 1.5, max: 2.5 }, { color: C.gelb, min: 4, max: 6 },
];
export const WAGO_2273: { n: number; art: string; color: Swatch }[] = [
  { n: 2, art: '2273-202', color: C.weiss }, { n: 3, art: '2273-203', color: C.orange }, { n: 4, art: '2273-204', color: C.rot }, { n: 5, art: '2273-205', color: C.gelb }, { n: 8, art: '2273-208', color: C.grau },
];
const WAGO_221 = [
  { series: '4 mm²', prefix: '221-41', starr: [0.2, 4], fein: [0.14, 4] },
  { series: '6 mm²', prefix: '221-61', starr: [0.5, 6], fein: [0.5, 6] },
] as const;

export interface Suggestion {
  id: string;
  title: string;
  /** kurze Begründung */
  text: string;
  color?: Swatch;
  /** zweite mögliche Farbe (Grenzwert) */
  alt?: Swatch;
  /** Artikel im Einkaufskatalog + Größe */
  catalog?: { name: string; size?: string };
  tool?: string;
  /** „besser“ / „geht auch“ */
  rank: 'empfohlen' | 'alternativ';
  /** Anzahl Stück (z. B. Klemmen) */
  count?: number;
}
export interface ConnectorInput { mm2: number; conductor: Conductor; job: Job; count?: number; twin?: boolean; crimp?: CrimpKind }
export interface ConnectorResult { suggestions: Suggestion[]; notes: string[]; warnings: string[] }

const f = (n: number) => String(n).replace('.', ',');
const inRange = (q: number, r: readonly [number, number]) => q >= r[0] - 1e-9 && q <= r[1] + 1e-9;
export const ferruleColor = (q: number) => FERRULE_DIN.find((x) => Math.abs(x.mm2 - q) < 1e-9)?.color;
export const crimpColors = (q: number) => CRIMP_COLORS.filter((c) => inRange(q, [c.min, c.max])).map((c) => c.color);

export function adviseConnector(i: ConnectorInput): ConnectorResult {
  const q = i.mm2;
  if (!(q > 0)) throw new CalcError('Bitte den Leiterquerschnitt wählen.');
  const s: Suggestion[] = [], notes: string[] = [], warnings: string[] = [];

  if (i.job === 'klemme') {
    if (i.conductor === 'starr') {
      s.push({ id: 'blank', rank: 'empfohlen', title: 'Keine Aderendhülse nötig', text: `Starren Draht auf die Abisolierlänge der Klemme abisolieren und gerade bis zum Anschlag einstecken bzw. unter die Schraube legen.` });
    } else {
      const col = ferruleColor(q);
      s.push({
        id: 'aeh', rank: 'empfohlen', title: `Aderendhülse ${f(q)} mm²${i.twin ? ' als Zwillingshülse' : ''}`, color: i.twin ? undefined : col,
        text: i.twin
          ? `Zwei feindrähtige Leiter in eine Klemmstelle: eine Zwillings-Aderendhülse für 2 × ${f(q)} mm² nehmen (Farbe je Hersteller verschieden – Querschnitt auf der Packung lesen).`
          : `Feindrähtige Leiter in Schraub- und vielen Federklemmen mit Aderendhülse anschließen – die Drähtchen spleißen sonst auf.${col ? ` Farbe nach deutscher Farbreihe: ${col.name}.` : ''}`,
        catalog: { name: i.twin ? 'Zwillings-Aderendhülsen' : 'Aderendhülsen', size: i.twin ? `2 × ${f(q)} mm²` : `${f(q)} mm²` },
        tool: 'Crimpzange für Aderendhülsen (Trapez- oder Vierkantpressung)',
      });
      notes.push('Hülsenlänge passend zur Abisolierlänge bzw. Klemmtiefe des Geräts wählen; die Isolierung muss bis in den Kragen reichen, kein Draht darf herausstehen.');
      notes.push('Farben gibt es in mehreren Farbreihen (z. B. deutsche und französische Reihe) – maßgeblich ist der aufgedruckte Querschnitt.');
    }
  }

  if (i.job === 'verbinden') {
    const n = Math.max(2, Math.round(i.count ?? 2));
    const f221 = WAGO_221.find((w) => inRange(q, i.conductor === 'starr' ? w.starr : w.fein));
    if (f221) {
      const poles = n <= 2 ? 2 : n <= 3 ? 3 : 5;
      // mehrere 5-Leiter-Klemmen mit je einer kurzen Brücke: k Klemmen fassen 3k + 2 Leiter
      const k = n > 5 ? Math.ceil((n - 2) / 3) : 1;
      s.push({
        id: '221', rank: 'empfohlen', title: `WAGO 221 – ${f221.prefix}${poles} (${poles}-Leiter, ${f221.series})`, color: C.orange,
        text: `Hebelklemme für starre und flexible Leiter, auch gemischt. Hebel hoch, Leiter einstecken, Hebel runter.${n > 5 ? ` Für ${n} Leiter: ${k} Klemmen (5-Leiter), mit einer kurzen Brücke aus demselben Querschnitt verbunden.` : ''}`,
        catalog: { name: 'WAGO Hebelklemme 221', size: `${poles}-fach` }, count: k,
      });
    } else {
      warnings.push(`Für ${f(q)} mm² passt keine WAGO 221 (bis 6 mm²). Größere Querschnitte mit Klemmen für diesen Querschnitt (z. B. Reihen- oder Verbindungsklemmen laut Datenblatt) verbinden.`);
    }
    if (i.conductor === 'starr' && inRange(q, [0.5, 2.5])) {
      const w = WAGO_2273.find((x) => x.n >= n);
      if (w) s.push({ id: '2273', rank: 'alternativ', title: `WAGO 2273 – ${w.art} (${w.n}-Leiter)`, color: w.color, text: `Steckklemme nur für starre Leiter 0,5–2,5 mm²: abisolieren und einschieben. Deckelfarbe ${w.color.name}.${w.n > n ? ` (${n}-Leiter gibt es nicht – die nächstgrößere nehmen.)` : ''}`, catalog: { name: 'WAGO Steckklemme 2273', size: `${w.n}-fach` } });
    } else if (i.conductor === 'fein') {
      notes.push('WAGO 2273 ist nur für starre Leiter – für flexible Leiter die 221 nehmen.');
    }
    notes.push('Abisolierlänge laut Klemme (Abisolierlehre auf der Seite). Leiter bis zum Anschlag stecken, Zugprobe machen.');
  }

  if (i.job === 'crimp') {
    const kind = i.crimp ?? 'ring';
    const cols = crimpColors(q);
    if (cols.length) {
      s.push({
        id: 'crimp', rank: 'empfohlen', title: `${CRIMP_KIND[kind]} isoliert – ${cols.map((c) => c.name).join(' oder ')}`, color: cols[0], alt: cols[1],
        text: cols.length > 1
          ? `${f(q)} mm² liegt an der Grenze: rot und blau werden beide dafür angeboten – den Bereich auf der Packung prüfen.`
          : `Für ${f(q)} mm² üblich: ${cols[0].name} (ca. ${f(CRIMP_COLORS.find((c) => c.color === cols[0])!.min)}–${f(CRIMP_COLORS.find((c) => c.color === cols[0])!.max)} mm²).`,
        catalog: { name: `${CRIMP_KIND[kind]} isoliert`, size: cols[0].name },
        tool: 'Crimpzange für isolierte Kabelschuhe (Profile rot/blau/gelb)',
      });
      if (kind === 'ring' || kind === 'gabel') notes.push('Lochgröße (z. B. M4, M5) passend zum Schraubbolzen wählen.');
      if (kind === 'flach') notes.push('Breite passend zur Flachsteckzunge am Gerät (häufig 6,3 mm oder 4,8 mm) – nachmessen.');
    } else if (q > 6) {
      s.push({ id: 'rohr', rank: 'empfohlen', title: `Rohrkabelschuh für ${f(q)} mm² (unisoliert)`, text: 'Größere Querschnitte mit unisoliertem Rohr- bzw. Presskabelschuh in der Größe des Querschnitts und Presszange mit passendem Einsatz; Isolierung mit Schrumpfschlauch.', tool: 'Presszange mit Einsatz für den Querschnitt' });
    } else {
      warnings.push(`Für ${f(q)} mm² gibt es keine der üblichen Farben – Kabelschuh laut Packung für genau diesen Bereich suchen.`);
    }
    if (q > 2.5 && q < 4) notes.push('Zwischen blau und gelb: einige Hersteller bieten gelb ab 2,5 mm² an – Packung prüfen.');
    if (i.conductor === 'starr') notes.push('Quetsch-Kabelschuhe sind vor allem für flexible Leiter gedacht; ob starre Leiter zulässig sind, steht beim Hersteller.');
    notes.push('Nach dem Crimpen Zugprobe: der Leiter darf sich nicht herausziehen lassen.');
  }

  return { suggestions: s, notes, warnings };
}
