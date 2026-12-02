// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { looksFront, looksRear, openScanCamera, rankCameras, saveCamera, savedCamera } from '../ui/cameraPick';

type Req = { video: { deviceId?: { exact: string }; facingMode?: string | { exact: string } } };
interface Cam { id: string; label: string; facing?: string }

/** Nachgebildete Kameras: liefert je Anfrage die Kamera, die ein typisches Gerät liefern würde. */
function fakeDevice(cams: Cam[], opts: { knowsFacing: boolean; defaultId: string }) {
  const calls: Req[] = [];
  const stream = (c: Cam) => {
    const track = { label: c.label, stop: vi.fn(), getSettings: () => ({ deviceId: c.id, ...(opts.knowsFacing && c.facing ? { facingMode: c.facing } : {}) }) };
    return { getTracks: () => [track], getVideoTracks: () => [track], track } as unknown as MediaStream;
  };
  const getUserMedia = vi.fn(async (r: Req) => {
    calls.push(r);
    const v = r.video;
    if (v.deviceId) { const c = cams.find((x) => x.id === v.deviceId!.exact); if (!c) throw new DOMException('weg', 'OverconstrainedError'); return stream(c); }
    if (typeof v.facingMode === 'object') {
      const c = opts.knowsFacing ? cams.find((x) => x.facing === 'environment') : undefined;
      if (!c) throw new DOMException('nein', 'OverconstrainedError');
      return stream(c);
    }
    return stream(cams.find((x) => x.id === opts.defaultId)!);
  });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
    getUserMedia,
    enumerateDevices: async () => cams.map((c) => ({ kind: 'videoinput', deviceId: c.id, label: c.label })),
  } });
  return { calls, getUserMedia };
}
const idOf = (s: MediaStream) => s.getVideoTracks()[0].getSettings().deviceId;

beforeEach(() => localStorage.clear());
afterEach(() => { Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined }); });

describe('Rückkamera für das Scannen', () => {
  it('Namen erkennen (Windows, Android, iPhone deutsch/englisch)', () => {
    for (const l of ['Microsoft Camera Rear', 'camera2 0, facing back', 'Back Camera', 'Rückkamera', 'Back Ultra Wide Camera']) expect(looksRear(l), l).toBe(true);
    for (const l of ['Microsoft Camera Front', 'camera2 1, facing front', 'Front Camera', 'Vorderkamera', 'FaceTime HD Camera', 'Integrated Webcam']) { expect(looksFront(l), l).toBe(true); expect(looksRear(l), l).toBe(false); }
    expect(rankCameras([{ deviceId: 'f', label: 'Front Camera' }, { deviceId: 'u', label: 'USB Video' }, { deviceId: 'r', label: 'Back Camera' }]).map((c) => c.deviceId)).toEqual(['r', 'u', 'f']);
  });

  it('Handy, das die Richtung kennt: strenge Anfrage liefert gleich die Rückkamera', async () => {
    fakeDevice([{ id: 'f', label: 'Front Camera', facing: 'user' }, { id: 'r', label: 'Back Camera', facing: 'environment' }], { knowsFacing: true, defaultId: 'f' });
    expect(idOf(await openScanCamera())).toBe('r');
  });

  it('Windows-Tablet ohne Richtungsangabe gibt zuerst die Frontkamera → App wechselt anhand des Namens auf die Rückkamera', async () => {
    const d = fakeDevice([{ id: 'f', label: 'Microsoft Camera Front' }, { id: 'r', label: 'Microsoft Camera Rear' }], { knowsFacing: false, defaultId: 'f' });
    const s = await openScanCamera();
    expect(idOf(s)).toBe('r');
    expect(d.calls.at(-1)!.video.deviceId).toEqual({ exact: 'r' });
  });

  it('Laptop mit nur einer Webcam: nimmt sie (kein Fehler)', async () => {
    fakeDevice([{ id: 'w', label: 'Integrated Webcam' }], { knowsFacing: false, defaultId: 'w' });
    expect(idOf(await openScanCamera())).toBe('w');
  });

  it('gemerkte Wahl hat Vorrang; ist die Kamera weg, wird automatisch gewählt', async () => {
    fakeDevice([{ id: 'f', label: 'Front Camera', facing: 'user' }, { id: 'r', label: 'Back Camera', facing: 'environment' }], { knowsFacing: true, defaultId: 'f' });
    saveCamera('f');
    expect(savedCamera()).toBe('f');
    expect(idOf(await openScanCamera())).toBe('f');
    saveCamera('gibt-es-nicht');
    expect(idOf(await openScanCamera())).toBe('r');
  });
});
