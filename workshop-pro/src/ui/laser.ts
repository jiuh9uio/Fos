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
  if (data.byteLength < 11) return null;
  if (data.getUint8(0) !== 0xc0 || data.getUint8(1) !== 0x55 || data.getUint8(2) !== 0x10 || data.getUint8(3) !== 0x06) return null;
  const m = data.getFloat32(7, true);
  if (!Number.isFinite(m) || m <= 0 || m > 300) return null;
  return Math.round(m * 1000 * 10) / 10;
}

export type LaserStatus = 'aus' | 'suche' | 'verbunden' | 'fehler';
export interface LaserState { status: LaserStatus; device?: string; message?: string; history: { mm: number; at: number; target?: string }[] }
let state: LaserState = { status: 'aus', history: [] };
const subs = new Set<() => void>();
const set = (p: Partial<LaserState>) => {
  state = { ...state, ...p };
  // Längenfelder zeigen „Laser bereit“, solange ein Laser verbunden ist
  if (typeof document !== 'undefined') { if (state.status === 'verbunden') document.documentElement.dataset.laser = 'on'; else delete document.documentElement.dataset.laser; }
  subs.forEach((f) => f());
};
export const laserState = () => state;
export const onLaser = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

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
interface BtChar { startNotifications: () => Promise<BtChar>; addEventListener: (t: string, f: (e: Event) => void) => void; writeValue: (b: BufferSource) => Promise<void>; writeValueWithResponse?: (b: BufferSource) => Promise<void>; value?: DataView }
interface BtDevice { name?: string; gatt?: { connect: () => Promise<{ getPrimaryService: (u: string) => Promise<{ getCharacteristic: (u: string) => Promise<BtChar> }>; disconnect?: () => void }>; disconnect: () => void; connected?: boolean }; addEventListener: (t: string, f: () => void) => void }
let device: BtDevice | null = null;
export const laserSupported = () => typeof navigator !== 'undefined' && !!(navigator as unknown as { bluetooth?: unknown }).bluetooth;

export async function connectLaser(onValue: (mm: number) => void): Promise<void> {
  const bt = (navigator as unknown as { bluetooth?: { requestDevice: (o: unknown) => Promise<BtDevice> } }).bluetooth;
  if (!bt) { set({ status: 'fehler', message: 'Bluetooth wird hier nicht unterstützt – im Windows-Programm verwenden.' }); return; }
  set({ status: 'suche', message: 'Laser einschalten, Bluetooth am Gerät aktivieren …' });
  try {
    device = await bt.requestDevice({ filters: [{ services: [GLM_SERVICE] }, { namePrefix: 'GLM' }, { namePrefix: 'PLR' }], optionalServices: [GLM_SERVICE] });
    device.addEventListener('gattserverdisconnected', () => set({ status: 'aus', message: 'Verbindung zum Laser getrennt.' }));
    const server = await device.gatt!.connect();
    const ch = await (await server.getPrimaryService(GLM_SERVICE)).getCharacteristic(GLM_CHAR);
    ch.addEventListener('characteristicvaluechanged', (e) => {
      const v = (e.target as unknown as BtChar).value;
      const mm = v ? parseGlm(v) : null;
      if (mm !== null) onValue(mm);
    });
    await ch.startNotifications();
    const cmd = new Uint8Array(GLM_AUTOSYNC);
    await (ch.writeValueWithResponse ? ch.writeValueWithResponse(cmd) : ch.writeValue(cmd));
    set({ status: 'verbunden', device: device.name ?? 'Bosch-Laser', message: undefined });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    set({ status: 'fehler', message: /cancel|abgebrochen|no device|not found/i.test(msg) ? 'Kein Laser gefunden – eingeschaltet und Bluetooth am Gerät an?' : `Verbindung fehlgeschlagen: ${msg}` });
  }
}
export function disconnectLaser() {
  try { device?.gatt?.disconnect(); } catch { /* schon getrennt */ }
  device = null;
  set({ status: 'aus', message: undefined });
}
/** Nur für Tests */
export const resetLaser = () => { state = { status: 'aus', history: [] }; lastLength = null; if (typeof document !== 'undefined') delete document.documentElement.dataset.laser; };
/** Nur für Tests/Vorschau: verbundenen Zustand setzen */
export const setLaserConnectedForTest = (name = 'GLM 50 C') => set({ status: 'verbunden', device: name });
