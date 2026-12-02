/**
 * Rückkamera (zeigt vom Bildschirm weg) für das Scannen öffnen – nicht die Selfie-Kamera.
 * `facingMode: 'environment'` ist nur ein Wunsch; manche Geräte (v. a. Windows-Tablets) liefern trotzdem die Frontkamera.
 * Deshalb: erst streng anfordern, dann am gelieferten Bild prüfen und notfalls anhand der Gerätenamen umschalten.
 * Die Wahl des Nutzers („Andere Kamera“) wird gemerkt.
 */

export interface CamInfo { deviceId: string; label: string }

const REAR = /(back|rear|rück|rueck|environment|world|hinten|facing back|rückseite)/i;
const FRONT = /(front|user|face|selfie|vorder|facetime|facing front|integrated|webcam)/i;

export const looksRear = (label: string) => REAR.test(label) && !/facing front/i.test(label);
export const looksFront = (label: string) => FRONT.test(label) && !REAR.test(label);

/** Kameras sortiert: Rückkameras zuerst, unbekannte in der Mitte, Frontkameras zuletzt. */
export function rankCameras(list: CamInfo[]): CamInfo[] {
  const score = (c: CamInfo) => (looksRear(c.label) ? 0 : looksFront(c.label) ? 2 : 1);
  return [...list].sort((a, b) => score(a) - score(b));
}

const KEY = 'wp.scanCamera';
export const savedCamera = (): string => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
export const saveCamera = (id: string) => { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* ohne Speicher: nur nicht gemerkt */ } };

const VIDEO = { width: { ideal: 1280 } };
const stop = (s: MediaStream) => s.getTracks().forEach((t) => t.stop());

export async function listCameras(): Promise<CamInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter((d) => d.kind === 'videoinput').map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Kamera ${i + 1}` }));
}

/** Rückkamera öffnen. `preferId`: vom Nutzer gewählte Kamera (hat Vorrang). */
export async function openScanCamera(preferId = savedCamera()): Promise<MediaStream> {
  const md = navigator.mediaDevices;
  if (preferId) {
    try { return await md.getUserMedia({ video: { ...VIDEO, deviceId: { exact: preferId } } }); } catch { /* Kamera nicht mehr da → automatisch wählen */ }
  }
  // 1. streng: nur eine Kamera, die vom Nutzer wegzeigt
  try { return await md.getUserMedia({ video: { ...VIDEO, facingMode: { exact: 'environment' } } }); } catch { /* Gerät kennt keine Richtung oder hat keine Rückkamera */ }
  // 2. Wunsch; danach prüfen, was tatsächlich geliefert wurde
  const s = await md.getUserMedia({ video: { ...VIDEO, facingMode: 'environment' } });
  const set = s.getVideoTracks()[0]?.getSettings?.() ?? {};
  if (set.facingMode === 'environment') return s;
  const cams = await listCameras().catch(() => []);
  const rear = rankCameras(cams).find((c) => looksRear(c.label));
  if (!rear || rear.deviceId === set.deviceId) return s;
  stop(s);
  try { return await md.getUserMedia({ video: { ...VIDEO, deviceId: { exact: rear.deviceId } } }); } catch { return md.getUserMedia({ video: VIDEO }); }
}
