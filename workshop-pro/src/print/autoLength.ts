/**
 * Automatische Etikettenlänge für Bandetiketten (P-touch): Das Etikett ist so lang wie sein Inhalt, nicht länger.
 * Bibliotheks-Vorlagen werden mit `fitBandLength` neu gebaut; einfache Standardvorlagen (nur Text, Symbol, Rahmen, Strich)
 * werden hier gekürzt oder verlängert. Alles andere (QR-Code, Strichcode, Tabelle, Schlauch, feste Maße) bleibt unverändert.
 */
import { BAND_MIN, designOf, fitBandLength, libraryTemplate } from './library';
import { withIcon } from './icons';
import { resolve, textWidthMm, type Data, type LabelDoc, type LabelEl, type LabelTemplate } from './model';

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
  if (Math.abs(len - doc.w) < 0.05) return doc;
  return {
    ...doc, w: len,
    elements: doc.elements.map((e): LabelEl => (spans(e) && (e.type === 'text' || e.type === 'rect' || e.type === 'line') ? { ...e, w: r1(len - m - e.x - (e.type === 'rect' ? 0 : 0)) } : e)),
  };
}

export interface FitOptions { head?: string; icon?: string; /** Symbol links überhaupt erlaubt (symbolRule) */ iconOk?: boolean; index?: number; first?: number }
/** Etikett für einen Datensatz: ausgefüllt, mit Symbol und – wenn `auto` – auf die nötige Länge gebracht. */
export function fitResolve(t0: LabelTemplate, data: Data, auto: boolean, o: FitOptions = {}): LabelDoc {
  const { head, icon, iconOk = true, index = 0, first = 1 } = o;
  const icn = icon && iconOk ? icon : '';
  const put = (doc: LabelDoc) => (icn ? withIcon(doc, icn) : doc);
  if (auto && canAutoLength(t0)) {
    if (t0.id.startsWith('lib-')) {
      const len = fitBandLength(t0.id, data, head);
      const t = libraryTemplate(t0.id, { head, ...(len !== undefined ? { bandLen: len } : {}) }) ?? t0;
      return resolve(put(t.doc), data, index, first);
    }
    return autoLength(resolve(put(t0.doc), data, index, first));
  }
  return resolve(put(t0.doc), data, index, first);
}
