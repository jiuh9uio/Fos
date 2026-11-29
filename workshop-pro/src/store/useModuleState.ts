import { useCallback, useEffect, useState } from 'react';
import { DRAFT_EVENT, draftKeyFor, draftScope, readDraft, replaceDraft, writeDraftKey } from './projects';
import { useSettings } from './settings';

/**
 * Zustand eines Moduls mit automatisch gesichertem Arbeitsstand.
 * `sanitize` führt gespeicherte (evtl. ältere) Daten mit den Standardwerten zusammen.
 * Projektbezogene Rechner laden beim Projektwechsel den Stand des neuen Projekts; geschrieben wird immer unter dem
 * Schlüssel, mit dem der Stand geladen wurde – so landet nie der Stand des einen Projekts im anderen.
 */
export function useModuleState<T extends object>(moduleId: string, defaults: T, sanitize?: (raw: unknown, defaults: T) => T) {
  const { activeProjectId } = useSettings();
  const key = draftKeyFor(moduleId, draftScope(moduleId, activeProjectId));
  const load = (): T => {
    const raw = readDraft<unknown>(moduleId, null);
    if (raw === null || typeof raw !== 'object') return defaults;
    return sanitize ? sanitize(raw, defaults) : { ...defaults, ...(raw as Partial<T>) };
  };
  const [box, setBox] = useState<{ key: string; value: T }>(() => ({ key, value: load() }));
  // anderes Projekt aktiv: dessen Stand laden
  if (box.key !== key) {
    const next = { key, value: load() };
    setBox(next);
  }
  const state = box.value;
  // Stand wurde von außen ersetzt (wiederhergestellt, Projekt-Schritt …): neu laden statt mit dem alten zu überschreiben
  useEffect(() => {
    const h = (e: Event) => { if ((e as CustomEvent<string>).detail === moduleId) setBox({ key: draftKeyFor(moduleId, draftScope(moduleId)), value: load() }); };
    window.addEventListener(DRAFT_EVENT, h);
    return () => window.removeEventListener(DRAFT_EVENT, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId]);
  useEffect(() => {
    writeDraftKey(box.key, box.value);
  }, [box]);
  const setState = useCallback((v: T | ((s: T) => T)) => setBox((b) => ({ key: b.key, value: typeof v === 'function' ? (v as (s: T) => T)(b.value) : v })), []);
  const patch = useCallback((p: Partial<T>) => setBox((b) => ({ key: b.key, value: { ...b.value, ...p } })), []);
  // Zurücksetzen sichert den bisherigen Stand – „Früheren Stand wiederherstellen“ holt ihn zurück
  const reset = useCallback(() => { replaceDraft(moduleId, defaults, 'Zurückgesetzt'); setBox((b) => ({ key: b.key, value: defaults })); }, [moduleId, defaults]);
  return { state, setState, patch, reset };
}
