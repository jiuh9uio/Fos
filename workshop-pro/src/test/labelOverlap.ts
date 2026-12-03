/** Prüfhilfe für Tests: Text läuft in Code, anderen Text oder über den Rand. */
import { boxOf, textWidthMm, type LabelDoc, type LabelEl } from '../print/model';

type Box = { x0: number; y0: number; x1: number; y1: number };
/** tatsächlich bedruckte Fläche eines Texts: Breite gedeckelt auf das Feld (Darstellung staucht auf w) */
function ink(e: LabelEl): Box {
  const b = boxOf(e);
  if (e.type === 'text' && !e.rot) {
    const est = textWidthMm(e.text, e.size, e.bold, e.font), w = e.w !== undefined ? Math.min(e.w, est) : est;
    const x0 = e.align === 'center' && e.w ? e.x + (e.w - w) / 2 : e.align === 'right' && e.w ? e.x + e.w - w : e.x;
    // Schrift: Kasten = 1,2 · Größe; sichtbare Zeichen ca. Oberlänge bis Unterlänge ≈ 0,95 · Größe
    return { x0, y0: e.y + 0.05 * e.size * 0.3528, x1: x0 + w, y1: e.y + 1.0 * e.size * 0.3528 };
  }
  return { x0: e.x, y0: e.y, x1: e.x + b.w, y1: e.y + b.h };
}
const overlap = (a: Box, b: Box, pad = 0) => a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;

export function problems(doc: LabelDoc): string[] {
  const out: string[] = [];
  const texts = doc.elements.filter((e) => e.type === 'text' && e.text.trim());
  const codes = doc.elements.filter((e) => e.type === 'qr' || e.type === 'datamatrix' || e.type === 'barcode');
  for (const c of codes) {
    const cb = ink(c);
    for (const t of texts) if (overlap(ink(t), cb, 1)) out.push(`Text „${(t as { text: string }).text}“ zu nah am Code`);
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (overlap(ink(texts[i]), ink(texts[j]))) out.push(`Texte überlappen: „${(texts[i] as { text: string }).text}“ / „${(texts[j] as { text: string }).text}“`);
  for (const t of texts) { const b = ink(t); if (b.x1 > doc.w + 0.01 || b.x0 < -0.01) out.push(`Text „${(t as { text: string }).text}“ ragt über den Rand`); }
  return out;
}

