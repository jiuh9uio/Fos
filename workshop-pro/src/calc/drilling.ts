/**
 * Bohrtechnik – reine Berechnungsfunktionen.
 * Einheiten: Durchmesser/Tiefe mm · vc m/min · n 1/min · f mm/U · vf mm/min · Zeit min
 */
import { CalcError, deg2rad, div, requireNonNegative, requirePositive } from '../core/num';

/** n = vc · 1000 / (π · d) */
export function rpmFromVc(vc: number, d: number): number {
  requirePositive(vc, 'Schnittgeschwindigkeit');
  requirePositive(d, 'Durchmesser');
  return (vc * 1000) / (Math.PI * d);
}

/** vc = π · d · n / 1000 */
export function vcFromRpm(n: number, d: number): number {
  requirePositive(n, 'Drehzahl');
  requirePositive(d, 'Durchmesser');
  return (Math.PI * d * n) / 1000;
}

/** vf = n · f */
export function feedRate(n: number, f: number): number {
  requirePositive(n, 'Drehzahl');
  requirePositive(f, 'Vorschub je Umdrehung');
  return n * f;
}

/** Länge der Bohrerspitze: l = (d / 2) / tan(σ / 2), σ = Spitzenwinkel */
export function tipLength(d: number, tipAngle: number): number {
  requirePositive(d, 'Durchmesser');
  if (!(tipAngle > 0 && tipAngle <= 180)) return 0;
  if (tipAngle === 180) return 0;
  return d / 2 / Math.tan(deg2rad(tipAngle / 2));
}

/**
 * Hauptzeit th = (Bohrtiefe + Spitzenlänge + Anlauf + Überlauf) / vf.
 * `depth` ist die Tiefe mit vollem Durchmesser; die Bohrerspitze (`tip`, siehe tipLength) muss zusätzlich
 * zurückgelegt werden – beim Sackloch bis zum vollen Durchmesser, beim Durchgangsloch bis zum Austritt.
 */
export function drillTime(depth: number, vf: number, extra = 0, tip = 0): number {
  requirePositive(depth, 'Bohrtiefe');
  requireNonNegative(extra, 'Anlauf/Überlauf');
  requireNonNegative(tip, 'Spitzenlänge');
  return div(depth + tip + extra, requirePositive(vf, 'Vorschubgeschwindigkeit'));
}

/** Senktiefe eines Kegelsenkers: t = (D − d) / (2 · tan(α / 2)) */
export function countersinkDepth(D: number, d: number, angle: number): number {
  requirePositive(D, 'Senkdurchmesser');
  requireNonNegative(d, 'Bohrungsdurchmesser');
  if (d >= D) throw new CalcError('Senkdurchmesser muss größer als der Bohrungsdurchmesser sein.');
  if (!(angle > 0 && angle < 180)) throw new CalcError('Senkwinkel muss zwischen 0° und 180° liegen.');
  return (D - d) / (2 * Math.tan(deg2rad(angle / 2)));
}

/**
 * Bohrlochvolumen. `depth` = Tiefe des zylindrischen Teils (volle Durchmessertiefe).
 * Mit Spitzenwinkel < 180° kommt der Kegel der Bohrerspitze hinzu: V = π·d²/4 · (t + l/3).
 */
export function holeVolume(d: number, depth: number, tipAngle = 180): number {
  requirePositive(d, 'Durchmesser');
  requirePositive(depth, 'Bohrtiefe');
  return (Math.PI * d * d) / 4 * (depth + tipLength(d, tipAngle) / 3);
}
