/** Zentrale numerische Hilfsfunktionen: Rundung, Validierung, sichere Division. */

export class CalcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CalcError';
  }
}

/** Toleranz für Längenvergleiche in mm (fängt Gleitkomma-Rauschen ab, weit unter Werkstattgenauigkeit). */
export const EPS = 1e-6;

/** Kaufmännisch auf `decimals` Stellen runden, ohne typische Binärfehler (z. B. 1.005 → 1.01). */
export function round(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return value;
  const f = 10 ** decimals;
  const r = Math.round((value + Math.sign(value) * Number.EPSILON * Math.abs(value)) * f) / f;
  return r === 0 ? 0 : r;
}

export function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function requireFinite(v: number, name: string): number {
  if (!isNum(v)) throw new CalcError(`${name}: Bitte eine gültige Zahl eingeben.`);
  return v;
}

export function requirePositive(v: number, name: string): number {
  requireFinite(v, name);
  if (v <= 0) throw new CalcError(`${name} muss größer als 0 sein.`);
  return v;
}

export function requireNonNegative(v: number, name: string): number {
  requireFinite(v, name);
  if (v < 0) throw new CalcError(`${name} darf nicht negativ sein.`);
  return v;
}

/** Division mit Schutz vor Division durch null. */
export function div(a: number, b: number, name = 'Divisor'): number {
  if (!isNum(a) || !isNum(b)) throw new CalcError('Ungültige Zahl in Division.');
  if (Math.abs(b) < 1e-12) throw new CalcError(`${name} darf nicht 0 sein.`);
  return a / b;
}

export const deg2rad = (d: number) => (d * Math.PI) / 180;
export const rad2deg = (r: number) => (r * 180) / Math.PI;

/** Zahl deutsch formatieren (für Rechenschritte und Ausgaben). */
export function fmt(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '–';
  return round(value, decimals).toLocaleString('de-DE', { maximumFractionDigits: decimals });
}

/** Eingabetext (deutsches oder englisches Dezimaltrennzeichen) in Zahl wandeln; NaN bei ungültig. */
export function parseNum(text: string): number {
  const t = text.trim().replace(/\s/g, '');
  if (t === '') return NaN;
  const normalized = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(normalized)) return NaN;
  return Number(normalized);
}

let idCounter = 0;
export function uid(prefix = 'id'): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

/** Geldbetrag „1.234,50 €“ – überall gleich. */
export const money = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
