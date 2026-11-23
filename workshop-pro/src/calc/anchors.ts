/**
 * Kunststoffdübel – Montagegeometrie nach verbreiteten Herstellerregeln (keine Bemessung):
 *   Bohrdurchmesser = Dübeldurchmesser
 *   Bohrlochtiefe  ≥ Dübellänge + 10 mm (Platz für Bohrmehl und Schraubenspitze)
 *   Schraubenlänge ≥ Dübellänge + Dicke des Anbauteils (inkl. Putz, Fliesen, Dämmung) + 1 × Schraubendurchmesser
 */
import { CalcError, requireNonNegative, requirePositive } from '../core/num';
import { ANCHOR_TYPES, PLUG_SCREW, type AnchorType, type LoadClass, type Substrate } from '../data/anchorData';
import { COMMON_WOOD_SCREW_L } from '../data/screwData';

export interface PlugInput { plug: number; plugLength: number; screw: number; fixture: number; nonBearing: number }
export interface PlugResult { drill: number; drillDepth: number; minScrew: number; screwLength: number | null; screwRange: { min: number; max: number } | null; screwFits: boolean; warnings: string[] }

export function plugMounting(i: PlugInput): PlugResult {
  const plug = requirePositive(i.plug, 'Dübeldurchmesser');
  const len = requirePositive(i.plugLength, 'Dübellänge');
  const screw = requirePositive(i.screw, 'Schraubendurchmesser');
  const fixture = requireNonNegative(i.fixture, 'Dicke Anbauteil');
  const nb = requireNonNegative(i.nonBearing, 'Nichttragende Schicht');
  if (screw >= plug) throw new CalcError('Der Schraubendurchmesser muss kleiner als der Dübeldurchmesser sein.');
  const row = PLUG_SCREW.find((p) => p.plug === plug) ?? null;
  const minScrew = len + fixture + nb + screw;
  const screwLength = [...COMMON_WOOD_SCREW_L, 140, 160, 180, 200].find((l) => l >= minScrew - 1e-9) ?? null;
  const screwFits = row ? screw >= row.screwMin - 1e-9 && screw <= row.screwMax + 1e-9 : true;
  const warnings: string[] = [];
  if (row && !screwFits) warnings.push(`Für ${plug}-mm-Dübel sind üblicherweise Schrauben von ${String(row.screwMin).replace('.', ',')} bis ${String(row.screwMax).replace('.', ',')} mm vorgesehen – Packungsangabe prüfen.`);
  if (nb > 0) warnings.push('Putz, Fliesen und Dämmung tragen nicht: Der Dübel muss vollständig im tragenden Untergrund sitzen, die Bohrtiefe gilt ab dessen Oberfläche.');
  if (screwLength === null) warnings.push('Keine gängige Schraubenlänge reicht aus – Langschaftdübel oder Abstandsmontage verwenden.');
  return { drill: plug, drillDepth: len + 10 + nb, minScrew, screwLength, screwRange: row ? { min: row.screwMin, max: row.screwMax } : null, screwFits, warnings };
}

/** Geeignete Dübelarten für Untergrund und Lastklasse; „schwer“ nur zugelassene Systeme für tragfähige Untergründe. */
export function suitableAnchors(substrate: Substrate, load: LoadClass): AnchorType[] {
  return ANCHOR_TYPES.filter((a) => a.substrates.includes(substrate) && a.loads.includes(load));
}
