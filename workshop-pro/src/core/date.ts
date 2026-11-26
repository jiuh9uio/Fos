/** Einheitliche Datumsanzeige in der ganzen App: „05.03.2026“, „05.03.2026, 14:30“. Tage immer in Ortszeit. */
const pad = (n: number) => String(n).padStart(2, '0');

/** Heute (Ortszeit) als „JJJJ-MM-TT“. */
export const todayIso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const asDate = (v: string | number | Date): Date | null => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === 'number') return new Date(v);
  if (!v) return null;
  // reiner Kalendertag ohne Uhrzeit → Ortszeit, nicht UTC (sonst springt der Tag)
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** „05.03.2026“ – leer bei fehlendem oder ungültigem Datum. */
export function fmtDate(v: string | number | Date | null | undefined): string {
  const d = v == null ? null : asDate(v);
  return d ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : '';
}
/** „05.03.2026, 14:30“ */
export function fmtDateTime(v: string | number | Date | null | undefined): string {
  const d = v == null ? null : asDate(v);
  return d ? `${fmtDate(d)}, ${pad(d.getHours())}:${pad(d.getMinutes())}` : '';
}
