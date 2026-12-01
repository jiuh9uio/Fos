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
export const dotsPerMm = (dpi: number) => Math.round(dpi / 25.4);
export type Raster = (doc: LabelDoc, dots: number) => Promise<string>;
/** PNG (data-URL) in doc.w·dots × doc.h·dots Bildpunkten. */
export const rasterPng: Raster = (doc, dots) => new Promise((resolve, reject) => {
  const w = Math.round(doc.w * dots), h = Math.round(doc.h * dots);
  const img = new Image();
  const timer = setTimeout(() => reject(new Error('Zeitüberschreitung beim Zeichnen')), 8000);
  img.onload = () => {
    clearTimeout(timer);
    try {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      if (!g) throw new Error('keine Zeichenfläche');
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h); toBlackWhite(d.data); g.putImageData(d, 0, 0);
      resolve(c.toDataURL('image/png'));
    } catch (e) { reject(e instanceof Error ? e : new Error(String(e))); }
  };
  img.onerror = () => { clearTimeout(timer); reject(new Error('Etikett ließ sich nicht zeichnen')); };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(labelSvg(doc))}`;
});
