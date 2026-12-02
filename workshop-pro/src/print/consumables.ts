/**
 * Verbrauchsmaterial: Bänder, Schläuche, Kassetten und Rollen der unterstützten Drucker.
 *
 * Herkunft je Eintrag („belegt“):
 *  - hersteller: Angabe des Herstellers
 *  - haendler:   nur aus Händlerangaben (Shop, Amazon) – Maße und Material dort übernommen
 *  - eigen:      vom Nutzer angelegt; nie als offiziell kompatibles Herstellerprodukt ausgegeben
 * Brother-TZe-Liste: Codetabelle GoganGogan/Brother-TZe-Tapes (deckt sich mit Brothers TZe-Katalog); nur Breiten bis 24 mm.
 * Temperaturbeständigkeit und Klebkraft stehen nur dort, wo eine Quelle sie nennt – sonst bleibt das Feld leer.
 */
import { uid } from '../core/num';
import { createStore, useStore } from '../store/storage';
import type { DeviceId } from './devices';
import type { LabelDoc } from './model';

export type ConsumableKind = 'band' | 'schlauch' | 'etikett' | 'endlos';
export type Verified = 'hersteller' | 'haendler' | 'eigen';
export interface Consumable {
  id: string; maker: string; code: string; printers: DeviceId[]; kind: ConsumableKind;
  /** Materialart, z. B. „laminiert“, „PET“, „Nylon“ */ material: string;
  /** Breite quer zur Druckrichtung in mm */ widthMm: number;
  /** nur Stanzetiketten: Länge in Druckrichtung in mm */ heightMm?: number;
  color: string; ink: string; adhesive?: string; temp?: string; features?: string;
  /** Rollenlänge in m (Band/Endlos/Schlauch) bzw. Anzahl Etiketten (gestanzt) */ lengthM?: number; count?: number;
  verified: Verified; source: string;
}
const TZE_SRC = 'Brother TZe-Katalog / Codetabelle GoganGogan/Brother-TZe-Tapes';
const W: Record<string, number> = { '1': 6, '2': 9, '3': 12, '4': 18, '5': 24 };
const COLOR: Record<string, string> = { white: 'weiß', transparent: 'transparent', red: 'rot', blue: 'blau', yellow: 'gelb', green: 'grün', black: 'schwarz', gold: 'gold', 'fluorescent orange': 'neon-orange', 'fluorescent yellow': 'neon-gelb', 'silver (matt)': 'silber matt' };
/** Zeilen: [Serie, Material, Länge m, Schriftfarbe, Bandfarbe, Codes, Merkmal, Kleber] */
const TZE_ROWS: [string, number, string, string, string[], string?, string?][] = [
  ['laminiert', 8, 'black', 'white', ['TZe-211', 'TZe-221', 'TZe-231', 'TZe-241', 'TZe-251']],
  ['laminiert', 8, 'black', 'transparent', ['TZe-111', 'TZe-121', 'TZe-131', 'TZe-141', 'TZe-151']],
  ['laminiert', 8, 'black', 'red', ['TZe-421', 'TZe-431', 'TZe-441', 'TZe-451']],
  ['laminiert', 8, 'black', 'blue', ['TZe-521', 'TZe-531', 'TZe-541', 'TZe-551']],
  ['laminiert', 8, 'black', 'yellow', ['TZe-611', 'TZe-621', 'TZe-631', 'TZe-641', 'TZe-651']],
  ['laminiert', 8, 'black', 'green', ['TZe-721', 'TZe-731', 'TZe-741', 'TZe-751']],
  ['laminiert', 8, 'blue', 'white', ['TZe-223', 'TZe-233', 'TZe-243', 'TZe-253']],
  ['laminiert', 8, 'red', 'white', ['TZe-222', 'TZe-232', 'TZe-242', 'TZe-252']],
  ['laminiert', 8, 'white', 'transparent', ['TZe-135', 'TZe-145']],
  ['laminiert', 8, 'white', 'black', ['TZe-315', 'TZe-325', 'TZe-335', 'TZe-345', 'TZe-355']],
  ['laminiert', 8, 'white', 'blue', ['TZe-535', 'TZe-555']],
  ['laminiert', 8, 'white', 'red', ['TZe-435']],
  ['laminiert', 8, 'gold', 'black', ['TZe-334', 'TZe-344', 'TZe-354']],
  ['laminiert, Sicherheitsband', 8, 'black', 'white', ['TZe-SE4'], 'manipulationssicher: beim Ablösen bleibt ein Muster zurück'],
  ['laminiert, flexibel (Flexible ID)', 8, 'black', 'white', ['TZe-FX211', 'TZe-FX221', 'TZe-FX231', 'TZe-FX241', 'TZe-FX251'], 'zum Umwickeln von Kabeln und für gewölbte Flächen'],
  ['laminiert, flexibel (Flexible ID)', 8, 'black', 'yellow', ['TZe-FX611', 'TZe-FX621', 'TZe-FX631', 'TZe-FX641', 'TZe-FX651'], 'zum Umwickeln von Kabeln und für gewölbte Flächen'],
  ['laminiert, extra stark klebend', 8, 'black', 'white', ['TZe-S211', 'TZe-S221', 'TZe-S231', 'TZe-S241', 'TZe-S251'], undefined, 'extra stark (für raue und strukturierte Flächen)'],
  ['laminiert, extra stark klebend', 8, 'black', 'transparent', ['TZe-S121', 'TZe-S131', 'TZe-S141', 'TZe-S151'], undefined, 'extra stark (für raue und strukturierte Flächen)'],
  ['laminiert, extra stark klebend', 8, 'black', 'yellow', ['TZe-S621', 'TZe-S631', 'TZe-S641', 'TZe-S651'], undefined, 'extra stark (für raue und strukturierte Flächen)'],
  ['laminiert, fluoreszierend', 5, 'black', 'fluorescent orange', ['TZe-B31']],
  ['laminiert, fluoreszierend', 5, 'black', 'fluorescent yellow', ['TZe-C31']],
  ['laminiert, matt', 8, 'black', 'transparent', ['TZe-M31']],
  ['laminiert, metallic matt', 8, 'black', 'silver (matt)', ['TZe-M921', 'TZe-M931', 'TZe-M951'], 'Typenschild-Optik; Farbe in einem Brother-Katalog als „grau“ geführt'],
  ['nicht laminiert', 8, 'black', 'white', ['TZe-N221', 'TZe-N231', 'TZe-N241', 'TZe-N251']],
];
const tze = (): Consumable[] => TZE_ROWS.flatMap(([series, len, ink, tape, codes, features, adhesive]) => codes.map((code) => {
  // Breite steckt in der Ziffernfolge: dreistellig an zweiter Stelle (TZe-231 → 12 mm), sonst an erster (TZe-B31 → 12 mm, TZe-SE4 → 18 mm)
  const dg = code.replace(/^TZe-[A-Z]*/, ''), w = W[dg.length === 3 ? dg[1] : dg[0]] ?? 0;
  return { id: `brother-${code.toLowerCase()}`, maker: 'Brother', code, printers: ['pt-e560bt'] as DeviceId[], kind: 'band' as const, material: `TZe ${series}`, widthMm: w, color: COLOR[tape] ?? tape, ink: COLOR[ink] ?? ink, lengthM: len, verified: 'hersteller' as const, source: TZE_SRC, ...(features ? { features } : {}), ...(adhesive ? { adhesive } : {}) };
})).filter((c) => c.widthMm > 0);
/** 3,5-mm-Band hat eine eigene Kennung */
const N201: Consumable = { id: 'brother-tze-n201', maker: 'Brother', code: 'TZe-N201', printers: ['pt-e560bt'], kind: 'band', material: 'TZe nicht laminiert', widthMm: 3.5, color: 'weiß', ink: 'schwarz', lengthM: 8, verified: 'hersteller', source: TZE_SRC };
const HSE: Consumable[] = [['HSe-211', 5.8], ['HSe-221', 8.8], ['HSe-231', 11.7], ['HSe-241', 17.7], ['HSe-251', 23.6]].map(([code, w]) => ({ id: `brother-${String(code).toLowerCase()}`, maker: 'Brother', code: String(code), printers: ['pt-e560bt'], kind: 'schlauch', material: 'HSe Schrumpfschlauch 2:1', widthMm: Number(w), color: 'weiß', ink: 'schwarz', lengthM: 1.5, features: 'Breite = flach gelegter Schlauch', verified: 'hersteller', source: `${TZE_SRC}; Brother-Anleitung PT-E560BT` }));
const SHOP = 'MakeID-Shop (makeidstore.com), Suchauszug';
const AMZ = 'Amazon-Angebot MakeID';
const MAKEID: Consumable[] = [
  { id: 'makeid-zp50-20-456', maker: 'MakeID', code: 'ZP50-20(456)', printers: ['makeid-d50'], kind: 'etikett', material: 'PET', widthMm: 50, heightMm: 20, color: 'weiß', ink: 'schwarz', count: 340, verified: 'haendler', source: SHOP },
  { id: 'makeid-zp38-60sl-462', maker: 'MakeID', code: 'ZP38-60SL(462)', printers: ['makeid-d50'], kind: 'etikett', material: 'PET matt silber', widthMm: 38, heightMm: 60, color: 'silber', ink: 'schwarz', temp: '−40 bis 149 °C (Händlerangabe)', count: 128, features: 'Typenschild-Optik, wasserfest', verified: 'haendler', source: SHOP },
  { id: 'makeid-zp38-10-399', maker: 'MakeID', code: 'ZP38-10(399)', printers: ['makeid-d50'], kind: 'etikett', material: 'Nylon', widthMm: 38, heightMm: 10, color: 'weiß', ink: 'schwarz', verified: 'haendler', source: `${SHOP} – Maße aus der Artikelnummer abgeleitet` },
  { id: 'makeid-zp41-13-399', maker: 'MakeID', code: 'ZP41-13(399)', printers: ['makeid-d50'], kind: 'etikett', material: 'Nylon', widthMm: 41, heightMm: 13, color: 'weiß', ink: 'schwarz', verified: 'haendler', source: `${SHOP} – Maße aus der Artikelnummer abgeleitet` },
  { id: 'makeid-zd50-8-456', maker: 'MakeID', code: 'ZD50-8(456)', printers: ['makeid-d50'], kind: 'endlos', material: 'PET', widthMm: 50, color: 'weiß', ink: 'schwarz', lengthM: 8, verified: 'haendler', source: SHOP },
  { id: 'makeid-zd38-8-456', maker: 'MakeID', code: 'ZD38-8(456)', printers: ['makeid-d50'], kind: 'endlos', material: 'PET', widthMm: 38, color: 'weiß', ink: 'schwarz', lengthM: 8, verified: 'haendler', source: SHOP },
  { id: 'makeid-zd50-5-399', maker: 'MakeID', code: 'ZD50-5(399)', printers: ['makeid-d50'], kind: 'endlos', material: 'Nylon', widthMm: 50, color: 'weiß', ink: 'schwarz', lengthM: 5, temp: '−196 bis 145 °C (Händlerangabe)', verified: 'haendler', source: `${SHOP}; ${AMZ}` },
  { id: 'makeid-zd38-6-768', maker: 'MakeID', code: 'ZD38-6(768)', printers: ['makeid-d50'], kind: 'endlos', material: 'PVC-Vinyl', widthMm: 38, color: 'weiß', ink: 'schwarz', lengthM: 6, verified: 'haendler', source: SHOP },
  { id: 'makeid-ep101-152-456', maker: 'MakeID', code: 'EP101-152-456-CRUS-01', printers: ['makeid-ep71'], kind: 'etikett', material: 'PET', widthMm: 101.6, heightMm: 152.4, color: 'weiß', ink: 'schwarz', count: 100, verified: 'haendler', source: AMZ },
  { id: 'makeid-ep101-152c-456', maker: 'MakeID', code: 'EP101-152C-456-CRUS-01', printers: ['makeid-ep71'], kind: 'etikett', material: 'PET', widthMm: 101.6, heightMm: 152.4, color: 'weiß mit orangem Kopf („Danger“)', ink: 'schwarz', count: 100, features: 'vorgedruckter Warnkopf', verified: 'haendler', source: AMZ },
  { id: 'makeid-ep101-101-456', maker: 'MakeID', code: 'EP101-101-456-CRUS-01', printers: ['makeid-ep71'], kind: 'etikett', material: 'PET', widthMm: 101.6, heightMm: 101.6, color: 'weiß mit gelbem Kopf', ink: 'schwarz', count: 150, features: 'vorgedruckter Kopf', verified: 'haendler', source: AMZ },
  { id: 'makeid-ep101-76-478', maker: 'MakeID', code: 'EP101-76-478-CRUS-01', printers: ['makeid-ep71'], kind: 'etikett', material: 'PET', widthMm: 101.6, heightMm: 76.2, color: 'silber', ink: 'schwarz', count: 150, features: 'Typenschild-Optik', verified: 'haendler', source: AMZ },
  { id: 'makeid-ep76-57yl-456', maker: 'MakeID', code: 'EP76-57YL-456-CRUS-01', printers: ['makeid-ep71'], kind: 'etikett', material: 'PET', widthMm: 76.2, heightMm: 57.15, color: 'gelb', ink: 'schwarz', count: 250, verified: 'haendler', source: AMZ },
];
export const BUILTIN_CONSUMABLES: Consumable[] = [N201, ...tze(), ...HSE, ...MAKEID];

/** Bestand und Kosten je Material, eigene Materialien, geschätzter Verbrauch je Material */
export interface StockEntry { qty: number; minQty: number; price: number | null; note: string }
export interface Usage { mm: number; labels: number; since: string }
export interface ConsumableDb { stock: Record<string, StockEntry>; custom: Consumable[]; usage: Record<string, Usage> }
export const consumableStore = createStore<ConsumableDb>('wp.verbrauch', { stock: {}, custom: [], usage: {} }, (raw) => {
  const r = (raw ?? {}) as Partial<ConsumableDb>;
  return {
    stock: r.stock && typeof r.stock === 'object' ? r.stock : {},
    custom: Array.isArray(r.custom) ? r.custom.filter((c) => c && typeof c.id === 'string' && c.widthMm > 0).map((c) => ({ ...c, verified: 'eigen' as const })) : [],
    usage: r.usage && typeof r.usage === 'object' ? r.usage : {},
  };
});
export const useConsumables = () => useStore(consumableStore);
export const allConsumables = (db: ConsumableDb = consumableStore.get()) => [...BUILTIN_CONSUMABLES, ...db.custom];
export const consumableOf = (id: string | undefined, db?: ConsumableDb) => (id ? allConsumables(db).find((c) => c.id === id) : undefined);
export const forDevice = (d: DeviceId, db?: ConsumableDb) => allConsumables(db).filter((c) => c.printers.includes(d));

export function addCustom(c: Omit<Consumable, 'id' | 'verified' | 'source'>): Consumable {
  const n: Consumable = { ...c, id: uid('mat'), verified: 'eigen', source: 'selbst angelegt' };
  consumableStore.set((db) => ({ ...db, custom: [...db.custom, n] }));
  return n;
}
export const removeCustom = (id: string) => consumableStore.set((db) => ({ ...db, custom: db.custom.filter((c) => c.id !== id) }));
const EMPTY_STOCK: StockEntry = { qty: 0, minQty: 0, price: null, note: '' };
export const setStock = (id: string, p: Partial<StockEntry>) => consumableStore.set((db) => ({ ...db, stock: { ...db.stock, [id]: { ...EMPTY_STOCK, ...db.stock[id], ...p } } }));

/** Kosten je Etikett bzw. je Meter aus dem Einkaufspreis einer Kassette/Rolle. */
export function unitCost(c: Consumable, price: number | null | undefined): { perLabel?: number; perMeter?: number } {
  if (price === null || price === undefined || !(price > 0)) return {};
  if (c.kind === 'etikett' && c.count) return { perLabel: price / c.count };
  if (c.lengthM) return { perMeter: price / c.lengthM };
  return {};
}

/**
 * Geschätzter Verbrauch eines Auftrags: Etiketten zählen, bei Band/Endlos/Schlauch die Etikettenlänge.
 * Vorschub und Verschnitt des Geräts sind nicht belegt und werden NICHT eingerechnet – die Restmenge ist darum eine Schätzung nach unten.
 */
export function jobUsage(docs: LabelDoc[], copies: number): { mm: number; labels: number } {
  const n = Math.max(1, Math.round(copies));
  return { labels: docs.length * n, mm: docs.reduce((s, d) => s + (d.continuous ? d.w : 0), 0) * n };
}
export function recordUsage(id: string, u: { mm: number; labels: number }) {
  consumableStore.set((db) => { const o = db.usage[id] ?? { mm: 0, labels: 0, since: new Date().toISOString() }; return { ...db, usage: { ...db.usage, [id]: { ...o, mm: o.mm + u.mm, labels: o.labels + u.labels } } }; });
}
/** Neue Kassette eingelegt: Verbrauchszähler zurücksetzen. */
export const resetUsage = (id: string) => consumableStore.set((db) => ({ ...db, usage: { ...db.usage, [id]: { mm: 0, labels: 0, since: new Date().toISOString() } } }));
/** Geschätzter Rest der eingelegten Kassette/Rolle (ohne Vorschub/Verschnitt). */
export function remaining(c: Consumable, u: Usage | undefined): { text: string; ratio: number } | null {
  const used = u ?? { mm: 0, labels: 0, since: '' };
  if (c.kind === 'etikett' && c.count) { const left = Math.max(0, c.count - used.labels); return { text: `ca. ${left} von ${c.count} Etiketten`, ratio: left / c.count }; }
  if (c.lengthM) { const left = Math.max(0, c.lengthM * 1000 - used.mm); return { text: `ca. ${(left / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} von ${c.lengthM.toLocaleString('de-DE')} m`, ratio: left / (c.lengthM * 1000) }; }
  return null;
}

/** Profiländerungen, wenn eine Kassette/Rolle aus der Liste eingelegt wird. */
export function applyConsumable(p: { media: { w: number; h: number; continuous: boolean; gap: number; material: string; ribbon: string }; dpi: number; ptTape: number }, c: Consumable, dpi?: number) {
  const material = `${c.code} – ${c.material}, ${c.color}`;
  if (c.kind === 'band' || c.kind === 'schlauch') return { consumable: c.id, ptTape: c.widthMm, dpi: dpi ?? p.dpi, media: { ...p.media, w: 60, h: c.widthMm, continuous: true, gap: 0, material } };
  if (c.kind === 'endlos') return { consumable: c.id, dpi: dpi ?? p.dpi, media: { ...p.media, w: c.widthMm, h: p.media.continuous && p.media.h > 0 ? p.media.h : 50, continuous: true, gap: 0, material } };
  return { consumable: c.id, dpi: dpi ?? p.dpi, media: { ...p.media, w: c.widthMm, h: c.heightMm ?? p.media.h, continuous: false, material } };
}
