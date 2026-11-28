/**
 * Bosch-Laser-Entfernungsmesser (GLM … C/CG) über Bluetooth Low Energy.
 *
 * Protokoll nach zwei unabhängigen Nachbauten (ketan/Bosch-GLM50C-Rangefinder: ESP32- und Python-Version) – nicht von Bosch
 * dokumentiert, belegt für GLM 50 C / 50-27 C(G); andere Modelle können abweichen:
 *   Dienst 02a6c0d0-0451-4000-b000-fb3210111989, Merkmal 02a6c0d1-…-fb3210111989 (Befehle schreiben und Meldungen empfangen).
 *   Nach dem Verbinden C0 55 02 01 00 1A schreiben – danach schickt das Gerät jede Messung (Messtaste drücken).
 *   Messung: Paket beginnt mit C0 55 10 06, Entfernung als float32 little-endian in Metern ab Byte 7.
 */
export const GLM_SERVICE = '02a6c0d0-0451-4000-b000-fb3210111989';
export const GLM_CHAR = '02a6c0d1-0451-4000-b000-fb3210111989';
export const GLM_AUTOSYNC = [0xc0, 0x55, 0x02, 0x01, 0x00, 0x1a];

/** Messwert in mm aus einem Paket – null, wenn es kein Messpaket ist oder der Wert unplausibel ist. */
export function parseGlm(data: DataView): number | null {
  // Kopf C0 55 10 06 auch dann finden, wenn er nicht am Anfang steht (zusammenhängende oder versetzte Pakete)
  for (let o = 0; o + 11 <= data.byteLength; o++) {
    if (data.getUint8(o) !== 0xc0 || data.getUint8(o + 1) !== 0x55 || data.getUint8(o + 2) !== 0x10 || data.getUint8(o + 3) !== 0x06) continue;
    const m = data.getFloat32(o + 7, true);
    if (Number.isFinite(m) && m > 0 && m <= 300) return Math.round(m * 1000 * 10) / 10;
  }
  return null;
}
export const hex = (d: DataView, max = 40) => Array.from({ length: Math.min(d.byteLength, max) }, (_, i) => d.getUint8(i).toString(16).padStart(2, '0')).join(' ') + (d.byteLength > max ? ' …' : '');

export type LaserStatus = 'aus' | 'suche' | 'verbunden' | 'fehler';
export interface LaserState { status: LaserStatus; device?: string; message?: string; history: { mm: number; at: number; target?: string }[]; log: string[] }
let state: LaserState = { status: 'aus', history: [], log: [] };
/** Diagnose-Protokoll (letzte 60 Zeilen) */
export function laserLog(line: string) {
  const t = new Date().toLocaleTimeString('de-DE');
  set({ log: [...state.log, `${t}  ${line}`].slice(-60) });
}
const subs = new Set<() => void>();
const set = (p: Partial<LaserState>) => {
  state = { ...state, ...p };
  // Längenfelder zeigen „Laser bereit“, solange ein Laser verbunden ist
  if (typeof document !== 'undefined') { if (state.status === 'verbunden') document.documentElement.dataset.laser = 'on'; else delete document.documentElement.dataset.laser; }
  subs.forEach((f) => f());
};
export const laserState = () => state;
export const onLaser = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/* Gerätenamen, die das Windows-Programm bei der Suche sieht (für die Diagnose) */
if (typeof window !== 'undefined') {
  const d = (window as unknown as { workshopDesktop?: { onBluetoothDevices?: (f: (names: string[]) => void) => void } }).workshopDesktop;
  let lastSeen = '';
  d?.onBluetoothDevices?.((names) => { const t = names.join(', ') || '(keine)'; if (t !== lastSeen) { lastSeen = t; laserLog(`Sichtbare Geräte: ${t}`); } });
}

/* ---------- Messwert in das passende Feld übernehmen ---------- */
let lastLength: HTMLInputElement | null = null;
let lastAt = 0;
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement | null;
    if (t instanceof HTMLInputElement && t.dataset.length !== undefined) { lastLength = t; lastAt = Date.now(); }
  });
}
const lengthInputs = () => [...document.querySelectorAll<HTMLInputElement>('input[data-length]')].filter((i) => !i.disabled && !i.closest('[hidden], details:not([open])'));

/** Ziel für einen Messwert: das aktive Längenfeld, sonst das zuletzt benutzte (bis 5 Minuten), sonst keins. */
export function laserTarget(): HTMLInputElement | null {
  const a = document.activeElement;
  if (a instanceof HTMLInputElement && a.dataset.length !== undefined) return a;
  if (lastLength && document.contains(lastLength) && Date.now() - lastAt < 5 * 60 * 1000) return lastLength;
  return null;
}

/** Messwert (mm) übernehmen: Feld füllen, danach zum nächsten Längenfeld springen. Liefert die Feldbezeichnung oder null. */
export function applyMeasurement(mm: number, advance = true): string | null {
  const t = laserTarget();
  const label = t?.getAttribute('aria-label') ?? (t ? 'Feld' : undefined);
  set({ history: [{ mm, at: Date.now(), target: label ?? undefined }, ...state.history].slice(0, 12) });
  if (!t) return null;
  t.dispatchEvent(new CustomEvent('wp-laser', { detail: mm }));
  if (advance) {
    const all = lengthInputs(), i = all.indexOf(t), next = i >= 0 ? all[i + 1] : undefined;
    if (next) { next.focus(); lastLength = next; lastAt = Date.now(); } else { lastLength = t; lastAt = Date.now(); }
  }
  return label ?? null;
}

/* ---------- Verbindung ---------- */
interface BtProps { notify?: boolean; indicate?: boolean; write?: boolean; writeWithoutResponse?: boolean }
interface BtChar { properties?: BtProps; startNotifications: () => Promise<BtChar>; addEventListener: (t: string, f: (e: Event) => void) => void; writeValue: (b: BufferSource) => Promise<void>; writeValueWithResponse?: (b: BufferSource) => Promise<void>; writeValueWithoutResponse?: (b: BufferSource) => Promise<void>; value?: DataView }
interface BtService { uuid?: string; getCharacteristic: (u: string) => Promise<BtChar>; getCharacteristics?: () => Promise<(BtChar & { uuid?: string })[]> }
interface BtServer { getPrimaryService: (u: string) => Promise<BtService>; getPrimaryServices?: () => Promise<BtService[]>; disconnect?: () => void }
interface BtDevice { name?: string; id?: string; gatt?: { connect: () => Promise<BtServer>; disconnect: () => void; connected?: boolean }; addEventListener: (t: string, f: () => void) => void }
let device: BtDevice | null = null;
let charRef: BtChar | null = null;
export const laserSupported = () => typeof navigator !== 'undefined' && !!(navigator as unknown as { bluetooth?: unknown }).bluetooth;

/** Startbefehl senden – je nach Merkmal mit oder ohne Antwort; bei Fehler die andere Art versuchen. */
async function sendAutosync(ch: BtChar) {
  const cmd = new Uint8Array(GLM_AUTOSYNC);
  const p = ch.properties ?? {};
  const tries: [string, ((b: BufferSource) => Promise<void>) | undefined][] = p.writeWithoutResponse && !p.write
    ? [['ohne Antwort', ch.writeValueWithoutResponse?.bind(ch)], ['mit Antwort', ch.writeValueWithResponse?.bind(ch)]]
    : [['mit Antwort', ch.writeValueWithResponse?.bind(ch)], ['ohne Antwort', ch.writeValueWithoutResponse?.bind(ch)]];
  for (const [how, fn] of tries) {
    if (!fn) continue;
    try { await fn(cmd); laserLog(`Startbefehl C0 55 02 01 00 1A gesendet (${how}).`); return; } catch (e) { laserLog(`Senden ${how} fehlgeschlagen: ${e instanceof Error ? e.message : e}`); }
  }
  await ch.writeValue(cmd); laserLog('Startbefehl gesendet (writeValue).');
}
/** Startbefehl erneut senden (z. B. nachdem der Laser kurz aus war). */
export async function resendLaserCommand() { if (charRef) await sendAutosync(charRef).catch((e) => laserLog(`Fehler: ${e instanceof Error ? e.message : e}`)); }

export async function connectLaser(onValue: (mm: number) => void): Promise<void> {
  const bt = (navigator as unknown as { bluetooth?: { requestDevice: (o: unknown) => Promise<BtDevice> } }).bluetooth;
  if (!bt) { set({ status: 'fehler', message: 'Bluetooth wird hier nicht unterstützt – im Windows-Programm verwenden.' }); laserLog('Bluetooth-Schnittstelle fehlt (navigator.bluetooth).'); return; }
  set({ status: 'suche', message: 'Laser einschalten, Bluetooth am Gerät aktivieren …' });
  laserLog('Suche Bluetooth-Geräte (bis 20 s) …');
  try {
    // alle Geräte zulassen – das Programm wählt das Bosch-Gerät am Namen aus (manche Laser melden den Dienst nicht in der Werbung)
    device = await bt.requestDevice({ acceptAllDevices: true, optionalServices: [GLM_SERVICE] });
    laserLog(`Gerät gewählt: ${device.name ?? '(ohne Namen)'}`);
    device.addEventListener('gattserverdisconnected', () => { laserLog('Verbindung getrennt.'); set({ status: 'aus', message: 'Verbindung zum Laser getrennt.' }); });
    const server = await device.gatt!.connect();
    laserLog('Verbunden (GATT).');
    let svc: BtService;
    try { svc = await server.getPrimaryService(GLM_SERVICE); laserLog('Bosch-Dienst 02a6c0d0-… gefunden.'); } catch (e) {
      const list = server.getPrimaryServices ? (await server.getPrimaryServices().catch(() => [])).map((x) => x.uuid).join(', ') : '–';
      laserLog(`Bosch-Dienst nicht gefunden. Vorhandene Dienste: ${list || '–'}`);
      throw e;
    }
    const ch = await svc.getCharacteristic(GLM_CHAR);
    charRef = ch;
    const p = ch.properties ?? {};
    laserLog(`Merkmal 02a6c0d1-… gefunden – kann: ${Object.entries(p).filter(([, v]) => v).map(([k]) => k).join(', ') || 'unbekannt'}`);
    ch.addEventListener('characteristicvaluechanged', (e) => {
      const v = (e.target as unknown as BtChar).value;
      if (!v) return;
      const mm = parseGlm(v);
      laserLog(`Empfangen (${v.byteLength} Byte): ${hex(v)}${mm !== null ? `  → ${mm} mm` : ''}`);
      if (mm !== null) onValue(mm);
    });
    await ch.startNotifications();
    laserLog(`Meldungen eingeschaltet (${p.indicate && !p.notify ? 'Indication' : 'Notification'}).`);
    await sendAutosync(ch);
    set({ status: 'verbunden', device: device.name ?? 'Bosch-Laser', message: undefined });
    laserLog('Bereit – am Laser messen.');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    laserLog(`Fehler: ${msg}`);
    set({ status: 'fehler', message: /cancel|abgebrochen|no device|not found|chooser/i.test(msg) ? 'Kein Bosch-Laser gefunden – eingeschaltet, Bluetooth am Laser an, nicht mit dem Handy/der App verbunden?' : `Verbindung fehlgeschlagen: ${msg}` });
  }
}
export function disconnectLaser() {
  try { device?.gatt?.disconnect(); } catch { /* schon getrennt */ }
  device = null; charRef = null;
  laserLog('Getrennt.');
  set({ status: 'aus', message: undefined });
}
/** Nur für Tests */
export const resetLaser = () => { state = { status: 'aus', history: [], log: [] }; lastLength = null; if (typeof document !== 'undefined') delete document.documentElement.dataset.laser; };
/** Nur für Tests/Vorschau: verbundenen Zustand setzen */
export const setLaserConnectedForTest = (name = 'GLM 50 C') => set({ status: 'verbunden', device: name });
