/**
 * Kreuzlinienlaser über Bluetooth (z. B. CIGMAN mit App-Steuerung) – Erkunden und Anlernen.
 *
 * Das Protokoll dieser Laser ist nicht veröffentlicht. Darum rät das Programm keine Befehle, sondern:
 *   1. verbindet sich und listet die Bluetooth-Dienste und Merkmale auf, die der Laser anbietet,
 *   2. schreibt mit, was der Laser meldet (z. B. wenn man an ihm eine Taste drückt),
 *   3. lässt Bytes probeweise senden und speichert, was nachweislich wirkt, als benannten Befehl.
 * Erst angelernte Befehle erscheinen als Knöpfe in den Modulen.
 */
import { createStore, useStore } from '../store/storage';
import { uid } from '../core/num';

/** Dienste, die bei Bluetooth-Modulen solcher Geräte üblich sind. Der Browser gibt nur Dienste frei, die hier stehen. */
const short = (h: string) => `0000${h}-0000-1000-8000-00805f9b34fb`;
export const COMMON_SERVICES = [
  short('ffe0'), short('fff0'), short('ffb0'), short('ff00'), short('ffd0'), short('ffe5'), short('fee7'), short('ae00'), short('ae30'), short('ab00'), short('f000'),
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', '49535343-fe7d-4ae5-8fa9-9fafd205e455', short('180a'), short('180f'),
];
export const shortUuid = (u: string) => { const m = /^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/i.exec(u); return m ? m[1].toUpperCase() : u; };
export const validUuid = (u: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u.trim()) || /^[0-9a-f]{4}$/i.test(u.trim());
export const fullUuid = (u: string) => (/^[0-9a-f]{4}$/i.test(u.trim()) ? short(u.trim().toLowerCase()) : u.trim().toLowerCase());

export interface LineCommand { id: string; label: string; service: string; char: string; hex: string }
export interface LineSetup { commands: LineCommand[]; extraServices: string[]; enabled: boolean }
export const lineStore = createStore<LineSetup>('wp.linelaser', { commands: [], extraServices: [], enabled: true }, (raw) => { const r = (raw ?? {}) as Partial<LineSetup>; return { commands: Array.isArray(r.commands) ? r.commands.filter((c) => c && typeof c.hex === 'string' && typeof c.char === 'string') : [], extraServices: Array.isArray(r.extraServices) ? r.extraServices.filter((x) => typeof x === 'string') : [], enabled: r.enabled !== false }; });
export const useLineSetup = () => useStore(lineStore);
/** Vorschläge für Namen beim Anlernen – nur Beschriftungen, keine Befehle. */
export const LABELS = ['Horizontale Linie', 'Vertikale Linie vorn', 'Vertikale Linie seitlich', 'Alle Linien an', 'Alle Linien aus', 'Heller', 'Dunkler', 'Pulsmodus'];
export const saveCommand = (c: Omit<LineCommand, 'id'> & { id?: string }) => lineStore.set((s) => ({ ...s, commands: [...s.commands.filter((x) => x.id !== c.id), { ...c, id: c.id || uid('lc') }] }));
export const removeCommand = (id: string) => lineStore.set((s) => ({ ...s, commands: s.commands.filter((c) => c.id !== id) }));

export const parseHex = (t: string): number[] | null => { const c = t.replace(/[\s,:]|0x/gi, ''); return c && c.length % 2 === 0 && /^[0-9a-f]+$/i.test(c) ? (c.match(/../g) as string[]).map((x) => parseInt(x, 16)) : null; };
export const toHex = (b: ArrayLike<number>) => Array.from(b).map((x) => x.toString(16).toUpperCase().padStart(2, '0')).join(' ');

export interface LineChar { uuid: string; props: string[] }
export interface LineService { uuid: string; chars: LineChar[] }
export interface LineLog { t: number; dir: 'rx' | 'tx' | 'info'; char?: string; text: string }
export interface LineChoice { id: string; name: string; fresh: boolean }
export interface LineState { status: 'aus' | 'suche' | 'verbunden' | 'fehler'; name: string; message: string; services: LineService[]; log: LineLog[]; choices: LineChoice[] }
let state: LineState = { status: 'aus', name: '', message: '', services: [], log: [], choices: [] };
const subs = new Set<(s: LineState) => void>();
const set = (p: Partial<LineState>) => { state = { ...state, ...p }; subs.forEach((f) => f(state)); };
export const lineState = () => state;
export const onLine = (f: (s: LineState) => void) => { subs.add(f); return () => { subs.delete(f); }; };
const log = (dir: LineLog['dir'], text: string, char?: string) => set({ log: [...state.log, { t: Date.now(), dir, text, char }].slice(-400) });
export const clearLineLog = () => set({ log: [] });

interface BtChar { uuid: string; properties: Record<string, boolean>; value?: DataView; startNotifications: () => Promise<unknown>; addEventListener: (t: string, f: (e: Event) => void) => void; writeValueWithResponse?: (b: BufferSource) => Promise<void>; writeValueWithoutResponse?: (b: BufferSource) => Promise<void>; writeValue?: (b: BufferSource) => Promise<void> }
interface BtService { uuid: string; getCharacteristics: () => Promise<BtChar[]> }
interface BtServer { getPrimaryServices: () => Promise<BtService[]> }
interface BtDevice { name?: string; gatt?: { connect: () => Promise<BtServer>; disconnect: () => void; connected?: boolean }; addEventListener: (t: string, f: () => void) => void }
interface Desk { btMode?: (m: string) => Promise<boolean>; btLineResult?: (ok: boolean) => Promise<boolean>; btChoose?: (id: string) => Promise<boolean>; onBluetoothDevices?: (f: (l: { id: string; name: string; fresh: boolean }[]) => void) => void }
const desk = (): Desk | undefined => (window as unknown as { workshopDesktop?: Desk }).workshopDesktop;
export const lineSupported = () => typeof navigator !== 'undefined' && !!(navigator as unknown as { bluetooth?: unknown }).bluetooth;

let device: BtDevice | null = null;
const chars = new Map<string, BtChar>();
let listening = false;
const PROPS = ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'];

/** Auswahl in der Geräteliste (Windows-Programm). */
export const chooseLineDevice = (id: string) => { void desk()?.btChoose?.(id); };
export const cancelLineSearch = () => { void desk()?.btChoose?.(''); };

export async function connectLine(bt = (navigator as unknown as { bluetooth?: { requestDevice: (o: unknown) => Promise<BtDevice> } }).bluetooth): Promise<void> {
  if (!bt) { set({ status: 'fehler', message: 'Bluetooth wird hier nicht unterstützt – im Windows-Programm verwenden.' }); return; }
  set({ status: 'suche', choices: [], services: [], message: 'Laser einschalten und Bluetooth am Laser aktivieren – er erscheint gleich in der Liste …' });
  const d = desk();
  await d?.btMode?.('linie');
  if (d?.onBluetoothDevices && !listening) { listening = true; d.onBluetoothDevices((l) => { if (state.status === 'suche') set({ choices: l.map((x) => ({ id: x.id, name: x.name, fresh: x.fresh })) }); }); }
  try {
    device = await bt.requestDevice({ acceptAllDevices: true, optionalServices: [...COMMON_SERVICES, ...lineStore.get().extraServices.map(fullUuid)] });
    const dev = device;
    log('info', `Gerät gewählt: ${dev.name || '(ohne Namen)'}`);
    set({ choices: [], message: 'Verbinde …', name: dev.name || 'Gerät ohne Namen' });
    dev.addEventListener('gattserverdisconnected', () => { if (device !== dev) return; chars.clear(); log('info', 'Verbindung getrennt.'); set({ status: 'aus', message: 'Verbindung getrennt – Laser aus oder außer Reichweite.' }); });
    const server = await dev.gatt!.connect();
    const services: LineService[] = [];
    chars.clear();
    for (const svc of await server.getPrimaryServices()) {
      const list = await svc.getCharacteristics().catch(() => [] as BtChar[]);
      services.push({ uuid: svc.uuid, chars: list.map((c) => ({ uuid: c.uuid, props: PROPS.filter((p) => c.properties?.[p]) })) });
      for (const c of list) {
        chars.set(`${svc.uuid}|${c.uuid}`, c);
        if (c.properties?.notify || c.properties?.indicate) {
          c.addEventListener('characteristicvaluechanged', (e) => { const v = (e.target as unknown as BtChar).value; if (v) log('rx', toHex(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)), shortUuid(c.uuid)); });
          await c.startNotifications().then(() => log('info', `Höre auf Merkmal ${shortUuid(c.uuid)} (Dienst ${shortUuid(svc.uuid)}).`), (err) => log('info', `Merkmal ${shortUuid(c.uuid)} meldet nicht: ${err instanceof Error ? err.message : err}`));
        }
      }
    }
    const usable = services.filter((s) => ![short('180a'), short('180f')].includes(s.uuid));
    await d?.btLineResult?.(usable.length > 0);
    set({ status: 'verbunden', services, message: usable.length ? `Verbunden – ${usable.length} Dienst(e) gefunden. Jetzt am Laser Tasten drücken und im Mitschnitt schauen, was er meldet.` : 'Verbunden, aber keiner der üblichen Dienste gefunden. Die Dienst-Kennung des Lasers mit der App „nRF Connect“ ablesen und unten eintragen, dann neu verbinden.' });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    set({ status: /cancel|chooser|abgebrochen|NotFoundError/i.test(msg) ? 'aus' : 'fehler', choices: [], message: /cancel|chooser|NotFoundError/i.test(msg) ? 'Suche beendet – kein Gerät gewählt.' : `Verbinden fehlgeschlagen: ${msg}` });
  } finally { await d?.btMode?.('glm'); }
}
export function disconnectLine() { const d = device; device = null; chars.clear(); try { d?.gatt?.disconnect(); } catch { /* egal */ } set({ status: 'aus', message: '' }); }

/** Bytes an ein Merkmal senden (mit Antwort, sonst ohne). */
export async function sendLine(service: string, char: string, bytes: number[], what = 'Gesendet'): Promise<boolean> {
  const c = chars.get(`${service}|${char}`);
  if (!c) { log('info', 'Nicht gesendet: Merkmal nicht (mehr) verbunden.'); return false; }
  const data = new Uint8Array(bytes);
  const tries = c.properties?.writeWithoutResponse && !c.properties?.write ? [c.writeValueWithoutResponse, c.writeValueWithResponse, c.writeValue] : [c.writeValueWithResponse, c.writeValueWithoutResponse, c.writeValue];
  for (const fn of tries) { if (!fn) continue; try { await fn.call(c, data); log('tx', `${toHex(bytes)}  (${what})`, shortUuid(char)); return true; } catch { /* nächste Art */ } }
  log('info', `Senden an ${shortUuid(char)} fehlgeschlagen.`);
  return false;
}
export const runCommand = (c: LineCommand) => { const b = parseHex(c.hex); return b ? sendLine(c.service, c.char, b, c.label) : Promise.resolve(false); };
/** Nur für Tests */
export const resetLineForTest = () => { device = null; chars.clear(); listening = false; state = { status: 'aus', name: '', message: '', services: [], log: [], choices: [] }; };
