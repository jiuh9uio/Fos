/**
 * Bilder für den Bondrucker: Der Thermodrucker kennt nur Schwarz oder Weiß. Fotos werden deshalb in Rasterpunkte zerlegt
 * (Fehlerverteilung nach Floyd und Steinberg, 1976), Logos und Strichzeichnungen hart an der Druckschwelle getrennt.
 */
import { THRESHOLD } from './raster';

/** Graustufen (0 = schwarz … 255 = weiß, zeilenweise) in Schwarz-Weiß-Punkte (1 = schwarz) zerlegen. */
export function ditherBits(gray: ArrayLike<number>, w: number, h: number): Uint8Array {
  const g = Float32Array.from(gray), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, v = g[i] < 128 ? 0 : 255, err = g[i] - v;
    out[i] = v === 0 ? 1 : 0;
    if (x + 1 < w) g[i + 1] += (err * 7) / 16;
    if (y + 1 < h) { if (x > 0) g[i + w - 1] += (err * 3) / 16; g[i + w] += (err * 5) / 16; if (x + 1 < w) g[i + w + 1] += err / 16; }
  }
  return out;
}
/** Hart trennen: alles Dunklere als die Druckschwelle wird schwarz. */
export const thresholdBits = (gray: ArrayLike<number>, w: number, h: number): Uint8Array => Uint8Array.from({ length: w * h }, (_, i) => (gray[i] < THRESHOLD ? 1 : 0));

const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Das Bild ließ sich nicht öffnen.')); i.src = src; });
const canvasOf = (img: HTMLImageElement, w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (!g) throw new Error('keine Zeichenfläche'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); return { c, g }; };
/** Größte Breite, die aufgehoben wird: 576 Punkte = volle Druckbreite bei 80 mm Papier und 203 dpi. */
export const SLIP_IMAGE_MAX = 576;
/** Bilddatei einlesen und verkleinert aufheben (braucht einen echten Browser). */
export async function readSlipImage(file: Blob, max = SLIP_IMAGE_MAX): Promise<{ orig: string; ratio: number }> {
  const url = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('Die Datei ließ sich nicht lesen.')); r.readAsDataURL(file); });
  const img = await loadImg(url);
  if (!img.naturalWidth || !img.naturalHeight) throw new Error('Das ist kein Bild.');
  const w = Math.min(max, img.naturalWidth), h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
  return { orig: canvasOf(img, w, h).c.toDataURL('image/jpeg', 0.85), ratio: h / w };
}
/** Schwarz-Weiß-Fassung in genau der Punktbreite, in der gedruckt wird (braucht einen echten Browser). */
export async function slipImageBw(orig: string, dots: number, photo: boolean): Promise<string> {
  const img = await loadImg(orig), w = Math.max(8, Math.round(dots)), h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
  const { c, g } = canvasOf(img, w, h), d = g.getImageData(0, 0, w, h), gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = 0.299 * d.data[i * 4] + 0.587 * d.data[i * 4 + 1] + 0.114 * d.data[i * 4 + 2];
  const bits = photo ? ditherBits(gray, w, h) : thresholdBits(gray, w, h);
  for (let i = 0; i < bits.length; i++) { const v = bits[i] ? 0 : 255; d.data[i * 4] = v; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c.toDataURL('image/png');
}
