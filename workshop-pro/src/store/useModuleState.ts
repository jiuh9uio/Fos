import { useCallback, useEffect, useState } from 'react';
import { DRAFT_EVENT, readDraft, replaceDraft, writeDraft } from './projects';

/**
 * Zustand eines Moduls mit automatisch gesichertem Arbeitsstand.
 * `sanitize` führt gespeicherte (evtl. ältere) Daten mit den Standardwerten zusammen.
 */
export function useModuleState<T extends object>(moduleId: string, defaults: T, sanitize?: (raw: unknown, defaults: T) => T) {
  const load = (): T => {
    const raw = readDraft<unknown>(moduleId, null);
    if (raw === null || typeof raw !== 'object') return defaults;
    return sanitize ? sanitize(raw, defaults) : { ...defaults, ...(raw as Partial<T>) };
  };
  const [state, setState] = useState<T>(load);
  // Stand wurde von außen ersetzt (wiederhergestellt, Projekt-Schritt …): neu laden statt mit dem alten zu überschreiben
  useEffect(() => {
    const h = (e: Event) => { if ((e as CustomEvent<string>).detail === moduleId) setState(load()); };
    window.addEventListener(DRAFT_EVENT, h);
    return () => window.removeEventListener(DRAFT_EVENT, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId]);
  useEffect(() => {
    writeDraft(moduleId, state);
  }, [moduleId, state]);
  const patch = useCallback((p: Partial<T>) => setState((s) => ({ ...s, ...p })), []);
  // Zurücksetzen sichert den bisherigen Stand – „Früheren Stand wiederherstellen“ holt ihn zurück
  const reset = useCallback(() => { replaceDraft(moduleId, defaults, 'Zurückgesetzt'); setState(defaults); }, [moduleId, defaults]);
  return { state, setState, patch, reset };
}
