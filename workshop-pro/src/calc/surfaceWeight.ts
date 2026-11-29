/**
 * Gewicht je m² von Verkleidungen und Platten = Rohdichte × Dicke (Physik, keine Produktangabe).
 * Rohdichten sind Richtwerte aus der Fachliteratur (data/materials.ts bzw. unten für Baustoffe, die dort fehlen);
 * gerechnet wird mit dem oberen Wert der Spanne – also eher zu schwer als zu leicht. Hohlprofile (z. B. PVC- oder
 * Alu-Paneele mit Kammern) lassen sich so nicht rechnen: dort zählt die Angabe des Herstellers.
 *
 * Befestigungs-Check: Last je Punkt aus Gesamtgewicht und Anzahl der Punkte, verglichen mit der zulässigen Last
 * laut Datenblatt (vom Nutzer eingetragen). Die App legt selbst keine Tragfähigkeit fest.
 */
import { DENSITIES } from '../data/materials';

const G = 9.81;
export interface Covering { id: string; label: string; density: [number, number]; thickness: number; hollow?: boolean }

/** Baustoffe, die in der Materialdatenbank (Holz/Holzwerkstoff/Metall/Kunststoff) fehlen – Richtwerte aus der Literatur */
const EXTRA: Record<string, [number, number]> = { gipskarton: [680, 900], fliese: [1800, 2400], wpc: [1100, 1400] };
const dens = (id: string): [number, number] => {
  if (EXTRA[id]) return EXTRA[id];
  const d = DENSITIES.find((x) => x.id === id);
  return d ? d.range ?? [d.density, d.density] : [0, 0];
};

export const COVERINGS: Covering[] = [
  { id: 'fichte', label: 'Profilholz / Paneele aus Fichte', density: dens('fichte'), thickness: 12.5 },
  { id: 'laerche', label: 'Holzverschalung Lärche (außen)', density: dens('laerche'), thickness: 19 },
  { id: 'mdf', label: 'MDF-Paneele', density: dens('mdf'), thickness: 10 },
  { id: 'span', label: 'Spanplatte', density: dens('span'), thickness: 16 },
  { id: 'osb', label: 'OSB-Platte', density: dens('osb'), thickness: 15 },
  { id: 'multiplex', label: 'Multiplex', density: dens('multiplex'), thickness: 12 },
  { id: 'gipskarton', label: 'Gipskartonplatte', density: dens('gipskarton'), thickness: 12.5 },
  { id: 'fliese', label: 'Fliesen (ohne Kleber)', density: dens('fliese'), thickness: 9 },
  { id: 'wpc', label: 'WPC (massiv)', density: dens('wpc'), thickness: 12 },
  { id: 'alu', label: 'Aluminiumblech', density: dens('alu'), thickness: 2 },
  { id: 'pvc', label: 'PVC-Paneele (Hohlkammer)', density: dens('pvc'), thickness: 8, hollow: true },
];

/** kg/m² als Spanne [min, max]; Hohlprofile: null (Herstellerangabe nötig). */
export function areaWeight(id: string, thicknessMm: number): [number, number] | null {
  const c = COVERINGS.find((x) => x.id === id);
  if (!c || c.hollow || !(thicknessMm > 0)) return null;
  const t = thicknessMm / 1000;
  return [Math.round(c.density[0] * t * 10) / 10, Math.round(c.density[1] * t * 10) / 10];
}

/** Holz-Latten: Eigengewicht aus Querschnitt × Länge × Rohdichte (oberer Wert), kg */
export const battenWeight = (lengthMm: number, t: number, b: number, density = dens('fichte')[1]) => (lengthMm / 1000) * (t / 1000) * (b / 1000) * density;

export type FixLevel = 'ok' | 'knapp' | 'zuwenig' | 'unbekannt';
export interface FixingCheck { perPointN: number; perPointKg: number; usage: number | null; level: FixLevel; minPoints: number | null }
/**
 * Reichen die Befestigungen? usage = Auslastung in % der zulässigen Last laut Datenblatt.
 * Über 100 % = zu wenig; ab 80 % „knapp“ (Hinweis, keine Bemessung). Ohne Datenblattwert: „unbekannt“.
 */
export function fixingCheck(totalKg: number, points: number, allowedKN?: number): FixingCheck {
  const n = Math.max(1, Math.round(points));
  const totalN = Math.max(0, totalKg) * G;
  const perPointN = totalN / n;
  if (!(allowedKN && allowedKN > 0)) return { perPointN, perPointKg: perPointN / G, usage: null, level: 'unbekannt', minPoints: null };
  const usage = (perPointN / (allowedKN * 1000)) * 100;
  return { perPointN, perPointKg: perPointN / G, usage, level: usage > 100 + 1e-9 ? 'zuwenig' : usage >= 80 ? 'knapp' : 'ok', minPoints: Math.ceil(totalN / (allowedKN * 1000) - 1e-9) };
}
