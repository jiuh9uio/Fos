/**
 * Metrisches ISO-Gewinde – Profilgeometrie nach ISO 68-1 (Grundprofil, 60° Flankenwinkel).
 *   H  = (√3 / 2) · P                Höhe des scharf ausgeschnittenen Profildreiecks
 *   d2 = d − 0,75 · H  = d − 0,649519 · P     Flankendurchmesser
 *   d1 = d − 1,25 · H  = d − 1,082532 · P     Kerndurchmesser Mutter (D1)
 *   d3 = d − 17/12 · H = d − 1,226869 · P     Kerndurchmesser Bolzen
 *   As = π/4 · ((d2 + d3) / 2)²               Spannungsquerschnitt
 * Kernlochbohrer (Faustformel, entspricht den üblichen Tabellen): dK ≈ d − P
 */
import { CalcError, requirePositive } from '../core/num';

export interface ThreadGeometry {
  d: number;
  p: number;
  H: number;
  d2: number;
  d1: number;
  d3: number;
  /** Gewindetiefe Bolzen h3 = (d − d3)/2 */
  h3: number;
  /** Flankenüberdeckung H1 = (d − d1)/2 */
  H1: number;
  As: number;
  /** Kernloch nach Faustformel d − P */
  tapDrillFormula: number;
  /** Steigungswinkel am Flankendurchmesser in Grad */
  leadAngle: number;
}

export function threadGeometry(d: number, p: number): ThreadGeometry {
  requirePositive(d, 'Nenndurchmesser');
  requirePositive(p, 'Steigung');
  if (p >= d / 2) throw new CalcError('Steigung ist für diesen Durchmesser unplausibel groß (P muss < d/2 sein).');
  const H = (Math.sqrt(3) / 2) * p;
  const d2 = d - 0.75 * H;
  const d1 = d - 1.25 * H;
  const d3 = d - (17 / 12) * H;
  return {
    d, p, H, d2, d1, d3,
    h3: (d - d3) / 2,
    H1: (d - d1) / 2,
    As: (Math.PI / 4) * ((d2 + d3) / 2) ** 2,
    tapDrillFormula: d - p,
    leadAngle: (Math.atan(p / (Math.PI * d2)) * 180) / Math.PI,
  };
}

/** Prozentuale Flankenüberdeckung (Traganteil) bei gegebenem Kernlochdurchmesser, bezogen auf H1. */
export function threadEngagement(d: number, p: number, drill: number): number {
  const g = threadGeometry(d, p);
  requirePositive(drill, 'Kernlochdurchmesser');
  if (drill >= d) throw new CalcError('Kernloch muss kleiner als der Nenndurchmesser sein.');
  return ((d - drill) / 2 / g.H1) * 100;
}

/** Anzahl tragender Gänge bei gegebener Gewindetiefe. */
export function threadTurns(depth: number, p: number): number {
  requirePositive(depth, 'Gewindetiefe');
  requirePositive(p, 'Steigung');
  return depth / p;
}
