/** Etikett als Schwarz-Weiß-Bild in Druckpunkten (für Drucker, die ein fertiges Bild bekommen). Braucht einen echten Browser. */
import type { LabelDoc } from './model';
import { labelSvg } from './renderSvg';

/** Helligkeitsschwelle: alles Dunklere wird schwarz. Thermodrucker kennen kein Grau. */
export const THRESHOLD = 150;
export function toBlackWhite(px: Uint8ClampedArray, threshold = THRESHOLD): void {
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3] / 255, lum = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) * a + 255 * (1 - a);
    const v = lum < threshold ? 0 : 255;
    px[i] = v; px[i + 1] = v; px[i + 2] = v; px[i + 3] = 255;
  }
}
/** Druckpunkte je mm – exakt, nicht gerundet (gerundet wären 300 dpi = 12 statt 11,81 Punkte/mm: 1,6 % zu groß). */
export const dotsPerMm = (dpi: number) => dpi / 25.4;
export type Raster = (doc: LabelDoc, dots: number) => Promise<string>;
function draw(doc: LabelDoc, w: number, h: number): Promise<{ c: HTMLCanvasElement; g: CanvasRenderingContext2D; d: ImageData }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => reject(new Error('Zeitüberschreitung beim Zeichnen')), 8000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d');
        if (!g) throw new Error('keine Zeichenfläche');
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h); toBlackWhite(d.data);
        resolve({ c, g, d });
      } catch (e) { reject(e instanceof Error ? e : new Error(String(e))); }
    };
    img.onerror = () => { clearTimeout(timer); reject(new Error('Etikett ließ sich nicht zeichnen')); };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(labelSvg(doc))}`;
  });
}
/** PNG (data-URL) in doc.w·dots × doc.h·dots Bildpunkten. */
export const rasterPng: Raster = async (doc, dots) => { const { c, g, d } = await draw(doc, Math.round(doc.w * dots), Math.round(doc.h * dots)); g.putImageData(d, 0, 0); return c.toDataURL('image/png'); };
export type BitRaster = (doc: LabelDoc, w: number, h: number) => Promise<Uint8Array>;
/** Schwarz-Weiß-Punkte (1 = schwarz) in genau w × h Bildpunkten. */
export const rasterBits: BitRaster = async (doc, w, h) => { const { d } = await draw(doc, w, h); const out = new Uint8Array(w * h); for (let i = 0; i < out.length; i++) out[i] = d.data[i * 4] === 0 ? 1 : 0; return out; };

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/**
 * Auflösung in ein PNG schreiben (Block „pHYs“, PNG-Spezifikation: Bildpunkte je Meter, Einheit 1 = Meter), damit
 * Programme das Bild in Originalgröße öffnen. Ein vorhandener pHYs-Block wird ersetzt. Kein PNG → unverändert zurück.
 */
export function pngWithDpi(dataUrl: string, dpi: number): string {
  const m = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!m || !(dpi > 0)) return dataUrl;
  const raw = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  if (raw.length < 33 || SIG.some((v, i) => raw[i] !== v)) return dataUrl;
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21), dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  // Blöcke durchgehen: nach IHDR einfügen, alte pHYs weglassen
  const parts: Uint8Array[] = [raw.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= raw.length) {
    const len = new DataView(raw.buffer, raw.byteOffset + i).getUint32(0), type = String.fromCharCode(...raw.subarray(i + 4, i + 8)), end = i + 12 + len;
    if (end > raw.length) return dataUrl;
    if (type !== 'pHYs') parts.push(raw.subarray(i, end));
    if (type === 'IHDR') parts.push(chunk);
    i = end;
  }
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  let bin = ''; for (let k = 0; k < out.length; k += 0x8000) bin += String.fromCharCode(...out.subarray(k, k + 0x8000));
  return `data:image/png;base64,${btoa(bin)}`;
}
