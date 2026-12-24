/**
 * Automatische Etikettenlänge für Bandetiketten (P-touch): Das Etikett ist so lang wie sein Inhalt, nicht länger.
 * Bibliotheks-Vorlagen werden mit `fitBandLength` neu gebaut; einfache Standardvorlagen (nur Text, Symbol, Rahmen, Strich)
 * werden hier gekürzt oder verlängert. Alles andere (QR-Code, Strichcode, Tabelle, Schlauch, feste Maße) bleibt unverändert.
 */
import { BAND_MIN, designOf, fitBandLength, libraryTemplate, maxLenOfId } from './library';
import { withIcon } from './icons';
import { boxOf, resolve, textWidthMm, type Data, type LabelDoc, type LabelEl, type LabelTemplate } from './model';

/** Vorlagen, deren Länge eine feste Bedeutung hat (Teilungseinheit am Sicherungsautomaten, Kabelfahne mit zwei Hälften) */
const FIXED = new Set(['std-sicherung', 'std-kabel']);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Kann die Länge dieses Etiketts automatisch angepasst werden? */
export function canAutoLength(t: LabelTemplate): boolean {
  if (FIXED.has(t.id)) return false;
  if (t.id.startsWith('lib-')) { const ref = designOf(t.id); return !!ref && !!t.doc.continuous && !t.doc.tube && !ref.design.mini && !ref.design.twin && !ref.design.table; }
  return simpleBand(t.doc);
}
function simpleBand(doc: LabelDoc): boolean {
  return !!doc.continuous && !doc.tube && doc.elements.every((e) => e.type === 'text' || e.type === 'image' || e.type === 'rect' || (e.type === 'line' && !e.rot) ) && doc.elements.some((e) => e.type === 'text');
}

/**
 * Bereits ausgefülltes Bandetikett auf die nötige Länge bringen (ganze mm, mindestens `BAND_MIN`).
 * Nur Text zählt als Inhalt; Texte, die bisher bis zum rechten Rand reichten, werden mit dem Etikett breiter bzw. schmaler.
 */
export function autoLength(doc: LabelDoc, maxLen = 1000): LabelDoc {
  if (!simpleBand(doc) || doc.elements.every((e) => e.type !== 'text' || !e.text.trim())) return doc;
  const m = Math.max(0.5, Math.min(...doc.elements.map((e) => e.x)));
  const spans = (e: LabelEl) => 'w' in e && typeof e.w === 'number' && e.x + e.w >= doc.w - m - 1.5 && e.x + e.w <= doc.w + 0.01;
  let need = 0;
  for (const e of doc.elements) {
    if (e.type === 'text') {
      if (!e.text.trim()) continue;
      const nat = textWidthMm(e.text, e.size, e.bold, e.font);
      need = Math.max(need, e.x + (spans(e) || !e.w ? nat : Math.max(nat, e.w)) + m);
    } else if (e.type === 'image') need = Math.max(need, e.x + e.w + m);
  }
  const len = Math.min(maxLen, Math.max(BAND_MIN, Math.ceil(need - 0.001)));
  return resizeBand(doc, len);
}

/** Einfaches Bandetikett auf eine bestimmte Länge bringen: Texte, Rahmen und Striche, die bis zum rechten Rand reichten, wachsen bzw. schrumpfen mit. */
export function resizeBand(doc: LabelDoc, len: number): LabelDoc {
  if (!simpleBand(doc) || Math.abs(len - doc.w) < 0.05) return doc;
  const m = Math.max(0.5, Math.min(...doc.elements.map((e) => e.x)));
  const spans = (e: LabelEl) => 'w' in e && typeof e.w === 'number' && e.x + e.w >= doc.w - m - 1.5 && e.x + e.w <= doc.w + 0.01;
  return { ...doc, w: len, elements: doc.elements.map((e): LabelEl => (spans(e) && (e.type === 'text' || e.type === 'rect' || e.type === 'line') ? { ...e, w: r1(len - m - e.x) } : e)) };
}

/** Links/rechts spiegeln: Symbol bzw. QR-Code wandert auf die andere Seite, der Text rückt nach (jedes Element behält seine Ausrichtung). Rahmen und Striche über die ganze Länge bleiben. */
export function mirrorDoc(doc: LabelDoc): LabelDoc {
  const W = doc.w;
  const flip = (e: LabelEl): LabelEl => {
    if (e.rot === 90 || e.rot === 270) return e;
    const b = e.type === 'text' ? (e.w ?? textWidthMm(e.text, e.size, e.bold, e.font)) : boxOf(e).w;
    return { ...e, x: r1(W - e.x - b) };
  };
  return { ...doc, elements: doc.elements.map(flip) };
}

export interface FitOptions {
  head?: string; icon?: string; /** Symbol links überhaupt erlaubt (symbolRule) */ iconOk?: boolean; index?: number; first?: number;
  /** feste Länge in mm (statt automatisch): zu lange Texte werden kleiner gedruckt statt schmaler */ fixedLen?: number;
  /** Symbol bzw. QR-Code links (Vorgabe) oder rechts vom Text */ side?: 'links' | 'rechts';
}
const shrinkAll = (doc: LabelDoc): LabelDoc => ({ ...doc, elements: doc.elements.map((e): LabelEl => (e.type === 'text' && e.w ? { ...e, shrink: true } : e)) });
/**
 * Etikett für einen Datensatz: ausgefüllt, mit Symbol, auf die nötige (`auto`) oder eine feste Länge (`fixedLen`) gebracht,
 * Symbol/Code auf Wunsch rechts. Bei fester Länge passt sich die Schrift an (kleiner statt gequetscht).
 */
export function fitResolve(t0: LabelTemplate, data: Data, auto: boolean, o: FitOptions = {}): LabelDoc {
  const { head, icon, iconOk = true, index = 0, first = 1, fixedLen, side = 'links' } = o;
  const icn = icon && iconOk ? icon : '';
  const put = (doc: LabelDoc) => (icn ? withIcon(doc, icn) : doc);
  const done = (doc: LabelDoc) => (side === 'rechts' ? mirrorDoc(doc) : doc);
  if (fixedLen !== undefined && Number.isFinite(fixedLen)) {
    const cap = t0.id.startsWith('lib-') ? maxLenOfId(t0.id) : 0, len = Math.max(BAND_MIN, Math.min(cap > 0 ? cap : 1000, Math.round(fixedLen)));
    if (t0.id.startsWith('lib-') && canAutoLength(t0)) {
      // mit Symbol ist das Etikett um dessen Platz länger: Textteil entsprechend kürzer bauen, damit die Gesamtlänge stimmt
      const build = (l: number) => put(shrinkAll((libraryTemplate(t0.id, { head, bandLen: l }) ?? t0).doc));
      const first1 = build(len), add = Math.max(0, first1.w - len);
      return done(resolve(add > 0 ? build(Math.max(BAND_MIN, len - add)) : first1, data, index, first));
    }
    if (canAutoLength(t0)) return done(resolve(resizeBand(shrinkAll(put(t0.doc)), len), data, index, first));
  }
  if (auto && canAutoLength(t0)) {
    if (t0.id.startsWith('lib-')) {
      const len = fitBandLength(t0.id, data, head);
      const t = libraryTemplate(t0.id, { head, ...(len !== undefined ? { bandLen: len } : {}) }) ?? t0;
      return done(resolve(put(t.doc), data, index, first));
    }
    return done(autoLength(resolve(put(t0.doc), data, index, first)));
  }
  return done(resolve(put(t0.doc), data, index, first));
}
