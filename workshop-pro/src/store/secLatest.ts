import { createStore } from './storage';

/** Letztes Ergebnis je Prüfart für die Übersicht – nur Zeitpunkt, Einstufung und ein kurzer Satz mit Zahlen. */
export type LatestKey = 'box' | 'ports' | 'site' | 'wifi' | 'devices' | 'mobile' | 'isolation' | 'hardware';
export interface Latest { at: string; level: 'ok' | 'achtung' | 'unbekannt'; text: string }
const KEYS: LatestKey[] = ['box', 'ports', 'site', 'wifi', 'devices', 'mobile', 'isolation', 'hardware'];
export const secLatest = createStore<Partial<Record<LatestKey, Latest>>>('wp.secLatest', {}, (raw) => {
  const out: Partial<Record<LatestKey, Latest>> = {};
  for (const k of KEYS) { const v = (raw as Record<string, Latest> | null)?.[k]; if (v && typeof v.at === 'string' && ['ok', 'achtung', 'unbekannt'].includes(v.level) && typeof v.text === 'string') out[k] = { at: v.at, level: v.level, text: v.text.slice(0, 200) }; }
  return out;
});
export const setLatest = (k: LatestKey, v: Latest) => secLatest.set({ ...secLatest.get(), [k]: v });
