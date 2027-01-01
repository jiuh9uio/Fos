/**
 * Einheitliche Beschreibung eines Druckinhalts (Etikett). Alle Maße in Millimetern, Ursprung oben links.
 * Diese Beschreibung ist die einzige Quelle: Vorschau, Windows-Druck, PDF, ZPL und TSPL werden daraus erzeugt.
 */
export type Rot = 0 | 90 | 180 | 270;
interface Base { id: string; x: number; y: number; rot?: Rot }
export type FontId = 'sans' | 'serif' | 'mono';
export interface TextEl extends Base { type: 'text'; text: string; size: number; bold?: boolean; w?: number; /** zu lange Texte kleiner setzen statt schmaler drücken (Mini-Etiketten) */ shrink?: boolean; align?: 'left' | 'center' | 'right'; /** Schriftart (Vorschau, Windows, PDF, Rasterdruck); Zebra/TSC nutzen ihre eingebauten Schriften */ font?: FontId }
export interface CodeEl extends Base { type: 'qr' | 'datamatrix'; data: string; size: number }
export interface BarcodeEl extends Base { type: 'barcode'; data: string; w: number; h: number; text?: boolean }
export interface LineEl extends Base { type: 'line'; w: number; thickness: number }
export interface RectEl extends Base { type: 'rect'; w: number; h: number; thickness: number }
/** Kreis bzw. Ellipse (Kreis: w = h) */
export interface EllipseEl extends Base { type: 'ellipse'; w: number; h: number; thickness: number; fill?: boolean }
export interface ImageEl extends Base { type: 'image'; src: string; w: number; h: number; /** Hell und Dunkel tauschen – für helle Schrift auf dunklem Band */ invert?: boolean }
export interface TableEl extends Base { type: 'table'; rows: string[][]; w: number; rowH: number; size: number; /** erste Zeile ist die Kopfzeile (fett) */ head?: boolean }
export type LabelEl = TextEl | CodeEl | BarcodeEl | LineEl | RectEl | EllipseEl | ImageEl | TableEl;
export type ElType = LabelEl['type'];

export interface LabelDoc { w: number; h: number; /** Endlosband: Höhe = Abschnittlänge */ continuous?: boolean; /** Schrumpfschlauch (Brother HSe) statt Band */ tube?: boolean; elements: LabelEl[] }
export interface LabelTemplate { id: string; name: string; group: string; doc: LabelDoc; /** aus welchem Datenbestand die Felder kommen */ source: SourceId; builtin?: boolean; note?: string; /** Beschriftung der Eingabefelder bei freier Eingabe */ hints?: Record<string, string>; /** in der Vorlagen-Übersicht ausgeblendet (z. B. durch eine Bibliotheks-Vorlage ersetzt) – die ID bleibt für bestehende Verweise gültig */ hidden?: boolean }
export type SourceId = 'frei' | 'inventar' | 'pruefung' | 'wartung' | 'lager' | 'raum' | 'projekt' | 'stromkreis';

export type Data = Record<string, string>;
const pad = (n: number, len: number) => String(n).padStart(len, '0');
/**
 * Platzhalter ersetzen: {{feld}} aus dem Datensatz · {{datum}} heute · {{nr}} bzw. {{nr:4}} fortlaufende Nummer (Start + Index).
 * Unbekannte Felder werden leer – nie mit erfundenem Inhalt gefüllt.
 */
export function fill(text: string, data: Data, index = 0, serialStart = 1, today = new Date()): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_äöüß]+)(?::(\d+))?\s*\}\}/g, (_m, key: string, len?: string) => {
    if (key === 'nr') return pad(serialStart + index, len ? Number(len) : 1);
    if (key === 'datum') return today.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return data[key] ?? '';
  });
}
/** Alle Texte und Code-Inhalte eines Etiketts für einen Datensatz auflösen. */
export function resolve(doc: LabelDoc, data: Data, index = 0, serialStart = 1, today = new Date()): LabelDoc {
  const f = (t: string) => fill(t, data, index, serialStart, today);
  return { ...doc, elements: doc.elements.map((e) => (e.type === 'text' ? shrinkText({ ...e, text: f(e.text) }) : e.type === 'qr' || e.type === 'datamatrix' || e.type === 'barcode' ? { ...e, data: f(e.data) } : e.type === 'table' ? { ...e, rows: e.rows.map((r) => r.map(f)) } : e)) };
}
/** Kleinste Schrift beim Verkleinern; darunter wird (wie sonst) schmaler gedruckt */
export const SHRINK_MIN_PT = 3.5;
/** Mini-Etikett: passt der Text nicht in die Breite, wird die Schrift kleiner (mittig in der alten Zeile) */
function shrinkText(e: TextEl): TextEl {
  if (!e.shrink || !e.w || !e.text.trim()) return e;
  const tw = textWidthMm(e.text, e.size, e.bold, e.font);
  if (tw <= e.w) return e;
  const size = Math.max(SHRINK_MIN_PT, Math.floor(e.size * (e.w / tw) * 10) / 10);
  return { ...e, size, y: Math.round((e.y + ((e.size - size) * PT * 1.2) / 2) * 100) / 100 };
}
/** Welche Felder verwendet eine Vorlage? (für die Anzeige „braucht: …“) */
export function fieldsOf(doc: LabelDoc): string[] {
  const out = new Set<string>();
  const scan = (t: string) => { for (const m of t.matchAll(/\{\{\s*([a-zA-Z0-9_äöüß]+)/g)) if (m[1] !== 'nr' && m[1] !== 'datum') out.add(m[1]); };
  for (const e of doc.elements) { if (e.type === 'text') scan(e.text); else if (e.type === 'qr' || e.type === 'datamatrix' || e.type === 'barcode') scan(e.data); else if (e.type === 'table') e.rows.flat().forEach(scan); }
  return [...out];
}
/**
 * Zeichenbreiten von Arial (= Helvetica-Metriken aus den Adobe-AFM-Dateien), in 1/1000 der Schriftgröße.
 * Ersetzt die frühere Pauschale 0,55 – Großbuchstaben und Fettschrift sind deutlich breiter und liefen sonst in Codes hinein.
 */
const W_REG: Record<string, number> = {};
const W_BOLD: Record<string, number> = {};
const put = (t: Record<string, number>, chars: string, w: number) => { for (const c of chars) t[c] = w; };
put(W_REG, 'abdeghnopqu0123456789#$_?ä öü', 556); put(W_REG, 'ckszvxyJ', 500); put(W_REG, 'ijl\'', 222); put(W_REG, 'ft .,:;!/\\[]I·', 278); put(W_REG, 'r-()°²³', 333);
put(W_REG, 'mM', 833); put(W_REG, 'w', 722); put(W_REG, 'ABEKPSVXYÄ&', 667); put(W_REG, 'CDHNRUwÜ', 722); put(W_REG, 'GOQÖØ', 778); put(W_REG, 'FTZ', 611); put(W_REG, 'L', 556); put(W_REG, 'W', 944);
put(W_REG, 'ß', 611); put(W_REG, '×+=<>→←≈±~', 584); put(W_REG, '%', 889); put(W_REG, '@', 1015); put(W_REG, '"', 355); put(W_REG, '–', 556); put(W_REG, '—', 1000); put(W_REG, '½¼', 834); put(W_REG, 'µø', 578); put(W_REG, 'Ø', 778); put(W_REG, '€', 556);
put(W_BOLD, 'aceshkvxy0123456789#$_?äß', 556); put(W_BOLD, 'bdgnopquöüJ', 611); put(W_BOLD, 'z', 500); put(W_BOLD, 'ijl \'.,/\\I·', 278); put(W_BOLD, 'ft:;!-()°²³', 333); put(W_BOLD, 'r', 389);
put(W_BOLD, 'm', 889); put(W_BOLD, 'M', 833); put(W_BOLD, 'w', 778); put(W_BOLD, 'ABCDHKNRUÄÜ&', 722); put(W_BOLD, 'EPSVXY', 667); put(W_BOLD, 'GOQÖØ', 778); put(W_BOLD, 'FLTZ', 611); put(W_BOLD, 'W', 944);
put(W_BOLD, '×+=<>→←≈±~', 584); put(W_BOLD, '%', 889); put(W_BOLD, '@', 975); put(W_BOLD, '"', 474); put(W_BOLD, '–', 556); put(W_BOLD, '—', 1000); put(W_BOLD, '½¼', 834); put(W_BOLD, 'µø', 611); put(W_BOLD, '€', 556);
/** Breite eines Texts in mm (Arial/Helvetica; Courier: 0,6 je Zeichen). Unbekannte Zeichen zählen breit (0,7). */
export function textWidthMm(text: string, sizePt: number, bold = false, font: FontId = 'sans'): number {
  if (font === 'mono') return text.length * 0.6 * sizePt * PT;
  const t = bold ? W_BOLD : W_REG;
  let u = 0;
  for (const c of text) u += t[c] ?? 700;
  return (u / 1000) * sizePt * PT;
}
export const mmToDots = (mm: number, dpi: number) => Math.round((mm * dpi) / 25.4);
/** Umschließendes Rechteck eines Elements in mm (Text: geschätzt aus Schriftgröße und Länge, wenn keine Breite gesetzt ist). */
export function boxOf(e: LabelEl): { w: number; h: number } {
  let w: number, h: number;
  switch (e.type) {
    case 'qr': case 'datamatrix': w = e.size; h = e.size; break;
    case 'text': w = e.w ?? Math.max(3, textWidthMm(e.text, e.size, e.bold, e.font)); h = e.size * 0.3528 * 1.2; break;
    case 'line': w = e.w; h = Math.max(e.thickness, 0.6); break;
    case 'table': w = e.w; h = e.rows.length * e.rowH; break;
    default: w = e.w; h = e.h;
  }
  return e.rot === 90 || e.rot === 270 ? { w: h, h: w } : { w, h };
}
/** Ragt ein Element über das Etikett hinaus? (Warnung im Editor und vor dem Druck) – Text ohne feste Breite wird nicht gewertet. */
export function outside(doc: LabelDoc): string[] {
  const out: string[] = [];
  for (const e of doc.elements) {
    const b = boxOf(e), w = e.type === 'text' && e.w === undefined ? 0 : b.w;
    if (e.x < -0.05 || e.y < -0.05 || e.x + w > doc.w + 0.05 || e.y + b.h > doc.h + 0.05) out.push(e.id);
  }
  return out;
}
export const PT = 0.3528; // mm je Punkt
