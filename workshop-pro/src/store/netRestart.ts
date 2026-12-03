/**
 * Neustart-Timer: laufender Timer und gesammelte Messwerte (Schlüssel „wp.neustart“ → in der Datensicherung).
 * Jedes Gerät (Rechner, Tablet) sammelt seine eigenen Messwerte – ein Tablet im WLAN braucht nach einem Neustart
 * meist länger als ein Rechner am Kabel.
 */
import { uid } from '../core/num';
import { addSample, afterCheck, estimate, GIVE_UP_SEC, isKind, type RestartKind, type RestartRun, type RestartSample } from '../calc/net/restart';
import { browserOnline, netApi } from './net';
import { createStore, useStore } from './storage';

export interface RestartDb { samples: RestartSample[]; run: RestartRun | null }
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function normalizeRestart(raw: unknown): RestartDb {
  const r = (raw ?? {}) as Partial<RestartDb>;
  const samples = (Array.isArray(r.samples) ? r.samples : [])
    .filter((s): s is RestartSample => !!s && typeof s.id === 'string' && isKind(s.kind) && (num(s.sec) ?? 0) > 0 && typeof s.at === 'string')
    .map((s) => ({ id: s.id, kind: s.kind, sec: Math.round(s.sec), at: s.at, ...(typeof s.device === 'string' && s.device ? { device: s.device } : {}) }));
  const run = r.run && isKind(r.run.kind) && num(r.run.startedAt) !== null ? { ...r.run, checks: num(r.run.checks) ?? 0, lastCheck: num(r.run.lastCheck), lastOnline: typeof r.run.lastOnline === 'boolean' ? r.run.lastOnline : null, sawOffline: r.run.sawOffline === true } : null;
  return { samples, run };
}

export const restartStore = createStore<RestartDb>('wp.neustart', { samples: [], run: null }, normalizeRestart);
export const useRestart = () => useStore(restartStore);

/** Timer starten (aus der FRITZ!Box-Steuerung am Rechner oder per Knopf auf dem Tablet). */
export function startRestart(kind: RestartKind, now = Date.now()) {
  restartStore.set((db) => ({ ...db, run: { kind, startedAt: now, sawOffline: false, lastCheck: null, lastOnline: null, checks: 0 } }));
}
export const stopRestart = () => restartStore.set((db) => ({ ...db, run: null }));
export const removeSample = (id: string) => restartStore.set((db) => ({ ...db, samples: db.samples.filter((s) => s.id !== id) }));

/** Laufender Timer, der nicht älter als die Aufgebe-Grenze ist (ein alter Timer aus einer Sicherung zählt nicht). */
export function activeRun(db: RestartDb, now = Date.now()): RestartRun | null {
  const r = db.run;
  if (!r) return null;
  if (!r.done && now - r.startedAt > (GIVE_UP_SEC + 60) * 1000) return null;
  return r;
}

/** Eine Prüfung ausführen und das Ergebnis eintragen. Am Rechner über das Windows-Programm, sonst über den Browser. */
export async function checkOnce(check?: () => Promise<boolean>, device = ''): Promise<RestartRun | null> {
  const run = activeRun(restartStore.get());
  if (!run || run.done) return run;
  let online = false;
  try {
    if (check) online = await check();
    else { const api = netApi(); online = api ? !!(await api.status()).value?.online : (await browserOnline()).online; }
  } catch { online = false; }
  const cur = restartStore.get().run;
  // Zwischendurch gestoppt oder neu gestartet → Ergebnis verwerfen
  if (!cur || cur.startedAt !== run.startedAt || cur.done) return cur;
  const now = Date.now();
  const next = afterCheck(cur, online, now, estimate(cur.kind, restartStore.get().samples).sec);
  restartStore.set((db) => {
    let samples = db.samples;
    if (next.done?.recorded) samples = addSample(samples, { id: uid('ns'), kind: next.kind, sec: next.done.sec, at: new Date(now).toISOString(), ...(device ? { device } : {}) });
    return { samples, run: next };
  });
  return next;
}
