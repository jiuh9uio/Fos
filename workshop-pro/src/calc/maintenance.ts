/**
 * Wartungs- und Prüffristen. Reine Datumslogik (Tagesgenauigkeit, lokale Kalendertage).
 *   nächste Fälligkeit = letzte Durchführung + Intervall
 *   Status: offen (noch nie durchgeführt) · überfällig · fällig (innerhalb der Vorwarnzeit) · ok
 */
export interface DueTask { id: string; title: string; intervalDays: number; lastDone: string }
export type DueStatus = 'offen' | 'ueberfaellig' | 'faellig' | 'ok';
export interface DueInfo { status: DueStatus; nextDue: string | null; daysLeft: number | null }

const DAY = 86400000;
/** ISO-Datum (JJJJ-MM-TT) → UTC-Mitternacht; ungültig → NaN */
export function parseDay(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return NaN;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  return d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? t : NaN;
}
export const formatDay = (t: number) => new Date(t).toISOString().slice(0, 10);
export function addDays(iso: string, days: number): string {
  const t = parseDay(iso);
  return Number.isNaN(t) ? '' : formatDay(t + Math.round(days) * DAY);
}
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function dueInfo(task: DueTask, todayIso: string, warnDays = 14): DueInfo {
  const last = parseDay(task.lastDone);
  const now = parseDay(todayIso);
  if (Number.isNaN(last) || !(task.intervalDays > 0)) return { status: 'offen', nextDue: null, daysLeft: null };
  const next = last + Math.round(task.intervalDays) * DAY;
  const daysLeft = Math.round((next - now) / DAY);
  return { status: daysLeft < 0 ? 'ueberfaellig' : daysLeft <= warnDays ? 'faellig' : 'ok', nextDue: formatDay(next), daysLeft };
}

export const DUE_LABEL: Record<DueStatus, string> = { offen: 'noch nie durchgeführt', ueberfaellig: 'überfällig', faellig: 'bald fällig', ok: 'in Ordnung' };
const RANK: Record<DueStatus, number> = { ueberfaellig: 0, offen: 1, faellig: 2, ok: 3 };

export interface DueRow<A> { asset: A; task: DueTask; info: DueInfo }
/** Alle Aufgaben aller Geräte, dringendste zuerst. */
export function dueList<A extends { tasks: DueTask[] }>(assets: A[], todayIso: string, warnDays = 14): DueRow<A>[] {
  return assets
    .flatMap((asset) => asset.tasks.map((task) => ({ asset, task, info: dueInfo(task, todayIso, warnDays) })))
    .sort((a, b) => RANK[a.info.status] - RANK[b.info.status] || (a.info.daysLeft ?? 0) - (b.info.daysLeft ?? 0));
}

export const INTERVAL_PRESETS: { label: string; days: number }[] = [
  { label: 'wöchentlich', days: 7 }, { label: 'monatlich', days: 30 }, { label: 'vierteljährlich', days: 91 },
  { label: 'halbjährlich', days: 182 }, { label: 'jährlich', days: 365 }, { label: 'alle 2 Jahre', days: 730 }, { label: 'alle 4 Jahre', days: 1461 },
];

/**
 * Ist das eine Prüfung oder Kalibrierung (braucht ein Ergebnis „bestanden / nicht bestanden“) – oder eine einfache Wartung,
 * die sich mit einem Tipp abhaken lässt? Messgeräte werden kalibriert; sonst entscheidet der Aufgabentitel.
 */
export function needsResult(assetKind: string, taskTitle: string): boolean {
  return assetKind === 'messgeraet' || /prüf|pruef|dguv|vde|uvv|kalibr|tüv|tuev/i.test(taskTitle);
}
