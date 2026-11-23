import { useCallback, useEffect, useState } from 'react';
import { readDraft, writeDraft } from './projects';

/**
 * Zustand eines Moduls mit automatisch gesichertem Arbeitsstand.
 * `sanitize` führt gespeicherte (evtl. ältere) Daten mit den Standardwerten zusammen.
 */
export function useModuleState<T extends object>(moduleId: string, defaults: T, sanitize?: (raw: unknown, defaults: T) => T) {
  const [state, setState] = useState<T>(() => {
    const raw = readDraft<unknown>(moduleId, null);
    if (raw === null || typeof raw !== 'object') return defaults;
    return sanitize ? sanitize(raw, defaults) : { ...defaults, ...(raw as Partial<T>) };
  });
  useEffect(() => {
    writeDraft(moduleId, state);
  }, [moduleId, state]);
  const patch = useCallback((p: Partial<T>) => setState((s) => ({ ...s, ...p })), []);
  const reset = useCallback(() => setState(defaults), [defaults]);
  return { state, setState, patch, reset };
}
