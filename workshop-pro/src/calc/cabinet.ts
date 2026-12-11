/**
 * Korpusrechner (Möbelbau) – reine Berechnung der Bauteilmaße eines Korpus mit aufschlagenden Türen.
 *
 * Bezugsmaße: B = Korpusbreite außen, H = Gesamthöhe inkl. Sockel, T = Korpustiefe ohne Türen, alle in mm.
 * Konstruktionsarten:
 *   'seiten'  Seiten laufen durch (volle Höhe), Böden liegen zwischen den Seiten
 *   'boeden'  Ober- und Unterboden laufen durch (volle Breite), Seiten stehen dazwischen
 * Rückwand:
 *   'nut'       eingenutet: sitzt mit Nuttiefe n in allen vier Korpusteilen, um den Rücksprung r nach vorn versetzt
 *   'aufgesetzt' von hinten aufgeschraubt/genagelt; Korpusteile werden um die Rückwandstärke schmaler
 * Kanten: Fertigmaß − Kantenstärke je bekanteter Kante = Zuschnittmaß.
 * Alle konstruktiven Zugaben (Fugen, Luft, Nuttiefe …) sind Eingabewerte – herstellerabhängige Maße
 * werden nicht fest verdrahtet.
 */
import { CalcError, requireNonNegative, requirePositive } from '../core/num';
import type { Grain } from './cutting/panel';
import { cleanPositions, splitSizes } from './positions';
import { groupSizes } from './furniture';

export type CabinetConstruction = 'seiten' | 'boeden';
export type BackType = 'nut' | 'aufgesetzt' | 'ohne';

export interface CabinetInput {
  width: number;
  height: number;
  depth: number;
  thickness: number;
  backThickness: number;
  shelves: number;
  doors: number;
  construction: CabinetConstruction;
  backType: BackType;
  /** Nuttiefe der Rückwandnut */
  grooveDepth: number;
  /** Abstand Rückwand-Hinterkante zur Korpus-Hinterkante (bei Nut) */
  backInset: number;
  /** Gesamtluft der Rückwand in der Nut (Breite und Höhe) bzw. Rücksprung je Kante bei aufgesetzter Rückwand */
  backClearance: number;
  /** Sockelhöhe; 0 = kein Sockel (nur bei durchlaufenden Seiten) */
  plinthHeight: number;
  /** Türfuge außen (rundum) */
  doorGapOuter: number;
  /** Fuge zwischen zwei Türen */
  doorGapBetween: number;
  /** seitliche Luft der Fachböden je Seite */
  shelfClearance: number;
  /** Rücksprung der Fachböden an der Vorderkante */
  shelfSetback: number;
  /** Kantenstärke; 0 = ohne Kanten */
  edgeThickness: number;
  /** frei gesetzte Fachböden: Oberkante ab Unterkante Korpus inkl. Sockel (wie shelfHeights); leer = gleichmäßig */
  shelfPositions?: number[];
  /** einzelne Türbreiten von links; leer/0 = teilt sich den Rest */
  doorWidths?: (number | null)[];
}

export interface CabinetPart {
  key: 'seite' | 'oberboden' | 'unterboden' | 'fachboden' | 'rueckwand' | 'tuer' | 'sockel';
  name: string;
  qty: number;
  /** Fertigmaß */
  length: number;
  width: number;
  /** Zuschnittmaß (Fertigmaß abzüglich Kanten) */
  cutLength: number;
  cutWidth: number;
  thickness: number;
  grain: Grain;
  /** Anzahl bekanteter Kanten in Längs- bzw. Querrichtung (je Teil) */
  edgesLong: number;
  edgesShort: number;
  note: string;
}

export interface CabinetResult {
  parts: CabinetPart[];
  innerWidth: number;
  innerHeight: number;
  /** nutzbare Innentiefe vor der Rückwand */
  innerDepth: number;
  /** lichte Fachhöhe bei gleichmäßiger Teilung */
  compartmentHeight: number;
  /** Oberkanten-Höhen der Fachböden ab Korpusunterkante */
  shelfHeights: number[];
  /** lichte Höhe jedes Fachs von unten */
  compartments: number[];
  doorWidths: number[];
  manualShelves: boolean;
  /** Fläche Zuschnitt Korpusmaterial / Rückwandmaterial in mm² */
  areaBoard: number;
  areaBack: number;
  /** Kantenbedarf in mm (netto, ohne Zugabe) */
  edgeLength: number;
  steps: string[];
  warnings: string[];
}

function int(v: number, name: string, min: number, max: number): number {
  if (!Number.isInteger(v) || v < min || v > max) throw new CalcError(`${name} muss eine ganze Zahl von ${min} bis ${max} sein.`);
  return v;
}

export function cabinet(i: CabinetInput): CabinetResult {
  const W = requirePositive(i.width, 'Breite');
  const H = requirePositive(i.height, 'Höhe');
  const D = requirePositive(i.depth, 'Tiefe');
  const t = requirePositive(i.thickness, 'Materialstärke');
  let n = int(i.shelves, 'Anzahl Fachböden', 0, 30);
  const doors = int(i.doors, 'Anzahl Türen', 0, 4);
  const k = requireNonNegative(i.edgeThickness, 'Kantenstärke');
  const hs = requireNonNegative(i.plinthHeight, 'Sockelhöhe');
  const tb = i.backType === 'ohne' ? 0 : requirePositive(i.backThickness, 'Rückwandstärke');
  const groove = i.backType === 'nut' ? requirePositive(i.grooveDepth, 'Nuttiefe') : 0;
  const inset = i.backType === 'nut' ? requireNonNegative(i.backInset, 'Rücksprung Rückwand') : 0;
  const bc = requireNonNegative(i.backClearance, 'Luft Rückwand');
  const sc = requireNonNegative(i.shelfClearance, 'Luft Fachboden');
  const ss = requireNonNegative(i.shelfSetback, 'Rücksprung Fachboden');
  const go = requireNonNegative(i.doorGapOuter, 'Türfuge außen');
  const gb = requireNonNegative(i.doorGapBetween, 'Fuge zwischen Türen');

  if (hs > 0 && i.construction === 'boeden') throw new CalcError('Ein Sockel zwischen den Seiten ist nur bei durchlaufenden Seiten möglich. Bei durchlaufenden Böden Sockelhöhe 0 wählen (separater Sockelrahmen).');
  if (groove >= t) throw new CalcError('Die Nuttiefe muss kleiner als die Materialstärke sein.');

  const innerWidth = W - 2 * t;
  const bodyHeight = H - hs;
  const innerHeight = bodyHeight - 2 * t;
  if (innerWidth <= 0) throw new CalcError('Die Breite ist kleiner als zwei Materialstärken.');
  if (innerHeight <= 0) throw new CalcError('Die Höhe reicht für Ober- und Unterboden (und Sockel) nicht aus.');

  // Tiefe der Korpusteile: bei aufgesetzter Rückwand um deren Stärke reduziert
  const partDepth = i.backType === 'aufgesetzt' ? D - tb : D;
  const innerDepth = i.backType === 'nut' ? D - inset - tb : partDepth;
  if (partDepth <= 0 || innerDepth <= 0) throw new CalcError('Die Tiefe reicht für die Rückwand nicht aus.');
  const shelfDepth = innerDepth - ss;
  const shelfLength = innerWidth - 2 * sc;
  if (n > 0 && (shelfDepth <= 0 || shelfLength <= 0)) throw new CalcError('Fachbodenmaße werden mit diesen Abständen nicht positiv.');
  const own = i.shelfPositions?.length ? cleanPositions(i.shelfPositions, hs + 2 * t + 1, hs + t + innerHeight - 1, t + 1) : [];
  const manualShelves = own.length > 0;
  if (manualShelves) n = own.length;
  const evenHeight = (innerHeight - n * t) / (n + 1);
  if (!manualShelves && evenHeight <= 0) throw new CalcError('Zu viele Fachböden für diese Höhe.');
  const shelfHeights = manualShelves ? own : Array.from({ length: n }, (_, j) => hs + t + (j + 1) * evenHeight + (j + 1) * t);
  const tops = [hs + t, ...shelfHeights];
  const compartments = tops.map((bot, j) => (j < shelfHeights.length ? shelfHeights[j] - t : hs + t + innerHeight) - bot);
  const compartmentHeight = manualShelves ? Math.min(...compartments) : evenHeight;

  const parts: CabinetPart[] = [];
  const add = (p: Omit<CabinetPart, 'cutLength' | 'cutWidth' | 'thickness'> & { thickness?: number }) => {
    const cutLength = p.length - p.edgesShort * k;
    const cutWidth = p.width - p.edgesLong * k;
    if (p.length <= 0 || p.width <= 0 || cutLength <= 0 || cutWidth <= 0) throw new CalcError(`${p.name}: Maße werden mit diesen Eingaben nicht positiv.`);
    parts.push({ ...p, thickness: p.thickness ?? t, cutLength, cutWidth });
  };

  const sideLen = i.construction === 'seiten' ? H : H - 2 * t;
  const boardLen = i.construction === 'seiten' ? innerWidth : W;
  add({ key: 'seite', name: 'Seite', qty: 2, length: sideLen, width: partDepth, grain: 'laengs', edgesLong: 1, edgesShort: 0, note: 'Vorderkante bekantet' });
  add({ key: 'oberboden', name: 'Oberboden', qty: 1, length: boardLen, width: partDepth, grain: 'laengs', edgesLong: 1, edgesShort: 0, note: 'Vorderkante bekantet' });
  add({ key: 'unterboden', name: 'Unterboden', qty: 1, length: boardLen, width: partDepth, grain: 'laengs', edgesLong: 1, edgesShort: 0, note: 'Vorderkante bekantet' });
  if (n > 0) add({ key: 'fachboden', name: 'Fachboden', qty: n, length: shelfLength, width: shelfDepth, grain: 'laengs', edgesLong: 1, edgesShort: 0, note: 'Vorderkante bekantet' });
  if (hs > 0) add({ key: 'sockel', name: 'Sockelblende', qty: 1, length: innerWidth, width: hs, grain: 'laengs', edgesLong: 0, edgesShort: 0, note: 'zwischen den Seiten' });

  if (i.backType === 'nut') {
    add({ key: 'rueckwand', name: 'Rückwand', qty: 1, length: innerHeight + 2 * groove - bc, width: innerWidth + 2 * groove - bc, thickness: tb, grain: 'egal', edgesLong: 0, edgesShort: 0, note: `eingenutet, Nuttiefe ${groove} mm` });
  } else if (i.backType === 'aufgesetzt') {
    add({ key: 'rueckwand', name: 'Rückwand', qty: 1, length: bodyHeight - 2 * bc, width: W - 2 * bc, thickness: tb, grain: 'egal', edgesLong: 0, edgesShort: 0, note: 'von hinten aufgesetzt' });
  }

  const doorH = bodyHeight - 2 * go;
  const doorWidths = doors > 0 ? splitSizes(W - 2 * go, doors, gb, i.doorWidths ?? [], 'Türbreiten') : [];
  const doorW = doors > 0 ? Math.max(...doorWidths) : 0;
  const unevenDoors = doorWidths.some((x) => Math.abs(x - doorWidths[0]) > 0.05);
  for (const [w, q] of groupSizes(doorWidths)) add({ key: 'tuer', name: 'Tür', qty: q, length: doorH, width: w, grain: 'laengs', edgesLong: 2, edgesShort: 2, note: 'aufschlagend, rundum bekantet' });
  const board = parts.filter((p) => p.key !== 'rueckwand');
  const back = parts.filter((p) => p.key === 'rueckwand');
  const area = (list: CabinetPart[]) => list.reduce((a, p) => a + p.cutLength * p.cutWidth * p.qty, 0);
  const edgeLength = k > 0 ? parts.reduce((a, p) => a + p.qty * (p.edgesLong * p.length + p.edgesShort * p.width), 0) : 0;

  const warnings: string[] = [];
  const givenShelves = (i.shelfPositions ?? []).length;
  if (givenShelves > own.length) warnings.push(own.length === 0
    ? `Keine der ${givenShelves} eingetragenen Fachboden-Lagen liegt im Korpus – die Böden wurden stattdessen gleichmäßig verteilt.`
    : `${givenShelves - own.length} von ${givenShelves} eingetragenen Fachboden-Lagen wurden weggelassen (außerhalb des Korpus oder zu dicht an einer anderen).`);
  if (n > 0 && shelfLength > 900) warnings.push('Fachböden über ca. 900 mm Spannweite biegen sich unter Last sichtbar durch – Mittelseite oder stärkeres Material erwägen (Erfahrungswert, kein Nachweis).');
  if (doors > 0 && doorW > 600) warnings.push('Türbreite über 600 mm: Zulässige Türbreite und -gewicht laut Scharnierhersteller prüfen.');
  if (doors > 0 && doorH / Math.min(...doorWidths) > 5) warnings.push('Sehr schlanke Türen neigen zum Verziehen.');
  if (manualShelves && compartments.some((c) => c < 50)) warnings.push('Ein Fach ist niedriger als 50 mm – Fachböden weiter auseinander setzen.');
  if (i.backType === 'nut' && inset < 5) warnings.push('Rücksprung der Rückwandnut unter 5 mm: Der Steg hinter der Nut kann ausbrechen.');

  const f = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
  const steps = [
    `Innenbreite = B − 2 · s = ${f(W)} − 2 · ${f(t)} = ${f(innerWidth)} mm`,
    `Korpushöhe = H − Sockel = ${f(H)} − ${f(hs)} = ${f(bodyHeight)} mm; Innenhöhe = ${f(bodyHeight)} − 2 · ${f(t)} = ${f(innerHeight)} mm`,
    i.backType === 'aufgesetzt' ? `Tiefe Korpusteile = T − Rückwand = ${f(D)} − ${f(tb)} = ${f(partDepth)} mm` : `Tiefe Korpusteile = T = ${f(partDepth)} mm`,
    i.backType === 'nut' ? `Innentiefe = T − Rücksprung − Rückwand = ${f(D)} − ${f(inset)} − ${f(tb)} = ${f(innerDepth)} mm` : `Innentiefe = ${f(innerDepth)} mm`,
    ...(n > 0 ? [`Fachboden = (Innenbreite − 2 · Luft) × (Innentiefe − Rücksprung) = ${f(shelfLength)} × ${f(shelfDepth)} mm`, manualShelves ? `Fachböden einzeln gesetzt (Oberkante ab Unterkante): ${shelfHeights.map(f).join(' / ')} mm → lichte Fächer von unten ${compartments.map(f).join(' / ')} mm` : `Lichte Fachhöhe = (Innenhöhe − n · s) / (n + 1) = (${f(innerHeight)} − ${n} · ${f(t)}) / ${n + 1} = ${f(compartmentHeight)} mm`] : []),
    ...(i.backType === 'nut' ? [`Rückwand = (Innenmaß + 2 · Nuttiefe − Luft) = ${f(innerWidth + 2 * groove - bc)} × ${f(innerHeight + 2 * groove - bc)} mm`] : []),
    ...(doors > 0 ? [unevenDoors ? `Türbreiten von links: ${doorWidths.map(f).join(' / ')} mm (vorgegebene Maße bleiben, der Rest wird gleich geteilt)` : `Türbreite = (B − 2 · Fuge außen − (Anzahl − 1) · Fuge Mitte) / Anzahl = (${f(W)} − ${f(2 * go)} − ${f((doors - 1) * gb)}) / ${doors} = ${f(doorW)} mm`, `Türhöhe = Korpushöhe − 2 · Fuge außen = ${f(doorH)} mm`] : []),
    ...(k > 0 ? [`Zuschnittmaß = Fertigmaß − Kantenstärke (${f(k)} mm) je bekanteter Kante`] : []),
  ];

  return { parts, innerWidth, innerHeight, innerDepth, compartmentHeight, shelfHeights, compartments, doorWidths, manualShelves, areaBoard: area(board), areaBack: area(back), edgeLength, steps, warnings };
}
