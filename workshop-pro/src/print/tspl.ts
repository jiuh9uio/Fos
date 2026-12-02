/**
 * Etikett → TSPL / TSPL2 (TSC und kompatible Drucker). Verwendet nur dokumentierte Befehle aus dem
 * „TSPL/TSPL2 Programming Language“-Handbuch: SIZE, GAP, DIRECTION, REFERENCE, CLS, TEXT, BARCODE, QRCODE, DMATRIX, BAR, BOX, PRINT.
 */
import { mmToDots, PT, type LabelDoc, type LabelEl } from './model';

const q = (t: string) => t.replace(/"/g, "'").replace(/[\r\n]+/g, ' ');
export function tsplNotes(doc: LabelDoc): string[] {
  const out: string[] = [];
  if (doc.elements.some((e) => e.type === 'text' && e.font && e.font !== 'sans')) out.push('Die gewählte Schriftart gibt es im TSC-Drucker nicht – er druckt seine eingebaute Schrift.');
  if (doc.elements.some((e) => e.type === 'image')) out.push('Bilder und Logos werden über TSPL nicht gedruckt – für Etiketten mit Bild den Windows-Treiber verwenden.');
  if (doc.elements.some((e) => e.type === 'text' && (e.align === 'center' || e.align === 'right'))) out.push('Zentrierter oder rechtsbündiger Text wird über TSPL linksbündig gedruckt.');
  return out;
}
function el(e: LabelEl, dpi: number): string[] {
  const d = (mm: number) => mmToDots(mm, dpi), rot = e.rot ?? 0;
  switch (e.type) {
    case 'text': { const mul = Math.max(1, Math.min(10, Math.round(d(e.size * PT) / 12))); return [`TEXT ${d(e.x)},${d(e.y)},"0",${rot},${mul},${mul},"${q(e.text)}"`]; }
    case 'qr': { const cell = Math.max(1, Math.min(10, Math.floor(d(e.size) / 33))); return [`QRCODE ${d(e.x)},${d(e.y)},M,${cell},A,${rot},"${q(e.data)}"`]; }
    case 'datamatrix': return [`DMATRIX ${d(e.x)},${d(e.y)},${d(e.size)},${d(e.size)},"${q(e.data)}"`];
    case 'barcode': { const narrow = Math.max(1, Math.min(10, Math.floor(d(e.w) / Math.max(35, 11 * (e.data.length + 3))))); return [`BARCODE ${d(e.x)},${d(e.y)},"128",${d(e.h)},${e.text ? 1 : 0},${rot},${narrow},${narrow},"${q(e.data)}"`]; }
    case 'line': return [rot === 90 || rot === 270 ? `BAR ${d(e.x)},${d(e.y)},${Math.max(1, d(e.thickness))},${d(e.w)}` : `BAR ${d(e.x)},${d(e.y)},${d(e.w)},${Math.max(1, d(e.thickness))}`];
    // ELLIPSE x,y,Breite,Höhe,Strichstärke (TSPL/TSPL2-Handbuch); gefüllt = Strichstärke über die halbe kleinere Seite
    case 'ellipse': return [`ELLIPSE ${d(e.x)},${d(e.y)},${d(e.w)},${d(e.h)},${e.fill ? Math.ceil(Math.min(d(e.w), d(e.h)) / 2) : Math.max(1, d(e.thickness))}`];
    case 'rect': return [`BOX ${d(e.x)},${d(e.y)},${d(e.x + e.w)},${d(e.y + e.h)},${Math.max(1, d(e.thickness))}`];
    case 'table': {
      const cols = Math.max(1, ...e.rows.map((r) => r.length)), cw = e.w / cols, h = e.rows.length * e.rowH, mul = Math.max(1, Math.min(10, Math.round(d(e.size * PT) / 12)));
      const out = [`BOX ${d(e.x)},${d(e.y)},${d(e.x + e.w)},${d(e.y + h)},1`];
      for (let r = 1; r < e.rows.length; r++) out.push(`BAR ${d(e.x)},${d(e.y + r * e.rowH)},${d(e.w)},1`);
      for (let c = 1; c < cols; c++) out.push(`BAR ${d(e.x + c * cw)},${d(e.y)},1,${d(h)}`);
      e.rows.forEach((row, r) => row.forEach((t, c) => out.push(`TEXT ${d(e.x + c * cw + 0.7)},${d(e.y + r * e.rowH + (e.rowH - e.size * PT) / 2)},"0",0,${mul},${mul},"${q(t)}"`)));
      return out;
    }
    case 'image': return [];
  }
}
/** Ein Etikett als TSPL-Auftrag; Kopien über PRINT 1,n. `gapMm` = Abstand zwischen vorgestanzten Etiketten (0 = Endlos). */
export function toTspl(doc: LabelDoc, dpi: number, copies = 1, gapMm = 2): string {
  return [`SIZE ${doc.w} mm,${doc.h} mm`, `GAP ${doc.continuous ? 0 : gapMm} mm,0 mm`, 'DIRECTION 1', 'REFERENCE 0,0', 'CLS', ...doc.elements.flatMap((e) => el(e, dpi)), `PRINT 1,${Math.max(1, Math.round(copies))}`, ''].join('\r\n');
}
