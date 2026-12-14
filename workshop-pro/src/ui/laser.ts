import { settingsStore } from '../store/settings';

/**
 * Bosch-Laser-Entfernungsmesser (GLM … C/CG) über Bluetooth Low Energy.
 *
 * Protokoll nach unabhängigen Nachbauten – nicht von Bosch dokumentiert; andere Modelle können abweichen:
 *   ketan/Bosch-GLM50C-Rangefinder (ESP32/Python, GLM 50-27 CG), spongebyte/bosch (Python, GLM 50-27 C),
 *   CaveSurvey Issue #150 (Mitschnitt GLM 120 C).
 *   Dienst 02a6c0d0-0451-4000-b000-fb3210111989, Merkmal 02a6c0d1-…-fb3210111989 (Befehle schreiben und Meldungen empfangen).
 *   Nach dem Verbinden C0 55 02 01 00 1A schreiben – danach schickt das Gerät jede Messung.
 *   Messen aus dem Programm: C0 56 01 00 1E – wie die Messtaste: 1. Mal Laser an (zielen), 2. Mal messen.
 *   Messung: Paket C0 55 10 xx (xx = Messart, Einzelmessung 05/06, Min/Max 09), Entfernung float32 LE in Metern ab Byte 7.
 *   Der GLM 50-27 C sendet bei der Suche keinen Namen – deshalb eigene Geräteliste im Programm.
 *   Auf echter Hardware bestätigt: GLM 50-27 CG (Verbinden, Messwerte, Messen aus dem Programm).
 */
export const GLM_SERVICE = '02a6c0d0-0451-4000-b000-fb3210111989';
export const GLM_CHAR = '02a6c0d1-0451-4000-b000-fb3210111989';
export const GLM_AUTOSYNC = [0xc0, 0x55, 0x02, 0x01, 0x00, 0x1a];
export const GLM_TRIGGER = [0xc0, 0x56, 0x01, 0x00, 0x1e];
/** Messart umstellen (spongebyte/bosch, GLM 50-27 C): Länge (Einzelmessung) bzw. Neigung (Winkelmesser) */
export const GLM_MODE_LENGTH = [0xc0, 0x55, 0x02, 0xf1, 0x01, 0xee];
export const GLM_MODE_ANGLE = [0xc0, 0x55, 0x02, 0xf1, 0x08, 0xac];
/** Messarten mit Entfernung als erstem Wert: Einzelmessung (05, 06) und Dauermessung Min/Max (09) */
const DISTANCE_TYPES = new Set([0x05, 0x06, 0x09]);

/** Messwert in mm aus einem Paket – null, wenn es kein Messpaket ist oder der Wert unplausibel ist. */
export function parseGlm(data: DataView): number | null {
  // Kopf C0 55 10 xx auch dann finden, wenn er nicht am Anfang steht (zusammenhängende oder versetzte Pakete)
  for (let o = 0; o + 11 <= data.byteLength; o++) {
    if (data.getUint8(o) !== 0xc0 || data.getUint8(o + 1) !== 0x55 || data.getUint8(o + 2) !== 0x10 || !DISTANCE_TYPES.has(data.getUint8(o + 3))) continue;
    const m = data.getFloat32(o + 7, true);
    if (Number.isFinite(m) && m > 0 && m <= 300) return Math.round(m * 1000 * 10) / 10;
  }
  return null;
}
/**
 * Neigung aus einem Paket (Grad) – null, wenn es keins ist. Laut spongebyte/bosch: Messart 21 (ein Wert, Laser stehend),
 * 58 (zwei Werte ab Byte 7 und 11). Welcher Wert welche Achse ist, ist nicht dokumentiert – darum beide zurückgeben.
 */
export function parseGlmAngle(data: DataView): number[] | null {
  for (let o = 0; o + 11 <= data.byteLength; o++) {
    if (data.getUint8(o) !== 0xc0 || data.getUint8(o + 1) !== 0x55 || data.getUint8(o + 2) !== 0x10) continue;
    const t = data.getUint8(o + 3);
    if (t !== 0x21 && t !== 0x58) continue;
    const ok = (v: number) => Number.isFinite(v) && Math.abs(v) <= 360;
    const a = data.getFloat32(o + 7, true);
    if (!ok(a)) return null;
    const vals = [Math.round(a * 10) / 10];
    if (t === 0x58 && o + 15 <= data.byteLength) { const b = data.getFloat32(o + 11, true); if (ok(b)) vals.push(Math.round(b * 10) / 10); }
    return vals;
  }
  return null;
}
export const hex = (d: DataView, max = 40) => Array.from({ length: Math.min(d.byteLength, max) }, (_, i) => d.getUint8(i).toString(16).padStart(2, '0')).join(' ') + (d.byteLength > max ? ' …' : '');

export type LaserStatus = 'aus' | 'suche' | 'verbunden' | 'fehler';
export interface BtChoice { id: string; name: string; bosch: boolean; fresh: boolean }
export interface LaserState {
  status: LaserStatus; device?: string; message?: string; history: { mm: number; at: number; target?: string }[]; log: string[];
  /** Geräte, die das Windows-Programm gerade sieht (eigene Auswahl im Programm) */
  choices: BtChoice[];
  /** Laser per Programm eingeschaltet – der nächste „Messen“ löst die Messung aus */
  armed: boolean;
  /** Bluetooth-Kennungen, die schon probiert wurden und kein Bosch-Laser waren */
  tried: string[];
  /** zuletzt gemeldete Neigung (Grad, ein oder zwei Werte) und wann */
  angle?: { vals: number[]; at: number };
  /** am Laser eingestellte Messart, soweit bekannt */
  mode?: 'laenge' | 'neigung';
}
const EMPTY: LaserState = { status: 'aus', history: [], log: [], choices: [], armed: false, tried: [] };
let state: LaserState = { ...EMPTY };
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

/* Desktop-Hülle: Geräteliste bei der Suche, Auswahl im Programm, gemerkter Laser */
interface BtDesktop { onBluetoothDevices?: (f: (list: BtChoice[]) => void) => void; btChoose?: (id: string) => Promise<unknown>; btResult?: (ok: boolean, name: string) => Promise<unknown>; btForget?: () => Promise<unknown>; btRemembered?: () => Promise<string> }
const desk = (): BtDesktop | undefined => (typeof window !== 'undefined' ? (window as unknown as { workshopDesktop?: BtDesktop }).workshopDesktop : undefined);
/** Eigene Geräteauswahl im Programm verfügbar (Windows-Programm) – im Browser zeigt Chrome seine eigene Liste. */
export const laserPickerInApp = () => !!desk()?.btChoose;
/** Geräteliste aus der Suche übernehmen (auch für Tests). */
export function setLaserChoices(list: BtChoice[]) {
  if (state.status !== 'suche') return;
  const t = list.map((d) => d.name || 'ohne Namen').join(', ') || '(keine)';
  if (t !== lastSeen) { lastSeen = t; laserLog(`Sichtbare Geräte (${list.length}): ${t.slice(0, 300)}`); }
  set({ choices: list });
}
let lastSeen = '';
if (typeof window !== 'undefined') desk()?.onBluetoothDevices?.((list) => setLaserChoices(list));
let pickedId = '';
/** Gerät aus der Liste im Programm wählen. */
export function chooseLaserDevice(c: BtChoice) {
  pickedId = c.id;
  laserLog(`Gewählt: ${c.name || 'Gerät ohne Namen'} (${c.id.slice(-8)})`);
  set({ choices: [], message: 'Verbinde …' });
  void desk()?.btChoose?.(c.id);
}
/** Suche abbrechen */
export function cancelLaserSearch() { void desk()?.btChoose?.(''); }
/** Gemerkten Laser vergessen (anderer Laser, neues Gerät). */
export async function forgetLaser() { await desk()?.btForget?.(); set({ tried: [] }); laserLog('Gemerkten Laser vergessen.'); }
export const rememberedLaser = async () => (await desk()?.btRemembered?.().catch(() => '')) ?? '';

/* ---------- Messwert in das passende Feld übernehmen ---------- */
const prefs = () => settingsStore.get().laser;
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
/** Ein Modul kann Messwerte direkt abnehmen (z. B. Zuschnitt: jede Messung wird ein neues Teil). Liefert eine Abmeldefunktion. */
let capture: { label: string; take: (mm: number) => boolean } | null = null;
export function setMeasureCapture(label: string, take: (mm: number) => boolean): () => void {
  const c = { label, take }; capture = c;
  return () => { if (capture === c) capture = null; };
}
export const measureCaptureActive = () => !!capture;

export function applyMeasurement(mm: number, advance = true): string | null {
  if (capture?.take(mm)) { set({ history: [{ mm, at: Date.now(), target: capture.label }, ...state.history].slice(0, 12) }); return capture.label; }
  const t = laserTarget();
  const label = t?.getAttribute('aria-label') ?? (t ? 'Feld' : undefined);
  set({ history: [{ mm, at: Date.now(), target: label ?? undefined }, ...state.history].slice(0, 12) });
  if (!t) return null;
  t.dispatchEvent(new CustomEvent('wp-laser', { detail: mm }));
  if (advance && prefs().advance) {
    const all = lengthInputs(), i = all.indexOf(t), next = i >= 0 ? all[i + 1] : undefined;
    if (next) { next.focus(); lastLength = next; lastAt = Date.now(); } else { lastLength = t; lastAt = Date.now(); }
  }
  return label ?? null;
}

/* ---------- Neigung in ein Winkelfeld (°) übernehmen ---------- */
let lastAngle: HTMLInputElement | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => { const t = e.target as HTMLElement | null; if (t instanceof HTMLInputElement && t.dataset.angle !== undefined) lastAngle = t; });
}
/** Winkelfeld: das aktive, sonst das zuletzt benutzte. */
export function angleTarget(): HTMLInputElement | null {
  const a = document.activeElement;
  if (a instanceof HTMLInputElement && a.dataset.angle !== undefined) return a;
  return lastAngle && document.contains(lastAngle) ? lastAngle : null;
}
/** Aktuelle Neigung (gewählter Wert, Betrag) ins Winkelfeld schreiben. Liefert die Feldbezeichnung oder null. */
export function applyAngle(): string | null {
  const vals = state.angle?.vals; if (!vals?.length) return null;
  const deg = Math.abs(vals[Math.min(prefs().angleAxis, vals.length - 1)]);
  const t = angleTarget(); if (!t) return null;
  t.dispatchEvent(new CustomEvent('wp-laser-angle', { detail: deg }));
  laserLog(`Neigung ${deg.toLocaleString('de-DE')}° → ${t.getAttribute('aria-label') ?? 'Feld'}`);
  return t.getAttribute('aria-label') ?? 'Feld';
}
/** Nur für Tests: Neigung setzen */
export const setLaserAngleForTest = (vals: number[]) => set({ angle: { vals, at: Date.now() } });

/* ---------- Verbindung ---------- */
interface BtProps { notify?: boolean; indicate?: boolean; write?: boolean; writeWithoutResponse?: boolean }
interface BtChar { properties?: BtProps; startNotifications: () => Promise<BtChar>; addEventListener: (t: string, f: (e: Event) => void) => void; writeValue: (b: BufferSource) => Promise<void>; writeValueWithResponse?: (b: BufferSource) => Promise<void>; writeValueWithoutResponse?: (b: BufferSource) => Promise<void>; value?: DataView }
interface BtService { uuid?: string; getCharacteristic: (u: string) => Promise<BtChar>; getCharacteristics?: () => Promise<(BtChar & { uuid?: string })[]> }
interface BtServer { getPrimaryService: (u: string) => Promise<BtService>; getPrimaryServices?: () => Promise<BtService[]>; disconnect?: () => void }
interface BtDevice { name?: string; id?: string; gatt?: { connect: () => Promise<BtServer>; disconnect: () => void; connected?: boolean }; addEventListener: (t: string, f: () => void) => void }
let device: BtDevice | null = null;
let charRef: BtChar | null = null;
export const laserSupported = () => typeof navigator !== 'undefined' && !!(navigator as unknown as { bluetooth?: unknown }).bluetooth;

const hexBytes = (b: number[]) => b.map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(' ');
/** Befehl senden – je nach Merkmal mit oder ohne Antwort; bei Fehler die andere Art versuchen. */
async function sendCmd(ch: BtChar, bytes: number[], what: string) {
  const cmd = new Uint8Array(bytes);
  const p = ch.properties ?? {};
  const tries: [string, ((b: BufferSource) => Promise<void>) | undefined][] = p.writeWithoutResponse && !p.write
    ? [['ohne Antwort', ch.writeValueWithoutResponse?.bind(ch)], ['mit Antwort', ch.writeValueWithResponse?.bind(ch)]]
    : [['mit Antwort', ch.writeValueWithResponse?.bind(ch)], ['ohne Antwort', ch.writeValueWithoutResponse?.bind(ch)]];
  for (const [how, fn] of tries) {
    if (!fn) continue;
    try { await fn(cmd); laserLog(`${what} ${hexBytes(bytes)} gesendet (${how}).`); return; } catch (e) { laserLog(`Senden ${how} fehlgeschlagen: ${e instanceof Error ? e.message : e}`); }
  }
  await ch.writeValue(cmd); laserLog(`${what} gesendet (writeValue).`);
}
const sendAutosync = (ch: BtChar) => sendCmd(ch, GLM_AUTOSYNC, 'Startbefehl');
/** Messart am Laser umstellen: Länge oder Neigung (Winkelmesser). */
export async function setLaserMode(mode: 'laenge' | 'neigung'): Promise<boolean> {
  if (!charRef) return false;
  try { await sendCmd(charRef, mode === 'neigung' ? GLM_MODE_ANGLE : GLM_MODE_LENGTH, mode === 'neigung' ? 'Neigungsmodus' : 'Längenmodus'); } catch (e) { laserLog(`Umschalten fehlgeschlagen: ${e instanceof Error ? e.message : e}`); return false; }
  clearTimeout(armTimer);
  set({ mode, armed: false, angle: mode === 'laenge' ? undefined : state.angle });
  return true;
}
let armTimer: ReturnType<typeof setTimeout> | undefined;
let lastAngleLog = 0;
/** Messen aus dem Programm – wie die Messtaste am Laser: 1. Mal Laser an zum Zielen, 2. Mal messen. */
export async function triggerLaser(): Promise<boolean> {
  if (!charRef) return false;
  const wasArmed = state.armed;
  try { await sendCmd(charRef, GLM_TRIGGER, wasArmed ? 'Messen' : 'Laser an'); } catch (e) { laserLog(`Messbefehl fehlgeschlagen: ${e instanceof Error ? e.message : e}`); set({ message: 'Messbefehl kam nicht an – am Laser die Messtaste drücken.' }); return false; }
  clearTimeout(armTimer);
  if (!wasArmed) { set({ armed: true }); armTimer = setTimeout(() => set({ armed: false }), 18000); } // Laser geht nach ca. 20 s von selbst aus
  else set({ armed: false });
  return true;
}
/** Startbefehl erneut senden (z. B. nachdem der Laser kurz aus war). */
export async function resendLaserCommand() { if (charRef) await sendCmd(charRef, GLM_AUTOSYNC, 'Startbefehl').catch((e) => laserLog(`Fehler: ${e instanceof Error ? e.message : e}`)); }

export async function connectLaser(onValue: (mm: number) => void): Promise<void> {
  const bt = (navigator as unknown as { bluetooth?: { requestDevice: (o: unknown) => Promise<BtDevice> } }).bluetooth;
  if (!bt) { set({ status: 'fehler', message: 'Bluetooth wird hier nicht unterstützt – im Windows-Programm verwenden.' }); laserLog('Bluetooth-Schnittstelle fehlt (navigator.bluetooth).'); return; }
  set({ status: 'suche', choices: [], armed: false, message: 'Laser einschalten – er erscheint gleich in der Liste …' });
  lastSeen = ''; pickedId = '';
  laserLog('Suche Bluetooth-Geräte …');
  let server: BtServer | null = null;
  try {
    // alle Geräte zulassen – der GLM 50-27 C meldet weder Namen noch Dienst in der Werbung
    device = await bt.requestDevice({ acceptAllDevices: true, optionalServices: [GLM_SERVICE] });
    laserLog(`Gerät gewählt: ${device.name || '(ohne Namen)'}`);
    set({ choices: [], message: 'Verbinde …' });
    const dev = device;
    dev.addEventListener('gattserverdisconnected', () => { if (device !== dev) return; laserLog('Verbindung getrennt.'); charRef = null; set({ status: 'aus', armed: false, message: 'Verbindung zum Laser getrennt – Laser eingeschlafen? Einfach neu verbinden.' }); });
    server = await withTimeout(dev.gatt!.connect(), 15000, 'Gerät antwortet nicht (Verbindung nach 15 s abgebrochen)');
    laserLog('Verbunden (GATT).');
    let svc: BtService;
    try { svc = await withTimeout(server.getPrimaryService(GLM_SERVICE), 10000, 'Dienstsuche dauert zu lange'); laserLog('Bosch-Dienst 02a6c0d0-… gefunden.'); } catch (e) {
      const list = server.getPrimaryServices ? (await server.getPrimaryServices().catch(() => [])).map((x) => x.uuid).join(', ') : '–';
      laserLog(`Bosch-Dienst nicht gefunden. Vorhandene Dienste: ${list || '–'}`);
      throw new NotBosch(e instanceof Error ? e.message : String(e));
    }
    const ch = await svc.getCharacteristic(GLM_CHAR);
    charRef = ch;
    const p = ch.properties ?? {};
    laserLog(`Merkmal 02a6c0d1-… gefunden – kann: ${Object.entries(p).filter(([, v]) => v).map(([k]) => k).join(', ') || 'unbekannt'}`);
    ch.addEventListener('characteristicvaluechanged', (e) => {
      const v = (e.target as unknown as BtChar).value;
      if (!v) return;
      const mm = parseGlm(v);
      const ang = mm === null ? parseGlmAngle(v) : null;
      // Neigung kommt im Winkelmesser-Modus laufend – nur jede Sekunde ins Protokoll
      if (!ang || Date.now() - lastAngleLog > 1000) { laserLog(`Empfangen (${v.byteLength} Byte): ${hex(v)}${mm !== null ? `  → ${mm} mm` : ang ? `  → Neigung ${ang.join(' / ')}°` : ''}`); if (ang) lastAngleLog = Date.now(); }
      if (mm !== null) { clearTimeout(armTimer); set({ armed: false, mode: 'laenge' }); onValue(mm); }
      else if (ang && prefs().angle) set({ angle: { vals: ang, at: Date.now() }, mode: 'neigung' });
    });
    await ch.startNotifications();
    laserLog(`Meldungen eingeschaltet (${p.indicate && !p.notify ? 'Indication' : 'Notification'}).`);
    await sendAutosync(ch);
    if (prefs().lengthOnConnect) { await sendCmd(ch, GLM_MODE_LENGTH, 'Längenmodus').catch(() => {}); set({ mode: 'laenge' }); }
    const name = device.name || 'Bosch-Laser';
    set({ status: 'verbunden', device: name, message: undefined, tried: [] });
    void desk()?.btResult?.(true, name);
    laserLog('Bereit – am Laser oder im Programm mit „Messen“ messen.');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    laserLog(`Fehler: ${msg}`);
    if (e instanceof NotBosch) {
      // falsches Gerät gewählt: merken, trennen und gleich weitersuchen
      try { server?.disconnect?.(); } catch { /* egal */ }
      void desk()?.btResult?.(false, '');
      const tried = pickedId ? [...new Set([...state.tried, pickedId])] : state.tried;
      device = null; charRef = null;
      set({ status: 'fehler', tried, message: 'Das war kein Bosch-Laser – bitte ein anderes Gerät aus der Liste wählen.' });
      if (pickedId && laserPickerInApp()) { void connectLaser(onValue); set({ tried, message: 'Das war kein Bosch-Laser – bitte ein anderes Gerät wählen.' }); }
      return;
    }
    set({ status: 'fehler', choices: [], message: /cancel|abgebrochen|no device|not found|chooser/i.test(msg) ? 'Kein Laser gewählt oder gefunden – eingeschaltet, Bluetooth am Laser an, nicht mit Handy/MeasureOn verbunden?' : `Verbindung fehlgeschlagen: ${msg}` });
  }
}
class NotBosch extends Error {}
function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return new Promise<T>((res, rej) => { const t = setTimeout(() => rej(new Error(msg)), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
}
export function disconnectLaser() {
  try { device?.gatt?.disconnect(); } catch { /* schon getrennt */ }
  device = null; charRef = null; clearTimeout(armTimer);
  laserLog('Getrennt.');
  set({ status: 'aus', message: undefined, armed: false, choices: [], angle: undefined, mode: undefined });
}
/** Nur für Tests */
export const resetLaser = () => { state = { ...EMPTY }; lastLength = null; lastAngle = null; charRef = null; device = null; pickedId = ''; lastSeen = ''; clearTimeout(armTimer); if (typeof document !== 'undefined') delete document.documentElement.dataset.laser; };
/** Nur für Tests/Vorschau: verbundenen Zustand setzen */
export const setLaserConnectedForTest = (name = 'GLM 50 C') => set({ status: 'verbunden', device: name });
/** Nur für Tests: Suchzustand bzw. Merkmal setzen */
export const setLaserSearchingForTest = () => set({ status: 'suche' });
export const setLaserCharForTest = (ch: unknown) => { charRef = ch as BtChar; };
