/**
 * Epson-Bondrucker (TM-Reihe) über ESC/POS: Der Zettel wird als Schwarz-Weiß-Bild gesendet.
 *
 * Verwendet werden nur drei Befehle aus Epsons ESC/POS-Befehlsreferenz (download4.epson.biz/sec_pubs/pos/reference_en/escpos):
 *   ESC @            (1B 40)                      Drucker zurücksetzen
 *   GS v 0 m xL xH yL yH d…  (1D 76 30 …)         Rasterbild drucken; m = 0 normale Größe, x = Bytes je Zeile, y = Zeilen,
 *                                                 Bit 1 = gedruckt. Der Drucker schiebt das Papier genau um die Bildhöhe vor.
 *   GS V m n         (1D 56 42 n)                 Funktion B, m = 66: bis zur Schneideposition (+ n) vorschieben, Teilschnitt
 * Epson führt „GS v 0“ als veralteten Befehl (empfohlen: GS ( L), die TM-Bondrucker verstehen ihn laut Referenz weiterhin.
 * An einem echten Drucker ist das hier NICHT erprobt.
 */
import type { Bits } from './brotherQl';
import type { PrinterProfile } from './printers';

export interface BonWidth { id: string; /** Papierbreite */ paper: number; /** bedruckbare Breite */ mm: number; dots: number; dpi: number; label: string; /** woher die Zahl stammt */ source: string }
/**
 * Bedruckbare Breiten. Quellen: Epson „TM-m30II Technical Reference Guide“ und Datenblatt TM-m30III (80 mm: 72 mm = 576 Punkte;
 * 58 mm: 52,5 mm = 420 Punkte, je 203 dpi) sowie Handbuch TM-T83II (72,2 mm = 512 Punkte, 180 dpi).
 * Für andere Modelle ist die Zahl ein Richtwert – maßgeblich ist das Datenblatt des eigenen Druckers.
 */
export const BON_WIDTHS: BonWidth[] = [
  { id: '80-203', paper: 80, mm: 72, dots: 576, dpi: 203, label: '80 mm breites Papier · 203 dpi', source: 'Epson TM-m30II / TM-m30III' },
  { id: '58-203', paper: 58, mm: 52.5, dots: 420, dpi: 203, label: '58 mm breites Papier · 203 dpi', source: 'Epson TM-m30II / TM-m30III' },
  { id: '80-180', paper: 80, mm: 72.2, dots: 512, dpi: 180, label: '80 mm breites Papier · 180 dpi', source: 'Epson TM-T83II' },
];
export const isBon = (p: Pick<PrinterProfile, 'adapter'>) => p.adapter.startsWith('escpos');
/** Die im Profil gewählte Breite (aus Auflösung und Materialbreite). */
export function bonWidth(p: Pick<PrinterProfile, 'dpi' | 'media'>): BonWidth | undefined {
  return BON_WIDTHS.find((w) => w.dpi === p.dpi && Math.abs(w.mm - p.media.w) < 0.3);
}
export const bonMedia = (w: BonWidth) => ({ dpi: w.dpi, media: { w: w.mm, h: 40, continuous: true, gap: 0, material: '', ribbon: '' } });

/** Höchstens so viele Bildzeilen je Befehl – die Referenz nennt je nach Modell eine Obergrenze (z. B. 2303); kleine Blöcke passen überall. */
export const BON_BAND = 240;
/** Bild auf die volle Druckbreite bringen (mittig) – zu breite Bilder werden abgelehnt, nie beschnitten. */
export function bonCenter(img: Bits, dots: number): Bits | { error: string } {
  if (img.w > dots) return { error: `Der Zettel ist ${img.w} Punkte breit, der Drucker schafft ${dots}.` };
  if (img.w === dots) return img;
  const off = Math.floor((dots - img.w) / 2), px = new Uint8Array(dots * img.h);
  for (let y = 0; y < img.h; y++) px.set(img.px.subarray(y * img.w, (y + 1) * img.w), y * dots + off);
  return { w: dots, h: img.h, px };
}
/** Ein Bild als Folge von „GS v 0“-Blöcken. */
export function bonRaster(img: Bits): Uint8Array {
  const bytesPerRow = Math.ceil(img.w / 8), out: number[] = [];
  for (let y0 = 0; y0 < img.h; y0 += BON_BAND) {
    const rows = Math.min(BON_BAND, img.h - y0);
    out.push(0x1d, 0x76, 0x30, 0, bytesPerRow & 0xff, bytesPerRow >> 8, rows & 0xff, rows >> 8);
    for (let y = y0; y < y0 + rows; y++) {
      for (let b = 0; b < bytesPerRow; b++) {
        let v = 0;
        for (let k = 0; k < 8; k++) { const x = b * 8 + k; if (x < img.w && img.px[y * img.w + x]) v |= 0x80 >> k; }
        out.push(v);
      }
    }
  }
  return Uint8Array.from(out);
}
/** Vollständiger Auftrag: zurücksetzen, je Zettel Bild + (Teil-)Schnitt. Ohne Schnitt folgen vier Leerzeilen zum Abreißen (LF). */
export function bonJob(pages: Bits[], o: { cut: boolean }): Uint8Array {
  const parts: Uint8Array[] = [Uint8Array.of(0x1b, 0x40)];
  for (const p of pages) { parts.push(bonRaster(p)); parts.push(o.cut ? Uint8Array.of(0x1d, 0x56, 66, 0) : Uint8Array.of(0x0a, 0x0a, 0x0a, 0x0a)); }
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0));
  let i = 0; for (const x of parts) { out.set(x, i); i += x.length; }
  return out;
}
