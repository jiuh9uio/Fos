/**
 * Wiederkehrende Termine für den Hausmeister-Plan – reine Funktionen ohne Zeitzonen-Fallen.
 * Alle Daten sind lokale Kalendertage im Format YYYY-MM-DD; gerechnet wird intern über UTC-Mitternacht,
 * damit Sommer-/Winterzeit keine Tage verschluckt.
 */

export type RuleKind = 'daily' | 'weekdays' | 'weekly' | 'everyNWeeks' | 'monthly' | 'everyNMonths' | 'yearly';
export const RULE_KINDS: RuleKind[] = ['daily', 'weekdays', 'weekly', 'everyNWeeks', 'monthly', 'everyNMonths', 'yearly'];
export const RULE_LABEL: Record<RuleKind, string> = {
  daily: 'Täglich',
  weekdays: 'An bestimmten Wochentagen',
  weekly: 'Wöchentlich',
  everyNWeeks: 'Alle paar Wochen',
  monthly: 'Monatlich',
  everyNMonths: 'Alle paar Monate',
  yearly: 'Jährlich',
};

/**
 * Wiederholungsregel.
 * - `weekdays`: ISO-Wochentage 1 = Montag … 7 = Sonntag (für Wochen-Regeln)
 * - `interval`: alle N Wochen bzw. Monate
 * - `day`: Tag im Monat 1–31; gibt es ihn im Monat nicht, gilt der letzte Tag des Monats
 */
export interface Rule { kind: RuleKind; interval: number; weekdays: number[]; day: number }

export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MONTH_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const DAY_MS = 86400000;

// ───────── Datumshelfer ─────────

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;

export const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInMonth = (y: number, m: number) => [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

/** Gültiges Datum YYYY-MM-DD? (prüft auch 30. Februar u. Ä.) */
export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function parts(s: string): { y: number; m: number; d: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
}

const toUtc = (s: string) => { const { y, m, d } = parts(s); return Date.UTC(y, m - 1, d); };
const fromUtc = (t: number) => { const x = new Date(t); return ymd(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };

/** Heutiges lokales Datum. */
export const todayStr = (now = new Date()) => ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
export const addDays = (s: string, n: number) => fromUtc(toUtc(s) + n * DAY_MS);
/** Ganze Tage von a nach b (b später → positiv). */
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
/** ISO-Wochentag: 1 = Montag … 7 = Sonntag. */
export const weekday = (s: string) => ((new Date(toUtc(s)).getUTCDay() + 6) % 7) + 1;
/** Montag der Woche, in der das Datum liegt. */
export const mondayOf = (s: string) => addDays(s, 1 - weekday(s));
export const maxDate = (a: string, b: string) => (a > b ? a : b);

/** Datum im Monat mit Kappung auf das Monatsende (31. → 30./28./29.). */
export function clampedDate(y: number, m: number, day: number): string {
  return ymd(y, m, Math.min(Math.max(1, day), daysInMonth(y, m)));
}
/** Monate addieren; der Tag wird aufs Monatsende gekappt (31.01. + 1 Monat = 28./29.02.). */
export function addMonths(s: string, n: number, day = parts(s).d): string {
  const { y, m } = parts(s);
  const idx = y * 12 + (m - 1) + n;
  return clampedDate(Math.floor(idx / 12), (idx % 12) + 1, day);
}

/** Kurz: „Mi., 25.11.“ */
export function fmtDay(s: string): string {
  const { m, d } = parts(s);
  return `${WEEKDAY_SHORT[weekday(s) - 1]}., ${pad(d)}.${pad(m)}.`;
}
/** Lang: „25.11.2026“ */
export function fmtDate(s: string): string {
  const { y, m, d } = parts(s);
  return `${pad(d)}.${pad(m)}.${y}`;
}
/** „heute“, „morgen“, „gestern“ oder „Mi., 25.11.“ */
export function relDay(s: string, today: string): string {
  const n = daysBetween(today, s);
  return n === 0 ? 'heute' : n === 1 ? 'morgen' : n === -1 ? 'gestern' : n === 2 ? 'übermorgen' : fmtDay(s);
}

// ───────── Regeln ─────────

const MONTH_KIND: Record<RuleKind, boolean> = { daily: false, weekdays: false, weekly: false, everyNWeeks: false, monthly: true, everyNMonths: true, yearly: true };
export const isMonthRule = (k: RuleKind) => MONTH_KIND[k];

/** Regel aus beliebigen (z. B. gespeicherten) Daten reparieren. Fehlende Werte kommen aus dem Startdatum. */
export function normalizeRule(raw: unknown, start: string): Rule {
  const r = (raw ?? {}) as Partial<Rule>;
  const kind: RuleKind = RULE_KINDS.includes(r.kind as RuleKind) ? (r.kind as RuleKind) : 'weekly';
  const int = (v: unknown, min: number, max: number, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fb);
  const startDay = isDate(start) ? parts(start).d : 1;
  const startWd = isDate(start) ? weekday(start) : 1;
  let weekdays = Array.isArray(r.weekdays) ? [...new Set(r.weekdays.filter((w) => Number.isInteger(w) && w >= 1 && w <= 7))].sort((a, b) => a - b) : [];
  let interval = int(r.interval, 1, 99, kind === 'everyNWeeks' || kind === 'everyNMonths' ? 2 : 1);
  let day = int(r.day, 1, 31, startDay);
  switch (kind) {
    case 'daily': weekdays = [1, 2, 3, 4, 5, 6, 7]; interval = 1; break;
    case 'weekdays': if (!weekdays.length) weekdays = [startWd]; interval = 1; break;
    case 'weekly': weekdays = [weekdays[0] ?? startWd]; interval = 1; break;
    case 'everyNWeeks': if (!weekdays.length) weekdays = [startWd]; break;
    case 'monthly': interval = 1; break;
    case 'everyNMonths': break;
    case 'yearly': interval = 12; day = startDay; break;
  }
  return { kind, interval, weekdays, day };
}

/** Bequemer Bau einer Regel, z. B. rule('everyNWeeks', '2026-01-05', { interval: 2 }). */
export const rule = (kind: RuleKind, start: string, p: Partial<Omit<Rule, 'kind'>> = {}): Rule => normalizeRule({ kind, ...p }, start);

/** Fällt die Regel (mit Startdatum) auf diesen Tag? Vor dem Start nie. */
export function occursOn(r: Rule, start: string, date: string): boolean {
  if (date < start) return false;
  if (!isMonthRule(r.kind)) {
    if (!r.weekdays.includes(weekday(date))) return false;
    const weeks = daysBetween(mondayOf(start), mondayOf(date)) / 7;
    return weeks % Math.max(1, r.interval) === 0;
  }
  const s = parts(start), x = parts(date);
  const months = (x.y - s.y) * 12 + (x.m - s.m);
  const n = r.kind === 'yearly' ? 12 : Math.max(1, r.interval);
  if (months % n !== 0) return false;
  const day = r.kind === 'yearly' ? s.d : r.day;
  if (r.kind === 'yearly' && x.m !== s.m) return false;
  return date === clampedDate(x.y, x.m, day);
}

/** Erster Termin am oder nach `from` (nie vor dem Startdatum). */
export function nextOccurrence(r: Rule, start: string, from: string): string {
  const f = maxDate(from, start);
  if (!isMonthRule(r.kind)) {
    const n = Math.max(1, r.interval);
    // höchstens n Wochen absuchen – dann ist garantiert ein Treffer dabei
    for (let i = 0; i < 7 * n + 7; i++) {
      const d = addDays(f, i);
      if (occursOn(r, start, d)) return d;
    }
    return addDays(f, 7 * n); // nicht erreichbar bei gültiger Regel
  }
  const s = parts(start), x = parts(f);
  const n = r.kind === 'yearly' ? 12 : Math.max(1, r.interval);
  const day = r.kind === 'yearly' ? s.d : r.day;
  const base = s.y * 12 + (s.m - 1);
  let k = Math.max(0, Math.ceil((x.y * 12 + (x.m - 1) - base) / n));
  for (let guard = 0; guard < 4; guard++, k++) {
    const idx = base + k * n;
    const cand = clampedDate(Math.floor(idx / 12), (idx % 12) + 1, day);
    if (cand >= f) return cand;
  }
  return f; // nicht erreichbar
}

/** Die nächsten `count` Termine ab `from`. */
export function upcoming(r: Rule, start: string, from: string, count: number): string[] {
  const out: string[] = [];
  let d = from;
  for (let i = 0; i < count; i++) {
    const n = nextOccurrence(r, start, d);
    out.push(n);
    d = addDays(n, 1);
  }
  return out;
}

/** Alle Termine im Zeitraum [from, to]. */
export function occurrencesBetween(r: Rule, start: string, from: string, to: string): string[] {
  const out: string[] = [];
  let d = nextOccurrence(r, start, from);
  while (d <= to && out.length < 400) {
    out.push(d);
    d = nextOccurrence(r, start, addDays(d, 1));
  }
  return out;
}

// ───────── Fälligkeit einer Aufgabe ─────────

/**
 * Stand einer Aufgabe: Startdatum, Regel und „erledigt bis“ (alle Termine bis einschließlich dieses Tages sind
 * erledigt oder übersprungen).
 */
export interface Schedule { rule: Rule; start: string; doneThrough?: string }

/** Nächster offener Termin: der erste Termin nach „erledigt bis“. Überfällige Termine bleiben stehen, bis sie erledigt sind. */
export function nextDue(s: Schedule): string {
  const from = s.doneThrough && s.doneThrough >= s.start ? addDays(s.doneThrough, 1) : s.start;
  return nextOccurrence(s.rule, s.start, from);
}

/**
 * Neuer Stand „erledigt bis“, wenn heute (am Tag `on`) erledigt oder übersprungen wird:
 * Mehrere verpasste Termine zählen zusammen als einer; wer vorzeitig erledigt, erledigt den nächsten Termin.
 * Danach ergibt sich die nächste Fälligkeit wieder aus der Regel.
 */
export function completeThrough(s: Schedule, on: string): string {
  return maxDate(on, nextDue(s));
}

export type DueState = 'ueberfaellig' | 'heute' | 'morgen' | 'woche' | 'spaeter';
export function dueState(due: string, today: string): DueState {
  const n = daysBetween(today, due);
  return n < 0 ? 'ueberfaellig' : n === 0 ? 'heute' : n === 1 ? 'morgen' : n <= 6 ? 'woche' : 'spaeter';
}
/** Tage überfällig (0, wenn nicht überfällig). */
export const overdueDays = (due: string, today: string) => Math.max(0, daysBetween(due, today));

// ───────── Klartext ─────────

const listDe = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} und ${xs[xs.length - 1]}`);

/** Regel in Alltagssprache, z. B. „Alle 2 Wochen am Montag“. */
export function describeRule(r: Rule, start: string): string {
  const longDay = r.day > 28 ? ` (in kürzeren Monaten am letzten Tag)` : '';
  switch (r.kind) {
    case 'daily': return 'Täglich';
    case 'weekdays': {
      const w = r.weekdays;
      if (w.length === 7) return 'Täglich';
      if (w.join() === '1,2,3,4,5') return 'Werktags (Mo–Fr)';
      if (w.join() === '6,7') return 'Am Wochenende (Sa und So)';
      return `Jeden ${listDe(w.map((x) => WEEKDAY_SHORT[x - 1]))}`;
    }
    case 'weekly': return `Wöchentlich am ${WEEKDAY_LONG[r.weekdays[0] - 1]}`;
    case 'everyNWeeks': return `${r.interval === 1 ? 'Jede Woche' : `Alle ${r.interval} Wochen`} am ${listDe(r.weekdays.map((x) => WEEKDAY_LONG[x - 1]))}`;
    case 'monthly': return `Monatlich am ${r.day}.${longDay}`;
    case 'everyNMonths': return `${r.interval === 1 ? 'Jeden Monat' : `Alle ${r.interval} Monate`} am ${r.day}.${longDay}`;
    case 'yearly': {
      const { m, d } = parts(start);
      return m === 2 && d === 29 ? 'Jährlich am 29. Februar (sonst am 28. Februar)' : `Jährlich am ${d}. ${MONTH_LONG[m - 1]}`;
    }
  }
}
