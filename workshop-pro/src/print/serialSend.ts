/** Rohdaten über einen COM-Anschluss senden (klassisches Bluetooth, in Windows gekoppelt). Nutzt die serielle Schnittstelle des Browsers. */
import { serialApi } from '../ui/obdLink';
import type { SerialSend } from './queue';

interface Desk { serialPorts?: () => Promise<{ id: string; name: string }[]>; serialWant?: (id: string) => Promise<boolean> }
const desk = (): Desk | undefined => (window as unknown as { workshopDesktop?: Desk }).workshopDesktop;

export const serialSend: SerialSend = async (portName, baud, data) => {
  const api = serialApi(), d = desk();
  if (!api) return { state: 'nicht-verbunden', error: 'Serielle Anschlüsse gibt es nur im Windows-Programm.' };
  let port;
  try {
    if (d?.serialWant) {
      await d.serialWant('?');
      await api.requestPort().catch(() => undefined); // füllt nur die Liste
      const hit = ((await d.serialPorts?.()) ?? []).find((p) => p.name.toLowerCase().includes(portName.trim().toLowerCase()));
      if (!hit) return { state: 'nicht-verbunden', error: `Anschluss „${portName}“ nicht gefunden – Drucker eingeschaltet und in Windows gekoppelt?` };
      await d.serialWant(hit.id);
    }
    port = await api.requestPort();
    await port.open({ baudRate: baud });
  } catch (e) { return { state: 'nicht-verbunden', error: `Anschluss lässt sich nicht öffnen (${e instanceof Error ? e.message : e}).` }; }
  const w = port.writable!.getWriter();
  try { await w.write(new TextEncoder().encode(data)); await w.close(); return { state: 'gesendet' }; }
  catch (e) { return { state: 'unklar', error: `Verbindung während des Sendens abgebrochen (${e instanceof Error ? e.message : e}).` }; }
  finally { try { w.releaseLock(); } catch { /* egal */ } try { await port.close(); } catch { /* egal */ } }
};
