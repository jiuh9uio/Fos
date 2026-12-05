/**
 * Geräteliste aus einer Tabelle (CSV/Excel) ins Inventar übernehmen – z. B. eine aus PRO360 oder Excel gespeicherte Liste.
 * Das Format von PRO360 ist nicht öffentlich beschrieben; deshalb werden die Spalten anhand der Überschriften
 * nur vorgeschlagen und der Nutzer bestätigt die Zuordnung.
 */
import { ASSET_CATEGORIES, type Asset, type AssetExtra } from '../store/assets';

export type ImportField = 'name' | 'manufacturer' | 'model' | 'type' | 'serial' | 'inventoryNo' | 'location' | 'person' | 'purchaseDate' | 'price' | 'warrantyUntil' | 'warrantyNo' | 'category' | 'batterySystem' | 'notes';

export const IMPORT_FIELDS: { id: ImportField; label: string; synonyms: string[] }[] = [
  { id: 'name', label: 'Bezeichnung', synonyms: ['bezeichnung', 'name', 'gerätename', 'geraetename', 'produktname', 'produkt', 'artikelbezeichnung', 'beschreibung', 'description', 'product name', 'asset name', 'tool name', 'gerät', 'geraet'] },
  { id: 'manufacturer', label: 'Marke / Hersteller', synonyms: ['hersteller', 'marke', 'manufacturer', 'brand', 'make'] },
  { id: 'model', label: 'Modell / Sachnummer', synonyms: ['modell', 'model', 'typ', 'type', 'sachnummer', 'artikelnummer', 'artikel nr', 'artikel-nr', 'materialnummer', 'teilenummer', 'produktnummer', 'part number', 'article number', 'product number', 'typbezeichnung'] },
  { id: 'type', label: 'Was ist es (Geräteart)', synonyms: ['geräteart', 'geraeteart', 'produktart', 'art', 'werkzeugart', 'tool type', 'asset type', 'produktgruppe'] },
  { id: 'serial', label: 'Seriennummer', synonyms: ['seriennummer', 'serien nr', 'serien-nr', 'serial', 'serial number', 'serialnumber', 's/n', 'sn'] },
  { id: 'inventoryNo', label: 'Inventarnummer', synonyms: ['inventarnummer', 'inventar nr', 'inventar-nr', 'inventory number', 'asset id', 'asset number', 'anlagennummer', 'id-nummer', 'id'] },
  { id: 'location', label: 'Standort / Lagerort', synonyms: ['standort', 'lagerort', 'lager', 'location', 'ort', 'baustelle', 'site', 'storage location'] },
  { id: 'person', label: 'Zugewiesen an', synonyms: ['mitarbeiter', 'zugewiesen', 'zugewiesen an', 'verantwortlich', 'employee', 'assigned to', 'user', 'benutzer', 'nutzer'] },
  { id: 'purchaseDate', label: 'Kaufdatum', synonyms: ['kaufdatum', 'anschaffungsdatum', 'anschaffung', 'purchase date', 'date of purchase', 'gekauft am'] },
  { id: 'price', label: 'Kaufpreis netto', synonyms: ['kaufpreis', 'preis', 'anschaffungspreis', 'price', 'purchase price', 'wert', 'value'] },
  { id: 'warrantyUntil', label: 'Garantie bis', synonyms: ['garantie bis', 'garantie läuft ab', 'garantieende', 'garantie ende', 'warranty until', 'warranty end', 'warranty expiry', 'warranty expires'] },
  { id: 'warrantyNo', label: 'Garantienummer', synonyms: ['garantienummer', 'garantie nr', 'garantie-nr', 'warranty number', 'registriernummer'] },
  { id: 'category', label: 'Kategorie', synonyms: ['kategorie', 'category', 'produktkategorie', 'gruppe', 'group'] },
  { id: 'batterySystem', label: 'Akku-System', synonyms: ['akku-system', 'akkusystem', 'akku system', 'battery system', 'battery platform', 'plattform'] },
  { id: 'notes', label: 'Notizen', synonyms: ['notiz', 'notizen', 'bemerkung', 'bemerkungen', 'kommentar', 'notes', 'note', 'comment', 'comments'] },
];

export type Mapping = Partial<Record<ImportField, number>>;

const norm = (s: string) => s.toLowerCase().replace(/[_.:]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Spaltenzuordnung aus den Überschriften raten: zuerst genaue Treffer, dann Überschriften, die mit einem Begriff beginnen. */
export function guessMapping(header: string[]): Mapping {
  const m: Mapping = {};
  const used = new Set<number>();
  for (const pass of ['exact', 'prefix'] as const) {
    for (const f of IMPORT_FIELDS) {
      if (m[f.id] !== undefined) continue;
      const i = header.findIndex((h, idx) => {
        if (used.has(idx)) return false;
        const n = norm(h);
        return pass === 'exact' ? f.synonyms.includes(n) : f.synonyms.some((s) => s.length >= 4 && n.startsWith(s));
      });
      if (i >= 0) { m[f.id] = i; used.add(i); }
    }
  }
  return m;
}

/** Überschriftenzeile finden: die erste der ersten 10 Zeilen mit mindestens zwei erkannten Spalten, sonst Zeile 1. */
export function findHeaderRow(rows: string[][]): number {
  for (let i = 0; i < Math.min(10, rows.length); i++) if (Object.keys(guessMapping(rows[i])).length >= 2) return i;
  return 0;
}

/** Datum aus „31.12.2024“, „2024-12-31“ oder Excel-Tageszahl; sonst null. */
export function parseDate(s: string): string | null {
  const t = s.trim();
  if (!t) return null;
  let y: number, mo: number, d: number;
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(t))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if (/^\d{5}(\.\d+)?$/.test(t)) {
    // Excel-Tageszahl (1900er-System): Tag 0 = 30.12.1899
    const n = Math.floor(Number(t));
    if (n < 20000 || n > 80000) return null;
    const dt = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
    return dt.toISOString().slice(0, 10);
  } else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** Preis aus „1.234,56 €“, „1234,5“ oder „1234.56“; sonst null. */
export function parsePrice(s: string): number | null {
  let t = s.replace(/[€\s]|EUR/gi, '');
  if (!t) return null;
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

const BATTERY_WORD = /(^|[\s,;(/])(akku|akkupack|wechselakku|battery|battery pack)(?![-\w])/i;
const CHARGER_WORD = /(ladegerät|ladegeraet|schnellladegerät|charger)/i;

/** Werkzeug, Akku oder Ladegerät? Nur nach dem Wortlaut („Akku-Bohrschrauber“ ist ein Werkzeug, „Akku 18 V 5,0 Ah“ ein Akku). */
export function guessToolCategory(text: string): 'Akku' | 'Ladegerät' | null {
  if (CHARGER_WORD.test(text)) return 'Ladegerät';
  if (BATTERY_WORD.test(text)) return 'Akku';
  return null;
}

const numberBefore = (text: string, unit: string) => {
  const m = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${unit}\\b`, 'i').exec(text);
  return m ? Number(m[1].replace(',', '.')) : undefined;
};

export interface ImportRow {
  /** Zeilennummer in der Datei (1 = erste Zeile) */
  line: number;
  name: string;
  extra: AssetExtra;
  /** Grund, warum die Zeile nicht übernommen wird */
  skip?: string;
  /** Hinweise, z. B. nicht erkanntes Datum */
  notes: string[];
}

/**
 * Zeilen unterhalb der Überschrift in Inventar-Einträge umwandeln.
 * Doppelte (gleiche Seriennummer beim gleichen Hersteller – im Inventar oder weiter oben in der Datei) werden übersprungen.
 */
export function buildImport(rows: string[][], headerRow: number, mapping: Mapping, existing: Asset[], kind: Asset['kind']): ImportRow[] {
  const get = (r: string[], f: ImportField) => { const i = mapping[f]; return i === undefined ? '' : (r[i] ?? '').trim(); };
  const key = (manu: string, serial: string) => `${manu.toLowerCase()}|${serial.toLowerCase().replace(/\s+/g, '')}`;
  const seen = new Set(existing.filter((a) => a.serial.trim()).map((a) => key(a.manufacturer, a.serial)));
  const invSeen = new Set(existing.map((a) => (a.inventoryNo ?? '').trim().toLowerCase()).filter(Boolean));
  const out: ImportRow[] = [];
  rows.slice(headerRow + 1).forEach((r, idx) => {
    const line = headerRow + idx + 2;
    const manufacturer = get(r, 'manufacturer'), model = get(r, 'model'), type = get(r, 'type'), serial = get(r, 'serial');
    const name = get(r, 'name') || [manufacturer, type, model].filter(Boolean).join(' ');
    const notes: string[] = [];
    if (!name && !serial) { out.push({ line, name: '', extra: {}, skip: 'leere Zeile', notes }); return; }
    const k = key(manufacturer, serial);
    if (serial && seen.has(k)) { out.push({ line, name: name || serial, extra: {}, skip: `Seriennummer ${serial} ist schon im Inventar`, notes }); return; }
    const inv = get(r, 'inventoryNo');
    if (inv && invSeen.has(inv.toLowerCase())) { out.push({ line, name: name || serial, extra: {}, skip: `Inventarnummer ${inv} ist schon vergeben`, notes }); return; }
    if (serial) seen.add(k);
    if (inv) invSeen.add(inv.toLowerCase());
    const extra: AssetExtra = { manufacturer, model, serial, location: get(r, 'location') };
    if (inv) extra.inventoryNo = inv;
    if (get(r, 'warrantyNo')) extra.warrantyNo = get(r, 'warrantyNo');
    const wRaw = get(r, 'warrantyUntil'), w = parseDate(wRaw);
    if (w) extra.warrantyUntil = w; else if (wRaw) notes.push(`Garantie-Datum „${wRaw}“ nicht erkannt`);
    const text = [name, type, get(r, 'category')].join(' ');
    // Steht in der Spalte „Kategorie“ genau eine Kategorie des Programms (z. B. „Elektrowerkzeug“, „Multimeter“), gilt sie.
    const listed = ASSET_CATEGORIES[kind].find((c) => c.toLowerCase() === get(r, 'category').toLowerCase());
    if (listed) extra.category = listed;
    if (kind === 'werkzeug') {
      const cat = listed === 'Akku' || listed === 'Ladegerät' ? listed : listed ? null : guessToolCategory(text);
      const cordless = !cat && /(^|\s)akku-/i.test(text);
      // Nicht erkannt → „Sonstiges“ statt zu raten (eine Wasserwaage ist kein Elektrowerkzeug)
      extra.category = listed ?? cat ?? (cordless ? 'Elektrowerkzeug' : 'Sonstiges');
      if (cordless) extra.power = 'akku';
      if (cat === 'Akku') {
        const ah = numberBefore(text, 'Ah'), v = numberBefore(text, 'V');
        if (ah && ah > 0 && ah <= 30) extra.capacityAh = ah;
        if (v && v > 0 && v <= 120) extra.voltage = v;
      }
    }
    const sys = get(r, 'batterySystem');
    if (sys) extra.batterySystem = sys;
    const dateRaw = get(r, 'purchaseDate');
    const date = parseDate(dateRaw);
    if (date) extra.purchaseDate = date; else if (dateRaw) notes.push(`Kaufdatum „${dateRaw}“ nicht erkannt`);
    const priceRaw = get(r, 'price');
    const price = parsePrice(priceRaw);
    if (price !== null) extra.price = price; else if (priceRaw) notes.push(`Preis „${priceRaw}“ nicht erkannt`);
    const extraNotes = [
      get(r, 'person') && `Zugewiesen an: ${get(r, 'person')}`,
      get(r, 'category') && !listed && `Kategorie laut Liste: ${get(r, 'category')}`,
      get(r, 'notes'),
      ...notes.map((n) => `Import: ${n}`),
    ].filter(Boolean);
    if (extraNotes.length) extra.notes = extraNotes.join('\n');
    out.push({ line, name: name || serial, extra, notes });
  });
  return out;
}
