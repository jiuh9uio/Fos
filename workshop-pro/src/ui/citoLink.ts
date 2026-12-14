/**
 * Digitales Maßband SOLA CITO über Bluetooth.
 *
 * SOLA beschreibt nur die Verbindung zur eigenen App „SOLA Measures“; ein Protokoll für fremde Programme ist nicht
 * veröffentlicht. Darum: verbinden, alle Meldungen mitschreiben, und erst nach dem Anlernen (zwei Messungen, Display-Wert
 * eingeben → `src/calc/measureDecode.ts`) Messwerte übernehmen. Gesendet wird an das Maßband nichts.
 * Übernommene Werte laufen über `applyMeasurement` – genau wie beim Bosch-Laser: ins angeklickte Längenfeld oder,
 * wenn ein Modul mitliest (Zuschnitt), als neues Teil.
 */
import { createStore, useStore } from '../store/storage';
import { candidatesForMeasurement, decode, describe, intersect, type Decoder } from '../calc/measureDecode';
import { COMMON_SERVICES, fullUuid, shortUuid, toHex } from './lineLaserLink';
import { applyMeasurement } from './laser';

export interface CitoSetup { decoder: Decoder | null; extraServices: string[] }
const isDecoder = (d: unknown): d is Decoder => !!d && typeof d === 'object' && ((d as Decoder).kind === 'bin' || (d as Decoder).kind === 'text') && typeof (d as Decoder).scale === 'number';
export const citoStore = createStore<CitoSetup>('wp.cito', { decoder: null, extraServices: [] }, (raw) => {
  const r = (raw ?? {}) as Partial<CitoSetup>;
  return { decoder: isDecoder(r.decoder) ? r.decoder : null, extraServices: Array.isArray(r.extraServices) ? r.extraServices.filter((x) => typeof x === 'string') : [] };
});
export const useCitoSetup = () => useStore(citoStore);

export interface CitoLog { t: number; dir: 'rx' | 'info'; text: string }
export interface CitoChoice { id: string; name: string; fresh: boolean }
export interface CitoState {
  status: 'aus' | 'suche' | 'verbunden' | 'fehler'; name: string; message: string; log: CitoLog[]; choices: CitoChoice[];
  /** Anlernen: 0 = aus, 1 = erste Messung, 2 = zweite Messung */ learnStep: 0 | 1 | 2; learnFirst?: { mm: number; cands: Decoder[] };
  last?: { mm: number; at: number; target: string | null };
}
const EMPTY: CitoState = { status: 'aus', name: '', message: '', log: [], choices: [], learnStep: 0 };
let state: CitoState = EMPTY;
const subs = new Set<(s: CitoState) => void>();
const set = (p: Partial<CitoState>) => { state = { ...state, ...p }; subs.forEach((f) => f(state)); };
export const citoState = () => state;
export const onCito = (f: (s: CitoState) => void) => { subs.add(f); return () => { subs.delete(f); }; };
const log = (dir: CitoLog['dir'], text: string) => set({ log: [...state.log, { t: Date.now(), dir, text }].slice(-300) });
export const clearCitoLog = () => set({ log: [] });

/** Empfangene Meldungen (für das Anlernen) */
let frames: { t: number; b: Uint8Array }[] = [];
let learnSince = 0;
let lastApplied = { mm: NaN, t: 0 };

/** Eine empfangene Meldung verarbeiten (auch für Tests). */
export function handleCitoFrame(b: Uint8Array, now = Date.now()) {
  frames = [...frames, { t: now, b }].slice(-60);
  const d = citoStore.get().decoder;
  const mm = d && state.learnStep === 0 ? decode(b, d) : null;
  log('rx', `${toHex(b)}${mm !== null ? `  → ${mm.toLocaleString('de-DE')} mm` : ''}`);
  if (mm === null) return;
  // dieselbe Messung in mehreren Meldungen kurz hintereinander nur einmal übernehmen
  if (mm === lastApplied.mm && now - lastApplied.t < 800) return;
  lastApplied = { mm, t: now };
  const target = applyMeasurement(mm);
  set({ last: { mm, at: now, target } });
}

/* ---------- Anlernen ---------- */
export function startLearn() { learnSince = Date.now(); set({ learnStep: 1, learnFirst: undefined, message: '' }); }
export function cancelLearn() { set({ learnStep: 0, learnFirst: undefined }); }
/** Display-Wert der gerade gesendeten Messung eingeben. Liefert eine Rückmeldung für die Anzeige. */
export function learnValue(shownMm: number, now = Date.now()): { ok: boolean; text: string } {
  if (!(shownMm > 0)) return { ok: false, text: 'Bitte den Wert vom Display in Millimetern eintragen, z. B. 523.' };
  const recent = frames.filter((f) => f.t >= learnSince).map((f) => f.b);
  if (!recent.length) return { ok: false, text: 'Seit dem Start kam keine Meldung vom Maßband an. Am CITO messen und die Sende-Taste drücken – im Mitschnitt muss eine Zeile erscheinen.' };
  const cands = candidatesForMeasurement(recent, shownMm);
  if (!cands.length) return { ok: false, text: `In den empfangenen Meldungen steckt der Wert ${shownMm.toLocaleString('de-DE')} mm nicht. Stimmt die Eingabe mit dem Display überein? Dann sendet das Maßband in einem Format, das sich so nicht anlernen lässt.` };
  if (state.learnStep === 1) {
    learnSince = now;
    set({ learnStep: 2, learnFirst: { mm: shownMm, cands } });
    return { ok: true, text: 'Erste Messung erkannt. Jetzt eine deutlich andere Länge messen (mindestens 5 cm Unterschied), senden und den Display-Wert eintragen.' };
  }
  const first = state.learnFirst;
  if (!first) { startLearn(); return { ok: false, text: 'Bitte noch einmal von vorn beginnen.' }; }
  if (Math.abs(first.mm - shownMm) < 50) return { ok: false, text: 'Die zweite Länge muss sich um mindestens 5 cm von der ersten unterscheiden – sonst ist der Test nicht aussagekräftig.' };
  const both = intersect(first.cands, cands);
  if (!both.length) { startLearn(); return { ok: false, text: 'Die beiden Messungen passen zu keiner gemeinsamen Lesart. Bitte noch einmal von vorn anlernen – je Messung nur einmal senden.' }; }
  citoStore.set((s) => ({ ...s, decoder: both[0] }));
  set({ learnStep: 0, learnFirst: undefined });
  return { ok: true, text: `Angelernt: ${describe(both[0])}. Ab jetzt landet jede gesendete Messung im Programm.${both.length > 1 ? ' (Mehrere Lesarten passten – stimmt ein Wert einmal nicht, bitte neu anlernen.)' : ''}` };
}
export const forgetDecoder = () => citoStore.set((s) => ({ ...s, decoder: null }));

/* ---------- Verbindung ---------- */
interface BtChar { uuid: string; properties: Record<string, boolean>; value?: DataView; startNotifications: () => Promise<unknown>; addEventListener: (t: string, f: (e: Event) => void) => void }
interface BtService { uuid: string; getCharacteristics: () => Promise<BtChar[]> }
interface BtServer { getPrimaryServices: () => Promise<BtService[]> }
interface BtDevice { name?: string; gatt?: { connect: () => Promise<BtServer>; disconnect: () => void }; addEventListener: (t: string, f: () => void) => void }
interface Desk { btMode?: (m: string) => Promise<boolean>; btLineResult?: (ok: boolean) => Promise<boolean>; btChoose?: (id: string) => Promise<boolean>; onBluetoothDevices?: (f: (l: { id: string; name: string; fresh: boolean }[]) => void) => void }
const desk = (): Desk | undefined => (window as unknown as { workshopDesktop?: Desk }).workshopDesktop;
export const citoSupported = () => typeof navigator !== 'undefined' && !!(navigator as unknown as { bluetooth?: unknown }).bluetooth;
export const chooseCitoDevice = (id: string) => { void desk()?.btChoose?.(id); };
export const cancelCitoSearch = () => { void desk()?.btChoose?.(''); };

let device: BtDevice | null = null;
let listening = false;
export async function connectCito(bt = (navigator as unknown as { bluetooth?: { requestDevice: (o: unknown) => Promise<BtDevice> } }).bluetooth): Promise<void> {
  if (!bt) { set({ status: 'fehler', message: 'Bluetooth gibt es hier nicht – im Windows-Programm verwenden.' }); return; }
  set({ status: 'suche', choices: [], message: 'Maßband einschalten (Bluetooth am CITO an) – es erscheint gleich in der Liste …' });
  const d = desk();
  await d?.btMode?.('cito');
  if (d?.onBluetoothDevices && !listening) { listening = true; d.onBluetoothDevices((l) => { if (state.status === 'suche') set({ choices: l.map((x) => ({ id: x.id, name: x.name, fresh: x.fresh })) }); }); }
  try {
    device = await bt.requestDevice({ acceptAllDevices: true, optionalServices: [...COMMON_SERVICES, ...citoStore.get().extraServices.map(fullUuid)] });
    const dev = device;
    log('info', `Gerät gewählt: ${dev.name || '(ohne Namen)'}`);
    set({ choices: [], message: 'Verbinde …', name: dev.name || 'Gerät ohne Namen' });
    dev.addEventListener('gattserverdisconnected', () => { if (device !== dev) return; log('info', 'Verbindung getrennt.'); set({ status: 'aus', message: 'Verbindung getrennt – Maßband ausgeschaltet oder außer Reichweite? Einfach neu verbinden.' }); });
    const server = await dev.gatt!.connect();
    let listen = 0;
    for (const svc of await server.getPrimaryServices()) {
      for (const c of await svc.getCharacteristics().catch(() => [] as BtChar[])) {
        if (!c.properties?.notify && !c.properties?.indicate) continue;
        c.addEventListener('characteristicvaluechanged', (e) => { const v = (e.target as unknown as BtChar).value; if (v) handleCitoFrame(new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength))); });
        await c.startNotifications().then(() => { listen++; log('info', `Höre auf Merkmal ${shortUuid(c.uuid)} (Dienst ${shortUuid(svc.uuid)}).`); }, () => log('info', `Merkmal ${shortUuid(c.uuid)} meldet nicht.`));
      }
    }
    await d?.btLineResult?.(listen > 0);
    set({ status: 'verbunden', message: listen ? (citoStore.get().decoder ? 'Verbunden – messen und am CITO senden.' : 'Verbunden. Jetzt einmal anlernen (unten), damit das Programm die Messwerte versteht.') : 'Verbunden, aber kein Merkmal meldet Werte. Die Dienst-Kennung mit der App „nRF Connect“ ablesen und unten eintragen, dann neu verbinden.' });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const cancelled = /cancel|chooser|abgebrochen|NotFoundError/i.test(msg);
    set({ status: cancelled ? 'aus' : 'fehler', choices: [], message: cancelled ? 'Suche beendet – kein Gerät gewählt.' : `Verbinden fehlgeschlagen: ${msg}` });
  } finally { await d?.btMode?.('glm'); }
}
export function disconnectCito() { const d = device; device = null; try { d?.gatt?.disconnect(); } catch { /* egal */ } set({ status: 'aus', message: '' }); }
/** Nur für Tests */
export const resetCitoForTest = () => { device = null; listening = false; frames = []; learnSince = 0; lastApplied = { mm: NaN, t: 0 }; state = { ...EMPTY }; };
export const setCitoConnectedForTest = () => set({ status: 'verbunden', name: 'CITO' });
