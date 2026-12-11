import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CalcDef } from '../core/calcdef';

/**
 * Werte aus einem Link lesen (…&werte={"t":20}). Übernommen werden nur Schlüssel, die der Rechner kennt,
 * und nur echte Zahlen – alles andere wird verworfen, nicht geraten.
 */
export function linkValues(def: CalcDef | undefined, raw: string | null): Record<string, number> | undefined {
  if (!def || !raw) return undefined;
  try {
    const x = JSON.parse(raw) as unknown;
    if (!x || typeof x !== 'object' || Array.isArray(x)) return undefined;
    const keys = new Set(def.inputs.map((i) => i.key));
    const out = Object.fromEntries(Object.entries(x as Record<string, unknown>).filter(([k, v]) => keys.has(k) && typeof v === 'number' && Number.isFinite(v)) as [string, number][]);
    return Object.keys(out).length ? out : undefined;
  } catch { return undefined; }
}
/** Link mit Werten bauen (für Assistent und Verweise). */
export const calcLink = (path: string, werte?: Record<string, number>) => (werte && Object.keys(werte).length ? `${path}&werte=${encodeURIComponent(JSON.stringify(werte))}` : path);

/** Direktlink auf einen Rechner: …?rechner=<id> wählt ihn aus (z. B. aus der globalen Suche); …&werte=… trägt Eingaben mit. */
export function useCalcParam(calcs: CalcDef[], select: (calcId: string, values?: Record<string, number>) => void) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('rechner');
  useEffect(() => {
    if (!wanted) return;
    const def = calcs.find((c) => c.id === wanted);
    if (def) select(wanted, linkValues(def, params.get('werte')));
    const next = new URLSearchParams(params);
    next.delete('rechner'); next.delete('werte');
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);
}
