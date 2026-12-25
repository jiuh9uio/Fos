/**
 * Etiketten-Bibliothek: viele fertige Etiketten für alle Bereiche, jeweils in mehreren Formaten –
 * von TZe-Band (Brother P-touch, 6 bis 24 mm) bis 100 × 150 mm (4 × 6 Zoll).
 *
 * Jede Vorlage entsteht aus einem Inhalt (Zeilen, Kopfzeile, Code) und einem Format. Die Anordnung wird
 * gerechnet: Bei Bändern nur im bedruckbaren Mittelstreifen (Werte aus `ptouch.ts`), bei Etiketten mit Rand.
 * Text, der zu lang ist, wird beim Druck schmaler gesetzt (feste Breite) – er läuft nie über den Rand.
 */
import type { Data, LabelDoc, LabelEl, LabelTemplate, SourceId } from './model';
import { PT, boxOf, fill, resolve, textWidthMm } from './model';
import { PT_TAPES, safeMm, type PtTape } from './ptouch';

export type FormatId = 'band6' | 'band9' | 'band12' | 'band18' | 'band24' | 'hse58' | 'hse88' | 'hse117' | 'hse177' | 'hse236' | 'e50x25' | 'e62x29' | 'e100x50' | 'e100x100' | 'e100x150';
export interface LibFormat { id: FormatId; name: string; w: number; h: number; band: boolean; /** Schrumpfschlauch (Brother HSe 2:1) */ tube?: boolean }
const BAND = (mm: number): LibFormat => ({ id: `band${mm}` as FormatId, name: `Band ${mm} mm`, w: 0, h: mm, band: true });
const HSE = (mm: number): LibFormat => ({ id: `hse${String(mm).replace('.', '')}` as FormatId, name: `Schrumpfschlauch ${String(mm).replace('.', ',')} mm`, w: 0, h: mm, band: true, tube: true });
export const FORMATS: Record<FormatId, LibFormat> = {
  band6: BAND(6), band9: BAND(9), band12: BAND(12), band18: BAND(18), band24: BAND(24),
  hse58: HSE(5.8), hse88: HSE(8.8), hse117: HSE(11.7), hse177: HSE(17.7), hse236: HSE(23.6),
  e50x25: { id: 'e50x25', name: '50 × 25 mm', w: 50, h: 25, band: false },
  e62x29: { id: 'e62x29', name: '62 × 29 mm', w: 62, h: 29, band: false },
  e100x50: { id: 'e100x50', name: '100 × 50 mm', w: 100, h: 50, band: false },
  e100x100: { id: 'e100x100', name: '100 × 100 mm', w: 100, h: 100, band: false },
  e100x150: { id: 'e100x150', name: '100 × 150 mm (4 × 6 Zoll)', w: 100, h: 150, band: false },
};
export const CATEGORIES = ['Schrauben & Befestigung', 'Elektro', 'Netzwerk & IT', 'Geräte & Maschinen', 'Warnung, Prüfung & Wartung', 'Lager & Ordnung', 'Räume & Gebäude', 'Sanitär, Heizung & Kühlung', 'Freitext & QR-Code'] as const;
export type Category = (typeof CATEGORIES)[number];
/** Unterkategorien je Kategorie – passend zu den Arbeitsbereichen im Programm (z. B. Elektro › Leitung, Elektro › Verteiler). */
export interface SubCat { id: string; name: string; designs: string[] }
export const SUBCATS: Partial<Record<Category, SubCat[]>> = {
  Elektro: [
    { id: 'kabel', name: 'Kabel & Leitungen', designs: ['leitung', 'kabelfahne', 'klemme'] },
    { id: 'verteiler', name: 'Verteiler & Stromkreise', designs: ['stromkreis', 'sicherung', 'verteiler', 'schaltanlage'] },
    { id: 'kleinteile', name: 'Hülsen, Kabelschuhe & Klemmen', designs: ['elektro-kurz', 'elektro-lang', 'elektro-beides'] },
    { id: 'dosen', name: 'Schalter, Steckdosen & Hinweise', designs: ['steckdose', 'hinweis'] },
  ],
  'Netzwerk & IT': [
    { id: 'geraete', name: 'Geräte & Schrank', designs: ['net-server', 'net-switch', 'net-router', 'net-ap', 'net-firewall', 'net-nas', 'net-usv', 'net-geraet', 'net-schrank'] },
    { id: 'kabel', name: 'Dosen, Ports & Kabel', designs: ['netzwerk', 'net-port', 'net-patchkabel', 'net-lwl'] },
    { id: 'netze', name: 'Netze & Zugang', designs: ['net-vlan', 'net-wlan-qr', 'net-adresse'] },
  ],
  'Sanitär, Heizung & Kühlung': [
    { id: 'rohre', name: 'Rohre & Leitungen', designs: ['rohr', 'wasser'] },
    { id: 'armaturen', name: 'Armaturen & Geräte', designs: ['ventil', 'kuehl'] },
  ],
  'Schrauben & Befestigung': [
    { id: 'kaesten', name: 'Fächer & Sortimentskästen', designs: ['magazin', 'fach', 'sortiment', 'sortiment-tabelle', 'schrauben-tabelle'] },
    { id: 'einzeln', name: 'Schrauben & Dübel', designs: ['schraube', 'schraube-qr', 'duebel'] },
  ],
  'Geräte & Maschinen': [
    { id: 'werkzeug', name: 'Werkzeuge & Geräte', designs: ['werkzeug', 'werkzeug-qr', 'geraet', 'inventar', 'eigentum'] },
    { id: 'maschinen', name: 'Maschinen & Teile', designs: ['maschinenakte', 'typenschild', 'seriennummer', 'schmierstelle', 'ersatzteil'] },
  ],
  'Warnung, Prüfung & Wartung': [
    { id: 'warnen', name: 'Warnen & Hinweisen', designs: ['spannung', 'heiss', 'quetsch', 'zutritt', 'psa', 'nothalt'] },
    { id: 'fristen', name: 'Warnung, Prüfung & Wartung', designs: ['pruefung', 'wartung', 'naechste'] },
    { id: 'zustand', name: 'Zustand', designs: ['gesperrt', 'reparatur', 'gereinigt'] },
  ],
  'Lager & Ordnung': [
    { id: 'plaetze', name: 'Regale & Plätze', designs: ['regal', 'lagerplatz', 'fach-qr', 'kiste'] },
    { id: 'artikel', name: 'Artikel & Material', designs: ['artikel', 'artikel-qr', 'material', 'mindestbestand'] },
  ],
  'Räume & Gebäude': [
    { id: 'raeume', name: 'Räume & Türen', designs: ['raumnummer', 'raum-qr-kurz', 'tuer', 'raum-qr', 'raum-qr-web'] },
    { id: 'sonstiges', name: 'Schlüssel & Projekte', designs: ['schluessel', 'projekt'] },
  ],
};

interface Line { t: string; w?: number; bold?: boolean }
export interface Design {
  id: string; name: string; cat: Category; source: SourceId;
  /** Beschriftung der Eingabefelder bei freier Eingabe */ hints?: Record<string, string>;
  head?: string; lines: Line[];
  code?: { type: 'qr' | 'barcode' | 'datamatrix'; data: string };
  formats: FormatId[];
  /** Länge auf dem Band in mm (Vorgabe 50) */ bandLen?: number;
  frame?: boolean;
  /** größte Länge in mm (kleiner als das Band zulässt), z. B. für Kürzel-Etiketten */ maxLen?: number;
  /** Mini-Etikett: eine Zeile mehr auf schmalem Band, zu lange Texte werden kleiner statt breiter (Band wächst nicht mit) */ mini?: boolean;
  /** zwei gleiche Hälften (Kabelfahne) */ twin?: boolean;
  /** Symbol, das links schon vorgewählt ist (print/icons.ts); lässt sich abwählen */ icon?: string;
  /**
   * Tabelle statt Zeilen: feste Kopfzeile (optional) und Zeilen aus festen Texten oder Feldern ({{feld}}).
   * Passen nicht alle Zeilen auf ein Format, werden die unteren weggelassen (Mindest-Zeilenhöhe).
   */
  table?: { header?: string[]; rows: string[][] };
  note?: string;
}

/** Tabellenspalten der Schrauben-Tabelle mit je einem Beispiel pro Zeile (nur Vorschau – gedruckt wird nur Eingetipptes). */
const SCREW_COLS = ['Größe', 'Kopf', 'Bit', 'Vorbohren'];
const SCREW_EX = [['3,5 × 30', 'Senkkopf', 'TX15', 'Ø 2 mm'], ['4 × 40', 'Senkkopf', 'TX20', 'Ø 2,5 mm'], ['4 × 50', 'Senkkopf', 'TX20', 'Ø 2,5 mm'], ['5 × 60', 'Senkkopf', 'TX25', 'Ø 3 mm'], ['5 × 80', 'Senkkopf', 'TX25', 'Ø 3 mm'], ['6 × 100', 'Tellerkopf', 'TX30', 'Ø 4 mm'], ['6 × 120', 'Tellerkopf', 'TX30', 'Ø 4 mm'], ['8 × 160', 'Tellerkopf', 'TX40', 'Ø 5 mm']];
const COL = 'abcd';
const SCREW_ROWS = SCREW_EX.map((_, r) => SCREW_COLS.map((_c, c) => `{{z${r + 1}${COL[c]}}}`));
const SCREW_HINTS = Object.fromEntries(SCREW_EX.flatMap((row, r) => row.map((ex, c) => [`z${r + 1}${COL[c]}`, `Zeile ${r + 1} · ${SCREW_COLS[c]}, z. B. ${ex}`])));
const VORBOHR_NOTE = 'Vorbohr-Ø: Vorschlag aus der Schrauben-Auswahl (Holz: Werkstattregel für Hartholz, metrisch: Maßtabelle) oder selbst eingetragen – ein Richtwert. Maßgeblich ist die Angabe des Schraubenherstellers (abhängig von Holzart und Schraube).';

const FREI3 = (a: string, b?: string, c?: string) => ({ text: a, ...(b ? { zeile2: b } : {}), ...(c ? { zeile3: c } : {}) });
export const DESIGNS: Design[] = [
  // Schrauben & Befestigung
  { id: 'schraube', name: 'Schrauben, Muttern, Scheiben', cat: 'Schrauben & Befestigung', source: 'frei', hints: FREI3('Größe, z. B. M6 × 20', 'Art und Norm, z. B. Zylinderkopf ISO 4762', 'Werkstoff oder Schlüssel, z. B. 8.8 verzinkt'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band12', 'band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 60 },
  { id: 'magazin', name: 'Kleinteilmagazin (Mini-Etikett fürs Schubfach)', cat: 'Schrauben & Befestigung', source: 'frei', hints: FREI3('Größe, z. B. 4 × 40', 'Art, z. B. Spanplattenschraube Senkkopf', 'Antrieb, z. B. TX20'), lines: [{ t: '{{text}}', w: 1.6, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band12', 'band9', 'band18', 'band24'], bandLen: 35, mini: true, note: 'Für die kleinen Schildfelder an Kleinteilmagazinen: Länge = Breite des Schildfelds (messen). Passt ein Text nicht, wird er kleiner gedruckt – das Band wird nicht länger. Auf 12 mm Band drei sehr kleine Zeilen, auf 24 mm gut lesbar.' },
  { id: 'schraube-qr', name: 'Schraube mit QR-Code (alle Angaben im Code)', cat: 'Schrauben & Befestigung', source: 'frei', hints: { text: 'Größe, z. B. 4 × 40', zeile2: 'Art, z. B. Spanplattenschraube', zeile3: 'Kopf und Antrieb, z. B. Senkkopf · TX20', info: 'Inhalt des QR-Codes, z. B. Spanplattenschraube Senkkopf · 4 × 40 · Antrieb TX20 · Vorbohren: Hartholz Ø 2,5–3 mm' }, lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], code: { type: 'qr', data: '{{info}}' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 70, note: 'Auf dem Etikett stehen Größe, Art und Antrieb. Im QR-Code steht alles als Klartext (auch Norm und Vorbohren) – jede Handy-Kamera zeigt ihn an, auch ohne F.O.S.' },
  { id: 'duebel', name: 'Dübel und Anker', cat: 'Schrauben & Befestigung', source: 'frei', hints: FREI3('Größe, z. B. 8 × 40', 'Art, z. B. Spreizdübel', 'Bohrer und Schraube, z. B. Bohrer Ø 8 · Schraube 4,5–6'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 70 },
  { id: 'sortiment', name: 'Sortimentskasten', cat: 'Schrauben & Befestigung', source: 'frei', hints: FREI3('Inhalt, z. B. Holzschrauben 4 mm', 'Längen, z. B. 16 – 60 mm', 'Ort, z. B. Regal 2'), head: 'SORTIMENT', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band24', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 80 },
  { id: 'sortiment-tabelle', name: 'Sortimentskasten-Fach als Tabelle (Größe, Kopf, Bit, Vorbohren)', cat: 'Schrauben & Befestigung', source: 'frei', hints: { art: 'Art, z. B. Holzschraube', groesse: 'Größe, z. B. 4 × 40', kopf: 'Kopf, z. B. Senkkopf', bit: 'Bit, z. B. TX20', vorbohren: 'Vorbohren, z. B. Ø 2,5 mm' }, lines: [], table: { rows: [['Art', '{{art}}'], ['Größe', '{{groesse}}'], ['Kopf', '{{kopf}}'], ['Bit', '{{bit}}'], ['Vorbohren', '{{vorbohren}}']] }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 50, note: VORBOHR_NOTE },
  { id: 'schrauben-tabelle', name: 'Schrauben-Tabelle (mehrere Größen, mit Bit und Vorbohrer)', cat: 'Schrauben & Befestigung', source: 'frei', hints: SCREW_HINTS, head: 'SCHRAUBEN', lines: [], table: { header: SCREW_COLS, rows: SCREW_ROWS }, formats: ['band24', 'e62x29', 'e100x50', 'e100x100', 'e100x150'], bandLen: 90, frame: true, note: `Für Koffer, Schubladen und Sortimentskästen: jede Zeile eine Schraubengröße. Leere Zeilen bleiben leer (zum Nachtragen von Hand). ${VORBOHR_NOTE}` },
  { id: 'fach', name: 'Schubfach (nur Größe)', cat: 'Schrauben & Befestigung', source: 'frei', hints: FREI3('Größe, z. B. M8'), lines: [{ t: '{{text}}', bold: true }], formats: ['band9', 'band12', 'band18', 'band24', 'e50x25'], bandLen: 30 },
  // Elektro
  { id: 'stromkreis', name: 'Stromkreis', cat: 'Elektro', source: 'stromkreis', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{schutz}} {{rcd}}' }, { t: '{{querschnitt}}' }], formats: ['band12', 'band18', 'band24', 'e50x25', 'e62x29'], bandLen: 60 },
  { id: 'sicherung', name: 'Sicherung / Leitungsschutzschalter', cat: 'Elektro', source: 'stromkreis', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{schutz}}' }], formats: ['band6', 'band9', 'band12', 'e50x25'], bandLen: 30 },
  { id: 'verteiler', name: 'Verteiler', cat: 'Elektro', source: 'frei', hints: FREI3('Verteiler, z. B. UV 1.OG', 'gespeist von, z. B. HV Keller F12', 'Ort, z. B. Flur'), head: 'VERTEILER', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band24', 'e62x29', 'e100x50'], frame: true, bandLen: 80 },
  { id: 'leitung', name: 'Leitung / Kabel', cat: 'Elektro', source: 'frei', hints: FREI3('Bezeichnung, z. B. W12', 'Ziel oder Leitung, z. B. Küche · NYM-J 3×2,5'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band6', 'band9', 'band12', 'band18', 'e50x25', 'hse58', 'hse88', 'hse117', 'hse177', 'hse236'], bandLen: 50, note: 'Zum Umwickeln von Leitungen eignet sich flexibles Band (TZe-FX).' },
  { id: 'kabelfahne', name: 'Kabelfahne (beidseitig lesbar)', cat: 'Elektro', source: 'frei', hints: FREI3('Bezeichnung, z. B. W12', 'Ziel, z. B. Küche'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band9', 'band12', 'band18', 'band24'], bandLen: 70, twin: true, note: 'Um die Leitung legen und die Hälften zusammenkleben – Inhalt steht auf beiden Seiten.' },
  { id: 'elektro-kurz', name: 'Elektro-Kleinteil: nur Kürzel (kurz, max. 4 cm)', cat: 'Elektro', source: 'frei', hints: FREI3('Kürzel, z. B. AEH 1,5'), lines: [{ t: '{{text}}', bold: true }], mini: true, formats: ['band12', 'band18', 'band24'], bandLen: 30, maxLen: 40, note: 'Kurzes Etikett: 3 cm lang, höchstens 4 cm – zu langer Text wird kleiner statt breiter.' },
  { id: 'elektro-lang', name: 'Elektro-Kleinteil: nur lange Beschriftung', cat: 'Elektro', source: 'frei', hints: FREI3('Bezeichnung, z. B. Aderendhülse 1,5 mm²', 'Einzelheiten, z. B. schwarz'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band12', 'band18', 'band24'], bandLen: 50 },
  { id: 'elektro-beides', name: 'Elektro-Kleinteil: Kürzel und lange Beschriftung', cat: 'Elektro', source: 'frei', hints: FREI3('Kürzel, z. B. AEH 1,5', 'Bezeichnung, z. B. Aderendhülse 1,5 mm²', 'Einzelheiten, z. B. schwarz'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24'], bandLen: 60 },
  { id: 'klemme', name: 'Klemme / Ader', cat: 'Elektro', source: 'frei', hints: FREI3('Klemme, z. B. X1.3'), lines: [{ t: '{{text}}', bold: true }], formats: ['band6', 'band9', 'hse58', 'hse88'], bandLen: 20 },
  { id: 'steckdose', name: 'Steckdose / Schalter', cat: 'Elektro', source: 'frei', hints: FREI3('Stromkreis, z. B. F7', 'Raum oder Nummer, z. B. Büro 2'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band9', 'band12', 'e50x25'], bandLen: 30 },
  { id: 'hinweis', name: 'Hinweis (Text, kein Sicherheitszeichen)', cat: 'Elektro', source: 'frei', hints: FREI3('Hinweis, z. B. Nicht einschalten', 'Grund, z. B. Arbeiten im Gange', 'Name und Datum, z. B. M. Muster 02.12.'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e62x29', 'e100x50'], frame: true, bandLen: 90, note: 'Ersetzt keine genormten Sicherheitszeichen und kein Schild nach den fünf Sicherheitsregeln.' },
  // Prüfung & Wartung
  { id: 'pruefung', name: 'Prüfkennzeichnung', cat: 'Warnung, Prüfung & Wartung', source: 'pruefung', head: '{{pruefart}}', lines: [{ t: 'am {{pruefdatum}}', bold: true }, { t: 'durch {{pruefer}}' }, { t: 'nächste {{naechste}}', bold: true }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, note: 'Nur für Geräte mit dokumentierter Prüfung (Gerätehistorie).' },
  { id: 'naechste', name: 'Nächste Prüfung', cat: 'Warnung, Prüfung & Wartung', source: 'pruefung', head: 'NÄCHSTE PRÜFUNG', lines: [{ t: '{{naechste}}', bold: true }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 50, note: 'Nur für Geräte mit dokumentierter Prüfung (Gerätehistorie).' },
  { id: 'wartung', name: 'Wartung', cat: 'Warnung, Prüfung & Wartung', source: 'wartung', head: 'WARTUNG', lines: [{ t: '{{aufgabe}}', w: 2, bold: true }, { t: 'zuletzt {{zuletzt}}' }, { t: 'fällig {{faellig}}', bold: true }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band24', 'e62x29', 'e100x50'], frame: true, bandLen: 80 },
  // Geräte & Maschinen (Inventar, Werkzeug, Maschinen – eine Gruppe, alle aus dem Inventar)
  { id: 'inventar', name: 'Inventar mit QR-Code', cat: 'Geräte & Maschinen', source: 'inventar', head: '{{art}}', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{code}}', bold: true }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 60 },
  { id: 'werkzeug-qr', name: 'Werkzeug / Koffer mit QR-Code und Inventarnummer', cat: 'Geräte & Maschinen', source: 'inventar', head: '{{kategorie}}', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{hersteller}} {{modell}}' }, { t: 'Nr. {{inventarnr}}', bold: true }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 70, note: 'Nr. ist die eigene Inventarnummer, sonst die Kennung aus F.O.S. Der Scan öffnet die Werkzeugseite.' },
  { id: 'seriennummer', name: 'Seriennummer mit Strichcode', cat: 'Geräte & Maschinen', source: 'inventar', lines: [{ t: '{{name}}', bold: true }, { t: 'SN {{seriennummer}}' }], code: { type: 'barcode', data: '{{seriennummer}}' }, formats: ['band24', 'e62x29', 'e100x50'], bandLen: 80 },
  { id: 'werkzeug', name: 'Werkzeug', cat: 'Geräte & Maschinen', source: 'inventar', lines: [{ t: '{{code}}', w: 2, bold: true }, { t: '{{name}}' }], formats: ['band9', 'band12', 'band18', 'e50x25'], bandLen: 40 },
  { id: 'geraet', name: 'Gerät / Maschine (ausführlich)', cat: 'Geräte & Maschinen', source: 'inventar', head: '{{art}}', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{hersteller}} {{modell}}' }, { t: 'SN {{seriennummer}}' }, { t: '{{code}} · {{standort}}', bold: true }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['e62x29', 'e100x50', 'e100x100'] },
  { id: 'eigentum', name: 'Eigentum von …', cat: 'Geräte & Maschinen', source: 'frei', hints: FREI3('Name oder Firma, z. B. Werkstatt Muster', 'Telefon, z. B. 0123 456789'), head: 'EIGENTUM', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 60 },
  // Lager & Ordnung
  { id: 'lagerplatz', name: 'Lagerplatz', cat: 'Lager & Ordnung', source: 'lager', head: 'LAGERPLATZ', lines: [{ t: '{{lagerplatz}}', w: 3, bold: true }, { t: '{{name}}' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band24', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 70 },
  { id: 'fach-qr', name: 'Regalfach mit QR-Code (Fach, Regal, was hineingehört)', cat: 'Lager & Ordnung', source: 'lager', hints: { name: 'Fach, z. B. Fach B2', lagerplatz: 'Lager und Regal, z. B. Werkstatt › Regal Schrauben', inhalt: 'Inhalt, z. B. Spax 4 × 40, Spax 5 × 60', kennung: 'QR-Inhalt, z. B. Werkstatt › Regal Schrauben › Fach B2 · Inhalt: Spax 4 × 40, Spax 5 × 60 · FOS:fach:fach_miz3k9q1_2k7' }, lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{lagerplatz}}' }, { t: '{{inhalt}}' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 80, note: 'Der QR-Code enthält Ort und Inhalt als lesbaren Text (jede Handy-Kamera zeigt ihn an, Stand beim Drucken) und am Ende die Kennung des Fachs – „Scannen“ in F.O.S zeigt den aktuellen Inhalt und die Artikel im Fach.' },
  { id: 'artikel-qr', name: 'Artikel mit QR-Code (Schrauben, Verbrauchsmaterial)', cat: 'Lager & Ordnung', source: 'lager', head: '{{kategorie}}', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: 'Nr. {{nummer}} · {{lagerplatz}}' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 70, note: 'Der Scan öffnet den Artikel zum Zu- und Abbuchen.' },
  { id: 'artikel', name: 'Artikel mit Strichcode', cat: 'Lager & Ordnung', source: 'lager', lines: [{ t: '{{name}}', bold: true }, { t: 'Nr. {{nummer}} · {{lagerplatz}}' }], code: { type: 'barcode', data: '{{nummer}}' }, formats: ['band24', 'e62x29', 'e100x50'], bandLen: 80 },
  { id: 'regal', name: 'Regal / Fach (groß)', cat: 'Lager & Ordnung', source: 'frei', hints: FREI3('Regal und Fach, z. B. Regal B · Fach 3', 'Inhalt, z. B. Kabelbinder'), lines: [{ t: '{{text}}', w: 3, bold: true }, { t: '{{zeile2}}' }], formats: ['band18', 'band24', 'e50x25', 'e100x50'], bandLen: 70 },
  { id: 'kiste', name: 'Kiste / Behälter', cat: 'Lager & Ordnung', source: 'frei', hints: FREI3('Inhalt, z. B. Weihnachtsdeko', 'Ort, z. B. Keller', 'Hinweis, z. B. Vorsicht Glas'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['e62x29', 'e100x50', 'e100x100', 'e100x150'] },
  // Räume & Gebäude
  { id: 'tuer', name: 'Türschild', cat: 'Räume & Gebäude', source: 'raum', lines: [{ t: '{{name}}', w: 3, bold: true }, { t: '{{bereich}}' }, { t: '{{art}}' }], formats: ['band24', 'e62x29', 'e100x50'], frame: true, bandLen: 90 },
  { id: 'raum-qr', name: 'Raum mit QR-Code (öffnet Raum und Mängelliste)', cat: 'Räume & Gebäude', source: 'raum', head: '{{bereich}}', lines: [{ t: '{{name}}', w: 3, bold: true }, { t: '{{art}}' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 70, note: 'Mit „Scannen“ in F.O.S (Kamera oder Handscanner) öffnet der Code den Raum mit offenen Mängeln. Offline, auch nach Umbenennen.' },
  { id: 'raum-qr-web', name: 'Raum mit QR-Code für die Handy-Kamera', cat: 'Räume & Gebäude', source: 'raum', head: '{{bereich}}', lines: [{ t: '{{name}}', w: 3, bold: true }, { t: '{{art}}' }], code: { type: 'qr', data: '{{adresse}}' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 80, note: 'Der Code enthält die Internetadresse des Raums – jede Kamera-App öffnet ihn im Browser. Nur möglich, wenn F.O.S im Browser über eine Internetadresse läuft (im Windows-Programm bleibt der Code leer und wird nicht gedruckt). Angezeigt wird, was in diesem Browser gespeichert ist.' },
  { id: 'raum-qr-kurz', name: 'Zimmernummer mit QR-Code (nur Name und Code)', cat: 'Räume & Gebäude', source: 'raum', lines: [{ t: '{{name}}', bold: true }], code: { type: 'qr', data: '{{kurz}}' }, formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 50, note: 'Nur der Name (z. B. Zimmer 111) und ein kurzer QR-Code (kleinste QR-Größe, damit er auf 12-mm-Band lesbar bleibt) – „Scannen“ in F.O.S öffnet das Zimmer. Aus der Nähe scannen.' },
  { id: 'raumnummer', name: 'Raum (nur Name)', cat: 'Räume & Gebäude', source: 'raum', lines: [{ t: '{{name}}', bold: true }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 50 },
  { id: 'projekt', name: 'Projekt-QR (Raum, Baustelle)', cat: 'Räume & Gebäude', source: 'projekt', head: 'PROJEKT', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{notiz}}' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 70, note: 'Mit „Scannen“ in F.O.S öffnet der Code direkt das Projekt.' },
  { id: 'schluessel', name: 'Schlüssel', cat: 'Räume & Gebäude', source: 'frei', hints: FREI3('Schlüssel, z. B. S-14', 'Tür oder Raum, z. B. Garage'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band9', 'band12', 'e50x25'], bandLen: 30 },
  // Freitext & QR-Code
  // Lager & Ordnung (Ergänzung)
  { id: 'mindestbestand', name: 'Mindestbestand / Nachbestellen', cat: 'Lager & Ordnung', source: 'lager', head: 'NACHBESTELLEN', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{nummer}} · {{lagerplatz}}' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, note: 'Kommt an die Stelle im Fach, ab der nachbestellt wird; der Scan öffnet den Artikel zum Buchen.' },
  { id: 'material', name: 'Materialkennzeichnung', cat: 'Lager & Ordnung', source: 'frei', hints: FREI3('Material, z. B. Buche Multiplex', 'Stärke/Maß, z. B. 18 mm · 2500 × 1250', 'Herkunft oder Charge, z. B. Lieferung 11/2026'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], bandLen: 80 },
  // Netzwerk & IT – Überschrift und Symbol sind schon gesetzt, die Felder zeigen Beispiele
  { id: 'net-server', name: 'Server', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. SRV-01', 'IP-Adresse, z. B. 192.168.1.10', 'Aufgabe und Platz, z. B. Dateiserver · Rack 1 HE 12'), head: 'SERVER', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'server' },
  { id: 'net-switch', name: 'Switch', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. SW-01', 'IP-Adresse, z. B. 192.168.1.2', 'Ports und Platz, z. B. 24 Ports PoE · Rack 1 HE 3'), head: 'SWITCH', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'switch' },
  { id: 'net-router', name: 'Router / Modem', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. Router Büro', 'IP-Adresse, z. B. 192.168.1.1', 'Anschluss, z. B. Glasfaser 1000 Mbit/s'), head: 'ROUTER', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'router' },
  { id: 'net-ap', name: 'WLAN-Zugangspunkt (Access Point)', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. AP-OG-1', 'IP-Adresse, z. B. 192.168.1.21', 'Angeschlossen an, z. B. SW-01 Port 7 (PoE)'), head: 'WLAN-ZUGANGSPUNKT', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'wlan' },
  { id: 'net-firewall', name: 'Firewall', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. FW-01', 'IP-Adresse, z. B. 192.168.1.254', 'Platz, z. B. Rack 1 HE 1'), head: 'FIREWALL', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'firewall' },
  { id: 'net-nas', name: 'NAS / Datenspeicher', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. NAS-01', 'IP-Adresse, z. B. 192.168.1.20', 'Inhalt, z. B. Datensicherung · 4 × 8 TB'), head: 'NAS', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'nas' },
  { id: 'net-usv', name: 'USV (Notstrom)', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. USV Rack 1', 'Versorgt, z. B. Server, Switch, Router', 'Akku getauscht, z. B. 03/2026'), head: 'USV', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'usv' },
  { id: 'net-geraet', name: 'Netzwerkgerät (Drucker, Kamera, Telefon)', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. Drucker Büro', 'IP-Adresse, z. B. 192.168.1.50', 'Angeschlossen an, z. B. Dose 1.12 · SW-01 Port 12'), head: 'NETZWERKGERÄT', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 70, icon: 'drucker' },
  { id: 'net-schrank', name: 'Netzwerkschrank / Netzwerkverteiler', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Name, z. B. NV 1 (Keller)', 'Versorgt, z. B. EG und 1. OG', 'Strom von, z. B. UV 1 · F12'), head: 'NETZWERKVERTEILER', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band24', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 90, icon: 'schrank' },
  { id: 'net-port', name: 'Switch-Port', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Port, z. B. 12', 'Ziel, z. B. AP-OG-1'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band6', 'band9', 'band12', 'e50x25'], bandLen: 25 },
  { id: 'net-patchkabel', name: 'Patchkabel (Fahne, beidseitig lesbar)', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Von, z. B. SW-01 Port 12', 'Nach, z. B. PF1-12'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band9', 'band12', 'band18', 'band24'], bandLen: 70, twin: true, note: 'Um das Kabel legen und die Hälften zusammenkleben – an beiden Kabelenden dasselbe Etikett.' },
  { id: 'net-lwl', name: 'Glasfaser / LWL', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Strecke, z. B. NV 1 – NV 2', 'Faser und Stecker, z. B. OM4 · LC duplex', 'Fasern, z. B. 1–12'), head: 'GLASFASER', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band12', 'band18', 'band24', 'e50x25', 'e62x29'], frame: true, bandLen: 70, icon: 'glasfaser', note: 'Textetikett – ersetzt kein Laser-Warnzeichen.' },
  { id: 'net-vlan', name: 'VLAN / Netz', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Nummer und Name, z. B. 20 · Gäste', 'Netz, z. B. 192.168.20.0/24', 'Zweck, z. B. Gäste-WLAN'), head: 'VLAN', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band12', 'band18', 'band24', 'e50x25', 'e62x29'], bandLen: 60 },
  { id: 'net-wlan-qr', name: 'WLAN-Zugang mit QR-Code', cat: 'Netzwerk & IT', source: 'frei', hints: { text: 'WLAN-Name, z. B. Werkstatt-Gast', zeile2: 'Passwort, z. B. Sommer-2026-Gast' }, head: 'WLAN', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: 'Passwort: {{zeile2}}' }], code: { type: 'qr', data: 'WIFI:T:WPA;S:{{text}};P:{{zeile2}};;' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 80, note: 'Der QR-Code enthält Name und Passwort im verbreiteten „WIFI:“-Format (für WLAN mit Passwort) – die Handy-Kamera bietet dann das Verbinden an. Enthält Name oder Passwort einen Strichpunkt, ein Komma, einen Doppelpunkt, einen umgekehrten Schrägstrich oder Anführungszeichen, funktioniert der Code nicht. Das Passwort steht lesbar auf dem Etikett – nur für Netze drucken, die jeder im Raum benutzen darf.' },
  { id: 'net-adresse', name: 'Geräte-Adresse mit QR-Code', cat: 'Netzwerk & IT', source: 'frei', hints: { text: 'Gerät, z. B. Router Büro', zeile2: 'Adresse, z. B. https://192.168.1.1' }, lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], code: { type: 'qr', data: '{{zeile2}}' }, formats: ['band24', 'e50x25', 'e62x29'], bandLen: 70, note: 'Der QR-Code enthält nur die Adresse. Kein Passwort aufs Etikett schreiben.' },
  // Elektro (Ergänzung)
  { id: 'netzwerk', name: 'Netzwerkdose / Patchfeld', cat: 'Netzwerk & IT', source: 'frei', hints: FREI3('Port, z. B. PF1-12', 'Ziel, z. B. Büro 2 · Dose A'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band6', 'band9', 'band12', 'e50x25'], bandLen: 25, note: 'Für Patchfelder: schmales Band (6–9 mm) passt in die üblichen Beschriftungsfelder; Länge an das Feld anpassen.' },
  { id: 'schaltanlage', name: 'Schaltanlage / Betriebsmittel', cat: 'Elektro', source: 'frei', hints: FREI3('Kennzeichen, z. B. =A1+S1-Q1', 'Bezeichnung, z. B. Hauptschalter Werkstatt', 'Versorgung, z. B. von UV 1 F3'), head: 'ANLAGE', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e62x29', 'e100x50'], frame: true, bandLen: 80 },
  // Geräte & Maschinen (Fortsetzung: Maschinen)
  { id: 'typenschild', name: 'Typenschild (aus dem Inventar)', cat: 'Geräte & Maschinen', source: 'inventar', head: '{{art}}', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: '{{hersteller}} {{modell}}' }, { t: 'SN {{seriennummer}} · {{code}}' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['e50x25', 'e62x29', 'e100x50', 'e100x100'], frame: true, note: 'Ersetzt nicht das Typenschild des Herstellers (CE-Kennzeichnung, Nenndaten).' },
  { id: 'maschinenakte', name: 'QR zur Maschinenakte', cat: 'Geräte & Maschinen', source: 'inventar', lines: [{ t: '{{name}}', w: 2, bold: true }, { t: 'Akte, Wartung: scannen' }], code: { type: 'qr', data: '{{kennung}}' }, formats: ['band24', 'e50x25', 'e62x29'], bandLen: 60, note: 'Der Scan öffnet in F.O.S die Gerätekarte mit Wartungsplan, Historie und Dokumenten.' },
  { id: 'schmierstelle', name: 'Schmierstelle', cat: 'Geräte & Maschinen', source: 'frei', hints: FREI3('Schmierstoff, z. B. Fett K2K', 'Menge/Intervall, z. B. 2 Hübe · wöchentlich'), head: 'SCHMIERSTELLE', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 50 },
  { id: 'ersatzteil', name: 'Ersatzteil für Maschine', cat: 'Geräte & Maschinen', source: 'frei', hints: FREI3('Teil, z. B. Keilriemen SPZ 1120', 'Für, z. B. Formatkreissäge W-0003', 'Bestellnr., z. B. 123-456'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29'], bandLen: 70 },
  // Prüfung & Wartung (Ergänzung)
  { id: 'gesperrt', name: 'Gesperrt / außer Betrieb', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Grund, z. B. Kabel beschädigt', 'Name und Datum, z. B. M. Muster 02.12.'), head: 'GESPERRT – NICHT BENUTZEN', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band18', 'band24', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 90, note: 'Kennzeichnet ein Gerät als gesperrt. Ersetzt nicht das Freischalten und Sichern nach den fünf Sicherheitsregeln.' },
  { id: 'reparatur', name: 'Reparatur erforderlich', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Mangel, z. B. Schalter klemmt', 'Gemeldet von, z. B. M. Muster 02.12.'), head: 'REPARATUR ERFORDERLICH', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band18', 'band24', 'e62x29', 'e100x50'], frame: true, bandLen: 90 },
  { id: 'gereinigt', name: 'Gereinigt / Reinigungsnachweis', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Was, z. B. Absauganlage', 'Am/durch, z. B. 02.12. M. Muster'), head: 'GEREINIGT', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 60 },
  // Warnung, Prüfung & Wartung – nur Text, keine genormten Zeichen
  { id: 'spannung', name: 'Hinweis elektrische Spannung (Text)', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Zusatz, z. B. 400 V – nur Elektrofachkraft'), head: 'VORSICHT', lines: [{ t: 'Elektrische Spannung', w: 2, bold: true }, { t: '{{text}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 80, note: 'Textetikett – ersetzt kein Sicherheitszeichen nach ISO 7010 / ASR A1.3 und keine vorgeschriebene Betriebsanweisung.' },
  { id: 'heiss', name: 'Hinweis heiße Oberfläche (Text)', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Zusatz, z. B. Nicht berühren'), head: 'VORSICHT', lines: [{ t: 'Heiße Oberfläche', w: 2, bold: true }, { t: '{{text}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29', 'e100x50'], frame: true, bandLen: 80, note: 'Textetikett – ersetzt kein Sicherheitszeichen nach ISO 7010 / ASR A1.3 und keine vorgeschriebene Betriebsanweisung.' },
  { id: 'quetsch', name: 'Hinweis Quetschgefahr / bewegte Teile (Text)', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Zusatz, z. B. Nicht in die Maschine greifen'), head: 'VORSICHT', lines: [{ t: 'Quetschgefahr – bewegte Teile', w: 2, bold: true }, { t: '{{text}}' }], formats: ['band24', 'e62x29', 'e100x50'], frame: true, bandLen: 100, note: 'Textetikett – ersetzt kein Sicherheitszeichen nach ISO 7010 / ASR A1.3 und keine vorgeschriebene Betriebsanweisung.' },
  { id: 'zutritt', name: 'Zutritt nur für Befugte (Text)', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Zusatz, z. B. Schlüssel bei der Werkstattleitung'), lines: [{ t: 'Zutritt nur für Befugte', w: 2, bold: true }, { t: '{{text}}' }], formats: ['band24', 'e62x29', 'e100x50', 'e100x100'], frame: true, bandLen: 100, note: 'Textetikett – ersetzt kein Sicherheitszeichen nach ISO 7010 / ASR A1.3 und keine vorgeschriebene Betriebsanweisung.' },
  { id: 'psa', name: 'Schutzausrüstung tragen (Text)', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Welche, z. B. Schutzbrille und Gehörschutz'), head: 'HIER TRAGEN', lines: [{ t: '{{text}}', w: 2, bold: true }], formats: ['band18', 'band24', 'e62x29', 'e100x50'], frame: true, bandLen: 90, note: 'Textetikett – ersetzt kein Sicherheitszeichen nach ISO 7010 / ASR A1.3 und keine vorgeschriebene Betriebsanweisung.' },
  { id: 'nothalt', name: 'Not-Halt-Beschriftung (Text)', cat: 'Warnung, Prüfung & Wartung', source: 'frei', hints: FREI3('Wirkt auf, z. B. Formatkreissäge'), lines: [{ t: 'NOT-HALT', w: 2, bold: true }, { t: '{{text}}' }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 50, note: 'Nur Beschriftung, z. B. welche Maschine der Taster abschaltet. Der Not-Halt-Taster selbst ist nach DIN EN ISO 13850 gekennzeichnet (rot/gelb).' },
  // Gebäudetechnik
  { id: 'rohr', name: 'Rohrleitung mit Fließrichtung', cat: 'Sanitär, Heizung & Kühlung', source: 'frei', hints: FREI3('Medium, z. B. Heizung Vorlauf', 'Fließrichtung, z. B. →'), lines: [{ t: '{{text}}  {{zeile2}}', bold: true }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 80, note: 'Einfarbig: die Kennfarben nach DIN 2403 lassen sich so nicht drucken – passendes Farbband (z. B. TZe-6xx gelb für Gas) wählen.' },
  { id: 'wasser', name: 'Wasserleitung (kalt/warm/Zirkulation)', cat: 'Sanitär, Heizung & Kühlung', source: 'frei', hints: FREI3('Leitung, z. B. Trinkwasser kalt', 'Bereich, z. B. Bad OG'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band12', 'band18', 'band24', 'e50x25'], bandLen: 70 },
  { id: 'ventil', name: 'Absperrventil / Hahn', cat: 'Sanitär, Heizung & Kühlung', source: 'frei', hints: FREI3('Was, z. B. Wasser Hauptabsperrung', 'Sperrt ab, z. B. ganzes Haus'), head: 'ABSPERRUNG', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }], formats: ['band18', 'band24', 'e50x25', 'e62x29'], frame: true, bandLen: 80 },
  { id: 'kuehl', name: 'Kühlgerät / Kühlraum', cat: 'Sanitär, Heizung & Kühlung', source: 'frei', hints: FREI3('Gerät/Raum, z. B. Kühlraum 1', 'Solltemperatur, z. B. +2 bis +4 °C', 'Inhalt, z. B. Getränke'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}', bold: true }, { t: '{{zeile3}}' }], formats: ['band24', 'e62x29', 'e100x50'], frame: true, bandLen: 80, note: 'Für Kühl- und Tiefkühlbereiche Material mit passender Temperaturbeständigkeit wählen (siehe Material & Geräte).' },
  { id: 'versand', name: 'Versand / Paket', cat: 'Freitext & QR-Code', source: 'frei', hints: FREI3('Empfänger, z. B. Max Muster', 'Straße und Hausnummer, z. B. Hauptstraße 1', 'PLZ und Ort, z. B. 12345 Musterstadt'), head: 'AN', lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}', w: 2 }, { t: '{{zeile3}}', w: 2, bold: true }], formats: ['e100x100', 'e100x150'], frame: true },
  { id: 'frei1', name: 'Freitext – eine Zeile', cat: 'Freitext & QR-Code', source: 'frei', hints: FREI3('Text, z. B. Werkstatt'), lines: [{ t: '{{text}}', bold: true }], formats: ['band6', 'band9', 'band12', 'band18', 'band24', 'e50x25', 'e62x29', 'e100x50', 'hse58', 'hse88', 'hse117', 'hse177', 'hse236'], bandLen: 50 },
  { id: 'frei2', name: 'Freitext – zwei Zeilen', cat: 'Freitext & QR-Code', source: 'frei', hints: FREI3('Erste Zeile, z. B. Werkzeugschrank', 'Zweite Zeile, z. B. Akkus und Ladegeräte'), lines: [{ t: '{{text}}', w: 3, bold: true }, { t: '{{zeile2}}', w: 2 }], formats: ['band12', 'band18', 'band24', 'e50x25', 'e62x29', 'e100x50', 'hse117', 'hse177', 'hse236'], bandLen: 60 },
  { id: 'frei3', name: 'Freitext – drei Zeilen', cat: 'Freitext & QR-Code', source: 'frei', hints: FREI3('Erste Zeile, z. B. Werkzeugschrank', 'Zweite Zeile, z. B. Akkus und Ladegeräte', 'Dritte Zeile, z. B. Fach unten'), lines: [{ t: '{{text}}', w: 2, bold: true }, { t: '{{zeile2}}' }, { t: '{{zeile3}}' }], formats: ['band18', 'band24', 'e62x29', 'e100x50', 'e100x100'], bandLen: 70 },
  { id: 'qr-frei', name: 'QR-Code mit ein bis zwei Zeilen (schmales Band)', cat: 'Freitext & QR-Code', source: 'frei', hints: { text: 'Inhalt des QR-Codes, z. B. https://beispiel.de', zeile2: 'Erste Zeile, z. B. Anleitung', zeile3: 'Zweite Zeile, z. B. Drucker Werkstatt' }, lines: [{ t: '{{zeile2}}', bold: true }, { t: '{{zeile3}}' }], code: { type: 'qr', data: '{{text}}' }, formats: ['band12', 'band18', 'band24'], bandLen: 40, note: 'QR-Code links, daneben Text. Auf 12 mm Band ist der Code nur rund 10 mm groß – bei viel Inhalt wird er zu fein zum Scannen (die Prüfung vor dem Druck warnt).' },
  { id: 'qr', name: 'QR-Code mit Beschriftung', cat: 'Freitext & QR-Code', source: 'frei', hints: FREI3('Inhalt des QR-Codes, z. B. https://beispiel.de', 'Beschriftung, z. B. Anleitung'), lines: [{ t: '{{zeile2}}', bold: true }], code: { type: 'qr', data: '{{text}}' }, formats: ['band24', 'e50x25', 'e62x29', 'e100x100'], bandLen: 50 },
];

let n = 0;
const nid = () => `l${++n}`;
const r2 = (v: number) => Math.floor(v * 100) / 100;
/** Schriftgröße in pt für eine Zeilenhöhe in mm (Kasten = Größe · 0,3528 · 1,2). */
const ptFor = (lineMm: number) => r2((lineMm / (PT * 1.2)) * 0.98);

/** Zeilen in einem Rechteck anordnen (oben → unten, Höhe nach Gewicht). */
function textBlock(lines: Line[], head: string | undefined, x: number, y: number, w: number, h: number, shrink = false): LabelEl[] {
  const all = [...(head ? [{ t: head, w: 0.7 }] : []), ...lines];
  const sum = all.reduce((s, l) => s + (l.w ?? 1), 0);
  const out: LabelEl[] = [];
  let cy = y;
  for (const l of all) {
    const lh = (h * (l.w ?? 1)) / sum;
    const size = Math.min(ptFor(lh), 72);
    out.push({ id: nid(), type: 'text', x: r2(x), y: r2(cy), size, text: l.t, w: r2(w), ...(l.bold ? { bold: true } : {}), ...(shrink ? { shrink: true } : {}) });
    cy += lh;
  }
  return out;
}

/** Tabelle in ein Rechteck setzen: so viele Zeilen wie mit Mindesthöhe passen, Schrift aus der Zeilenhöhe. */
function tableBlock(t: NonNullable<Design['table']>, x: number, y: number, w: number, h: number, minRow: number): LabelEl[] {
  const max = Math.max(1, Math.floor((h + 1e-6) / minRow));
  const rows = [...(t.header ? [t.header] : []), ...t.rows].slice(0, Math.max(t.header ? 2 : 1, max));
  const rowH = r2(Math.min(h / rows.length, 8));
  return [{ id: nid(), type: 'table', x: r2(x), y: r2(y), w: r2(w), rowH, size: Math.min(ptFor(rowH * 0.78), 11), rows: rows.map((r) => [...r]), ...(t.header ? { head: true } : {}) }];
}

const TUBE_NOTE = 'Schrumpfschlauch: vor dem Anschließen über die Leitung schieben, danach mit Heißluft schrumpfen (2:1). Die Breite gilt für den flach gelegten Schlauch – passenden Leitungsdurchmesser auf der Kassette prüfen.';

/** Eine Vorlage aus Inhalt und Format bauen. */
/** So viele Textzeilen passen auf dieses Format: schmale Bänder höchstens zwei, 6 mm (und dünner Schlauch) eine. */
export const bandLines = (f: LibFormat): number => (!f.band ? 3 : f.h <= 6 || (f.tube && f.h <= 9) ? 1 : f.h <= 12 ? 2 : 3);
/** Zeilen einer Gestaltung auf einem Format: Mini-Etiketten bekommen ab 12 mm Band eine Zeile mehr (kleiner) */
export const linesOf = (d: Design, f: LibFormat): number => bandLines(f) + (d.mini && f.band && f.h >= 12 ? 1 : 0);
export function buildTemplate(d: Design, fid: FormatId): LabelTemplate {
  const f = FORMATS[fid];
  const els: LabelEl[] = [];
  let w: number, h: number;
  if (f.band) {
    const tape = tapeOfFormat(f);
    h = f.h; w = Math.min(d.bandLen ?? 50, tape.maxLen);
    const m = (h - safeMm(tape)) / 2 + 0.15; // nur im gesicherten Druckbereich
    const bh = h - 2 * m;
    let x = 1.5;
    const codeOk = d.code && (d.code.type === 'qr' ? bh >= 9.5 : bh >= 16);
    if (d.table) {
      const head = h >= 18 && d.head ? d.head : undefined, hh = head ? r2(bh * 0.22) : 0;
      if (head) els.push(...textBlock([], head, x, m, w - x - 1.5, hh));
      els.push(...tableBlock(d.table, x, m + hh, w - x - 1.5, bh - hh, 3.4));
    } else if (d.twin) {
      const half = w / 2;
      els.push(...textBlock(d.lines, undefined, 1.5, m, half - 3, bh), { id: nid(), type: 'line', x: r2(half), y: r2(m), w: r2(bh), thickness: 0.25, rot: 90 }, ...textBlock(d.lines, undefined, half + 1.5, m, half - 3, bh));
    } else {
      if (codeOk && d.code!.type === 'qr') { const s = r2(bh); els.push({ id: nid(), type: 'qr', x, y: r2(m), size: s, data: d.code!.data }); x += s + 1.5; }
      // auf schmalen Bändern höchstens zwei Zeilen, auf 6 mm eine
      const maxLines = linesOf(d, f);
      const lines = d.lines.slice(0, maxLines), head = h >= 18 && lines.length < 3 ? d.head : undefined;
      if (codeOk && d.code!.type === 'barcode') {
        const tw = r2((w - x - 1.5) * 0.45);
        els.push(...textBlock(lines, head, x, m, tw, bh), { id: nid(), type: 'barcode', x: r2(x + tw + 1.5), y: r2(m), w: r2(w - x - tw - 3), h: r2(bh), data: d.code!.data });
      } else els.push(...textBlock(lines, head, x, m, w - x - 1.5, bh, !!d.mini));
    }
  } else {
    w = f.w; h = f.h;
    const pad = w <= 50 ? 1.5 : 2.5;
    if (d.frame) els.push({ id: nid(), type: 'rect', x: 0.6, y: 0.6, w: r2(w - 1.2), h: r2(h - 1.2), thickness: 0.3 });
    const inner = { x: pad, y: pad, w: w - 2 * pad, h: h - 2 * pad };
    if (d.table) {
      const hh = d.head ? r2(Math.min(inner.h * 0.18, 7)) : 0;
      if (d.head) els.push(...textBlock([], d.head, inner.x, inner.y, inner.w, hh));
      els.push(...tableBlock(d.table, inner.x, inner.y + hh + (d.head ? 0.8 : 0), inner.w, inner.h - hh - (d.head ? 0.8 : 0), 4));
    } else if (d.code && d.code.type !== 'barcode') {
      if (h > w) { // hoch: Code unten mittig
        const s = r2(Math.min(inner.w * 0.6, inner.h * 0.4));
        els.push(...textBlock(d.lines, d.head, inner.x, inner.y, inner.w, inner.h - s - 2), { id: nid(), type: d.code.type, x: r2((w - s) / 2), y: r2(inner.y + inner.h - s), size: s, data: d.code.data });
      } else {
        const s = r2(Math.min(inner.h, inner.w * 0.42));
        els.push(...textBlock(d.lines, d.head, inner.x, inner.y, inner.w - s - 1.5, inner.h), { id: nid(), type: d.code.type, x: r2(inner.x + inner.w - s), y: r2(inner.y + (inner.h - s) / 2), size: s, data: d.code.data });
      }
    } else if (d.code) { // Strichcode unten über die Breite
      const bh = r2(Math.min(inner.h * 0.42, 22));
      els.push(...textBlock(d.lines, d.head, inner.x, inner.y, inner.w, inner.h - bh - 1), { id: nid(), type: 'barcode', x: r2(inner.x), y: r2(inner.y + inner.h - bh), w: r2(inner.w), h: bh, data: d.code.data, text: true });
    } else els.push(...textBlock(d.lines, d.head, inner.x, inner.y, inner.w, inner.h, !!d.mini));
  }
  return { id: `lib-${d.id}-${fid}`, name: `${d.name} – ${f.name}`, group: d.cat, source: d.source, doc: { w, h, continuous: f.band, ...(f.tube ? { tube: true } : {}), elements: els }, builtin: true, note: f.tube ? TUBE_NOTE : d.note, ...(d.hints ? { hints: d.hints } : {}) };
}

/** Alle Vorlagen der Bibliothek. */
export const LIBRARY: LabelTemplate[] = DESIGNS.flatMap((d) => d.formats.map((f) => buildTemplate(d, f)));
export const libraryFormat = (t: LabelTemplate): LibFormat | undefined => { const m = /-(band\d+|hse\d+|e\d+x\d+)$/.exec(t.id); return m ? FORMATS[m[1] as FormatId] : undefined; };
/** Band bzw. Schlauch eines Band-Formats */
export function tapeOfFormat(f: LibFormat): PtTape {
  const t = PT_TAPES.find((x) => x.kind === (f.tube ? 'hse' : 'tze') && x.mm === f.h);
  if (!t) throw new Error(`Kein Band für ${f.name}`);
  return t;
}
/** sichere Kontrolle für Tests: Unterkante eines Elements */
export const bottomOf = (e: LabelEl) => e.y + boxOf(e).h;

/** Gestaltung und Format einer Bibliotheks-Vorlage (Kennung lib-<Gestaltung>-<Format>). */
export function designOf(id: string): { design: Design; format: FormatId } | undefined {
  for (const d of DESIGNS) for (const f of d.formats) if (id === `lib-${d.id}-${f}`) return { design: d, format: f };
  return undefined;
}
/** Überschrift, die man ändern darf: nur feste Texte, keine Datenfelder. */
export const editableHead = (d: Design): string | undefined => (d.head && !d.head.includes('{{') ? d.head : undefined);
export interface LibOptions { /** eigene Überschrift; leer = ohne Überschrift */ head?: string; /** Bandlänge in mm (nur Band) */ bandLen?: number; /** Schaltzeichen (print/icons.ts) – setzt die Oberfläche mit withIcon */ icon?: string }
export const BAND_MIN = 15, BAND_MAX = 1000;
/** größte Länge eines Band-Formats (Schlauch 5,8/8,8 mm: 500 mm) */
export const maxLenOf = (fid: FormatId, design?: { maxLen?: number }): number => (FORMATS[fid].band ? Math.min(tapeOfFormat(FORMATS[fid]).maxLen, design?.maxLen ?? Infinity) : 0);
/** größte zulässige Länge einer Bibliotheks-Vorlage (Band und Gestaltung) */
export const maxLenOfId = (id: string): number => { const r = designOf(id); return r ? maxLenOf(r.format, r.design) : 0; };
/** Bibliotheks-Vorlage, auf Wunsch mit eigener Überschrift und Bandlänge neu angeordnet. */
export function libraryTemplate(id: string, o: LibOptions = {}): LabelTemplate | undefined {
  const base = LIBRARY.find((t) => t.id === id), ref = designOf(id);
  if (!base || !ref) return undefined;
  const head = o.head !== undefined && editableHead(ref.design) !== undefined ? o.head.trim() : undefined;
  const len = FORMATS[ref.format].band && o.bandLen !== undefined && Number.isFinite(o.bandLen) ? Math.max(BAND_MIN, Math.min(maxLenOf(ref.format, ref.design), Math.round(o.bandLen))) : undefined;
  if (head === undefined && len === undefined) return base;
  return buildTemplate({ ...ref.design, ...(head !== undefined ? { head: head || undefined } : {}), ...(len !== undefined ? { bandLen: len } : {}) }, ref.format);
}
/**
 * Wie stark ein Text gestaucht wird (1 = passt). Gleiche Breitenberechnung wie die Darstellung (Arial-Zeichenbreiten).
 */
export const squeezeOf = (doc: LabelDoc): number => Math.max(1, ...doc.elements.flatMap((e) => {
  if (e.type === 'text' && e.w) return [textWidthMm(e.text, e.size, e.bold, e.font) / e.w];
  if (e.type === 'table') { const cw = e.w / Math.max(1, ...e.rows.map((r) => r.length)) - 1.4; return e.rows.flatMap((row, r) => row.map((t) => textWidthMm(t, e.size, r === 0 && !!e.head) / Math.max(cw, 0.5))); }
  return [1];
}));
/** Kürzeste Bandlänge (in 5-mm-Schritten, ab `from`), bei der kein Text gestaucht wird; undefined, wenn auch die Höchstlänge nicht reicht. */
export function fitBandLength(id: string, data: Data, head?: string, from = BAND_MIN): number | undefined {
  const ref = designOf(id);
  if (!ref || !FORMATS[ref.format].band) return undefined;
  const max = maxLenOf(ref.format, ref.design);
  // Bei Etiketten mit Code bleibt neben dem Code erst ab einer Mindestlänge Platz für Text: so lang, dass alles Eingetragene und der Code (in voller Größe) drauf sind
  const full = libraryTemplate(id, { head, bandLen: Math.min(max, 400) });
  const fullDoc = full ? resolve(full.doc, data) : undefined;
  const texts = (d: LabelDoc) => d.elements.filter((e) => e.type === 'text' && e.text.trim() && (e.w === undefined || e.w > 1)).length; // Textfeld mit Breite ≤ 1 mm zählt nicht (Platz fehlt)
  const codeSize = (d: LabelDoc) => Math.max(0, ...d.elements.flatMap((e) => (e.type === 'qr' || e.type === 'datamatrix' ? [e.size] : [])));
  for (let len = Math.max(BAND_MIN, Math.ceil(from / 5) * 5); len <= max; len += 5) {
    const t = libraryTemplate(id, { head, bandLen: len });
    if (!t) continue;
    const doc = resolve(t.doc, data);
    if (squeezeOf(doc) <= 1 && (!fullDoc || (texts(doc) >= texts(fullDoc) && codeSize(doc) >= codeSize(fullDoc) - 0.01))) return len;
  }
  return undefined;
}

/** Material-Übersicht beider Marken: was es gibt, welches Gerät es kann und ob F.O.S es druckt. */
export interface MediaInfo { brand: 'Brother' | 'MakeID'; material: string; sizes: string; devices: string; status: 'angebunden' | 'nicht angebunden' | 'nicht belegt'; note: string }
export const MEDIA_OVERVIEW: MediaInfo[] = [
  { brand: 'Brother', material: 'TZe-Band (laminiert)', sizes: '3,5 · 6 · 9 · 12 · 18 · 24 mm', devices: 'PT-E560BT (bis 24 mm), PT-E310BT (bis 18 mm)', status: 'angebunden', note: 'Alle Band-Vorlagen der Bibliothek, auch Kabelfahnen zum Umlegen.' },
  { brand: 'Brother', material: 'HSe-Schrumpfschlauch 2:1', sizes: '5,8 · 8,8 · 11,7 · 17,7 · 23,6 mm', devices: 'PT-E560BT', status: 'angebunden', note: 'Druckbereich aus der Brother-Rasterreferenz der PT-E550W-Reihe (gleicher Druckkopf); am PT-E560BT noch nicht erprobt. 5,8 und 8,8 mm höchstens 500 mm lang.' },
  { brand: 'Brother', material: 'HSe-Schrumpfschlauch 3:1', sizes: '5,2 · 9,0 · 11,2 · 21,0 mm', devices: 'PT-E560BT (laut Brother-Anleitung)', status: 'nicht belegt', note: 'Das Gerät kann es; der Druckbereich ist nur aus der Referenz der Vorgängerreihe bekannt – in F.O.S noch nicht freigegeben.' },
  { brand: 'Brother', material: 'FLe-Fahnenetiketten', sizes: '45 × 21 mm', devices: 'laut Kompatibilitätslisten nur größere Geräte (PT-P900-/PT-E800-Reihe)', status: 'nicht angebunden', note: 'Für den PT-E560BT führt Brother FLe nicht auf. Fahnen gehen dort mit TZe-Band (Vorlage „Kabelfahne“).' },
  { brand: 'MakeID', material: 'Etiketten und Endlosrollen', sizes: 'je nach Modell, bis 4 Zoll (≈ 100 mm)', devices: 'Geräte am MakeID-Druckdienst', status: 'angebunden', note: 'Es zählt das im Druckerprofil eingetragene Material.' },
  { brand: 'MakeID', material: 'Fahnenetiketten EP53 (T-Flag, P-Flag)', sizes: 'T-Flag ≈ 45 × 30 mm, P-Flag ≈ 25 × 38 mm (Händlerangaben)', devices: 'MakeID EP53', status: 'nicht belegt', note: 'Wo auf der Fahne gedruckt wird, ist nicht dokumentiert – Vorlagen folgen, wenn ein Probedruck vorliegt.' },
  { brand: 'MakeID', material: 'Wickeletiketten EP53 (selbstlaminierend)', sizes: '1 × 1 Zoll, 1 × 2 Zoll (Händlerangaben)', devices: 'MakeID EP53', status: 'nicht belegt', note: 'Bedruckbarer Teil nicht dokumentiert.' },
  { brand: 'MakeID', material: 'Schrumpfschlauch 3:1', sizes: 'Ø 0,24 · 0,33 · 0,44 · 0,66 Zoll (Händlerangaben)', devices: 'MakeID P31S', status: 'nicht angebunden', note: 'Der P31S wird über die MakeID-App bedient; eine dokumentierte PC-Schnittstelle wurde nicht gefunden.' },
];

/**
 * Kabelfahne mit Wickelzone: [Text] [Stück, das ums Kabel liegt] [Text]. Das Mittelstück ist so lang wie der Kabelumfang
 * (π · d) plus 2 mm Zugabe und bleibt leer – so verschwindet kein Text in der Wicklung. Zwei dünne Striche zeigen, wo das
 * Kabel hinkommt. Die Fahnen wachsen in 5-mm-Schritten, bis der Text ungestaucht passt (höchstens 100 mm je Fahne).
 */
export function cableFlagDoc(fid: FormatId, data: Data, diaMm: number): { doc: LabelDoc; wrap: number; flag: number } | undefined {
  const f = FORMATS[fid], d = DESIGNS.find((x) => x.id === 'kabelfahne');
  if (!f?.band || f.tube || !d || !(diaMm > 0)) return undefined;
  const tape = tapeOfFormat(f), h = f.h, m = (h - safeMm(tape)) / 2 + 0.15, bh = h - 2 * m;
  const wrap = Math.ceil(Math.PI * diaMm + 2);
  const lines = d.lines.slice(0, bandLines(f)).filter((l) => fill(l.t, data).trim());
  // zweite Zeile nicht winzig: 1,3 : 1 statt 2 : 1 (auf 12-mm-Band sonst kaum lesbar)
  const use = (lines.length ? lines : d.lines.slice(0, 1)).map((l, i) => ({ ...l, w: i === 0 ? 1.3 : 1 }));
  const build = (flag: number): LabelDoc => {
    const w = 2 * flag + wrap, tick = (x: number): LabelEl => ({ id: nid(), type: 'line', x: r2(x), y: r2(m), w: r2(bh), thickness: 0.2, rot: 90 });
    return { w, h, continuous: true, elements: [...textBlock(use, undefined, 1.5, m, flag - 3, bh), tick(flag), tick(flag + wrap), ...textBlock(use, undefined, flag + wrap + 1.5, m, flag - 3, bh)] };
  };
  let flag = 20, doc = resolve(build(flag), data);
  while (squeezeOf(doc) > 1 && flag < 100) { flag += 5; doc = resolve(build(flag), data); }
  return { doc, wrap, flag };
}
