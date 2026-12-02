/**
 * Etikett → ZPL II (Zebra). Verwendet nur dokumentierte Befehle aus dem „ZPL II Programming Guide“:
 * ^XA ^XZ ^CI28 ^PW ^LL ^LH ^FO ^A0 ^FB ^FD ^FS ^GB ^BQ ^BC ^BX ^BY ^PQ.
 * Bilder werden in ZPL nicht übertragen (dafür den Windows-Treiber wählen) – das meldet `zplNotes`.
 */
import { mmToDots, PT, type LabelDoc, type LabelEl, type Rot } from './model';

const ORI: Record<Rot, string> = { 0: 'N', 90: 'R', 180: 'I', 270: 'B' };
/** Steuerzeichen des Feldinhalts entschärfen: ^ und ~ würden als Befehl gelesen. */
const fd = (t: string) => t.replace(/[\^~]/g, ' ').replace(/[\r\n]+/g, ' ');
export function zplNotes(doc: LabelDoc): string[] {
  const out: string[] = [];
  if (doc.elements.some((e) => e.type === 'text' && e.font && e.font !== 'sans')) out.push('Die gewählte Schriftart gibt es im Zebra-Drucker nicht – er druckt seine eingebaute Schrift.');
  if (doc.elements.some((e) => e.type === 'image')) out.push('Bilder und Logos werden über ZPL nicht gedruckt – für Etiketten mit Bild den Windows-Treiber verwenden.');
  if (doc.elements.some((e) => e.type === 'text' && e.bold)) out.push('Fettschrift gibt es in der eingebauten Druckerschrift nicht – der Text wird normal gedruckt.');
  return out;
}
function el(e: LabelEl, dpi: number): string {
  const d = (mm: number) => mmToDots(mm, dpi), o = ORI[e.rot ?? 0], at = `^FO${d(e.x)},${d(e.y)}`;
  switch (e.type) {
    case 'text': {
      const h = Math.max(10, d(e.size * PT));
      const block = e.w ? `^FB${d(e.w)},1,0,${e.align === 'center' ? 'C' : e.align === 'right' ? 'R' : 'L'},0` : '';
      return `${at}^A0${o},${h},${h}${block}^FD${fd(e.text)}^FS`;
    }
    case 'qr': {
      // Vergrößerung 1–10 so wählen, dass der Code in die gewünschte Kantenlänge passt (Annahme: bis ca. 33 Module, Version 4)
      const mag = Math.max(1, Math.min(10, Math.floor(d(e.size) / 33)));
      return `${at}^BQN,2,${mag}^FDMA,${fd(e.data)}^FS`;
    }
    case 'datamatrix': { const m = Math.max(1, Math.min(20, Math.floor(d(e.size) / 18))); return `${at}^BX${o},${m},200^FD${fd(e.data)}^FS`; }
    case 'barcode': { const mod = Math.max(1, Math.min(10, Math.floor(d(e.w) / Math.max(35, 11 * (e.data.length + 3))))); return `^BY${mod}${at}^BC${o},${d(e.h)},${e.text ? 'Y' : 'N'},N,N^FD${fd(e.data)}^FS`; }
    case 'line': { const t = Math.max(1, d(e.thickness)); return e.rot === 90 || e.rot === 270 ? `${at}^GB${t},${d(e.w)},${t}^FS` : `${at}^GB${d(e.w)},${t},${t}^FS`; }
    case 'rect': return `${at}^GB${d(e.w)},${d(e.h)},${Math.max(1, d(e.thickness))}^FS`;
    // ^GE Grafik-Ellipse: Breite, Höhe, Strichstärke (ZPL-II-Handbuch); gefüllt = Strichstärke über die halbe kleinere Seite
    case 'ellipse': return `${at}^GE${d(e.w)},${d(e.h)},${e.fill ? Math.ceil(Math.min(d(e.w), d(e.h)) / 2) : Math.max(1, d(e.thickness))}^FS`;
    case 'table': {
      const cols = Math.max(1, ...e.rows.map((r) => r.length)), cw = e.w / cols, h = Math.max(10, d(e.size * PT));
      let s = `${at}^GB${d(e.w)},${d(e.rows.length * e.rowH)},1^FS`;
      for (let r = 1; r < e.rows.length; r++) s += `^FO${d(e.x)},${d(e.y + r * e.rowH)}^GB${d(e.w)},1,1^FS`;
      for (let c = 1; c < cols; c++) s += `^FO${d(e.x + c * cw)},${d(e.y)}^GB1,${d(e.rows.length * e.rowH)},1^FS`;
      e.rows.forEach((row, r) => row.forEach((t, c) => { s += `^FO${d(e.x + c * cw + 0.7)},${d(e.y + r * e.rowH + (e.rowH - e.size * PT) / 2)}^A0N,${h},${h}^FD${fd(t)}^FS`; }));
      return s;
    }
    case 'image': return '';
  }
}
/** Ein Etikett als ZPL-Format; `copies` über ^PQ (der Drucker zählt selbst – kein mehrfaches Senden). */
export function toZpl(doc: LabelDoc, dpi: number, copies = 1): string {
  return `^XA^CI28^PW${mmToDots(doc.w, dpi)}^LL${mmToDots(doc.h, dpi)}^LH0,0${doc.elements.map((e) => el(e, dpi)).join('')}^PQ${Math.max(1, Math.round(copies))},0,1,Y^XZ`;
}
/** Antwort auf „~HS“ (Host Status) auswerten: drei Zeilen zwischen STX und ETX. */
export function parseHostStatus(raw: string): { paperOut: boolean; paused: boolean; headOpen: boolean; ribbonOut: boolean; formatsInBuffer: number } | null {
  const lines = raw.replace(/[\x02\x03]/g, '').split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const a = lines[0].split(','), b = lines[1].split(',');
  if (a.length < 12 || b.length < 10) return null;
  return { paperOut: a[1] === '1', paused: a[2] === '1', formatsInBuffer: Number(a[4]) || 0, headOpen: b[2] === '1', ribbonOut: b[3] === '1' };
}
