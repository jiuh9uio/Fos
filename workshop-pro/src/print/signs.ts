/**
 * Sicherheitszeichen nach ISO 7010: gelbe Warnzeichen (W), rote Brandschutzzeichen (F) und grüne Rettungszeichen (E).
 *
 * Herkunft: Die Bilddateien sind unverändert von Wikimedia Commons übernommen (dort als gemeinfrei bzw. CC0 ausgewiesen), siehe iso7010/QUELLE.md.
 * Die Namen stammen aus den deutschen Beschreibungen auf Wikimedia Commons; wo dort keiner stand, ist es eine eigene Benennung (`own`).
 * Nicht geprüft: Abgleich mit DIN EN ISO 7010 bzw. ASR A1.3 (Bild, Benennung, Größe, Erkennungsweite, Material).
 * Es sind nur Zeichen enthalten, deren Datei beim Bau geladen werden konnte – die Liste ist nicht die vollständige Norm.
 */
import { PT, type LabelDoc, type LabelEl } from './model';
import { wrapText } from './ghs';

export type SignKind = 'warn' | 'brand' | 'rettung';
export const SIGN_KINDS: { id: SignKind; label: string; hint: string }[] = [
  { id: 'warn', label: 'Warnung (gelb)', hint: 'gelbes Dreieck: Vorsicht, hier droht eine Gefahr' },
  { id: 'brand', label: 'Brandschutz (rot)', hint: 'rotes Viereck: hier ist etwas zum Löschen oder Melden' },
  { id: 'rettung', label: 'Rettung (grün)', hint: 'grünes Viereck: Fluchtweg, Erste Hilfe, Notfall-Einrichtung' },
];
interface Meta { code: string; name: string; own?: boolean }
const M = (code: string, name: string, own = false): Meta => ({ code, name, ...(own ? { own } : {}) });
const META: Meta[] = [
  M('W001', 'Allgemeines Warnzeichen'), M('W002', 'Warnung vor explosionsgefährlichen Stoffen'), M('W003', 'Warnung vor radioaktiven Stoffen oder ionisierender Strahlung'),
  M('W004', 'Warnung vor Laserstrahl'), M('W005', 'Warnung vor nicht ionisierender Strahlung'), M('W006', 'Warnung vor magnetischem Feld'),
  M('W007', 'Warnung vor Hindernissen am Boden'), M('W008', 'Warnung vor Absturzgefahr'), M('W009', 'Warnung vor Biogefährdung'),
  M('W010', 'Warnung vor niedriger Temperatur/Frost'), M('W011', 'Warnung vor Rutschgefahr'), M('W012', 'Warnung vor elektrischer Spannung'),
  M('W013', 'Warnung vor Wachhund'), M('W014', 'Warnung vor Flurförderzeugen'), M('W015', 'Warnung vor schwebender Last'),
  M('W016', 'Warnung vor giftigen Stoffen'), M('W017', 'Warnung vor heißer Oberfläche'), M('W018', 'Warnung vor automatischem Anlauf'),
  M('W019', 'Warnung vor Quetschgefahr'), M('W020', 'Warnung vor Hindernissen im Kopfbereich'), M('W021', 'Warnung vor feuergefährlichen Stoffen'),
  M('W022', 'Warnung vor spitzem Gegenstand'), M('W023', 'Warnung vor ätzenden Stoffen'), M('W024', 'Warnung vor Handverletzungen'),
  M('W025', 'Warnung vor gegenläufigen Rollen'), M('W026', 'Warnung vor Gefahren durch das Aufladen von Batterien'), M('W027', 'Warnung vor optischer Strahlung'),
  M('W028', 'Warnung vor brandfördernden Stoffen'), M('W029', 'Warnung vor Gasflaschen'),
  M('F001', 'Feuerlöscher'), M('F002', 'Löschschlauch'), M('F003', 'Feuerleiter'), M('F004', 'Mittel und Geräte zur Brandbekämpfung'),
  M('F005', 'Brandmelder'), M('F006', 'Brandmeldetelefon'), M('F007', 'Brandschutztür'), M('F016', 'Löschdecke', true),
  M('E001', 'Rettungsweg/Notausgang (links)'), M('E002', 'Rettungsweg/Notausgang (rechts)'), M('E003', 'Erste Hilfe'), M('E004', 'Notruftelefon'),
  M('E007', 'Sammelstelle'), M('E008', 'Notausgangsvorrichtung hinter einer Scheibe (einschlagen)', true), M('E009', 'Arzt'),
  M('E010', 'Automatisierter Externer Defibrillator (AED)'), M('E011', 'Augenspüleinrichtung'), M('E012', 'Notdusche'), M('E013', 'Krankentrage'),
  M('E016', 'Notausstieg mit Fluchtleiter'), M('E017', 'Rettungsausstieg'), M('E018', 'Öffnung durch Linksdrehung'), M('E019', 'Öffnung durch Rechtsdrehung'),
  M('E020', 'Not-Halt-Taster', true), M('E022', 'Tür öffnet durch Drücken links', true), M('E023', 'Tür öffnet durch Drücken rechts', true),
  M('E057', 'Tür öffnet durch Ziehen links', true), M('E058', 'Tür öffnet durch Ziehen rechts', true), M('E059', 'Rettungsleiter'), M('E060', 'Evakuierungsstuhl', true),
];
const FILES = import.meta.glob('./iso7010/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const kindOf = (code: string): SignKind => (code[0] === 'W' ? 'warn' : code[0] === 'F' ? 'brand' : 'rettung');

export interface Sign { code: string; kind: SignKind; name: string; own: boolean; svg: string; /** Breite : Höhe */ ratio: number }
/** SVG-Datei für die Einbettung: ohne XML-Vorspann, mit viewBox (falls nur Breite/Höhe angegeben war) und Markierung für die Druckprüfung. */
export function prepareSvg(raw: string): { svg: string; ratio: number } {
  let svg = raw.slice(raw.indexOf('<svg'));
  const tag = /<svg[^>]*>/.exec(svg)?.[0] ?? '<svg>';
  const num = (n: string) => { const m = new RegExp(`\\s${n}="([0-9.]+)(px)?"`).exec(tag); return m ? Number(m[1]) : NaN; };
  const vb = /viewBox="([^"]+)"/.exec(tag)?.[1].trim().split(/[\s,]+/).map(Number);
  let w = vb?.[2] ?? NaN, h = vb?.[3] ?? NaN;
  let newTag = tag;
  if (!vb) { w = num('width'); h = num('height'); if (w > 0 && h > 0) newTag = tag.replace(/<svg\b/, `<svg viewBox="0 0 ${w} ${h}"`); }
  newTag = newTag.replace(/<svg\b/, '<svg data-ghs="1"');
  svg = newTag + svg.slice(tag.length);
  return { svg, ratio: w > 0 && h > 0 ? w / h : 1 };
}
/** Alle Zeichen, deren Bilddatei vorhanden ist. */
export const SIGNS: Sign[] = META.flatMap((m) => {
  const raw = FILES[`./iso7010/${m.code}.svg`];
  if (!raw || !raw.includes('<svg')) return [];
  return [{ code: m.code, kind: kindOf(m.code), name: m.name, own: !!m.own, ...prepareSvg(raw) }];
});
export const signOf = (code: string) => SIGNS.find((s) => s.code === code);
export const signSrc = (s: Sign) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}`;

export interface SignInput { code: string; /** Text unter dem Zeichen (leer = nur das Zeichen) */ text: string; /** Breite des Zeichens in mm */ width: number }
/** Schildbreiten zur Auswahl – eigene Auswahl handlicher Größen, kein Normwert (die nötige Größe hängt von der Entfernung ab, aus der man es erkennen soll). */
export const SIGN_WIDTHS = [25, 50, 100, 150, 190];
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Schild als Etikett: Zeichen oben, darunter – wenn gewünscht – der Text in fetter Schrift, mittig. */
export function signDoc(input: SignInput): LabelDoc | null {
  const s = signOf(input.code);
  if (!s) return null;
  const w = Math.min(400, Math.max(10, Number.isFinite(input.width) ? input.width : 50)), m = Math.max(1, w * 0.04);
  const imgW = w, imgH = w / s.ratio, W = w + 2 * m;
  const els: LabelEl[] = [{ id: 'sign', type: 'image', x: r2(m), y: r2(m), w: r2(imgW), h: r2(imgH), src: signSrc(s) }];
  let y = m + imgH + m;
  const text = input.text.trim();
  if (text) {
    const pt = Math.max(6, Math.min(48, w * 0.3));
    wrapText(text, pt, w, true).forEach((l, i) => { els.push({ id: `t${i + 1}`, type: 'text', x: r2(m), y: r2(y), w: r2(w), text: l, size: pt, bold: true, align: 'center' }); y += pt * PT * 1.2; });
    y += m * 0.5;
  }
  return { w: r2(W), h: r2(y), elements: els };
}
