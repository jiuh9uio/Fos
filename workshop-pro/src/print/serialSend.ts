/** Rohdaten über einen COM-Anschluss senden (klassisches Bluetooth, in Windows gekoppelt). Nutzt die serielle Schnittstelle des Browsers. */
import { serialApi } from '../ui/obdLink';
import type { SerialExchange, SerialSend } from './queue';

/** Passt der Anschlussname? „COM1“ darf nicht „COM10“ treffen – sonst gingen Druckdaten an ein fremdes Gerät. */
export function portMatches(name: string, want: string): boolean {
  const w = want.trim().toLowerCase(), n = name.toLowerCase();
  if (!w) return false;
  if (/^com\d+$/.test(w)) return ((n.match(/com\d+/g) ?? []) as string[]).includes(w);
  return n.includes(w);
}
export interface SerialDebug { want: string; listed: string[]; result: string; waitedMs: number }
interface Desk { serialPorts?: () => Promise<{ id: string; name: string }[]>; serialWant?: (id: string) => Promise<boolean>; serialDebug?: () => Promise<SerialDebug | null> }
const desk = (): Desk | undefined => (window as unknown as { workshopDesktop?: Desk }).workshopDesktop;

/**
 * Fehlermeldung beim Öffnen verständlich machen („No port selected by the user“ heißt: Windows hat den Anschluss nicht bereitgestellt).
 * dbg: was das Windows-Programm bei der Auswahl gesehen hat; 'alt' = Windows-Programm ohne diese Auskunft (vor 0.165.0).
 */
export function openError(e: unknown, dbg?: SerialDebug | null | 'alt'): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/no port selected/i.test(m)) {
    if (dbg === 'alt') return 'Windows hat den Anschluss nicht bereitgestellt. Das Windows-Programm auf diesem Rechner ist noch älter als 0.165.0 – bitte die neue EXE starten (das Update-Paket allein ändert die Anschlusswahl nicht) und erneut prüfen.';
    const seen = dbg ? ` Gesucht: „${dbg.want}“. Windows meldete: ${dbg.listed.length ? dbg.listed.map((n) => `„${n}“`).join(', ') : 'keinen Anschluss'}. Ergebnis: ${dbg.result}${dbg.waitedMs ? ` nach ${Math.round(dbg.waitedMs / 1000)} s` : ''}.` : '';
    return `Windows hat den Anschluss nicht bereitgestellt.${seen} Drucker eingeschaltet und Bluetooth am Drucker an? In Windows gekoppelt? P-touch Editor oder andere Programme schließen, die den Anschluss belegen könnten. Dann „Anschlüsse suchen“ und erneut prüfen. Zeigt Windows beim Drucker „Treiber nicht verfügbar“: die Hilfe darunter aufklappen.`;
  }
  if (/failed to open|access denied|in use|already open/i.test(m)) return `Anschluss belegt oder gesperrt – ein anderes Programm (z. B. P-touch Editor) schließen und erneut versuchen (${m}).`;
  return `Anschluss lässt sich nicht öffnen (${m}).`;
}
const debugOf = async (d: Desk | undefined): Promise<SerialDebug | null | 'alt' | undefined> => (!d?.serialWant ? undefined : d.serialDebug ? await d.serialDebug().catch(() => null) : 'alt');

export const serialSend: SerialSend = async (portName, baud, data) => {
  const api = serialApi(), d = desk();
  if (!api) return { state: 'nicht-verbunden', error: 'Serielle Anschlüsse gibt es nur im Windows-Programm.' };
  let port;
  try {
    if (d?.serialWant) {
      await d.serialWant('?');
      await api.requestPort().catch(() => undefined); // füllt nur die Liste
      const hit = ((await d.serialPorts?.()) ?? []).find((p) => portMatches(p.name, portName));
      if (!hit) return { state: 'nicht-verbunden', error: `Anschluss „${portName}“ nicht gefunden – Drucker eingeschaltet und in Windows gekoppelt?` };
      await d.serialWant(hit.id);
    }
    port = await api.requestPort();
    await port.open({ baudRate: baud });
  } catch (e) { return { state: 'nicht-verbunden', error: openError(e, await debugOf(d)) }; }
  const w = port.writable!.getWriter();
  try { await w.write(new TextEncoder().encode(data)); await w.close(); return { state: 'gesendet' }; }
  catch (e) { return { state: 'unklar', error: `Verbindung während des Sendens abgebrochen (${e instanceof Error ? e.message : e}).` }; }
  finally { try { w.releaseLock(); } catch { /* egal */ } try { await port.close(); } catch { /* egal */ } }
};

/**
 * Binärdaten über einen COM-Anschluss senden und danach bis zu `readLen` Bytes Antwort lesen (z. B. Statusmeldung).
 * Für Drucker, die über klassisches Bluetooth (in Windows gekoppelt, als COM-Anschluss) laufen.
 */
export const serialExchange: SerialExchange = async (portName, baud, data, readLen = 0, timeoutMs = 3000) => {
  const api = serialApi(), d = desk();
  if (!api) return { state: 'nicht-verbunden', error: 'Serielle Anschlüsse gibt es nur im Windows-Programm.' };
  let port;
  try {
    if (d?.serialWant) {
      await d.serialWant('?');
      await api.requestPort().catch(() => undefined);
      const hit = ((await d.serialPorts?.()) ?? []).find((p) => portMatches(p.name, portName));
      if (!hit) return { state: 'nicht-verbunden', error: `Anschluss „${portName}“ nicht gefunden – Drucker eingeschaltet und in Windows gekoppelt?` };
      await d.serialWant(hit.id);
    }
    port = await api.requestPort();
    await port.open({ baudRate: baud });
  } catch (e) { return { state: 'nicht-verbunden', error: openError(e, await debugOf(d)) }; }
  const w = port.writable!.getWriter();
  let written = false;
  try {
    await w.write(data); written = true;
    w.releaseLock();
    if (!readLen || !port.readable) return { state: 'gesendet' };
    const r = port.readable.getReader(), got: number[] = [];
    const timer = setTimeout(() => { void r.cancel().catch(() => undefined); }, timeoutMs);
    try {
      while (got.length < readLen) { const { value, done } = await r.read(); if (done) break; if (value) got.push(...value); }
    } catch { /* Zeit abgelaufen */ } finally { clearTimeout(timer); try { r.releaseLock(); } catch { /* egal */ } }
    return { state: 'gesendet', bytes: Uint8Array.from(got) };
  } catch (e) { return { state: written ? 'gesendet' : 'unklar', error: `Verbindung abgebrochen (${e instanceof Error ? e.message : e}).` }; }
  finally { try { w.releaseLock(); } catch { /* egal */ } try { await port.close(); } catch { /* egal */ } }
};

/** Alle COM-Anschlüsse, die Windows gerade meldet (nur im Windows-Programm). Es wird nichts geöffnet und nichts gesendet. */
export async function listSerialPorts(): Promise<{ id: string; name: string }[] | null> {
  const api = serialApi(), d = desk();
  if (!api || !d?.serialWant || !d.serialPorts) return null;
  await d.serialWant('?');
  await api.requestPort().catch(() => undefined); // füllt nur die Liste
  return (await d.serialPorts()) ?? [];
}
