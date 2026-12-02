/**
 * Einkaufslisten: gemeinsamer Positionstyp und Listen für Boden, Fliesen und Terrasse.
 * Alle Mengen stammen aus den jeweiligen Rechenergebnissen; Verbrauchswerte (Kleber, Fugenmörtel) sind Eingaben
 * laut Gebinde bzw. Datenblatt.
 */
import { CalcError } from '../core/num';
import type { DeckInput, DeckResult } from './deck';
import { skirtingTiles, tileAdhesive, tileGrout } from './tiles';

export interface ShopItem { key: string; group: string; name: string; qty: number; unit: string; detail: string; /** Preis je Einheit in € (vom Nutzer eingetragen) */ price?: number }

/** Summe der bepreisten Positionen und Zahl der Positionen ohne Preis. */
export function listTotal(items: ShopItem[]): { total: number; missing: number } {
  let total = 0, missing = 0;
  for (const i of items) {
    if (typeof i.price === 'number' && Number.isFinite(i.price) && i.price >= 0) total += i.qty * i.price;
    else missing++;
  }
  return { total: Math.round(total * 100) / 100, missing };
}

const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const up = (v: number) => Math.ceil(v - 1e-9);
const up1 = (v: number) => Math.ceil(v * 10 - 1e-9) / 10;

export function shopText(title: string, items: ShopItem[]): string {
  const groups = [...new Set(items.map((x) => x.group))];
  return [title, ...groups.flatMap((g) => ['', `${g}:`, ...items.filter((x) => x.group === g).map((x) => `☐ ${String(x.qty).replace('.', ',')} ${x.unit} – ${x.name}`)])].join('\n');
}

/** Fasst mehrere Listen zusammen: gleiche Bezeichnung und Einheit werden addiert. */
export function mergeItems(lists: ShopItem[][]): ShopItem[] {
  const out = new Map<string, ShopItem>();
  for (const it of lists.flat()) {
    const k = `${it.group}|${it.name}|${it.unit}`;
    const have = out.get(k);
    if (have) have.qty = Math.round((have.qty + it.qty) * 100) / 100;
    else out.set(k, { ...it, key: k, detail: '' });
  }
  return [...out.values()];
}

/* ---------- Parkett, Dielen, Laminat ---------- */
export interface FloorPiece { label: string; length: number; width: number; need: number }
export interface FloorShopOptions {
  /** Summe der Türbreiten, an denen keine Sockelleiste läuft */
  doorWidth: number;
  skirtingLength: number;
  skirtingWastePercent: number;
  /** Stück je Paket; 0 = einzeln */
  perPack: number;
  underlay: boolean;
}
export const FLOOR_SHOP_DEFAULTS: FloorShopOptions = { doorWidth: 900, skirtingLength: 2400, skirtingWastePercent: 10, perPack: 0, underlay: false };

export function floorShopping(pieces: FloorPiece[], netArea: number, room: { length: number; width: number } | { perimeter: number }, o: FloorShopOptions): ShopItem[] {
  if (!(o.doorWidth >= 0) || !(o.skirtingLength > 0) || !(o.skirtingWastePercent >= 0)) throw new CalcError('Sockelleisten: Türbreite ≥ 0, Leistenlänge > 0 und Zuschlag ≥ 0 eingeben.');
  if (!Number.isInteger(o.perPack) || o.perPack < 0) throw new CalcError('Stück je Paket muss eine ganze Zahl ≥ 0 sein (0 = einzeln).');
  const items: ShopItem[] = [];
  const total = pieces.reduce((a, p) => a + p.need, 0);
  for (const [i, p] of pieces.entries()) {
    const area = (p.need * p.length * p.width) / 1e6;
    items.push({ key: `stab${i}`, group: 'Belag', name: `${p.label} ${fm(p.length, 0)} × ${fm(p.width, 0)} mm`, qty: p.need, unit: 'Stück', detail: `${fm(area, 2)} m² inkl. Verschnittzuschlag` });
  }
  if (o.perPack > 0 && total > 0) items.push({ key: 'paket', group: 'Belag', name: `${pieces[0]?.label ?? 'Belag'} ${fm(pieces[0]?.length ?? 0, 0)} × ${fm(pieces[0]?.width ?? 0, 0)} mm – Pakete zu ${o.perPack} Stück`, qty: up(total / o.perPack), unit: 'Pakete', detail: `${total} Stück gesamt – statt der Einzelstücke oben, nicht zusätzlich; bei getrennten Sorten (links/rechts) je Sorte aufrunden` });
  const perimeter = 'perimeter' in room ? room.perimeter : 2 * (room.length + room.width);
  const run = perimeter - o.doorWidth;
  if (run <= 0) throw new CalcError('Die Türbreiten sind größer als der Raumumfang.');
  const need = (run / 1000) * (1 + o.skirtingWastePercent / 100);
  items.push({ key: 'sockel', group: 'Zubehör', name: `Sockelleiste, ${fm(o.skirtingLength, 0)} mm`, qty: up((need * 1000) / o.skirtingLength), unit: 'Stück', detail: `${fm(run / 1000, 2)} m Umfang ohne Türen + ${fm(o.skirtingWastePercent)} %` });
  if (o.underlay) items.push({ key: 'unterlage', group: 'Zubehör', name: 'Dämmunterlage / Trittschalldämmung', qty: up1(netArea / 1e6), unit: 'm²', detail: 'nur bei schwimmender Verlegung; Art laut Belagshersteller' });
  return items;
}

/* ---------- Fliesen ---------- */
export interface TileShopOptions {
  tileLength: number; tileWidth: number; jointWidth: number; jointDepth: number;
  /** Dichte des Fugenmörtels kg/dm³ (Datenblatt) */
  groutDensity: number;
  /** Kleberverbrauch kg/m² (Datenblatt, zur Zahnung passend) */
  adhesivePerM2: number;
  adhesiveBag: number; groutBag: number;
  /** Zuschläge in % auf Kleber und Fugenmörtel (wie in den Schnellrechnern „Fliesenkleber“/„Fugenmörtel“); 0 = Verbrauch laut Datenblatt unverändert */
  adhesiveWastePercent: number; groutWastePercent: number;
  perPack: number;
  /** Sockel aus Sockelfliesen dieser Länge; 0 = kein Sockel */
  skirtingTileLength: number;
  /** Verschnittzuschlag Sockelfliesen in % */
  skirtingWastePercent: number;
  doorWidth: number;
}
export const TILE_SHOP_DEFAULTS: TileShopOptions = { tileLength: 600, tileWidth: 300, jointWidth: 3, jointDepth: 8, groutDensity: 1.6, adhesivePerM2: 3.5, adhesiveBag: 25, groutBag: 5, adhesiveWastePercent: 0, groutWastePercent: 0, perPack: 0, skirtingTileLength: 0, skirtingWastePercent: 10, doorWidth: 900 };

export function tileShopping(need: number, netArea: number, room: { length: number; width: number } | { perimeter: number }, o: TileShopOptions): ShopItem[] {
  for (const [v, n] of [[o.tileLength, 'Fliesenlänge'], [o.tileWidth, 'Fliesenbreite'], [o.jointDepth, 'Fugentiefe'], [o.groutDensity, 'Dichte Fugenmörtel'], [o.adhesivePerM2, 'Kleberverbrauch'], [o.adhesiveBag, 'Sackgröße Kleber'], [o.groutBag, 'Gebinde Fugenmörtel']] as const) if (!(v > 0)) throw new CalcError(`${n} muss größer als 0 sein.`);
  if (!(o.jointWidth >= 0)) throw new CalcError('Fugenbreite muss ≥ 0 sein.');
  for (const [v, n] of [[o.adhesiveWastePercent, 'Zuschlag Kleber'], [o.groutWastePercent, 'Zuschlag Fugenmörtel'], [o.skirtingWastePercent, 'Zuschlag Sockelfliesen']] as const) if (!(v >= 0)) throw new CalcError(`${n} muss ≥ 0 sein.`);
  if (!Number.isInteger(o.perPack) || o.perPack < 0) throw new CalcError('Stück je Paket muss eine ganze Zahl ≥ 0 sein (0 = einzeln).');
  const a = netArea / 1e6;
  const items: ShopItem[] = [{ key: 'fliese', group: 'Fliesen', name: `Fliese ${fm(o.tileLength, 0)} × ${fm(o.tileWidth, 0)} mm`, qty: need, unit: 'Stück', detail: `${fm((need * o.tileLength * o.tileWidth) / 1e6, 2)} m² inkl. Verschnittzuschlag` }];
  if (o.perPack > 0) items.push({ key: 'paket', group: 'Fliesen', name: `Fliese ${fm(o.tileLength, 0)} × ${fm(o.tileWidth, 0)} mm – Pakete zu ${o.perPack} Stück`, qty: up(need / o.perPack), unit: 'Pakete', detail: `${need} Stück – statt der Einzelstücke oben, nicht zusätzlich; gleiche Charge / gleiches Brandzeichen kaufen` });
  const zs = (p: number) => (p > 0 ? ` · (1 + ${fm(p)} %)` : '');
  const glue = tileAdhesive({ area: a, perM2: o.adhesivePerM2, wastePercent: o.adhesiveWastePercent, bag: o.adhesiveBag });
  items.push({ key: 'kleber', group: 'Verlegematerial', name: `Fliesenkleber, ${fm(o.adhesiveBag, 0)}-kg-Sack`, qty: glue.bags, unit: 'Säcke', detail: `${fm(glue.kg, 1)} kg = ${fm(a, 2)} m² · ${fm(o.adhesivePerM2, 2)} kg/m²${zs(o.adhesiveWastePercent)} (Eingabe laut Datenblatt)` });
  if (o.jointWidth > 0) {
    const grout = tileGrout({ area: a, length: o.tileLength, width: o.tileWidth, joint: o.jointWidth, depth: o.jointDepth, density: o.groutDensity, wastePercent: o.groutWastePercent, bag: o.groutBag });
    items.push({ key: 'fuge', group: 'Verlegematerial', name: `Fugenmörtel, ${fm(o.groutBag, 0)}-kg-Gebinde`, qty: grout.units, unit: 'Gebinde', detail: `${fm(grout.kg, 2)} kg = ${fm(a, 2)} m² · ${fm(grout.perM2, 3)} kg/m²${zs(o.groutWastePercent)} (Fuge ${fm(o.jointWidth)} × ${fm(o.jointDepth)} mm, Dichte ${fm(o.groutDensity, 2)} kg/dm³)` });
    items.push({ key: 'kreuz', group: 'Verlegematerial', name: `Fliesenkreuze ${fm(o.jointWidth)} mm`, qty: need * 2, unit: 'Stück', detail: 'etwa zwei je Fliese; bei Nivelliersystem entsprechend dessen Angabe' });
  }
  const run = ('perimeter' in room ? room.perimeter : 2 * (room.length + room.width)) - o.doorWidth;
  if (run <= 0) throw new CalcError('Die Türbreiten sind größer als der Raumumfang.');
  items.push({ key: 'silikon', group: 'Verlegematerial', name: 'Silikon für Anschluss- und Bewegungsfugen', qty: up1(run / 1000), unit: 'm', detail: 'umlaufende Randfuge; Kartuschen laut Ergiebigkeit auf dem Gebinde' });
  if (o.skirtingTileLength > 0) items.push({ key: 'sockel', group: 'Fliesen', name: `Sockelfliese ${fm(o.skirtingTileLength, 0)} mm`, qty: skirtingTiles(run, o.skirtingTileLength, o.skirtingWastePercent), unit: 'Stück', detail: `${fm(run / 1000, 2)} m Umfang ohne Türen + ${fm(o.skirtingWastePercent)} %` });
  return items;
}

/* ---------- Terrasse ---------- */
export function deckShopping(d: DeckInput, r: DeckResult): ShopItem[] {
  const items: ShopItem[] = [
    { key: 'diele', group: 'Belag', name: `Terrassendiele ${fm(d.boardWidth, 0)} mm breit, ${fm(d.boardLength, 0)} mm lang`, qty: r.boardsNeed, unit: 'Stück', detail: `${r.rows} Reihen; Passstücke aus Reststücken geschnitten, Zuschlag ${fm(d.wastePercent)} % auf ganze Dielen (${fm(r.runningMeters, 1)} lfm netto, rechnerisch mind. ${r.boardsMin} Dielen, ohne Restverwertung ${r.boardsNoReuse})` },
    { key: 'uk', group: 'Unterkonstruktion', name: `Unterkonstruktionsbalken, ${fm(d.width, 0)} mm lang`, qty: r.joists + r.jointJoists, unit: 'Stück', detail: `${fm(r.joistMeters, 1)} lfm, Achsabstand ${fm(r.joistSpacingActual, 0)} mm${r.jointJoists ? `, davon ${r.jointJoists} zusätzlich an Dielenstößen` : ''}` },
    { key: 'lager', group: 'Unterkonstruktion', name: 'Auflager (Stelzlager, Platten oder Fundamentsteine)', qty: r.supports, unit: 'Stück', detail: `${r.supportsPerJoist} je Balken` },
    { key: 'schraube', group: 'Befestigung', name: 'Terrassenschrauben (Edelstahl, laut Dielenhersteller)', qty: r.screws, unit: 'Stück', detail: `${d.screwsPerCrossing} je Kreuzung Diele/Balken, ohne Zuschlag` },
  ];
  return items.filter((i) => i.qty > 0);
}

/* ---------- Terrassenplatten auf Stelzlagern ---------- */
export function slabShopping(need: number, slab: { length: number; width: number }, supports: number, supportReservePercent: number, perimeter: number): ShopItem[] {
  if (!(supportReservePercent >= 0)) throw new CalcError('Reserve Stelzlager muss ≥ 0 sein.');
  return [
    { key: 'platte', group: 'Belag', name: `Terrassenplatte ${fm(slab.length, 0)} × ${fm(slab.width, 0)} mm`, qty: need, unit: 'Stück', detail: `${fm((need * slab.length * slab.width) / 1e6, 2)} m² inkl. Verschnittzuschlag` },
    { key: 'lager', group: 'Unterbau', name: 'Stelzlager (höhenverstellbar, mit Fugenkreuz)', qty: up(supports * (1 + supportReservePercent / 100)), unit: 'Stück', detail: `${supports} Auflagepunkte + ${fm(supportReservePercent)} % Reserve; Höhenbereich nach Aufbauhöhe und Gefälle wählen` },
    { key: 'rand', group: 'Unterbau', name: 'Randabschluss / Abschlussprofil', qty: up1(perimeter / 1000), unit: 'm', detail: 'gesamter Umfang einschließlich Aussparungen – Abschnitte an Hauswand abziehen' },
  ];
}
