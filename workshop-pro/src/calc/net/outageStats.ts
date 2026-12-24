/** Auswertung des Ausfallprotokolls: nur Rechnung über die aufgezeichneten Ausfälle, nichts wird geschätzt oder ergänzt. */
export interface OutageLike { startedAt: string; endedAt: string | null; uncertain: boolean }

const MIN = 60_000;
const clip = (o: OutageLike, from: number, now: number) => {
  const s = Math.max(new Date(o.startedAt).getTime(), from), e = Math.min(o.endedAt ? new Date(o.endedAt).getTime() : now, now);
  return e > s ? { s, e } : null;
};
export const minutesText = (min: number) => (min < 1 ? '0 Min.' : min < 60 ? `${Math.round(min)} Min.` : `${Math.floor(min / 60)} Std. ${Math.round(min % 60)} Min.`);

export interface OutageStats { count: number; totalMin: number; longestMin: number; running: boolean; uncertain: number; availability: number | null; days: number }
/** Kennzahlen für die letzten `days` Tage. Ein noch laufender Ausfall zählt bis jetzt. Verfügbarkeit = Anteil ohne Ausfall am Zeitraum (nur wenn der Zeitraum voll im Protokoll liegen kann: `since`). */
export function outageStats(list: OutageLike[], now: number, days: number): OutageStats {
  const from = now - days * 86_400_000;
  const parts = list.map((o) => ({ o, c: clip(o, from, now) })).filter((x): x is { o: OutageLike; c: { s: number; e: number } } => !!x.c);
  const lens = parts.map((x) => (x.c.e - x.c.s) / MIN);
  const total = lens.reduce((a, b) => a + b, 0);
  return { count: parts.length, totalMin: total, longestMin: Math.max(0, ...lens), running: list.some((o) => !o.endedAt), uncertain: parts.filter((x) => x.o.uncertain).length, availability: Math.max(0, 100 - (total / (days * 1440)) * 100), days };
}

/** Ausfallminuten je Woche (Montag-Beginn), jüngste zuletzt – für das Balkenbild. */
export function weeklyOutage(list: OutageLike[], now: number, weeks = 8): { start: string; minutes: number }[] {
  const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const out: { start: string; minutes: number }[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const s = new Date(d); s.setDate(s.getDate() - 7 * w);
    const e = new Date(s); e.setDate(e.getDate() + 7);
    const minutes = list.reduce((a, o) => { const c = clip(o, s.getTime(), Math.min(e.getTime(), now)); return a + (c ? (c.e - c.s) / MIN : 0); }, 0);
    out.push({ start: `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}`, minutes });
  }
  return out;
}

const dt = (ms: number) => new Date(ms).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
/** Sachlicher Text für eine Störungsmeldung beim Anbieter: nur aufgezeichnete Ausfälle, mit Hinweis auf die Messmethode. */
export function outageReport(list: OutageLike[], now: number, days: number): string {
  const from = now - days * 86_400_000;
  const parts = list.map((o) => ({ o, c: clip(o, from, now) })).filter((x): x is { o: OutageLike; c: { s: number; e: number } } => !!x.c).sort((a, b) => a.c.s - b.c.s);
  const st = outageStats(list, now, days);
  const head = `Aufgezeichnete Internetausfälle der letzten ${days} Tage (bis ${dt(now)}): ${st.count === 0 ? 'keine' : `${st.count} Ausfälle, zusammen ${minutesText(st.totalMin)}, längster ${minutesText(st.longestMin)}`}.`;
  const lines = parts.map((x) => `- ${dt(x.c.s)} bis ${x.o.endedAt ? dt(x.c.e) : 'noch andauernd'} (${minutesText((x.c.e - x.c.s) / MIN)})${x.o.uncertain ? ' – Ende ungenau, das Programm war zwischenzeitlich aus' : ''}`);
  return [head, ...lines, '', 'Messmethode: Das Programm prüft einmal pro Minute, ob zwei unabhängige Internetadressen erreichbar sind. Fällt beides aus, gilt es als Ausfall. Die Zeiten sind auf etwa eine Minute genau und nur so vollständig, wie das Programm gelaufen ist.'].join('\n');
}
