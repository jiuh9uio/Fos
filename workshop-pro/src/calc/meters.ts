/**
 * Zählerstände: reine Rechenfunktionen (ohne Oberfläche, ohne Speicher).
 * Datum immer als Kalendertag „JJJJ-MM-TT“. Es gibt hier bewusst keine Richt- oder Vergleichswerte –
 * Auffälligkeiten werden nur gegenüber der eigenen Historie eines Zählers bewertet.
 */

export type MeterKind = 'strom' | 'wasser_kalt' | 'wasser_warm' | 'gas' | 'waerme' | 'oel' | 'sonstiges';
export const METER_KINDS: { id: MeterKind; label: string; unit: string }[] = [
  { id: 'strom', label: 'Strom', unit: 'kWh' },
  { id: 'wasser_kalt', label: 'Wasser kalt', unit: 'm³' },
  { id: 'wasser_warm', label: 'Wasser warm', unit: 'm³' },
  { id: 'gas', label: 'Gas', unit: 'm³' },
  { id: 'waerme', label: 'Wärme', unit: 'kWh' },
  { id: 'oel', label: 'Öl', unit: 'Liter' },
  { id: 'sonstiges', label: 'Sonstiges', unit: '' },
];
export const kindLabel = (k: MeterKind) => METER_KINDS.find((x) => x.id === k)?.label ?? 'Sonstiges';
export const defaultUnit = (k: MeterKind) => METER_KINDS.find((x) => x.id === k)?.unit ?? '';

export type ReadInterval = 'keins' | 'woche' | 'monat' | 'quartal' | 'halbjahr' | 'jahr';
export const READ_INTERVALS: { id: ReadInterval; label: string }[] = [
  { id: 'keins', label: 'Ohne feste Frist' },
  { id: 'woche', label: 'Wöchentlich' },
  { id: 'monat', label: 'Monatlich' },
  { id: 'quartal', label: 'Vierteljährlich' },
  { id: 'halbjahr', label: 'Halbjährlich' },
  { id: 'jahr', label: 'Jährlich' },
];

export interface Reading {
  id: string;
  date: string;
  value: number;
  note: string;
  createdAt: string;
  /** Zählerwechsel: `value` ist der Anfangsstand des neuen Zählers. */
  swap?: boolean;
  /** beim Zählerwechsel: letzter Stand des alten Zählers (falls abgelesen) */
  oldEnd?: number;
  /** Zählerüberlauf: Zählwerk springt nach dem Höchststand auf 0; Wert = Umfang des Zählwerks (z. B. 100000 bei fünf Stellen) */
  rollover?: number;
}

export interface Interval {
  from: Reading;
  to: Reading;
  days: number;
  /** Verbrauch im Zeitraum; null = nicht bestimmbar (Zählerwechsel ohne Endstand, unstimmige Werte) */
  amount: number | null;
  /** Verbrauch pro Tag; null bei 0 Tagen oder unbekanntem Verbrauch */
  perDay: number | null;
  swap: boolean;
  /** Stand ist kleiner als vorher, ohne Zählerwechsel → nicht gewertet */
  invalid: boolean;
}

const DAY = 86400000;
/** Gültiger Kalendertag „JJJJ-MM-TT“ – auch 30. Februar u. Ä. werden abgelehnt. */
const isDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};
export { isDate as isIsoDate };

/** Kalendertag als fortlaufende Tageszahl (UTC, damit Sommerzeit nicht stört). */
export function dayNum(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
export function fromDayNum(n: number): string {
  return new Date(n * DAY).toISOString().slice(0, 10);
}
export const daysBetween = (a: string, b: string) => dayNum(b) - dayNum(a);
/** Heutiges Datum in Ortszeit als „JJJJ-MM-TT“. */
export { todayIso } from '../core/date';
export const fmtDate = (iso: string) => (isDate(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : iso);
const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const monthShort = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym;
export const monthLong = (ym: string) => `${MONTHS_LONG[Number(ym.slice(5, 7)) - 1] ?? ''} ${ym.slice(0, 4)}`;

/** Kalendermonate addieren; Tag wird auf das Monatsende begrenzt (31.01. + 1 Monat → 28./29.02.). */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12), nm = total % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
export function addInterval(iso: string, iv: ReadInterval): string | null {
  switch (iv) {
    case 'woche': return fromDayNum(dayNum(iso) + 7);
    case 'monat': return addMonths(iso, 1);
    case 'quartal': return addMonths(iso, 3);
    case 'halbjahr': return addMonths(iso, 6);
    case 'jahr': return addMonths(iso, 12);
    default: return null;
  }
}

/** Ablesungen chronologisch (bei gleichem Datum in Erfassungsreihenfolge). */
export function sortReadings(rs: Reading[]): Reading[] {
  return [...rs].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

/** Zeiträume zwischen aufeinanderfolgenden Ablesungen mit Verbrauch. Über einen Zählerwechsel wird nie negativ gerechnet. */
export function intervals(readings: Reading[]): Interval[] {
  const rs = sortReadings(readings);
  const out: Interval[] = [];
  for (let i = 1; i < rs.length; i++) {
    const a = rs[i - 1], b = rs[i];
    const days = Math.max(0, daysBetween(a.date, b.date));
    let amount: number | null;
    let invalid = false;
    if (b.swap) {
      // alter Zähler: vom letzten Stand bis zu seinem Endstand; neuer Zähler beginnt bei b.value
      amount = typeof b.oldEnd === 'number' && b.oldEnd >= a.value ? b.oldEnd - a.value : null;
    } else if (b.value < a.value && b.rollover && a.value < b.rollover) {
      // Überlauf: bis zum Höchststand, dann ab 0 weiter
      amount = b.rollover - a.value + b.value;
    } else if (b.value < a.value) {
      amount = null;
      invalid = true;
    } else {
      amount = b.value - a.value;
    }
    out.push({ from: a, to: b, days, amount, perDay: amount !== null && days > 0 ? amount / days : null, swap: !!b.swap, invalid });
  }
  return out;
}

export type PlausiIssue =
  | { kind: 'kleiner'; prev: Reading }
  | { kind: 'groesser_als_spaeter'; next: Reading }
  | { kind: 'zukunft' }
  | { kind: 'endstand_kleiner'; prev: Reading };

/**
 * Plausibilität einer neuen Ablesung gegenüber den vorhandenen.
 * „kleiner“ → in der Oberfläche Zählerwechsel anbieten.
 */
export function checkReading(readings: Reading[], date: string, value: number, opts: { swap?: boolean; oldEnd?: number; today?: string } = {}): PlausiIssue[] {
  const rs = sortReadings(readings);
  const issues: PlausiIssue[] = [];
  const prev = [...rs].reverse().find((r) => r.date <= date);
  const next = rs.find((r) => r.date > date);
  if (opts.today && date > opts.today) issues.push({ kind: 'zukunft' });
  if (prev) {
    if (opts.swap) {
      if (typeof opts.oldEnd === 'number' && opts.oldEnd < prev.value) issues.push({ kind: 'endstand_kleiner', prev });
    } else if (value < prev.value) issues.push({ kind: 'kleiner', prev });
  }
  if (next && !next.swap && value > next.value) issues.push({ kind: 'groesser_als_spaeter', next });
  return issues;
}

export interface MonthAmount { month: string; amount: number; /** Tage im Monat, die durch Ablesungen abgedeckt sind */ days: number; daysInMonth: number; complete: boolean }

const monthOf = (dn: number) => fromDayNum(dn).slice(0, 7);
const daysInMonth = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();

/**
 * Verbrauch tagesanteilig auf Kalendermonate verteilen: der Verbrauch eines Zeitraums wird gleichmäßig
 * auf seine Tage [von, bis) gelegt. Zeiträume mit unbekanntem Verbrauch zählen nicht als abgedeckt.
 */
export function monthly(ivs: Interval[]): MonthAmount[] {
  const map = new Map<string, { amount: number; days: number }>();
  const add = (ym: string, amount: number, days: number) => {
    const e = map.get(ym) ?? { amount: 0, days: 0 };
    e.amount += amount; e.days += days;
    map.set(ym, e);
  };
  for (const iv of ivs) {
    if (iv.amount === null) continue;
    const start = dayNum(iv.from.date), end = dayNum(iv.to.date);
    if (end <= start) { add(iv.to.date.slice(0, 7), iv.amount, 0); continue; }
    const perDay = iv.amount / (end - start);
    let d = start;
    while (d < end) {
      const ym = monthOf(d);
      const nextMonth = dayNum(addMonths(`${ym}-01`, 1));
      const stop = Math.min(end, nextMonth);
      add(ym, perDay * (stop - d), stop - d);
      d = stop;
    }
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, e]) => {
    const dim = daysInMonth(month);
    return { month, amount: e.amount, days: Math.min(e.days, dim), daysInMonth: dim, complete: e.days >= dim };
  });
}

export interface YearAmount { year: string; amount: number; /** Tage des Jahres, die durch Ablesungen abgedeckt sind */ days: number; daysInYear: number; complete: boolean }
/** Verbrauch je Kalenderjahr aus den Monatswerten. „complete" nur, wenn jeder Tag des Jahres durch Ablesungen abgedeckt ist. */
export function yearly(months: MonthAmount[]): YearAmount[] {
  const map = new Map<string, { amount: number; days: number; full: number }>();
  for (const m of months) {
    const y = m.month.slice(0, 4), e = map.get(y) ?? { amount: 0, days: 0, full: 0 };
    e.amount += m.amount; e.days += m.days; if (m.complete) e.full += 1;
    map.set(y, e);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([year, e]) => {
    const diy = Number(year) % 4 === 0 && (Number(year) % 100 !== 0 || Number(year) % 400 === 0) ? 366 : 365;
    return { year, amount: e.amount, days: e.days, daysInYear: diy, complete: e.full === 12 };
  });
}

export const prevYearMonth = (ym: string) => `${Number(ym.slice(0, 4)) - 1}-${ym.slice(5, 7)}`;

/** Vergleich mit dem Vorjahresmonat – nur wenn beide Monate vollständig durch Ablesungen abgedeckt sind. */
export function compareYear(months: MonthAmount[], month: string): { current: MonthAmount; previous: MonthAmount; diff: number; pct: number | null } | null {
  const current = months.find((m) => m.month === month);
  const previous = months.find((m) => m.month === prevYearMonth(month));
  if (!current || !previous || !current.complete || !previous.complete) return null;
  const diff = current.amount - previous.amount;
  return { current, previous, diff, pct: previous.amount > 0 ? (diff / previous.amount) * 100 : null };
}

/** Letzter vollständig abgedeckter Monat. */
export const lastCompleteMonth = (months: MonthAmount[]) => [...months].reverse().find((m) => m.complete);

export interface Anomaly { latest: Interval; avgPerDay: number; ratio: number; flag: 'hoch' | 'niedrig' | null; /** Vergleich mit derselben Jahreszeit im Vorjahr oder mit dem Durchschnitt aller früheren Zeiträume */ basis: 'vorjahr' | 'gesamt' }

/**
 * Auffälligkeit nur gegenüber der eigenen Historie: Verbrauch pro Tag im letzten Zeitraum im Verhältnis
 * zum Durchschnitt aller früheren Zeiträume dieses Zählers. `factor` legt der Nutzer selbst fest (> 1).
 */
export function anomaly(ivs: Interval[], factor: number): Anomaly | null {
  const usable = ivs.filter((iv) => iv.amount !== null && iv.days > 0);
  if (usable.length < 2 || !(factor > 1)) return null;
  const latest = usable[usable.length - 1];
  const hist = usable.slice(0, -1);
  // Jahreszeit: Heizung und Warmwasser schwanken übers Jahr. Ist derselbe Zeitraum im Vorjahr zu mindestens 70 %
  // durch Ablesungen abgedeckt, wird damit verglichen – sonst mit dem Durchschnitt aller früheren Zeiträume.
  const wFrom = addMonths(latest.from.date, -12), wTo = addMonths(latest.to.date, -12), wDays = daysBetween(wFrom, wTo);
  let cov = 0, amt = 0;
  for (const iv of hist) {
    const a = iv.from.date > wFrom ? iv.from.date : wFrom, b = iv.to.date < wTo ? iv.to.date : wTo;
    const d = daysBetween(a, b);
    if (d > 0) { cov += d; amt += (iv.perDay as number) * d; }
  }
  const season = wDays > 0 && cov >= 0.7 * wDays;
  const days = hist.reduce((a, iv) => a + iv.days, 0);
  const avgPerDay = season ? amt / cov : hist.reduce((a, iv) => a + (iv.amount as number), 0) / days;
  const basis: Anomaly['basis'] = season ? 'vorjahr' : 'gesamt';
  const cur = latest.perDay as number;
  if (avgPerDay === 0) return { latest, avgPerDay, ratio: cur > 0 ? Infinity : 1, flag: cur > 0 ? 'hoch' : null, basis };
  const ratio = cur / avgPerDay;
  return { latest, avgPerDay, ratio, flag: ratio >= factor ? 'hoch' : ratio <= 1 / factor ? 'niedrig' : null, basis };
}

export interface DueInfo { due: string; overdueDays: number }
/** Nächste Ablesung laut Intervall. Ohne Ablesung ist ein Zähler mit Intervall sofort fällig. */
export function nextDue(readings: Reading[], iv: ReadInterval, today: string): DueInfo | null {
  if (iv === 'keins') return null;
  const rs = sortReadings(readings);
  const last = rs[rs.length - 1];
  const due = last ? addInterval(last.date, iv) : today;
  if (!due) return null;
  return { due, overdueDays: daysBetween(due, today) };
}

/** Zahl für CSV: deutsches Dezimalkomma, ohne Tausenderpunkte. */
export function csvNum(v: number | null | undefined, decimals = 3): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '';
  const f = 10 ** decimals;
  return String(Math.round(v * f) / f).replace('.', ',');
}
const csvCell = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export interface CsvMeter { name: string; number: string; kind: MeterKind; unit: string; place: string; readings: Reading[] }
/** CSV der Ablesungen (Trennzeichen „;“, Dezimalkomma, mit BOM für Excel). */
export function readingsCsv(meters: CsvMeter[]): string {
  const head = ['Zähler', 'Zählernummer', 'Art', 'Einheit', 'Ort', 'Datum', 'Stand', 'Verbrauch seit letzter Ablesung', 'Tage', 'Verbrauch pro Tag', 'Zählerwechsel', 'Endstand alter Zähler', 'Notiz'];
  const rows: string[][] = [head];
  for (const m of meters) {
    const rs = sortReadings(m.readings);
    const ivs = intervals(rs);
    rs.forEach((r, i) => {
      const iv = i > 0 ? ivs[i - 1] : undefined;
      rows.push([m.name, m.number, kindLabel(m.kind), m.unit, m.place, fmtDate(r.date), csvNum(r.value), csvNum(iv?.amount), iv ? String(iv.days) : '', csvNum(iv?.perDay), r.swap ? 'ja' : '', csvNum(r.oldEnd), r.note]);
    });
  }
  return '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
