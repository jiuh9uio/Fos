/** Zettel für den Bondrucker: Notiz, Einkaufszettel, Aufgaben, Hinweis, Übergabe, Bewertung. Alle Maße in mm; die Länge ergibt sich aus dem Inhalt. */
import { boxOf, PT, textWidthMm, type LabelDoc, type LabelEl } from './model';

export type SlipKind = 'notiz' | 'einkauf' | 'aufgaben' | 'hinweis' | 'uebergabe' | 'bewertung' | 'umschlag';
export interface SlipField { id: string; label: string; example: string; multi?: boolean; /** fester Vorschlagstext: bleibt das Feld leer, wird er gedruckt */ keep?: boolean; /** Internetadresse – wird als QR-Code gedruckt, nie erfunden */ link?: boolean; /** Hilfetext unter dem Feld */ help?: string }
export interface SlipDef { id: SlipKind; name: string; hint: string; /** ohne Datum und Uhrzeit (Zettel für Gäste) */ noStamp?: boolean; /** Eingaben bleiben gespeichert */ remember?: boolean; /** gleichnamige Felder teilt sich dieser Zettel mit einem anderen (z. B. den Bewertungs-Link) */ share?: SlipKind; fields: SlipField[]; /** fertige Texte zum Antippen (füllen das erste Feld) */ presets?: string[] }
export const SLIPS: SlipDef[] = [
  { id: 'notiz', name: 'Notiz', hint: 'Überschrift und ein paar Zeilen Text', fields: [{ id: 'titel', label: 'Überschrift', example: 'Notiz' }, { id: 'text', label: 'Text', example: 'Heizung im Keller entlüften.\nSchlüssel hängt am Brett.', multi: true }] },
  { id: 'einkauf', name: 'Einkaufszettel', hint: 'Jede Zeile bekommt ein Kästchen zum Abhaken', fields: [{ id: 'titel', label: 'Überschrift', example: 'Einkaufen' }, { id: 'text', label: 'Was? (eine Zeile je Teil)', example: '10 × Dübel 8 mm\nSpax 5 × 60\nSilikon weiß', multi: true }] },
  { id: 'aufgaben', name: 'Aufgaben', hint: 'To-do-Liste mit Kästchen', fields: [{ id: 'titel', label: 'Überschrift', example: 'Heute erledigen' }, { id: 'text', label: 'Aufgaben (eine Zeile je Aufgabe)', example: 'Lampe im Flur tauschen\nRegal anschrauben\nMüll rausbringen', multi: true }] },
  { id: 'hinweis', name: 'Hinweis-Zettel', hint: 'Großer Text im Rahmen – zum Aufhängen', fields: [{ id: 'titel', label: 'Großer Text', example: 'Defekt' }, { id: 'text', label: 'Kleiner Text darunter', example: 'Bitte nicht benutzen', multi: true }], presets: ['Defekt', 'Bin gleich zurück', 'Frisch gestrichen', 'Nicht ausschalten', 'Reserviert'] },
  { id: 'uebergabe', name: 'Übergabe-Zettel', hint: 'Für wen, von wem, was', fields: [{ id: 'fuer', label: 'Für', example: 'Herrn Meier' }, { id: 'von', label: 'Von', example: 'Werkstatt' }, { id: 'text', label: 'Was', example: 'Bohrmaschine repariert,\nneues Kabel', multi: true }] },
  { id: 'bewertung', name: 'Bewertung (QR-Code)', hint: 'Zettel für Gäste: QR-Code scannen und bei Google bewerten', noStamp: true, remember: true, fields: [
    { id: 'haus', label: 'Name des Hauses', example: 'Hotel Schützenhaus', keep: true },
    { id: 'frage', label: 'Große Zeile', example: 'Hat es Ihnen bei uns gefallen?', keep: true },
    { id: 'text', label: 'Text darunter', example: 'Dann freuen wir uns über Ihre Bewertung bei Google.', multi: true, keep: true },
    { id: 'link', label: 'Link zur Bewertung', example: '', link: true, help: 'Den Link gibt es im Google-Unternehmensprofil des Hauses (dort „Um Rezensionen bitten“ oder ähnlich – Google benennt das gelegentlich um). Kopieren und hier einfügen. Ohne Link wird kein QR-Code gedruckt.' },
    { id: 'dank', label: 'Zeile ganz unten', example: 'Vielen Dank!', keep: true },
  ] },
  { id: 'umschlag', name: 'Tüten-Zettel zum Falten', hint: 'Über den Tütenrand falten und festtackern: vorn Tisch und Inhalt, hinten die Bewertung mit QR-Code', noStamp: true, share: 'bewertung', fields: [
    { id: 'tisch', label: 'Tisch (leer = Feld zum Reinschreiben)', example: '', help: 'Zum Beispiel 12. Bleibt das Feld leer, steht „Tisch:“ mit einer Linie zum Reinschreiben auf dem Zettel.' },
    { id: 'inhalt', label: 'Inhalt (leer = Linien zum Reinschreiben)', example: '', multi: true, help: 'Eine Zeile je Teil. Bleibt das Feld leer, werden leere Linien gedruckt.' },
    { id: 'haus', label: 'Name des Hauses', example: 'Hotel Schützenhaus', keep: true },
    { id: 'frage', label: 'Große Zeile (Rückseite)', example: 'Hat es Ihnen bei uns gefallen?', keep: true },
    { id: 'text', label: 'Text darunter', example: 'Dann freuen wir uns über Ihre Bewertung bei Google.', multi: true, keep: true },
    { id: 'link', label: 'Link zur Bewertung', example: '', link: true, help: 'Derselbe Link wie beim Zettel „Bewertung“ – einmal eintragen genügt.' },
    { id: 'dank', label: 'Zeile ganz unten', example: 'Vielen Dank!', keep: true },
  ] },
];
/** Tüten-Zettel: freier Rand beiderseits der Falz (Platz für die Tackerklammer) und Zahl der leeren Schreiblinien */
export const FOLD_GAP = 8, FOLD_LINES = 5;
/** Ist das eine brauchbare Internetadresse für den QR-Code? (https, ohne Leerzeichen, nicht überlang) */
export const slipLinkOk = (s: string) => /^https:\/\/[^\s.]+\.\S+$/.test(s.trim()) && s.trim().length <= 300;
/** Lage der Falz auf dem Tüten-Zettel (mm von oben) – genau die halbe Länge. */
export const foldY = (doc: LabelDoc) => doc.h / 2;
/** Größe des QR-Codes auf dem Bewertungs-Zettel in mm */
export const REVIEW_QR = 40;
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
  /** Bewertungs-Seite: Haus, Frage, Text, QR-Code, Dank */
  const review = () => {
    const c = { align: 'center' as const };
    if (v('haus')) { text(v('haus'), fitSize(v('haus'), inner, 22, 13, 2, true), { bold: true, ...c }); rule(0.6); y += 1; }
    if (v('frage')) { text(v('frage'), fitSize(v('frage'), inner, 16, 12, 2, true), { bold: true, ...c }); y += 1; }
    if (v('text')) text(v('text'), 12, c);
    if (slipLinkOk(v('link'))) {
      const size = Math.min(REVIEW_QR, inner - 10);
      y += 5; // Ruhezone um den Code
      els.push({ id: id(), type: 'qr', x: (wMm - size) / 2, y, data: v('link'), size });
      y += size + 5;
      text('Mit der Handy-Kamera scannen', 10, c);
    }
    if (v('dank')) { y += 1.5; text(v('dank'), 16, { bold: true, ...c }); }
  };

  if (kind === 'hinweis') {
    const top = y, pad = 3, w = inner - 2 * pad;
    y += pad + 1;
    if (v('titel')) text(v('titel'), fitSize(v('titel'), w, 34, 16, 3, true), { bold: true, align: 'center', x: m + pad, w });
    if (v('text')) { y += 1.5; text(v('text'), 14, { align: 'center', x: m + pad, w }); }
    y += pad;
    els.push({ id: id(), type: 'rect', x: m, y: top, w: inner, h: y - top, thickness: 0.8 });
    y += 1.5;
  } else if (kind === 'bewertung') {
    review();
  } else if (kind === 'umschlag') {
    // Seite 1 (Bewertung) entsteht normal und wird dann auf den Kopf gestellt: Beim Falten über den Tütenrand liegt die Falz oben,
    // deshalb muss die Seite oberhalb der Falz kopfüber gedruckt werden, damit beide Seiten richtig herum hängen.
    review();
    const hA = y + 1, back = els.splice(0);
    y = 3;
    if (v('tisch')) text(`Tisch ${v('tisch')}`, fitSize(`Tisch ${v('tisch')}`, inner, 30, 16, 1, true), { bold: true, align: 'center' });
    else { const lw = textWidthMm('Tisch:', 18, true) + 2; els.push({ id: id(), type: 'text', x: m, y, w: lw, text: 'Tisch:', size: 18, bold: true }); els.push({ id: id(), type: 'line', x: m + lw, y: y + 18 * PT * LINE - 1, w: inner - lw, thickness: 0.3 }); y += 18 * PT * LINE; }
    rule(0.6);
    text('Inhalt:', 10, { bold: true });
    const items = v('inhalt').split('\n').map((x) => x.trim()).filter(Boolean);
    if (items.length) { y += 0.5; for (const it of items) text(it, 13); }
    else { const n = Math.max(FOLD_LINES, Math.floor((hA - y - (v('haus') ? 9 : 2)) / 8)); for (let i = 0; i < n; i++) { y += 8; els.push({ id: id(), type: 'line', x: m, y, w: inner, thickness: 0.3 }); } }
    if (v('haus')) { y += 3; text(v('haus'), 9, { align: 'center' }); }
    const hB = y + 1, H = Math.ceil(Math.max(hA, hB)), front = els.splice(0);
    for (const e of back) { const b = boxOf(e); els.push({ ...e, x: wMm - e.x - b.w, y: H - e.y - b.h, rot: 180 }); }
    const fold = H + FOLD_GAP;
    els.push({ id: id(), type: 'line', x: 0, y: fold, w: wMm, thickness: 0.2 });
    els.push({ id: id(), type: 'text', x: m, y: fold + 1, w: inner, text: 'hier falten · darunter tackern', size: 7, align: 'center' });
    for (const e of front) els.push({ ...e, y: e.y + fold + FOLD_GAP });
    y = 2 * H + 2 * FOLD_GAP - 3;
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
  return { w: wMm, h: kind === 'umschlag' ? y + 3 : Math.ceil(y + 3), continuous: true, elements: els };
}
/** Datum und Uhrzeit für den Stempel unten auf dem Zettel. */
export const slipStamp = (d = new Date()) => `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
