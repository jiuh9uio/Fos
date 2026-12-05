/**
 * Geräte-Etikett beim Anlegen: Der Nutzer wählt, welche Angaben draufstehen – die Anordnung wird gerechnet.
 * Leere Angaben werden weggelassen (keine leeren Zeilen). Passen nicht alle Angaben, werden kurze Angaben
 * zusammengelegt („Kauf … · Garantie bis …“), sonst die unwichtigsten weggelassen – und das wird angezeigt.
 * Der QR-Code enthält die dauerhafte Kennung (FOS:inv:…) oder auf Wunsch die Web-Adresse des Geräts.
 */
import { createStore, useStore } from '../store/storage';
import { canPrint } from './compat';
import { buildTemplate, FORMATS, squeezeOf, tapeOfFormat, type Design, type FormatId } from './library';
import { textWidthMm, resolve, type Data, type LabelDoc, type LabelTemplate } from './model';
import { codeModules } from './renderSvg';
import { printerFor, printerStore, type PrinterDb } from './printers';

export type DevField = 'name' | 'inventarnr' | 'code' | 'hersteller' | 'modell' | 'seriennummer' | 'kategorie' | 'standort' | 'kaufdatum' | 'garantie' | 'garantienr';
/** Reihenfolge = Wichtigkeit: oben zuerst, unten wird bei Platzmangel zuerst weggelassen. */
export const DEV_FIELDS: { id: DevField; label: string; example: string }[] = [
  { id: 'name', label: 'Bezeichnung', example: 'Akku-Bohrschrauber' },
  { id: 'inventarnr', label: 'Inventarnummer', example: '017' },
  { id: 'hersteller', label: 'Hersteller', example: 'Makita' },
  { id: 'modell', label: 'Modell / Typ', example: 'DDF484' },
  { id: 'seriennummer', label: 'Seriennummer', example: '0012345' },
  { id: 'kategorie', label: 'Kategorie', example: 'Elektrowerkzeug' },
  { id: 'standort', label: 'Standort', example: 'Werkstatt, Regal 2' },
  { id: 'kaufdatum', label: 'Kaufdatum', example: '03.12.2026' },
  { id: 'garantie', label: 'Garantie bis', example: '03.12.2029' },
  { id: 'garantienr', label: 'Garantienummer', example: '9811058541' },
  { id: 'code', label: 'FacilityOS-Kennung (z. B. W-0003)', example: 'W-0003' },
];
export const DEV_LABEL = Object.fromEntries(DEV_FIELDS.map((f) => [f.id, f.label])) as Record<DevField, string>;
/** Beispielwerte für die Vorschau, solange noch nichts eingetragen ist */
export const DEV_EXAMPLE: Data = { ...Object.fromEntries(DEV_FIELDS.map((f) => [f.id, f.example])), qr: 'FOS:inv:ger_beispiel' };

export const PRESETS: { id: string; label: string; fields: DevField[] }[] = [
  { id: 'kurz', label: 'Kurz', fields: ['name', 'inventarnr'] },
  { id: 'normal', label: 'Normal', fields: ['name', 'inventarnr', 'hersteller', 'modell'] },
  { id: 'voll', label: 'Ausführlich', fields: ['name', 'inventarnr', 'hersteller', 'modell', 'seriennummer', 'kaufdatum', 'garantie', 'standort'] },
];

/** Formate für Geräte-Etiketten: Bänder ab 9 mm und Etiketten bis 100 × 100 mm. */
export const DEV_FORMATS: FormatId[] = ['band9', 'band12', 'band18', 'band24', 'e50x25', 'e62x29', 'e100x50', 'e100x100'];

/** Wie viele Zeilen passen? Bänder wie in der Bibliothek (`buildTemplate`), Etiketten nach Höhe. */
export function linesFor(fid: FormatId): number {
  const f = FORMATS[fid];
  if (f.band) return f.h <= 6 ? 1 : f.h <= 12 ? 2 : 3;
  return f.h <= 25 ? 4 : f.h <= 30 ? 4 : f.h <= 50 ? 6 : 8;
}

/** Angaben, die bei Platzmangel zuerst gemeinsam in eine Zeile kommen */
const PAIRS: [DevField, DevField][] = [['kaufdatum', 'garantie'], ['kategorie', 'standort'], ['seriennummer', 'garantienr'], ['inventarnr', 'code']];
interface Item { fields: DevField[]; t: string; bold?: boolean; w?: number }
const TEXT: Record<DevField, (d: Data) => string> = {
  name: (d) => d.name, inventarnr: (d) => `Nr. ${d.inventarnr}`, code: (d) => d.code, hersteller: (d) => d.hersteller, modell: (d) => d.modell,
  seriennummer: (d) => `SN ${d.seriennummer}`, kategorie: (d) => d.kategorie, standort: (d) => d.standort,
  kaufdatum: (d) => `Kauf ${d.kaufdatum}`, garantie: (d) => `Garantie bis ${d.garantie}`, garantienr: (d) => `Garantie-Nr. ${d.garantienr}`,
};
/** Eingetippte Texte dürfen keine Platzhalter auslösen */
const clean = (t: string) => t.replace(/\{\{/g, '{ {').replace(/\s+/g, ' ').trim();
const has = (d: Data, f: DevField) => !!(d[f] ?? '').trim();

export interface DevLayout { template: LabelTemplate; shown: DevField[]; /** gewählt, aber nichts eingetragen */ empty: DevField[]; /** gewählt, passt nicht mehr drauf */ dropped: DevField[]; merged: boolean; qrWanted: boolean; qrShown: boolean; squeeze: number }

/**
 * Etikett aus den gewählten Angaben bauen. Texte stehen fertig im Etikett (keine Platzhalter außer {{qr}}),
 * damit die Vorschau genau das zeigt, was gedruckt wird.
 */
export function deviceLayout(fields: DevField[], data: Data, fid: FormatId, qr: boolean): DevLayout {
  const want = DEV_FIELDS.map((f) => f.id).filter((f) => fields.includes(f));
  // Inventarnummer fällt ohne eigene Nummer auf die Kennung zurück – dann nicht zweimal drucken
  const dupCode = want.includes('inventarnr') && want.includes('code') && data.inventarnr === data.code;
  const empty = want.filter((f) => !has(data, f));
  const use = want.filter((f) => has(data, f) && !(dupCode && f === 'code'));
  const items: Item[] = [];
  for (const f of use) {
    if (f === 'modell' && use.includes('hersteller')) continue;
    if (f === 'hersteller' && use.includes('modell')) { items.push({ fields: ['hersteller', 'modell'], t: clean(`${data.hersteller} ${data.modell}`) }); continue; }
    items.push({ fields: [f], t: clean(TEXT[f](data)), ...(f === 'name' ? { bold: true, w: 2 } : f === 'inventarnr' ? { bold: true } : {}) });
  }
  const cap = linesFor(fid);
  const merge = (list: Item[]): { items: Item[]; merged: boolean } => {
    const out = [...list];
    let merged = false;
    // zu viele Zeilen: die zwei letzten (unwichtigsten) kurzen Angaben zusammenlegen
    while (out.length > cap) {
      // zuerst Angaben, die zusammengehören (Kauf + Garantie …)
      const one = (f: DevField) => out.findIndex((it) => it.fields.length === 1 && it.fields[0] === f);
      const pair = PAIRS.map(([a, b]) => [one(a), one(b)]).find(([i, j]) => i >= 0 && j >= 0 && out[i].t.length + out[j].t.length <= 40);
      if (pair) {
        const [i, j] = pair;
        out[i] = { fields: [...out[i].fields, ...out[j].fields], t: `${out[i].t} · ${out[j].t}`, bold: out[i].bold };
        out.splice(j, 1);
        merged = true;
        continue;
      }
      const rest = out.map((it, i) => ({ it, i })).filter(({ it }) => !it.fields.includes('name') && !it.fields.includes('inventarnr') && it.fields.length < 3 && it.t.length <= 24);
      // von hinten das erste Paar benachbarter kurzer Angaben, das zusammen noch kurz ist
      let k = rest.length - 1;
      while (k > 0 && rest[k - 1].it.t.length + rest[k].it.t.length > 34) k--;
      if (k <= 0) break;
      const x = rest[k - 1], y = rest[k];
      out.splice(y.i, 1);
      out[x.i] = { fields: [...x.it.fields, ...y.it.fields], t: `${x.it.t} · ${y.it.t}`, bold: x.it.bold };
      merged = true;
    }
    return { items: out, merged };
  };
  const build = (list: Item[]) => {
    const kept = list.slice(0, cap);
    const design: Design = { id: 'geraet-auto', name: 'Geräte-Etikett', cat: 'Geräte & Maschinen', source: 'inventar', lines: kept.map(({ t, bold, w }) => ({ t, ...(bold ? { bold } : {}), ...(w ? { w } : {}) })), formats: [fid], ...(qr ? { code: { type: 'qr', data: '{{qr}}' } } : {}) };
    const f = FORMATS[fid];
    const make = (len?: number): LabelTemplate => { const t = buildTemplate(len ? { ...design, bandLen: len } : design, fid); const d = quiet(f.band ? t.doc : roomForText(t.doc, data.qr ?? ''), data.qr ?? ''); return { ...t, doc: f.band ? d : fitText(d) }; };
    let template = make();
    if (f.band) {
      // Bandlänge so wählen, dass nichts gestaucht wird (5-mm-Schritte); mindestens 30 mm
      const max = Math.min(tapeOfFormat(f).maxLen, 300);
      for (let len = 30; len <= max; len += 5) {
        template = make(len);
        if (squeezeOf(resolve(template.doc, data)) <= 1) break;
      }
    }
    return { template, kept, lost: list.slice(cap), squeeze: squeezeOf(resolve(template.doc, data)) };
  };
  const m = merge(items);
  let r = build(m.items), merged = m.merged;
  // Zusammenlegen nur, wenn es lesbar bleibt – sonst lieber weglassen (und anzeigen)
  if (merged && r.squeeze > 1.15) { const plain = build(items); if (plain.squeeze < r.squeeze) { r = plain; merged = false; } }
  const f = FORMATS[fid];
  const qrShown = r.template.doc.elements.some((e) => e.type === 'qr');
  return { template: { ...r.template, id: `geraet-${fid}`, name: `Geräte-Etikett – ${f.name}` }, shown: r.kept.flatMap((i) => i.fields), empty, dropped: r.lost.flatMap((i) => i.fields), merged, qrWanted: qr, qrShown, squeeze: r.squeeze };
}

/**
 * Etiketten mit QR-Code rechts: Ist der Text zu breit, wird der QR-Code kleiner (bis etwa 0,6 mm je Modul,
 * mindestens 14 mm) und der Text bekommt den Platz. Lesbarkeit prüft danach die Druckprüfung (Modulgröße, Ruhezone).
 */
export function roomForText(doc: LabelDoc, qrData: string): LabelDoc {
  const qr = doc.elements.find((e) => e.type === 'qr');
  const n = qrData ? codeModules('qrcode', qrData) : null;
  if (!qr || qr.type !== 'qr' || !n || qr.x < doc.w / 2) return doc;
  const tight = doc.elements.some((e) => e.type === 'text' && e.w && e.text && textWidthMm(e.text, e.size, e.bold, e.font) / e.w > 1.1);
  if (!tight) return doc;
  const s = Math.min(qr.size, Math.max(14, Math.ceil(n * 0.6)));
  const gain = qr.size - s;
  if (gain <= 0) return doc;
  return { ...doc, elements: doc.elements.map((e) => (e === qr ? { ...qr, size: s, x: Math.round((qr.x + gain) * 100) / 100, y: Math.round((qr.y + gain / 2) * 100) / 100 } : e.type === 'text' && e.w !== undefined && e.x < qr.x ? { ...e, w: Math.round((e.w + gain) * 100) / 100 } : e)) };
}

/** Mindestschrift beim Verkleinern (pt) – darunter wird gestaucht und gewarnt */
export const MIN_PT = 6;
/** Etiketten fester Größe: zu lange Zeilen bekommen eine kleinere Schrift statt gestauchter Buchstaben. */
export function fitText(doc: LabelDoc): LabelDoc {
  return { ...doc, elements: doc.elements.map((e) => {
    if (e.type !== 'text' || !e.w || !e.text) return e;
    const fit = (e.w / textWidthMm(e.text, 1, e.bold, e.font)) * 0.99;
    return fit < e.size ? { ...e, size: Math.max(MIN_PT, Math.floor(fit * 100) / 100) } : e;
  }) };
}

/**
 * Ruhezone des QR-Codes einhalten (4 Module, ISO/IEC 18004): Text daneben wird schmaler gesetzt
 * bzw. auf Bändern (Code links) weiter nach rechts gerückt.
 */
export function quiet(doc: LabelDoc, qrData: string): LabelDoc {
  const qr = doc.elements.find((e) => e.type === 'qr');
  if (!qr || qr.type !== 'qr' || !qrData) return doc;
  const n = codeModules('qrcode', qrData);
  if (!n) return doc;
  const q = (4 * qr.size) / n + 0.1;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return { ...doc, elements: doc.elements.map((e) => {
    if (e.type !== 'text' || e.w === undefined) return e;
    if (e.x >= qr.x + qr.size) { const x = Math.max(e.x, qr.x + qr.size + q); return { ...e, x: r2(x), w: r2(Math.max(3, e.w - (x - e.x))) }; }
    if (e.x < qr.x) return { ...e, w: r2(Math.max(3, Math.min(e.w, qr.x - q - e.x))) };
    return e;
  }) };
}

/** Formate fürs Geräte-Etikett, die ein eingerichteter Drucker drucken kann (ohne Drucker: alle). */
export function devFormats(db: PrinterDb = printerStore.get()): FormatId[] {
  const ok = DEV_FORMATS.filter((id) => { const f = FORMATS[id]; return canPrint({ w: f.w || 50, h: f.h, continuous: f.band, tube: f.tube, elements: [] }, db.profiles); });
  return ok.length ? ok : DEV_FORMATS;
}
/** Format nach dem Standard-Etikettendrucker: P-touch mit eingelegtem Band, sonst 62 × 29 mm. */
export function defaultDevFormat(db: PrinterDb = printerStore.get()): FormatId {
  const p = printerFor('etikett', db);
  if (p && (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial')) {
    const b = `band${p.ptTape}` as FormatId;
    if (DEV_FORMATS.includes(b)) return b;
  }
  const ok = devFormats(db);
  return ok.includes('e62x29') ? 'e62x29' : ok[ok.length - 1];
}

/** Gemerkte Auswahl: welche Angaben, welches Format, was im QR-Code steht. */
export type QrMode = 'kennung' | 'adresse';
export interface DevPrefs { fields: DevField[]; format: FormatId | ''; qr: boolean; qrMode: QrMode }
const PREF0: DevPrefs = { fields: PRESETS[0].fields, format: '', qr: true, qrMode: 'kennung' };
export function normalizePrefs(raw: unknown): DevPrefs {
  const r = (raw ?? {}) as Partial<DevPrefs>;
  const ids = DEV_FIELDS.map((f) => f.id);
  const fields = Array.isArray(r.fields) ? r.fields.filter((f): f is DevField => ids.includes(f as DevField)) : PREF0.fields;
  return { fields: fields.length ? [...new Set(fields)] : PREF0.fields, format: DEV_FORMATS.includes(r.format as FormatId) ? (r.format as FormatId) : '', qr: typeof r.qr === 'boolean' ? r.qr : true, qrMode: r.qrMode === 'adresse' ? 'adresse' : 'kennung' };
}
export const devPrefStore = createStore<DevPrefs>('wp.geraeteEtikett', PREF0, normalizePrefs);
export const useDevPrefs = () => useStore(devPrefStore);
export const setDevPrefs = (p: Partial<DevPrefs>) => devPrefStore.set((s) => normalizePrefs({ ...s, ...p }));
