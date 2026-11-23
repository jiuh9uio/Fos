import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CalcDef } from '../core/calcdef';

/** Direktlink auf einen Rechner: …?rechner=<id> wählt ihn aus (z. B. aus der globalen Suche). */
export function useCalcParam(calcs: CalcDef[], select: (calcId: string) => void) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('rechner');
  useEffect(() => {
    if (!wanted) return;
    if (calcs.some((c) => c.id === wanted)) select(wanted);
    const next = new URLSearchParams(params);
    next.delete('rechner');
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);
}
