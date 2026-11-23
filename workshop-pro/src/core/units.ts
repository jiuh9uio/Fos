/**
 * Zentrale Definition aller Maßeinheiten.
 * Intern rechnet die gesamte Anwendung in Basiseinheiten:
 *   Länge mm · Fläche mm² · Volumen mm³ · Masse kg · Winkel Grad
 * Umrechnungsfaktoren sind exakte Definitionen (1 in = 25,4 mm; 1 lb = 0,45359237 kg).
 */
import { CalcError, fmt } from './num';

export type Quantity = 'length' | 'area' | 'volume' | 'mass' | 'angle';

export interface UnitDef {
  id: string;
  label: string;
  /** Faktor: Wert in dieser Einheit × factor = Wert in Basiseinheit */
  factor: number;
}

const IN = 25.4;
const FT = 304.8;

export const UNITS: Record<Quantity, UnitDef[]> = {
  length: [
    { id: 'mm', label: 'mm', factor: 1 },
    { id: 'cm', label: 'cm', factor: 10 },
    { id: 'm', label: 'm', factor: 1000 },
    { id: 'in', label: 'Zoll (in)', factor: IN },
    { id: 'ft', label: 'Fuß (ft)', factor: FT },
  ],
  area: [
    { id: 'mm2', label: 'mm²', factor: 1 },
    { id: 'cm2', label: 'cm²', factor: 100 },
    { id: 'm2', label: 'm²', factor: 1e6 },
    { id: 'in2', label: 'in²', factor: IN * IN },
    { id: 'ft2', label: 'ft²', factor: FT * FT },
  ],
  volume: [
    { id: 'mm3', label: 'mm³', factor: 1 },
    { id: 'cm3', label: 'cm³ (ml)', factor: 1e3 },
    { id: 'l', label: 'Liter (dm³)', factor: 1e6 },
    { id: 'm3', label: 'm³', factor: 1e9 },
    { id: 'in3', label: 'in³', factor: IN ** 3 },
    { id: 'ft3', label: 'ft³', factor: FT ** 3 },
  ],
  mass: [
    { id: 'g', label: 'g', factor: 0.001 },
    { id: 'kg', label: 'kg', factor: 1 },
    { id: 't', label: 't', factor: 1000 },
    { id: 'lb', label: 'Pfund (lb)', factor: 0.45359237 },
  ],
  angle: [
    { id: 'deg', label: 'Grad (°)', factor: 1 },
    { id: 'rad', label: 'Radiant', factor: 180 / Math.PI },
    { id: 'gon', label: 'Gon', factor: 0.9 },
  ],
};

export const QUANTITY_LABEL: Record<Quantity, string> = {
  length: 'Länge',
  area: 'Fläche',
  volume: 'Volumen',
  mass: 'Masse',
  angle: 'Winkel',
};

export function unit(q: Quantity, id: string): UnitDef {
  const u = UNITS[q].find((x) => x.id === id);
  if (!u) throw new CalcError(`Unbekannte Einheit: ${id}`);
  return u;
}

export function convert(value: number, q: Quantity, from: string, to: string): number {
  return (value * unit(q, from).factor) / unit(q, to).factor;
}

export type LengthUnit = 'mm' | 'cm' | 'm' | 'in';
export const LENGTH_UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'in'];

export const toMm = (v: number, u: LengthUnit) => v * unit('length', u).factor;
export const fromMm = (mm: number, u: LengthUnit) => mm / unit('length', u).factor;

const LEN_DECIMALS: Record<LengthUnit, number> = { mm: 1, cm: 2, m: 4, in: 3 };

export function fmtLength(mm: number, u: LengthUnit = 'mm', withUnit = true): string {
  const s = fmt(fromMm(mm, u), LEN_DECIMALS[u]);
  return withUnit ? `${s} ${u}` : s;
}

/** Fläche (mm²) mit automatisch passender Einheit. */
export function fmtArea(mm2: number, u: LengthUnit = 'mm'): string {
  if (u === 'in') return `${fmt(mm2 / (IN * IN), 2)} in²`;
  const a = Math.abs(mm2);
  if (a >= 1e4) return `${fmt(mm2 / 1e6, 3)} m²`;
  if (a >= 100) return `${fmt(mm2 / 100, 2)} cm²`;
  return `${fmt(mm2, 2)} mm²`;
}

/** Volumen (mm³) mit automatisch passender Einheit. */
export function fmtVolume(mm3: number, u: LengthUnit = 'mm'): string {
  if (u === 'in') return `${fmt(mm3 / IN ** 3, 2)} in³`;
  const a = Math.abs(mm3);
  if (a >= 1e8) return `${fmt(mm3 / 1e9, 4)} m³`;
  if (a >= 1e5) return `${fmt(mm3 / 1e6, 3)} l`;
  if (a >= 1000) return `${fmt(mm3 / 1000, 2)} cm³`;
  return `${fmt(mm3, 1)} mm³`;
}
