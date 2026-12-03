/**
 * Neustart-Timer fürs Internet (aus dem Hotel-PMS übernommen und erweitert) – reine Logik, ohne Speicher und Oberfläche.
 *
 * Ablauf: Nach „Verbindung neu aufbauen“ oder „Router neu starten“ prüft das Programm alle paar Sekunden, ob das Internet
 * erreichbar ist. War es zwischendurch weg und ist wieder da, wird die Dauer (Start bis zur ersten erfolgreichen Prüfung)
 * als Messwert gespeichert. Aus den Messwerten entsteht die Schätzung für das nächste Mal – je mehr Messungen, desto genauer.
 */

export type RestartKind = 'reconnect' | 'reboot';
export const RESTART_KINDS: { id: RestartKind; label: string; doing: string; hint: string }[] = [
  { id: 'reconnect', label: 'Verbindung neu aufbauen', doing: 'Die Internetverbindung wird neu aufgebaut', hint: 'nur die Internetverbindung, WLAN bleibt an' },
  { id: 'reboot', label: 'Router neu starten', doing: 'Der Router startet neu', hint: 'ganze FRITZ!Box bzw. Router – auch „Stecker ziehen“' },
];
/** Startwerte ohne eigene Messung – grobe Schätzung (wie im PMS), keine Herstellerangabe. */
export const DEFAULT_SEC: Record<RestartKind, number> = { reconnect: 45, reboot: 240 };
/** Prüfabstand während des Timers */
export const CHECK_EVERY_SEC = 5;
/** Nach so langer Zeit gibt der Timer auf (Störung beim Anbieter o. Ä.) */
export const GIVE_UP_SEC = 30 * 60;
/** Für die Schätzung zählen nur die jüngsten Messungen (Leitung und Gerät ändern sich mit der Zeit). */
export const USE_LAST = 20;
export const MAX_SAMPLES = 200;

export interface RestartSample { id: string; kind: RestartKind; sec: number; at: string; device?: string }
export interface RestartRun {
  kind: RestartKind; startedAt: number;
  /** Internet war seit dem Start mindestens einmal weg */
  sawOffline: boolean;
  lastCheck: number | null; lastOnline: boolean | null; checks: number;
  /** Ergebnis, sobald fertig */
  done?: { sec: number; recorded: boolean; reason: 'wieder-da' | 'nie-weg' | 'aufgegeben' };
}

export const isKind = (k: unknown): k is RestartKind => k === 'reconnect' || k === 'reboot';

export interface Estimate {
  sec: number;
  /** wie viele eigene Messungen eingeflossen sind (0 = Startwert) */
  n: number;
  /** schnellste und längste eigene Messung */
  min: number | null; max: number | null;
  /** wie sicher: „Startwert“, „grob“ (1–2), „ordentlich“ (3–5), „genau“ (ab 6) */
  quality: 'startwert' | 'grob' | 'ordentlich' | 'genau';
}

/**
 * Schätzung aus den eigenen Messungen: Durchschnitt der letzten 20.
 * Ab 5 Messungen bleiben der schnellste und der langsamste Wert außen vor, damit ein Ausreißer
 * (z. B. eine Störung beim Anbieter während des Neustarts) die Schätzung nicht verzieht.
 */
export function estimate(kind: RestartKind, samples: RestartSample[]): Estimate {
  const mine = samples.filter((s) => s.kind === kind && s.sec > 0).sort((a, b) => a.at.localeCompare(b.at)).slice(-USE_LAST).map((s) => s.sec);
  if (!mine.length) return { sec: DEFAULT_SEC[kind], n: 0, min: null, max: null, quality: 'startwert' };
  const sorted = [...mine].sort((a, b) => a - b);
  const used = sorted.length >= 5 ? sorted.slice(1, -1) : sorted;
  const sec = Math.round(used.reduce((s, x) => s + x, 0) / used.length);
  const n = mine.length;
  return { sec, n, min: sorted[0], max: sorted.at(-1)!, quality: n >= 6 ? 'genau' : n >= 3 ? 'ordentlich' : 'grob' };
}
export const QUALITY_TEXT: Record<Estimate['quality'], string> = {
  startwert: 'erste grobe Schätzung – wird ab der ersten Messung genauer',
  grob: 'noch grob', ordentlich: 'schon ziemlich genau', genau: 'genau',
};

/** Nächster Zustand nach einer Prüfung. `est` = geschätzte Dauer in Sekunden. */
export function afterCheck(run: RestartRun, online: boolean, now: number, est: number): RestartRun {
  if (run.done) return run;
  const elapsed = Math.max(0, (now - run.startedAt) / 1000);
  const next: RestartRun = { ...run, lastCheck: now, lastOnline: online, checks: run.checks + 1, sawOffline: run.sawOffline || !online };
  if (!online) return elapsed >= GIVE_UP_SEC ? { ...next, done: { sec: Math.round(elapsed), recorded: false, reason: 'aufgegeben' } } : next;
  // Wieder da nach einer Unterbrechung: das ist der Messwert.
  if (next.sawOffline) return { ...next, done: { sec: Math.max(1, Math.round(elapsed)), recorded: true, reason: 'wieder-da' } };
  // Nie weg gewesen (z. B. Tablet hat aufs Mobilnetz gewechselt, oder Neustart noch nicht begonnen): nach der üblichen Zeit
  // bzw. spätestens nach 2 Minuten ohne Unterbrechung beenden – ohne Messwert, weil keine Unterbrechung zu sehen war.
  if (elapsed >= Math.max(est, 120)) return { ...next, done: { sec: Math.round(elapsed), recorded: false, reason: 'nie-weg' } };
  return next;
}

/** Anzeige: Fortschritt 0–1, Restzeit, Hinweisstufe. */
export function progress(run: RestartRun, now: number, est: number) {
  const elapsed = Math.max(0, (now - run.startedAt) / 1000);
  const left = est - elapsed;
  return { elapsed, left, share: Math.min(1, elapsed / est), late: left <= 0, veryLate: elapsed > est * 3 };
}

export const mmss = (sec: number) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** „45 Sekunden“, „4 Minuten“, „3 Min. 20 Sek.“ */
export function durText(sec: number): string {
  const s = Math.max(0, Math.round(sec)), m = Math.floor(s / 60), r = s % 60;
  if (m === 0) return `${s} Sekunden`;
  if (r === 0) return m === 1 ? '1 Minute' : `${m} Minuten`;
  return `${m} Min. ${r} Sek.`;
}

export function addSample(samples: RestartSample[], s: RestartSample): RestartSample[] {
  return [...samples, s].sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_SAMPLES);
}
