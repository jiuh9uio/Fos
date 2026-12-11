/**
 * Möbelbau-Detailrechner: Schubkasten, Lochreihe (Raster), Topfscharniere.
 * Alle beschlagabhängigen Maße sind Eingabewerte; die Vorgaben sind verbreitete Ausgangswerte
 * und müssen mit dem Datenblatt des Beschlags abgeglichen werden.
 */
import { CalcError, requireNonNegative, requirePositive } from '../core/num';
import { cleanPositions, splitSizes } from './positions';

export interface DrawerInput {
  /** lichte Korpusbreite */
  openingWidth: number;
  /** Einbauluft je Seite laut Führungshersteller */
  slideClearance: number;
  /** Schubkastenlänge = Nennlänge der Führung */
  depth: number;
  height: number;
  /** Stärke Seiten / Vorder- und Hinterstück */
  sideThickness: number;
  bottomThickness: number;
  grooveDepth: number;
  /** Abstand Bodennut zur Unterkante */
  bottomInset: number;
  /** Anzahl Schubkästen übereinander und Höhe der Frontöffnung für die Blendenteilung */
  count: number;
  frontHeightTotal: number;
  frontGap: number;
  /** einzelne Blendenhöhen von unten; leer/0 = teilt sich den Rest */
  frontHeights?: (number | null)[];
}

export interface DrawerPart { name: string; qty: number; length: number; width: number; thickness: number; note: string }
export interface DrawerResult { outerWidth: number; innerWidth: number; innerDepth: number; innerHeight: number; frontHeight: number; frontHeights: number[]; parts: DrawerPart[]; steps: string[]; warnings: string[] }

/** gleiche Maße zusammenfassen (Stückliste) */
export function groupSizes(list: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const v of list) { const g = out.find(([x]) => Math.abs(x - v) < 0.05); if (g) g[1]++; else out.push([v, 1]); }
  return out;
}

export function drawer(i: DrawerInput): DrawerResult {
  const ow = requirePositive(i.openingWidth, 'Lichte Korpusbreite');
  const cl = requireNonNegative(i.slideClearance, 'Einbauluft');
  const depth = requirePositive(i.depth, 'Schubkastenlänge');
  const h = requirePositive(i.height, 'Zargenhöhe');
  const t = requirePositive(i.sideThickness, 'Zargenstärke');
  const tb = requirePositive(i.bottomThickness, 'Bodenstärke');
  const gd = requireNonNegative(i.grooveDepth, 'Nuttiefe');
  const inset = requireNonNegative(i.bottomInset, 'Bodenabstand');
  if (!Number.isInteger(i.count) || i.count < 1 || i.count > 20) throw new CalcError('Anzahl Schubkästen muss eine ganze Zahl von 1 bis 20 sein.');
  const total = requirePositive(i.frontHeightTotal, 'Fronthöhe gesamt');
  const fg = requireNonNegative(i.frontGap, 'Frontfuge');
  if (gd >= t) throw new CalcError('Die Nuttiefe muss kleiner als die Zargenstärke sein.');
  const outerWidth = ow - 2 * cl;
  const innerWidth = outerWidth - 2 * t;
  const innerDepth = depth - 2 * t;
  const innerHeight = h - inset - tb;
  if (innerWidth <= 0 || innerDepth <= 0) throw new CalcError('Der Schubkasten wird mit diesen Maßen nicht positiv.');
  if (innerHeight <= 0) throw new CalcError('Zargenhöhe reicht für Boden und Bodenabstand nicht aus.');
  if ((i.count - 1) * fg >= total) throw new CalcError('Die Frontfugen sind größer als die Fronthöhe.');
  const frontHeights = splitSizes(total, i.count, fg, i.frontHeights ?? [], 'Blendenhöhen');
  const frontHeight = Math.min(...frontHeights);
  const graded = frontHeights.some((x) => Math.abs(x - frontHeights[0]) > 0.05);
  const n = i.count;
  const parts: DrawerPart[] = [
    { name: 'Seite (Zarge)', qty: 2 * n, length: depth, width: h, thickness: t, note: 'durchlaufend' },
    { name: 'Vorder- / Hinterstück', qty: 2 * n, length: innerWidth, width: h, thickness: t, note: 'zwischen den Seiten' },
    { name: 'Boden', qty: n, length: innerWidth + 2 * gd - 1, width: innerDepth + 2 * gd - 1, thickness: tb, note: gd > 0 ? 'eingenutet, 1 mm Luft' : 'stumpf eingesetzt, 1 mm Luft' },
    ...groupSizes(frontHeights).map(([hgt, q]) => ({ name: 'Frontblende', qty: q, length: 0, width: hgt, thickness: 0, note: 'Breite nach Korpus / Fugenbild; Höhe aus Teilung' })),
  ];
  const fm = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
  const warnings: string[] = [];
  if (h > frontHeight) warnings.push(graded ? 'Die Zarge ist höher als die niedrigste Frontblende – für diese Lade eine niedrigere Zarge wählen.' : 'Die Zarge ist höher als die Frontblende – Zargenhöhe prüfen.');
  return {
    outerWidth, innerWidth, innerDepth, innerHeight, frontHeight, frontHeights, parts,
    steps: [
      `Schubkasten-Außenbreite = lichte Breite − 2 · Einbauluft = ${fm(ow)} − 2 · ${fm(cl)} = ${fm(outerWidth)} mm`,
      `Vorder-/Hinterstück = Außenbreite − 2 · Zargenstärke = ${fm(outerWidth)} − 2 · ${fm(t)} = ${fm(innerWidth)} mm`,
      `Boden = (Innenmaß + 2 · Nuttiefe − 1) = ${fm(innerWidth + 2 * gd - 1)} × ${fm(innerDepth + 2 * gd - 1)} mm`,
      graded ? `Blendenhöhen von unten: ${frontHeights.map(fm).join(' / ')} mm (vorgegebene Maße bleiben, der Rest wird gleich geteilt)` : `Blendenhöhe = (Fronthöhe − (n − 1) · Fuge) / n = (${fm(total)} − ${n - 1} · ${fm(fg)}) / ${n} = ${fm(frontHeight)} mm`,
    ],
    warnings,
  };
}

/** Lochreihe im Raster (System 32: Raster 32 mm, Ø 5 mm, 37 mm ab Vorderkante – als Vorgaben, frei änderbar). */
export interface HoleRowInput { height: number; start: number; pitch: number; minEnd: number; depth: number; frontDistance: number; rearDistance: number }
export interface HoleRowResult { count: number; positions: number[]; last: number; rest: number; rearFromFront: number; rowSpacing: number; warnings: string[] }

export function holeRow(i: HoleRowInput): HoleRowResult {
  const H = requirePositive(i.height, 'Seitenhöhe');
  const s = requireNonNegative(i.start, 'Erstes Loch');
  const p = requirePositive(i.pitch, 'Raster');
  const e = requireNonNegative(i.minEnd, 'Mindestabstand oben');
  const D = requirePositive(i.depth, 'Seitentiefe');
  const fd = requirePositive(i.frontDistance, 'Abstand vorn');
  const rd = requirePositive(i.rearDistance, 'Abstand hinten');
  if (s + e > H) throw new CalcError('Erstes Loch und Mindestabstand passen nicht in die Seitenhöhe.');
  if (fd + rd >= D) throw new CalcError('Die Abstände der Lochreihen sind größer als die Seitentiefe.');
  const count = Math.floor((H - e - s) / p + 1e-9) + 1;
  if (count > 2000) throw new CalcError('Zu viele Bohrungen.');
  const positions = Array.from({ length: count }, (_, k) => s + k * p);
  const last = positions[count - 1];
  const rowSpacing = D - fd - rd;
  const warnings: string[] = [];
  if (Math.abs(rowSpacing / p - Math.round(rowSpacing / p)) > 1e-6) warnings.push(`Der Abstand zwischen vorderer und hinterer Lochreihe (${String(Math.round(rowSpacing * 100) / 100).replace('.', ',')} mm) ist kein Vielfaches des Rasters – für Beschläge, die beide Reihen nutzen (z. B. Führungen), Abstand hinten anpassen.`);
  return { count, positions, last, rest: H - last, rearFromFront: D - rd, rowSpacing, warnings };
}

/** Topfscharniere: Anzahl (Orientierungswert) und Bohrpositionen. */
export interface HingeInput { doorHeight: number; edgeDistance: number; count: number; cupDiameter: number; cupEdgeDistance: number; /** frei gesetzte Bohrlagen ab Türunterkante; leer = gleichmäßig */ positions?: number[] }
export interface HingeResult { count: number; suggested: number; positions: number[]; spacing: number; cupCenter: number; warnings: string[]; manual: boolean }

/** Orientierung nach verbreiteten Herstellertabellen (Türbreite bis ca. 600 mm) – nicht verifiziert, Türgewicht ist maßgeblich. */
export function suggestedHinges(doorHeight: number): number {
  if (doorHeight <= 900) return 2;
  if (doorHeight <= 1600) return 3;
  if (doorHeight <= 2000) return 4;
  return 5;
}

export function hinges(i: HingeInput): HingeResult {
  const H = requirePositive(i.doorHeight, 'Türhöhe');
  const e = requirePositive(i.edgeDistance, 'Abstand zur Türkante');
  const cup = requirePositive(i.cupDiameter, 'Topfdurchmesser');
  const ce = requireNonNegative(i.cupEdgeDistance, 'Topfabstand');
  const suggested = suggestedHinges(H);
  const own = i.positions?.length ? cleanPositions(i.positions, cup / 2, H - cup / 2, cup) : [];
  const given = i.positions?.length ?? 0;
  if (own.length >= 2) {
    const sp = Math.min(...own.slice(1).map((p, k) => p - own[k]));
    const w: string[] = [];
    if (given > own.length) w.push(`${given - own.length} von ${given} eingetragenen Scharnier-Lagen wurden weggelassen (außerhalb der Tür oder zu dicht an einer anderen).`);
    if (own.length < suggested) w.push(`Für diese Türhöhe werden üblicherweise mindestens ${suggested} Scharniere empfohlen (Orientierungswert).`);
    if (sp < cup * 2) w.push('Zwei Scharniere liegen sehr dicht beieinander.');
    if (own[0] > H / 4 || own[own.length - 1] < H * 0.75) w.push('Das unterste oder oberste Scharnier sitzt weit von der Türkante entfernt – die Tür kann sich dort verziehen.');
    return { count: own.length, suggested, positions: own, spacing: sp, cupCenter: ce + cup / 2, warnings: w, manual: true };
  }
  const count = i.count === 0 ? suggested : i.count;
  if (!Number.isInteger(count) || count < 2 || count > 10) throw new CalcError('Anzahl Scharniere muss eine ganze Zahl von 2 bis 10 sein (0 = Vorschlag).');
  if (2 * e >= H) throw new CalcError('Der Kantenabstand ist größer als die halbe Türhöhe.');
  const spacing = (H - 2 * e) / (count - 1);
  const positions = Array.from({ length: count }, (_, k) => e + k * spacing);
  const warnings: string[] = [];
  if (given > 0) warnings.push(`Von den ${given} eingetragenen Scharnier-Lagen ${own.length === 1 ? 'ist nur eine' : 'ist keine'} brauchbar – die Scharniere wurden stattdessen gleichmäßig verteilt.`);
  if (count < suggested) warnings.push(`Für diese Türhöhe werden üblicherweise mindestens ${suggested} Scharniere empfohlen (Orientierungswert).`);
  if (spacing < cup * 2) warnings.push('Die Scharniere liegen sehr dicht beieinander.');
  return { count, suggested, positions, spacing, cupCenter: ce + cup / 2, warnings, manual: false };
}

/**
 * Übergabe ans Werkstückprogramm: Seite liegend (Länge = Seitenhöhe, Breite = Seitentiefe), zwei Lochreihen.
 * Plattenstärke, Bohrdurchmesser und Bohrtiefe kennt dieser Rechner nicht – sie bleiben leer (null) und
 * müssen im Programm eingetragen werden, statt hier still angenommen zu werden.
 */
export function holeRowProgram(i: HoleRowInput, r: HoleRowResult): { name: string; length: number; width: number; thickness: null; ops: { type: 'lochreihe'; axis: 'x'; x: number; y: number; spacing: number; count: number; d: null; depth: null }[] } {
  const row = (y: number) => ({ type: 'lochreihe' as const, axis: 'x' as const, x: i.start, y, spacing: i.pitch, count: r.count, d: null, depth: null });
  return { name: 'Korpusseite mit Lochreihen', length: i.height, width: i.depth, thickness: null, ops: [row(i.frontDistance), row(r.rearFromFront)] };
}
