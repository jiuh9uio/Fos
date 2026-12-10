/** Eigene Zettel-Vorlagen: frei verschiebbare Bausteine (Text, QR-Code, Linie). Maße in mm, Ursprung oben links. */
import { uid } from '../core/num';
import { createStore, useStore } from '../store/storage';
import { PT, textWidthMm, type LabelDoc, type LabelEl } from './model';
import { codeModules } from './renderSvg';
import { wrapText } from './slips';

export type SlipBlock =
  | { id: string; type: 'text'; x: number; y: number; text: string; size: number; bold?: boolean }
  | { id: string; type: 'qr'; x: number; y: number; data: string; size: number }
  | { id: string; type: 'barcode'; x: number; y: number; data: string; /** Klartext unter den Strichen (Vorgabe: ja) */ text?: boolean }
  | { id: string; type: 'line'; x: number; y: number };
export interface SlipTemplate { id: string; name: string; blocks: SlipBlock[] }

export const TEXT_SIZES = [{ pt: 10, label: 'klein' }, { pt: 14, label: 'mittel' }, { pt: 22, label: 'groß' }, { pt: 32, label: 'riesig' }];
export const QR_SIZES = [{ mm: 20, label: 'klein' }, { mm: 30, label: 'mittel' }, { mm: 45, label: 'groß' }];
const M = 2, LINE = 1.25;
/** Strichcode (Code 128): Richtwert 0,5 mm je Strich-Modul = 4 Druckpunkte bei 203 dpi (mindestens 3 gelten als druckbar); Höhe 14 mm */
const BAR_MODULE = 0.5, BAR_H = 14;
/** Code 128 kennt nur die Zeichen der US-Tastatur (ASCII) – keine Umlaute. */
export const barcodeOk = (d: string) => /^[\x20-\x7e]+$/.test(d.trim());

export const slipTemplateStore = createStore<SlipTemplate[]>('wp.sliptemplates', [], (raw) => (Array.isArray(raw) ? (raw as SlipTemplate[]).filter((t) => t && typeof t.id === 'string' && Array.isArray(t.blocks)) : []));
export const useSlipTemplates = () => useStore(slipTemplateStore);
export const saveSlipTemplate = (t: SlipTemplate) => slipTemplateStore.set((l) => (l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? t : x)) : [...l, t]));
export const removeSlipTemplate = (id: string) => slipTemplateStore.set((l) => l.filter((x) => x.id !== id));
export const newSlipTemplate = (n: number): SlipTemplate => ({ id: uid('zv'), name: `Mein Zettel ${n}`, blocks: [{ id: uid('zb'), type: 'text', x: M, y: 3, text: 'Überschrift', size: 22, bold: true }] });

/** Unterkante aller Bausteine – dort wird der nächste angefügt. */
export const bottomOf = (t: SlipTemplate, wMm: number) => t.blocks.reduce((m, b) => Math.max(m, b.y + blockBox(b, wMm).h), 0);
export function newBlock(type: SlipBlock['type'], t: SlipTemplate, wMm: number): SlipBlock {
  // Rund um einen QR-Code 5 mm frei lassen (Ruhezone: 4 Module nach ISO/IEC 18004), sonst 2 mm
  const code = (k: string) => k === 'qr' || k === 'barcode';
  const gap = code(type) || t.blocks.some((b) => code(b.type)) ? 5 : 2;
  const y = t.blocks.length ? Math.round((bottomOf(t, wMm) + gap) * 2) / 2 : 3, id = uid('zb');
  return type === 'text' ? { id, type, x: M, y, text: 'Text', size: 14 } : type === 'qr' ? { id, type, x: M, y, data: '', size: 30 } : type === 'barcode' ? { id, type, x: 5.5, y, data: '' } : { id, type, x: M, y };
}
/** Zeilen eines Textbausteins: umbrochen auf den Platz rechts von seiner Position. */
export const blockLines = (b: Extract<SlipBlock, { type: 'text' }>, wMm: number) => { const l = wrapText(b.text, Math.max(10, wMm - b.x - M), b.size, b.bold); return l.length ? l : ['']; };
/** Platzbedarf eines Bausteins. */
export function blockBox(b: SlipBlock, wMm: number): { w: number; h: number } {
  if (b.type === 'qr') return { w: Math.min(b.size, wMm - 2 * M), h: Math.min(b.size, wMm - 2 * M) };
  if (b.type === 'line') return { w: Math.max(5, wMm - b.x - M), h: 1.5 };
  if (b.type === 'barcode') {
    const room = Math.max(20, wMm - b.x - 5.5), // links und rechts 5,5 mm frei (Ruhezone 10 Module)
      d = b.data.trim(), n = (d && barcodeOk(d) ? codeModules('code128', d) : 0) ?? 0;
    return { w: Math.min(room, Math.max(30, n * BAR_MODULE)), h: BAR_H };
  }
  const lines = blockLines(b, wMm);
  return { w: Math.max(8, ...lines.map((l) => textWidthMm(l, b.size, b.bold))), h: lines.length * b.size * PT * LINE };
}
/** Baustein an eine Stelle setzen – bleibt immer auf dem Papier (auf halbe Millimeter gerastet). */
export function moveBlock<B extends SlipBlock>(b: B, x: number, y: number, wMm: number): B {
  const r = (v: number) => Math.round(v * 2) / 2, box = blockBox({ ...b, x: M }, wMm);
  const maxX = b.type === 'qr' ? wMm - M - box.w : b.type === 'barcode' ? wMm - M - 20 : b.type === 'line' ? wMm - M - 5 : wMm - M - 10;
  return { ...b, x: r(Math.max(M, Math.min(maxX, x))), y: r(Math.max(1, Math.min(400, y))) };
}
/** Was dem Druck im Weg steht (leer = druckbar). */
export function slipTemplateProblem(t: SlipTemplate): string {
  if (!t.blocks.length) return 'Der Zettel ist noch leer – unten einen Baustein hinzufügen.';
  if (t.blocks.some((b) => b.type === 'qr' && !b.data.trim())) return 'Im QR-Code steht noch nichts – antippen und eintragen, was drin sein soll.';
  if (t.blocks.some((b) => b.type === 'barcode' && !b.data.trim())) return 'Im Strichcode steht noch nichts – antippen und eintragen, was drin sein soll.';
  if (t.blocks.some((b) => b.type === 'barcode' && !barcodeOk(b.data))) return 'Der Strichcode kann nur Buchstaben ohne Umlaute, Ziffern und einfache Zeichen – für alles andere den QR-Code nehmen.';
  return '';
}
/** Vorlage für die gegebene Druckbreite aufbauen. Leere QR-Codes und leere Texte werden weggelassen. */
export function customSlipDoc(t: SlipTemplate, wMm: number, o: { stamp?: string; minH?: number } = {}): LabelDoc {
  const els: LabelEl[] = [];
  for (const raw of t.blocks) {
    const b = moveBlock(raw, raw.x, raw.y, wMm);
    if (b.type === 'qr') { const s = blockBox(b, wMm).w; if (b.data.trim()) els.push({ id: b.id, type: 'qr', x: b.x, y: b.y, data: b.data.trim(), size: s }); }
    else if (b.type === 'barcode') { const box = blockBox(b, wMm); if (b.data.trim() && barcodeOk(b.data)) els.push({ id: b.id, type: 'barcode', x: b.x, y: b.y, data: b.data.trim(), w: box.w, h: box.h, text: b.text !== false }); }
    else if (b.type === 'line') els.push({ id: b.id, type: 'line', x: b.x, y: b.y + 0.5, w: blockBox(b, wMm).w, thickness: 0.5 });
    else blockLines(b, wMm).forEach((l, i) => { if (l) els.push({ id: `${b.id}-${i}`, type: 'text', x: b.x, y: b.y + i * b.size * PT * LINE, text: l, size: b.size, bold: b.bold }); });
  }
  // unter einem Code mehr Abstand zur Stempel-Linie (Ruhezone)
  let y = bottomOf(t, wMm) + (t.blocks.some((b) => b.type === 'qr' || b.type === 'barcode') ? 5.5 : 1.5);
  if (o.stamp) { els.push({ id: 'stempel-l', type: 'line', x: M, y, w: wMm - 2 * M, thickness: 0.3 }); y += 1.8; els.push({ id: 'stempel', type: 'text', x: M, y, text: o.stamp, size: 8 }); y += 8 * PT * LINE; }
  return { w: wMm, h: Math.max(o.minH ?? 0, Math.ceil(y + 3)), continuous: true, elements: els };
}
