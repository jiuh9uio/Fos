/**
 * Holzschrauben – Werkstatt-Faustregeln (keine Bemessung nach Eurocode 5).
 *   Kernloch (Gewindeteil):   Weichholz ≈ 0,6 · d, Hartholz ≈ 0,7 · d  (auf 0,5 mm gerundet)
 *   Schaftloch im Anbauteil:  = d (Schraube gleitet, Teile werden zusammengezogen)
 *   Schraubenlänge:           Anbauteil + Einschraubtiefe; Einschraubtiefe ≈ 2 · Dicke des Anbauteils,
 *                             mindestens 6 · d, höchstens Grundholzdicke − 3 mm
 *   Abstände (vorgebohrt, Orientierung in Anlehnung an Eurocode 5): in Faserrichtung ≥ 5 · d,
 *   quer dazu ≥ 4 · d, zum Hirnholzende ≥ 12 · d, zum Rand ≥ 4 · d
 */
import { CalcError, requirePositive } from '../core/num';
import { COMMON_WOOD_SCREW_L } from '../data/screwData';

export interface WoodScrewInput { d: number; hardwood: boolean; partThickness: number; baseThickness: number }
export interface WoodScrewResult {
  pilot: number; clearance: number; minEmbed: number; targetEmbed: number; maxLength: number;
  suggestedLength: number | null; embed: number;
  spacingAlong: number; spacingAcross: number; endDistance: number; edgeDistance: number;
  warnings: string[];
}

const half = (v: number) => Math.round(v * 2) / 2;

export function woodScrew(i: WoodScrewInput): WoodScrewResult {
  const d = requirePositive(i.d, 'Schraubendurchmesser');
  const t1 = requirePositive(i.partThickness, 'Dicke Anbauteil');
  const t2 = requirePositive(i.baseThickness, 'Dicke Grundholz');
  if (d > 12) throw new CalcError('Für Durchmesser über 12 mm gelten diese Faustregeln nicht.');
  const minEmbed = 6 * d;
  const targetEmbed = Math.max(minEmbed, 2 * t1);
  const maxLength = t1 + t2 - 3;
  const warnings: string[] = [];
  // kürzeste gängige Länge, die die Ziel-Einschraubtiefe erreicht, ohne durchzustoßen
  let suggested = COMMON_WOOD_SCREW_L.find((l) => l >= t1 + targetEmbed && l <= maxLength) ?? null;
  if (suggested === null) {
    const fallback = [...COMMON_WOOD_SCREW_L].reverse().find((l) => l <= maxLength && l - t1 >= minEmbed) ?? null;
    suggested = fallback;
    if (fallback !== null) warnings.push('Das Grundholz ist für die Ziel-Einschraubtiefe (2 × Anbauteil) zu dünn – längste Schraube gewählt, die nicht durchstößt.');
    else warnings.push('Keine gängige Schraubenlänge erreicht die Mindest-Einschraubtiefe von 6 · d, ohne durchzustoßen. Dünnere Schraube, durchgehende Verschraubung mit Mutter oder andere Verbindung wählen.');
  }
  if (t1 < 2 * d) warnings.push('Das Anbauteil ist sehr dünn im Verhältnis zur Schraube – Kopf kann durchziehen; Unterlegscheibe oder kleinere Schraube erwägen.');
  return {
    pilot: half(d * (i.hardwood ? 0.7 : 0.6)), clearance: half(d + 0.5), minEmbed, targetEmbed, maxLength,
    suggestedLength: suggested, embed: suggested === null ? 0 : suggested - t1,
    spacingAlong: 5 * d, spacingAcross: 4 * d, endDistance: 12 * d, edgeDistance: 4 * d, warnings,
  };
}
