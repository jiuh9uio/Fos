/**
 * Terrassenplanung: Dielen, Unterkonstruktion, Schrauben.
 * Länge = Maß in Dielenrichtung, Breite = Maß quer zu den Dielen (dort liegen die Dielen nebeneinander).
 * Die Unterkonstruktion (UK) verläuft quer zu den Dielen.
 * Achsabstände, Überstände und Auflagerabstände sind Eingabewerte – maßgeblich sind die Angaben des
 * Dielen- bzw. Systemherstellers.
 */
import { CalcError, requireNonNegative, requirePositive } from '../core/num';
import { cleanPositions, maxGap } from './positions';

export interface DeckInput {
  length: number;
  width: number;
  boardWidth: number;
  boardLength: number;
  gap: number;
  /** maximaler Achsabstand der Unterkonstruktion */
  joistSpacing: number;
  /** Dielenüberstand über den äußersten UK-Balken */
  overhang: number;
  /** maximaler Abstand der Auflager (Stelzlager / Platten) unter einem UK-Balken */
  supportSpacing: number;
  screwsPerCrossing: number;
  /** Gefälle in % in Dielenrichtung */
  slopePercent: number;
  wastePercent: number;
  /** frei gesetzte Balkenlagen (Achse ab Terrassenanfang, mm); leer = gleichmäßig verteilt */
  joistPositions?: number[];
}

export interface DeckResult {
  rows: number;
  coveredWidth: number;
  /** Überstand der Belagsbreite über das Sollmaß (letzte Diele ggf. schmaler schneiden) */
  widthExcess: number;
  lastBoardWidth: number;
  piecesPerRow: number;
  boardsNoReuse: number;
  boardsMin: number;
  boardsNeed: number;
  runningMeters: number;
  joists: number;
  joistSpacingActual: number;
  /** Achslagen der UK-Balken ab Terrassenanfang */
  joistAt: number[];
  manual: boolean;
  /** zusätzliche Doppel-UK an Stoßfugen */
  jointJoists: number;
  joistMeters: number;
  supportsPerJoist: number;
  supports: number;
  screws: number;
  slopeHeight: number;
  area: number;
  steps: string[];
  warnings: string[];
}

export function deck(i: DeckInput): DeckResult {
  const L = requirePositive(i.length, 'Länge');
  const B = requirePositive(i.width, 'Breite');
  const bw = requirePositive(i.boardWidth, 'Dielenbreite');
  const bl = requirePositive(i.boardLength, 'Dielenlänge');
  const g = requireNonNegative(i.gap, 'Fuge');
  const e = requirePositive(i.joistSpacing, 'Achsabstand');
  const ov = requireNonNegative(i.overhang, 'Überstand');
  const sup = requirePositive(i.supportSpacing, 'Auflagerabstand');
  const spc = requirePositive(i.screwsPerCrossing, 'Schrauben je Kreuzung');
  requireNonNegative(i.slopePercent, 'Gefälle');
  requireNonNegative(i.wastePercent, 'Verschnittzuschlag');
  if (!Number.isInteger(spc)) throw new CalcError('Schrauben je Kreuzung muss eine ganze Zahl sein.');
  if (2 * ov >= L) throw new CalcError('Der Überstand ist größer als die halbe Terrassenlänge.');

  // n Dielen belegen n·b + (n − 1)·f
  const rows = Math.ceil((B + g) / (bw + g) - 1e-9);
  const coveredWidth = rows * bw + (rows - 1) * g;
  const widthExcess = coveredWidth - B;
  const lastBoardWidth = bw - widthExcess;
  const piecesPerRow = Math.ceil(L / bl - 1e-9);
  const boardsNoReuse = rows * piecesPerRow;
  const boardsMin = Math.ceil((rows * L) / bl - 1e-9);
  // Reststückverwertung: je Reihe ganze Dielen plus ein Passstück; Passstücke werden aus möglichst wenigen Dielen geschnitten
  const fullPerRow = Math.floor(L / bl + 1e-9), piece = L - fullPerRow * bl;
  const piecesPerBoard = piece > 1e-6 ? Math.max(1, Math.floor(bl / piece + 1e-9)) : 0;
  const pieceBoards = piece > 1e-6 ? Math.ceil(rows / piecesPerBoard - 1e-9) : 0;
  // Zuschlag (Bruch, Fehlschnitt, Sortierung) auf die ganzen Dielen; Passstücke sind einzeln gerechnet
  const boardsNeed = Math.ceil(rows * fullPerRow * (1 + i.wastePercent / 100) - 1e-9) + pieceBoards;

  const span = L - 2 * ov;
  const own = i.joistPositions?.length ? cleanPositions(i.joistPositions, 0, L, 1) : [];
  const manual = own.length >= 2;
  const autoFields = Math.max(1, Math.ceil(span / e - 1e-9));
  const joistAt = manual ? own : Array.from({ length: autoFields + 1 }, (_, k) => ov + (k * span) / autoFields);
  const joists = joistAt.length;
  const fields = joists - 1;
  const actual = manual ? maxGap(own) : span / fields;
  // Stoßfugen versetzt: Reihen abwechselnd „ganze Diele zuerst“ und „Passstück zuerst“ – jede Stoßlinie braucht einen Doppelbalken
  const jointSet = new Set<number>();
  for (let k = 1; k < piecesPerRow; k++) { jointSet.add(Math.round(Math.min(k * bl, L))); if (piece > 1e-6) jointSet.add(Math.round(piece + (k - 1) * bl)); }
  const jointJoists = [...jointSet].filter((x) => x > 0 && x < L).length;
  const supportsPerJoist = Math.ceil(B / sup - 1e-9) + 1;
  const totalJoists = joists + jointJoists;
  const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
  const warnings: string[] = [];
  if (manual && actual > e + 1e-6) warnings.push(`Größter Balkenabstand ${fm(actual)} mm ist größer als der zulässige Achsabstand ${fm(e)} mm – Balken ergänzen oder verschieben.`);
  if (manual && (own[0] > ov + 50 || own[own.length - 1] < L - ov - 50)) warnings.push('Der Dielenüberstand am Rand ist größer als eingestellt – Randbalken prüfen (Herstellerangabe zum maximalen Überstand).');
  if (lastBoardWidth < bw / 2 - 1e-9) warnings.push(`Die letzte Diele wäre nur ${fm(lastBoardWidth)} mm breit. Fugenbreite anpassen oder erste und letzte Diele gleichmäßig schmaler schneiden.`);
  if (jointJoists > 0) warnings.push(`Die Terrasse ist länger als die Dielen: Stoßfugen reihenweise versetzt (abwechselnd ganze Diele bzw. Passstück zuerst) – an jeder der ${jointJoists} Stoßlinien ist eine doppelte Unterkonstruktion nötig (eingerechnet).`);
  if (i.slopePercent < 1) warnings.push('Üblich ist ein Gefälle von etwa 1–2 % in Dielenrichtung vom Gebäude weg, damit Wasser abläuft (Herstellerangabe beachten).');
  return {
    rows, coveredWidth, widthExcess, lastBoardWidth, piecesPerRow, boardsNoReuse, boardsMin, boardsNeed,
    runningMeters: (rows * L) / 1000,
    joists, joistSpacingActual: actual, joistAt, manual, jointJoists,
    joistMeters: (totalJoists * B) / 1000,
    supportsPerJoist, supports: totalJoists * supportsPerJoist,
    screws: rows * totalJoists * spc,
    slopeHeight: (L * i.slopePercent) / 100,
    area: L * B,
    steps: [
      `Dielenreihen = aufrunden((B + Fuge) / (Dielenbreite + Fuge)) = aufrunden((${fm(B)} + ${fm(g)}) / (${fm(bw)} + ${fm(g)})) = ${rows}`,
      `Belagsbreite = ${rows} · ${fm(bw)} + ${rows - 1} · ${fm(g)} = ${fm(coveredWidth)} mm (Übermaß ${fm(widthExcess)} mm)`,
      manual ? `UK-Balken einzeln gesetzt: ${joists} Balken, größter Achsabstand ${fm(actual)} mm` : `UK-Felder = aufrunden((L − 2 · Überstand) / Achsabstand) = aufrunden(${fm(span)} / ${fm(e)}) = ${fields} → ${joists} Balken, Achsabstand ${fm(span / fields)} mm`,
      `Dielen je Reihe = aufrunden(${fm(L)} / ${fm(bl)}) = ${piecesPerRow} → ${boardsNoReuse} Dielen ohne Reststückverwertung`,
      `Schrauben = Reihen · UK-Balken · je Kreuzung = ${rows} · ${totalJoists} · ${spc} = ${rows * totalJoists * spc}`,
      `Höhenunterschied durch Gefälle = ${fm(L)} · ${fm(i.slopePercent)} % = ${fm((L * i.slopePercent) / 100)} mm`,
    ],
    warnings,
  };
}
