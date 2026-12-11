/**
 * Zinkenverbindungen – Geometrie.
 *
 * Schwalbenschwanzzinkung (offen), Aufteilung über die Brettbreite B mit Randzinken an beiden Kanten:
 *   Randzinken | Schwalbe | Zinken | Schwalbe | … | Randzinken
 * Bezeichnungen (auf dem Schwalbenbrett gemessen):
 *   t    Zinkentiefe = Dicke des Zinkenbretts (+ Überstand)
 *   v    Schrägungsverhältnis 1 : v  →  Winkel α = arctan(1 / v), Versatz je Flanke s = t / v
 *   p    Zinkenbreite an der schmalen Stelle (an der Brettstirn)
 *   e    Randzinkenbreite an der schmalen Stelle (an der Brettstirn)
 *   n    Anzahl Schwalben
 *   Schwalbe breit (Stirn):  S = (B − 2e − (n − 1) · p) / n
 *   Schwalbe schmal (Grund): S − 2s
 *   Zinken breit (Grund):    p + 2s
 *   Randzinken breit (Grund): e + s
 */
import { CalcError, rad2deg, requireNonNegative, requirePositive } from '../core/num';

export interface DovetailInput {
  /** Brettbreite B */
  width: number;
  /** Dicke des Zinkenbretts (bestimmt die Zinkentiefe) */
  pinBoardThickness: number;
  /** Dicke des Schwalbenbretts (für Zeichnung und Zinkenlänge) */
  tailBoardThickness: number;
  tails: number;
  /** Verhältnis 1 : ratio */
  ratio: number;
  /** p – schmale Zinkenbreite */
  pinNarrow: number;
  /** e – schmale Randzinkenbreite */
  edgePinNarrow: number;
  /** Überstand zum Verputzen (Passungszugabe in der Tiefe) */
  allowance: number;
}

export interface DovetailSegment {
  type: 'randzinken' | 'schwalbe' | 'zinken';
  /** Position/Breite an der Brettstirn */
  x0End: number;
  x1End: number;
  /** Position/Breite an der Grundlinie */
  x0Base: number;
  x1Base: number;
}

export interface DovetailResult {
  angle: number;
  depth: number;
  slopeOffset: number;
  tailWide: number;
  tailNarrow: number;
  pinNarrow: number;
  pinWide: number;
  edgePinNarrow: number;
  edgePinWide: number;
  /** Mittenabstand der Schwalben */
  pitch: number;
  segments: DovetailSegment[];
  warnings: string[];
}

export function ratioToAngle(ratio: number): number {
  requirePositive(ratio, 'Schrägungsverhältnis');
  return rad2deg(Math.atan(1 / ratio));
}
export function angleToRatio(angle: number): number {
  if (!(angle > 0 && angle < 45)) throw new CalcError('Zinkenwinkel muss zwischen 0° und 45° liegen.');
  return 1 / Math.tan((angle * Math.PI) / 180);
}

export function dovetail(i: DovetailInput): DovetailResult {
  requirePositive(i.width, 'Brettbreite');
  requirePositive(i.pinBoardThickness, 'Dicke Zinkenbrett');
  requirePositive(i.tailBoardThickness, 'Dicke Schwalbenbrett');
  requirePositive(i.ratio, 'Schrägungsverhältnis');
  requirePositive(i.pinNarrow, 'Zinkenbreite');
  requirePositive(i.edgePinNarrow, 'Randzinkenbreite');
  requireNonNegative(i.allowance, 'Überstand');
  if (!Number.isInteger(i.tails) || i.tails < 1) throw new CalcError('Anzahl Schwalben muss eine ganze Zahl ≥ 1 sein.');

  const depth = i.pinBoardThickness + i.allowance;
  const s = depth / i.ratio;
  const n = i.tails;
  const tailWide = (i.width - 2 * i.edgePinNarrow - (n - 1) * i.pinNarrow) / n;
  const tailNarrow = tailWide - 2 * s;
  if (tailWide <= 0) throw new CalcError('Zinken und Randzinken sind zusammen breiter als das Brett – Anzahl oder Zinkenbreite verringern.');
  if (tailNarrow <= 0) throw new CalcError('Die Schwalben laufen am Grund spitz zusammen – Anzahl verringern oder flacheres Verhältnis wählen.');

  const segments: DovetailSegment[] = [];
  let x = 0;
  segments.push({ type: 'randzinken', x0End: 0, x1End: i.edgePinNarrow, x0Base: 0, x1Base: i.edgePinNarrow + s });
  x = i.edgePinNarrow;
  for (let k = 0; k < n; k++) {
    segments.push({ type: 'schwalbe', x0End: x, x1End: x + tailWide, x0Base: x + s, x1Base: x + tailWide - s });
    x += tailWide;
    if (k < n - 1) {
      segments.push({ type: 'zinken', x0End: x, x1End: x + i.pinNarrow, x0Base: x - s, x1Base: x + i.pinNarrow + s });
      x += i.pinNarrow;
    }
  }
  segments.push({ type: 'randzinken', x0End: x, x1End: i.width, x0Base: x - s, x1Base: i.width });

  const warnings: string[] = [];
  if (tailNarrow < i.pinBoardThickness / 3) warnings.push('Schwalben sind am Grund sehr schmal (< ⅓ der Brettdicke) – Bruchgefahr im Kurzholz.');
  if (i.pinNarrow < 3) warnings.push('Zinken unter 3 mm sind nur mit feiner Säge und schmalem Stemmeisen herstellbar.');
  if (tailWide / (i.pinNarrow + 2 * s) > 4) warnings.push('Sehr breite Schwalben im Verhältnis zu den Zinken – mehr Schwalben verbessern Leimfläche und Halt.');
  const angle = ratioToAngle(i.ratio);
  if (angle > 14.5) warnings.push('Steiler Winkel (> ca. 14°): Die Schwalbenspitzen enthalten viel Kurzholz und brechen leicht aus.');
  if (angle < 6.5) warnings.push('Sehr flacher Winkel (< ca. 7°): geringe formschlüssige Verriegelung.');

  return {
    angle, depth, slopeOffset: s, tailWide, tailNarrow,
    pinNarrow: i.pinNarrow, pinWide: i.pinNarrow + 2 * s,
    edgePinNarrow: i.edgePinNarrow, edgePinWide: i.edgePinNarrow + s,
    pitch: tailWide + i.pinNarrow, segments, warnings,
  };
}

/** Vergleich verschiedener Schwalbenanzahlen bei sonst gleichen Parametern. */
export function dovetailVariants(i: DovetailInput, span = 2): { tails: number; result: DovetailResult | null }[] {
  const out: { tails: number; result: DovetailResult | null }[] = [];
  for (let n = Math.max(1, i.tails - span); n <= i.tails + span; n++) {
    try {
      out.push({ tails: n, result: dovetail({ ...i, tails: n }) });
    } catch {
      out.push({ tails: n, result: null });
    }
  }
  return out;
}

/**
 * Fingerzinken (gerade Zinken): B wird in eine ungerade Anzahl gleich breiter Teile geteilt,
 * sodass das Brett symmetrisch mit einem Finger an beiden Kanten beginnt und endet.
 */
export interface FingerResult { count: number; /** Teilung (Raster) = Breite / Anzahl */ fingerWidth: number; fingersBoardA: number; fingersBoardB: number; depth: number; /** Lücke = Teilung + Passungszugabe, mittig auf der Teilung */ cutWidth: number; /** Finger zwischen zwei Lücken = Teilung − Passungszugabe */ fingerNet: number; /** Randfinger = Teilung − halbe Passungszugabe */ edgeFinger: number }

export function fingerJoint(width: number, thickness: number, targetWidth: number, clearance = 0): FingerResult {
  requirePositive(width, 'Brettbreite');
  requirePositive(thickness, 'Brettdicke');
  requirePositive(targetWidth, 'Gewünschte Fingerbreite');
  requireNonNegative(clearance, 'Passungszugabe');
  if (targetWidth > width / 3) throw new CalcError('Fingerbreite ist zu groß: Es werden mindestens 3 Teilungen benötigt.');
  // ungerade Teilung (außen beginnt und endet ein Finger); von den beiden ungeraden Nachbarn den mit der kleineren Abweichung nehmen
  const raw = width / targetWidth;
  const lo = Math.max(3, Math.floor(raw) % 2 === 1 ? Math.floor(raw) : Math.floor(raw) - 1), hi = Math.max(3, Math.ceil(raw) % 2 === 1 ? Math.ceil(raw) : Math.ceil(raw) + 1);
  const count = Math.abs(width / lo - targetWidth) <= Math.abs(width / hi - targetWidth) ? lo : hi;
  const fingerWidth = width / count;
  if (clearance >= fingerWidth) throw new CalcError('Passungszugabe ist größer als die Fingerbreite.');
  return { count, fingerWidth, fingersBoardA: (count + 1) / 2, fingersBoardB: (count - 1) / 2, depth: thickness, cutWidth: fingerWidth + clearance, fingerNet: fingerWidth - clearance, edgeFinger: fingerWidth - clearance / 2 };
}
