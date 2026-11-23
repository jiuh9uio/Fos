/**
 * Elektro-Messprotokoll – Auswertungshilfe für Messwerte je Stromkreis.
 * Die Funktion bewertet NICHT die Anlage: Sie vergleicht eingetragene Messwerte mit den im Protokoll
 * hinterlegten Grenzwerten und liefert einen Vorschlag. Die Beurteilung trifft die prüfende Person.
 *
 *   Schleifenimpedanz:   Zs,mess ≤ Faktor · U0 / (k · In)   mit k = 5 / 10 / 20 (B / C / D), Faktor für Messwerte (Vorgabe 2/3)
 *   Isolationswiderstand: R_iso ≥ Grenzwert (Vorgabe 1 MΩ)
 *   RCD:                 Auslösezeit ≤ Grenzwert (Vorgabe 300 ms bei I_Δn); Auslösestrom > 0,5 · I_Δn und ≤ I_Δn
 *   Schutzleiter:        Vergleichswert R = L / (κ · A) als Plausibilitätshilfe (kein Grenzwert)
 * Die Vorgaben sind verbreitete Werte aus der Prüfpraxis nach DIN VDE 0100-600 und nicht am Normtext geprüft –
 * sie sind im Protokoll editierbar und vom Prüfer zu bestätigen.
 */
import { isNum } from '../core/num';

export interface InspectionLimits { u0: number; zsFactor: number; risoMin: number; rcdTimeMax: number }
export const DEFAULT_LIMITS: InspectionLimits = { u0: 230, zsFactor: 2 / 3, risoMin: 1, rcdTimeMax: 300 };

export interface CircuitRow {
  id: string;
  name: string;
  characteristic: 'B' | 'C' | 'D';
  /** Nennstrom der Schutzeinrichtung in A */
  rated: number;
  area: number;
  length: number;
  /** Messwerte; NaN = nicht gemessen */
  rpe: number;
  riso: number;
  zs: number;
  rcdRated: number;
  rcdTime: number;
  rcdCurrent: number;
}

export type Verdict = 'ok' | 'fail' | 'none';
export interface CircuitEval {
  zsLimit: number | null; zs: Verdict;
  riso: Verdict;
  rcdTime: Verdict; rcdCurrent: Verdict;
  rpeExpected: number | null;
  ik: number | null;
  overall: 'ok' | 'fail' | 'incomplete';
}

const TRIP = { B: 5, C: 10, D: 20 } as const;
const judge = (measured: number, ok: (v: number) => boolean): Verdict => (isNum(measured) ? (ok(measured) ? 'ok' : 'fail') : 'none');

export function evaluateCircuit(c: CircuitRow, lim: InspectionLimits): CircuitEval {
  const zsLimit = isNum(c.rated) && c.rated > 0 ? (lim.zsFactor * lim.u0) / (TRIP[c.characteristic] * c.rated) : null;
  const zs = zsLimit === null ? 'none' : judge(c.zs, (v) => v > 0 && v <= zsLimit + 1e-9);
  const riso = judge(c.riso, (v) => v >= lim.risoMin - 1e-9);
  const hasRcd = isNum(c.rcdRated) && c.rcdRated > 0;
  const rcdTime = hasRcd ? judge(c.rcdTime, (v) => v > 0 && v <= lim.rcdTimeMax + 1e-9) : 'none';
  const rcdCurrent = hasRcd ? judge(c.rcdCurrent, (v) => v > 0.5 * c.rcdRated && v <= c.rcdRated + 1e-9) : 'none';
  const verdicts = [zs, riso, ...(hasRcd ? [rcdTime, rcdCurrent] : [])];
  return {
    zsLimit, zs, riso, rcdTime, rcdCurrent,
    rpeExpected: isNum(c.length) && isNum(c.area) && c.length > 0 && c.area > 0 ? c.length / (56 * c.area) : null,
    ik: isNum(c.zs) && c.zs > 0 ? lim.u0 / c.zs : null,
    overall: verdicts.includes('fail') ? 'fail' : verdicts.includes('none') ? 'incomplete' : 'ok',
  };
}

export function summary(rows: CircuitRow[], lim: InspectionLimits): { ok: number; fail: number; incomplete: number } {
  const out = { ok: 0, fail: 0, incomplete: 0 };
  for (const r of rows) out[evaluateCircuit(r, lim).overall] += 1;
  return out;
}
