/** Eingebaute Etikettvorlagen für die Bereiche des Programms. Eigene Vorlagen liegen in `wp.labeltemplates`. */
import { uid } from '../core/num';
import { createStore, useStore } from '../store/storage';
import type { LabelDoc, LabelEl, LabelTemplate, SourceId } from './model';

let n = 0;
const id = () => `e${++n}`;
const T = (x: number, y: number, size: number, text: string, o: Partial<{ bold: boolean; w: number; align: 'left' | 'center' | 'right' }> = {}): LabelEl => ({ id: id(), type: 'text', x, y, size, text, ...o });
const QR = (x: number, y: number, size: number, data: string): LabelEl => ({ id: id(), type: 'qr', x, y, size, data });
const BC = (x: number, y: number, w: number, h: number, data: string): LabelEl => ({ id: id(), type: 'barcode', x, y, w, h, data, text: true });
const BOX = (w: number, h: number): LabelEl => ({ id: id(), type: 'rect', x: 0.6, y: 0.6, w: w - 1.2, h: h - 1.2, thickness: 0.3 });
const LINE = (x: number, y: number, w: number): LabelEl => ({ id: id(), type: 'line', x, y, w, thickness: 0.25 });
const mk = (tid: string, name: string, group: string, source: SourceId, w: number, h: number, elements: LabelEl[], note?: string, continuous = false): LabelTemplate => ({ id: `std-${tid}`, name, group, source, builtin: true, note, doc: { w, h, continuous, elements } });

/** Geräteetikett 62 × 29 mm mit QR-Code rechts. */
const device = (tid: string, name: string, head: string): LabelTemplate => mk(tid, name, 'Geräte & Maschinen', 'inventar', 62, 29, [
  T(2, 1.5, 6, head), T(2, 5, 12, '{{name}}', { bold: true, w: 38 }), T(2, 11.5, 8, '{{hersteller}} {{modell}}', { w: 38 }), T(2, 15.5, 7, 'SN {{seriennummer}}', { w: 38 }),
  LINE(2, 20, 38), T(2, 21.5, 11, '{{code}}', { bold: true, w: 38 }), QR(42, 5.5, 18, '{{kennung}}'),
]);
export const BUILTIN: LabelTemplate[] = [
  device('maschine', 'Maschinenkennzeichnung', 'MASCHINE'),
  device('betriebsmittel', 'Betriebsmittelkennzeichnung', 'BETRIEBSMITTEL'),
  mk('inventar', 'Inventaretikett', 'Geräte & Maschinen', 'inventar', 50, 25, [T(2, 1.5, 6, 'INVENTAR'), T(2, 5, 10, '{{name}}', { bold: true, w: 28 }), T(2, 10.5, 7, '{{standort}}', { w: 28 }), T(2, 17, 12, '{{code}}', { bold: true, w: 28 }), QR(32, 4, 16, '{{kennung}}')]),
  mk('werkzeug', 'Werkzeugkennzeichnung', 'Geräte & Maschinen', 'inventar', 40, 12, [T(1.5, 1.2, 8, '{{name}}', { bold: true, w: 26 }), T(1.5, 6, 9, '{{code}}', { bold: true, w: 26 }), QR(29, 1, 10, '{{kennung}}')], undefined, true),
  mk('qr', 'QR-Code Betriebsmittelverwaltung', 'Geräte & Maschinen', 'inventar', 25, 25, [QR(4, 1.2, 17, '{{kennung}}'), T(1, 19.9, 8, '{{code}}', { bold: true, w: 23, align: 'center' })]),
  mk('seriennummer', 'Seriennummer mit Strichcode', 'Geräte & Maschinen', 'inventar', 62, 29, [T(2, 2, 8, '{{name}}', { w: 58 }), T(2, 7, 7, 'Seriennummer'), BC(2, 11, 58, 13, '{{seriennummer}}')]),
  mk('wartung', 'Wartungsetikett', 'Warnung, Prüfung & Wartung', 'wartung', 62, 29, [BOX(62, 29), T(2.5, 2, 7, 'WARTUNG'), T(2.5, 6, 10, '{{aufgabe}}', { bold: true, w: 57 }), T(2.5, 11.5, 8, '{{code}} · {{name}}', { w: 57 }), LINE(2.5, 16.5, 57), T(2.5, 18, 8, 'Zuletzt: {{zuletzt}}', { w: 57 }), T(2.5, 22.5, 9, 'Nächste: {{faellig}}', { bold: true, w: 57 })]),
  mk('pruefung', 'Prüfkennzeichnung', 'Warnung, Prüfung & Wartung', 'pruefung', 40, 30, [BOX(40, 30), T(2, 2, 10, '{{pruefart}}', { bold: true, w: 36, align: 'center' }), LINE(2, 7.5, 36), T(2, 9, 8, 'am {{pruefdatum}}', { w: 36 }), T(2, 13.5, 8, 'durch {{pruefer}}', { w: 36 }), T(2, 18, 9, 'Nächste Prüfung:', { bold: true }), T(2, 22.5, 11, '{{naechste}}', { bold: true, w: 21 }), T(24.5, 23.5, 7, '{{code}}', { w: 13.5, align: 'right' })], 'Nur für Geräte mit dokumentierter Prüfung oder Kalibrierung in der Gerätehistorie.'),
  mk('lagerplatz', 'Lagerplatzkennzeichnung', 'Lager & Ordnung', 'lager', 100, 50, [BOX(100, 50), T(4, 4, 9, 'LAGERPLATZ'), T(4, 11, 40, '{{lagerplatz}}', { bold: true, w: 62 }), T(4, 38, 11, '{{name}}', { w: 62 }), QR(70, 11, 26, '{{kennung}}')]),
  mk('ersatzteil', 'Ersatzteiletikett', 'Lager & Ordnung', 'lager', 62, 29, [T(2, 2, 11, '{{name}}', { bold: true, w: 58 }), T(2, 8, 8, '{{kategorie}}', { w: 36 }), T(2, 12.5, 8, 'Platz: {{lagerplatz}}', { w: 36 }), BC(2, 17, 36, 10, '{{nummer}}'), QR(42, 9, 17, '{{kennung}}')]),
  mk('raum', 'Raumkennzeichnung', 'Räume & Gebäude', 'raum', 100, 50, [BOX(100, 50), T(4, 5, 32, '{{name}}', { bold: true, w: 92, align: 'center' }), T(4, 26, 13, '{{bereich}}', { w: 92, align: 'center' }), T(4, 38, 10, '{{art}}', { w: 92, align: 'center' })]),
  mk('stromkreis', 'Stromkreiskennzeichnung', 'Elektro', 'stromkreis', 50, 12, [T(1.5, 1.2, 10, '{{name}}', { bold: true, w: 47 }), T(1.5, 6.5, 8, '{{schutz}} · {{rcd}} · {{querschnitt}}', { w: 47 })], undefined, true),
  mk('sicherung', 'Sicherungsbeschriftung (Reiheneinbau 18 mm)', 'Elektro', 'stromkreis', 18, 10, [T(0.8, 1, 6.5, '{{name}}', { bold: true, w: 16.4, align: 'center' }), T(0.8, 5.2, 6, '{{schutz}}', { w: 16.4, align: 'center' })], 'Breite 18 mm = eine Teilungseinheit. Bei breiteren Geräten das Etikett im Editor anpassen.', true),
  mk('kabel', 'Kabelkennzeichnung (Fahne)', 'Elektro', 'frei', 60, 12, [T(2, 1.5, 9, '{{text}}', { bold: true, w: 26 }), T(2, 6.5, 7, '{{zeile2}}', { w: 26 }), LINE(30, 0.5, 0.25), T(32, 1.5, 9, '{{text}}', { bold: true, w: 26 }), T(32, 6.5, 7, '{{zeile2}}', { w: 26 })], 'Beide Hälften tragen denselben Text – um das Kabel legen und zusammenkleben.', true),
  // Brother P-touch (TZe-Band): quer zum Band ist nur der mittlere Streifen bedruckbar (24 mm: rund 18 mm, 12 mm: rund 10,7 mm)
  mk('pt24', 'P-touch-Band 24 mm: zwei Zeilen', 'Freitext & QR-Code', 'frei', 80, 24, [T(3, 3.5, 22, '{{text}}', { bold: true, w: 74 }), T(3, 13.5, 16, '{{zeile2}}', { w: 74 })], 'Für 24-mm-TZe-Band. Bedruckbar ist der mittlere Streifen von rund 18 mm.', true),
  mk('pt12', 'P-touch-Band 12 mm: eine Zeile', 'Freitext & QR-Code', 'frei', 60, 12, [T(2, 1.3, 22, '{{text}}', { bold: true, w: 56 })], 'Für 12-mm-TZe-Band. Bedruckbar ist der mittlere Streifen von rund 10,7 mm.', true),
  mk('pt9-stromkreis', 'P-touch-Band 9 mm: Stromkreis', 'Elektro', 'stromkreis', 40, 9, [T(1.5, 1.1, 16, '{{name}}', { bold: true, w: 37 })], 'Für 9-mm-TZe-Band, z. B. an Klemmen und Leitungen.', true),
  mk('laufnummer', 'Fortlaufende Nummer', 'Freitext & QR-Code', 'frei', 40, 12, [T(2, 2, 8, '{{text}}', { w: 36 }), T(2, 5.5, 13, '{{nr:4}}', { bold: true, w: 36 })], undefined, true),
  // weitere Bänder (TZe): Inhalte im bedruckbaren Mittelstreifen (12 mm: rund 9,9 mm, 18 mm: rund 15,8 mm)
  mk('lagerplatz18', 'Lagerplatz (Band 18 mm)', 'Lager & Ordnung', 'lager', 70, 18, [T(2, 1.5, 24, '{{lagerplatz}}', { bold: true, w: 66 }), T(2, 10.5, 14, '{{name}}', { w: 66 })], 'Für 18-mm-TZe-Band, z. B. an Regalfächern und Kisten.', true),
  mk('raum18', 'Raumschild (Band 18 mm)', 'Räume & Gebäude', 'raum', 70, 18, [T(2, 1.5, 24, '{{name}}', { bold: true, w: 66 }), T(2, 10.5, 14, '{{bereich}}', { w: 66 })], 'Für 18-mm-TZe-Band, z. B. an Türen und Schränken.', true),
  mk('ersatzteil12', 'Ersatzteil (Band 12 mm)', 'Lager & Ordnung', 'lager', 60, 12, [T(1.5, 0.8, 12, '{{name}}', { bold: true, w: 57 }), T(1.5, 5.8, 9, 'Platz: {{lagerplatz}}', { w: 57 })], 'Für 12-mm-TZe-Band, z. B. an Schubladen und Sortierkästen.', true),
  mk('inventar18', 'Inventar mit QR-Code (Band 18 mm)', 'Geräte & Maschinen', 'inventar', 58, 18, [T(1.5, 1.2, 14, '{{name}}', { bold: true, w: 38 }), T(1.5, 6.8, 11, '{{standort}}', { w: 38 }), T(1.5, 11.4, 12, '{{code}}', { bold: true, w: 38 }), QR(41, 1.1, 15.8, '{{kennung}}')], 'Für 18-mm-TZe-Band. Der QR-Code führt zurück zum Eintrag in F.O.S.', true),
  mk('pruefung12', 'Prüfplakette schmal (Band 12 mm)', 'Warnung, Prüfung & Wartung', 'pruefung', 60, 12, [T(1.5, 0.8, 12, '{{pruefart}} {{pruefdatum}}', { bold: true, w: 57 }), T(1.5, 5.8, 10, 'Nächste: {{naechste}}', { w: 57 })], 'Nur für Geräte mit dokumentierter Prüfung oder Kalibrierung in der Gerätehistorie.', true),
  mk('pruefung18', 'Prüfplakette mit QR-Code (Band 18 mm)', 'Warnung, Prüfung & Wartung', 'pruefung', 62, 18, [QR(1.1, 1.1, 15.8, '{{kennung}}'), T(19, 1.1, 13, '{{pruefart}} am {{pruefdatum}}', { bold: true, w: 42 }), T(19, 6.2, 10, 'Nächste: {{naechste}}', { w: 42 }), T(19, 10.6, 10, '{{code}} · {{name}}', { w: 42 })], 'Für 18-mm-TZe-Band. Der QR-Code öffnet mit „Scannen“ in F.O.S das Gerät mit seiner Historie. Nur für Geräte mit dokumentierter Prüfung oder Kalibrierung.', true),
  mk('pruefung24', 'Prüfplakette mit QR-Code (Band 24 mm, groß)', 'Warnung, Prüfung & Wartung', 'pruefung', 70, 24, [QR(3, 3, 18, '{{kennung}}'), T(24, 2.6, 13, '{{pruefart}} am {{pruefdatum}}', { bold: true, w: 44 }), T(24, 7.8, 10, 'durch {{pruefer}}', { w: 44 }), T(24, 12.2, 11, 'Nächste: {{naechste}}', { bold: true, w: 44 }), T(24, 17, 9, '{{code}} · {{name}}', { w: 44 })], 'Für 24-mm-TZe-Band. Der QR-Code öffnet mit „Scannen“ in F.O.S das Gerät mit seiner Historie. Nur für Geräte mit dokumentierter Prüfung oder Kalibrierung.', true),
  mk('frei', 'Freies Etikett (drei Zeilen)', 'Freitext & QR-Code', 'frei', 62, 29, [T(2, 2.5, 14, '{{text}}', { bold: true, w: 58 }), T(2, 11, 10, '{{zeile2}}', { w: 58 }), T(2, 18, 9, '{{zeile3}}', { w: 58 })]),
];
// die Fahnen-Trennlinie ist senkrecht
for (const t of BUILTIN) if (t.id === 'std-kabel') { const l = t.doc.elements.find((e) => e.type === 'line'); if (l && l.type === 'line') { l.rot = 90; l.w = 11; l.x = 30; } }
/**
 * In der Vorlagen-Übersicht zeigen wir nur noch die Bibliothek (`src/print/library.ts`, mehr Formate, Bild je Vorlage) statt
 * dieser älteren, einfacheren Vorlagen – bis auf zwei, für die es in der Bibliothek keine Entsprechung gibt. Die IDs bleiben
 * bestehen, weil andere Seiten (Räume, Inventar, Stromkreise, Lager …) noch direkt per „vorlage=std-…“ darauf verlinken.
 */
const GALLERY_VISIBLE = new Set(['std-qr', 'std-laufnummer']);
for (const t of BUILTIN) if (!GALLERY_VISIBLE.has(t.id)) t.hidden = true;

export const templateStore = createStore<LabelTemplate[]>('wp.labeltemplates', [], (raw) => (Array.isArray(raw) ? (raw as LabelTemplate[]).filter((t) => t && typeof t.id === 'string' && t.doc && Array.isArray(t.doc.elements)).map((t) => ({ ...t, builtin: false })) : []));
export const useOwnTemplates = () => useStore(templateStore);
export const allTemplates = (own: LabelTemplate[]) => [...own, ...BUILTIN];
const cloneDoc = (d: LabelDoc): LabelDoc => ({ ...d, elements: d.elements.map((e) => ({ ...e, id: uid('el'), ...(e.type === 'table' ? { rows: e.rows.map((r) => [...r]) } : {}) })) as LabelEl[] });
/** Vorlage als eigene Kopie anlegen (eingebaute bleiben unverändert). */
export function duplicateTemplate(t: LabelTemplate): LabelTemplate {
  const copy: LabelTemplate = { id: uid('vorl'), name: `${t.name} (eigene)`, group: 'Eigene Vorlagen', source: t.source, note: t.note, ...(t.hints ? { hints: { ...t.hints } } : {}), doc: cloneDoc(t.doc) };
  templateStore.set((l) => [copy, ...l]);
  return copy;
}
export const saveTemplate = (t: LabelTemplate) => templateStore.set((l) => (l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? { ...t, builtin: false } : x)) : [{ ...t, builtin: false }, ...l]));
export const removeTemplate = (tid: string) => templateStore.set((l) => l.filter((x) => x.id !== tid));
export const newTemplate = (): LabelTemplate => ({ id: uid('vorl'), name: 'Neue Vorlage', group: 'Eigene Vorlagen', source: 'frei', doc: { w: 60, h: 12, continuous: true, elements: [{ id: uid('el'), type: 'text', x: 2, y: 1.3, size: 22, bold: true, text: '{{text}}', w: 56 }] } });
