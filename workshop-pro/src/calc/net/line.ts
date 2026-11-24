/** Auswertung der FRITZ!Box-Leitungswerte und Ereignisse – nur Zählen und Darstellen, keine Bewertung mit Grenzwerten. */
import type { BoxEvent, BoxEventKind, LineSample } from '../../store/net';

export const EVENT_KIND: Record<BoxEventKind, { label: string; tone: 'bad' | 'warn' | 'info' }> = {
  stoerung: { label: 'Störung', tone: 'bad' },
  neustart: { label: 'Neustart / Update', tone: 'warn' },
  anmeldung: { label: 'Anmeldeversuch', tone: 'warn' },
  info: { label: 'Info', tone: 'info' },
};

export const kbitText = (k: number | null) => (k === null ? '–' : k >= 1000 ? `${(k / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mbit/s` : `${k} kbit/s`);
export const dbText = (v: number | null) => (v === null ? '–' : `${v.toLocaleString('de-DE', { maximumFractionDigits: 1 })} dB`);

export interface LineSummary { samples: number; hours: number; resyncs: number; crcPerHour: number | null; minDown: number | null; maxDown: number | null }
/** Neusynchronisationen erkennt man am geänderten Sync-Wert oder an zurückgesetzten Fehlerzählern. */
export function lineSummary(h: LineSample[]): LineSummary {
  let resyncs = 0, crcSum = 0, crcHours = 0;
  for (let i = 1; i < h.length; i++) {
    const a = h[i - 1], b = h[i];
    const reset = a.crc !== null && b.crc !== null && b.crc < a.crc;
    if ((a.downKbit !== null && b.downKbit !== null && a.downKbit !== b.downKbit) || reset) resyncs++;
    if (a.crc !== null && b.crc !== null && !reset) { crcSum += b.crc - a.crc; crcHours += (Date.parse(b.at) - Date.parse(a.at)) / 3_600_000; }
  }
  const downs = h.map((x) => x.downKbit).filter((x): x is number => x !== null);
  const hours = h.length > 1 ? (Date.parse(h[h.length - 1].at) - Date.parse(h[0].at)) / 3_600_000 : 0;
  return { samples: h.length, hours, resyncs, crcPerHour: crcHours > 0 ? crcSum / crcHours : null, minDown: downs.length ? Math.min(...downs) : null, maxDown: downs.length ? Math.max(...downs) : null };
}

/** Zusammenfassung zum Vorlesen beim Anbieter (Störungsmeldung). */
export function providerText(s: LineSummary, events: BoxEvent[], days = 7, now = Date.now()): string {
  const bad = events.filter((e) => e.kind === 'stoerung' && e.at && now - Date.parse(e.at) < days * 86_400_000);
  const lines = [`In den letzten ${days} Tagen hat die FRITZ!Box ${bad.length} Störungsmeldung${bad.length === 1 ? '' : 'en'} protokolliert.`];
  if (s.samples > 1) lines.push(`Aus ${s.samples} Messpunkten über ${Math.round(s.hours)} Stunden: ${s.resyncs} Neusynchronisation${s.resyncs === 1 ? '' : 'en'}, Sync-Rate zwischen ${kbitText(s.minDown)} und ${kbitText(s.maxDown)}.`);
  for (const e of bad.slice(0, 10)) lines.push(`${e.stamp} ${e.text}`);
  return lines.join('\n');
}
