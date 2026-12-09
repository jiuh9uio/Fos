/** Zettel für den Bondrucker: Notiz, Einkaufszettel, Aufgaben, Hinweis, Übergabe. Alle Maße in mm; die Länge ergibt sich aus dem Inhalt. */
import { PT, textWidthMm, type LabelDoc, type LabelEl } from './model';

export type SlipKind = 'notiz' | 'einkauf' | 'aufgaben' | 'hinweis' | 'uebergabe';
export interface SlipField { id: string; label: string; example: string; multi?: boolean }
export interface SlipDef { id: SlipKind; name: string; hint: string; fields: SlipField[]; /** fertige Texte zum Antippen (füllen das erste Feld) */ presets?: string[] }
export const SLIPS: SlipDef[] = [
  { id: 'notiz', name: 'Notiz', hint: 'Überschrift und ein paar Zeilen Text', fields: [{ id: 'titel', label: 'Überschrift', example: 'Notiz' }, { id: 'text', label: 'Text', example: 'Heizung im Keller entlüften.\nSchlüssel hängt am Brett.', multi: true }] },
  { id: 'einkauf', name: 'Einkaufszettel', hint: 'Jede Zeile bekommt ein Kästchen zum Abhaken', fields: [{ id: 'titel', label: 'Überschrift', example: 'Einkaufen' }, { id: 'text', label: 'Was? (eine Zeile je Teil)', example: '10 × Dübel 8 mm\nSpax 5 × 60\nSilikon weiß', multi: true }] },
  { id: 'aufgaben', name: 'Aufgaben', hint: 'To-do-Liste mit Kästchen', fields: [{ id: 'titel', label: 'Überschrift', example: 'Heute erledigen' }, { id: 'text', label: 'Aufgaben (eine Zeile je Aufgabe)', example: 'Lampe im Flur tauschen\nRegal anschrauben\nMüll rausbringen', multi: true }] },
  { id: 'hinweis', name: 'Hinweis-Zettel', hint: 'Großer Text im Rahmen – zum Aufhängen', fields: [{ id: 'titel', label: 'Großer Text', example: 'Defekt' }, { id: 'text', label: 'Kleiner Text darunter', example: 'Bitte nicht benutzen', multi: true }], presets: ['Defekt', 'Bin gleich zurück', 'Frisch gestrichen', 'Nicht ausschalten', 'Reserviert'] },
  { id: 'uebergabe', name: 'Übergabe-Zettel', hint: 'Für wen, von wem, was', fields: [{ id: 'fuer', label: 'Für', example: 'Herrn Meier' }, { id: 'von', label: 'Von', example: 'Werkstatt' }, { id: 'text', label: 'Was', example: 'Bohrmaschine repariert,\nneues Kabel', multi: true }] },
];
export const slipDef = (k: SlipKind) => SLIPS.find((s) => s.id === k) ?? SLIPS[0];

const LINE = 1.25;
/** Text in Zeilen umbrechen, die in die Breite passen (Zeichenbreiten wie in der Vorschau). Überlange Wörter werden geteilt. */
export function wrapText(text: string, wMm: number, size: number, bold = false): string[] {
  const out: string[] = [], fits = (s: string) => textWidthMm(s, size, bold) <= wMm;
  for (const para of text.split('\n')) {
    let cur = '';
    for (let word of para.trim().split(/\s+/).filter(Boolean)) {
      while (!fits(word) && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && !fits(word.slice(0, n))) n--;
        if (cur) { out.push(cur); cur = ''; }
        out.push(word.slice(0, n)); word = word.slice(n);
      }
      if (!cur) cur = word;
      else if (fits(`${cur} ${word}`)) cur += ` ${word}`;
      else { out.push(cur); cur = word; }
    }
    out.push(cur);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}
/** Größte Schrift (in ganzen Punkten zwischen min und max), bei der der Text in höchstens `maxLines` Zeilen passt. */
function fitSize(text: string, wMm: number, max: number, min: number, maxLines: number, bold: boolean): number {
  for (let s = max; s > min; s -= 1) if (wrapText(text, wMm, s, bold).length <= maxLines) return s;
  return min;
}

export interface SlipOptions { /** Datum und Uhrzeit unten andrucken */ stamp?: string }
/** Zettel für die gegebene Druckbreite aufbauen. Leere Felder werden weggelassen – es wird nichts erfunden. */
export function slipDoc(kind: SlipKind, data: Record<string, string>, wMm: number, o: SlipOptions = {}): LabelDoc {
  const m = 2, inner = wMm - 2 * m, els: LabelEl[] = [];
  let y = 3, n = 0;
  const id = () => `z${++n}`;
  const text = (t: string, size: number, opt: { bold?: boolean; align?: 'left' | 'center'; x?: number; w?: number } = {}) => {
    const x = opt.x ?? m, w = opt.w ?? inner;
    for (const l of wrapText(t, w, size, opt.bold)) { if (l) els.push({ id: id(), type: 'text', x, y, w, text: l, size, bold: opt.bold, align: opt.align ?? 'left' }); y += size * PT * LINE; }
  };
  const rule = (thickness = 0.4) => { y += 1; els.push({ id: id(), type: 'line', x: m, y, w: inner, thickness }); y += thickness + 1.5; };
  const v = (k: string) => (data[k] ?? '').trim();

  if (kind === 'hinweis') {
    const top = y, pad = 3, w = inner - 2 * pad;
    y += pad + 1;
    if (v('titel')) text(v('titel'), fitSize(v('titel'), w, 34, 16, 3, true), { bold: true, align: 'center', x: m + pad, w });
    if (v('text')) { y += 1.5; text(v('text'), 14, { align: 'center', x: m + pad, w }); }
    y += pad;
    els.push({ id: id(), type: 'rect', x: m, y: top, w: inner, h: y - top, thickness: 0.8 });
    y += 1.5;
  } else if (kind === 'uebergabe') {
    text('Übergabe', 18, { bold: true }); rule(0.6);
    for (const [k, label] of [['fuer', 'Für'], ['von', 'Von']] as const) if (v(k)) { text(`${label}:`, 9); text(v(k), 14, { bold: true }); y += 1; }
    if (v('text')) { text('Was:', 9); text(v('text'), 12); }
  } else {
    if (v('titel')) { text(v('titel'), 18, { bold: true }); rule(0.6); }
    if (kind === 'notiz') { if (v('text')) text(v('text'), 12); }
    else {
      const size = 12, box = 4, lh = size * PT * LINE;
      for (const item of v('text').split('\n').map((s) => s.trim()).filter(Boolean)) {
        const lines = wrapText(item, inner - box - 2, size);
        els.push({ id: id(), type: 'rect', x: m, y: y + (lh - box) / 2, w: box, h: box, thickness: 0.4 });
        for (const l of lines) { els.push({ id: id(), type: 'text', x: m + box + 2, y, w: inner - box - 2, text: l, size }); y += lh; }
        y += 1.6;
      }
    }
  }
  if (o.stamp) { rule(0.3); text(o.stamp, 8); }
  return { w: wMm, h: Math.ceil(y + 3), continuous: true, elements: els };
}
/** Datum und Uhrzeit für den Stempel unten auf dem Zettel. */
export const slipStamp = (d = new Date()) => `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
