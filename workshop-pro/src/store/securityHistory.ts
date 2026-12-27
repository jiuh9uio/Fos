import { createStore } from './storage';

/** Verlauf der Sicherheitsprüfungen: nur Zeitpunkt, Art und Zählung – keine Gerätelisten, keine Adressen. */
export interface SecRun { at: string; kind: 'box' | 'ports' | 'site'; ok: number; achtung: number; unbekannt: number }
export const securityHistory = createStore<{ runs: SecRun[] }>('wp.secHistory', { runs: [] }, (raw) => {
  const r = ((raw as { runs?: unknown })?.runs ?? []) as unknown[];
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  return { runs: r.filter((x): x is SecRun => !!x && typeof x === 'object' && typeof (x as SecRun).at === 'string' && ['box', 'ports', 'site'].includes((x as SecRun).kind)).map((x) => ({ at: x.at, kind: x.kind, ok: num(x.ok), achtung: num(x.achtung), unbekannt: num(x.unbekannt) })).slice(-60) };
});
export const addSecRun = (run: SecRun) => securityHistory.set({ runs: [...securityHistory.get().runs, run].slice(-60) });
