/**
 * Gemeinsame Helfer für frei gesetzte Lagen (Ständer, Balken, Fachböden, Scharniere) und
 * teilweise vorgegebene Maße (Türbreiten, Blendenhöhen). Reine Logik, getestet.
 */
import { CalcError } from '../core/num';

/** Gültige Lagen im Bereich [lo, hi], sortiert; zu dicht liegende (unter minGap) werden zusammengefasst. */
export function cleanPositions(list: number[], lo: number, hi: number, minGap = 0): number[] {
  const s = list.filter((p) => Number.isFinite(p) && p >= lo - 1e-6 && p <= hi + 1e-6).sort((a, b) => a - b);
  return s.filter((p, k) => k === 0 || p - s[k - 1] >= Math.max(minGap, 1e-6));
}

/** Neue Lage mitten in die größte Lücke zwischen lo, den Lagen und hi. */
export function insertInLargestGap(list: number[], lo: number, hi: number): number[] {
  const s = [...list].sort((a, b) => a - b);
  const all = [lo, ...s, hi];
  let best = 0;
  for (let k = 1; k < all.length - 1; k++) if (all[k + 1] - all[k] > all[best + 1] - all[best]) best = k;
  return [...s, Math.round((all[best] + all[best + 1]) / 2)].sort((a, b) => a - b);
}

/** Größter Abstand zwischen benachbarten Lagen. */
export function maxGap(list: number[]): number {
  const s = [...list].sort((a, b) => a - b);
  let g = 0;
  for (let k = 1; k < s.length; k++) g = Math.max(g, s[k] - s[k - 1]);
  return g;
}

/**
 * Teilmaße: `count` Teile mit Fugen `gap` füllen `total`. Vorgegebene Werte (Zahl > 0) bleiben,
 * die übrigen teilen sich den Rest gleichmäßig. Sind alle vorgegeben, muss die Summe aufgehen.
 */
export function splitSizes(total: number, count: number, gap: number, fixed: (number | null | undefined)[] = [], what = 'Teile'): number[] {
  const f = Array.from({ length: count }, (_, k) => { const v = fixed[k]; return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null; });
  const free = f.filter((v) => v === null).length;
  const rest = total - (count - 1) * gap - f.reduce<number>((a, v) => a + (v ?? 0), 0);
  if (free === 0) {
    if (Math.abs(rest) > 0.5) throw new CalcError(`Die vorgegebenen ${what} ergeben zusammen ${rest > 0 ? `${fmt(rest)} mm zu wenig` : `${fmt(-rest)} mm zu viel`} – ein Maß leer lassen oder anpassen.`);
    return f as number[];
  }
  const each = rest / free;
  if (each <= 0) throw new CalcError(`Die vorgegebenen ${what} sind zusammen zu groß – für die übrigen bleibt kein Platz.`);
  return f.map((v) => v ?? each);
}

const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
