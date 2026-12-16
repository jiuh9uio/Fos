/**
 * Schraubenkatalog für Etiketten: Hauptarten (wie im Handel benannt) → Unterarten mit Kopf, Antrieb und üblichen Größen.
 *
 * Herkunft und Grenzen:
 * - Normnummern nur dort, wo die Zuordnung gesichert ist (Fachwissen, nicht gegen die aktuelle Normausgabe geprüft).
 *   Ältere DIN-Nummern stehen unter `alt` (für die Suche), nicht auf dem Etikett.
 * - Größenreihen sind Richtwerte: übliche Handelsgrößen. Nicht jede Kombination ist lieferbar, Hersteller weichen ab.
 * - Schlüsselweiten werden nur bei ISO 4762 / ISO 4017 / ISO 4032 aus der Maßtabelle (data/screwData.ts) gesetzt;
 *   sonst wählt man Bit oder Schlüsselweite selbst aus – es wird nichts geschätzt.
 * - Keine Angaben zu Tragfähigkeit, Anzugsmoment oder Bemessung.
 */

/** Antrieb: wie die Schraube gedreht wird */
export type DriveId = 'TX' | 'PZ' | 'PH' | 'SL' | 'SW' | 'ISK' | 'TR' | 'ZW' | 'EW' | 'VK' | 'HAND' | 'OHNE' | 'NIX';
export const DRIVES: Record<DriveId, { name: string; sizes: number[]; text: (n?: number) => string }> = {
  TX: { name: 'Torx (TX)', sizes: [8, 10, 15, 20, 25, 27, 30, 40, 45, 50], text: (n) => (n ? `TX${n}` : 'TX') },
  PZ: { name: 'Pozidriv (PZ)', sizes: [0, 1, 2, 3, 4], text: (n) => (n !== undefined ? `PZ${n}` : 'PZ') },
  PH: { name: 'Kreuzschlitz (PH)', sizes: [0, 1, 2, 3, 4], text: (n) => (n !== undefined ? `PH${n}` : 'PH') },
  SL: { name: 'Schlitz', sizes: [], text: () => 'Schlitz' },
  SW: { name: 'Außensechskant (SW)', sizes: [5.5, 7, 8, 10, 13, 15, 16, 17, 18, 19, 21, 22, 24, 27, 30], text: (n) => (n ? `SW ${String(n).replace('.', ',')}` : 'Sechskant') },
  ISK: { name: 'Innensechskant', sizes: [1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 14], text: (n) => (n ? `Innen-SW ${String(n).replace('.', ',')}` : 'Innensechskant') },
  TR: { name: 'Torx mit Stift (TR)', sizes: [10, 15, 20, 25, 27, 30, 40], text: (n) => (n ? `TR${n}` : 'TR') },
  ZW: { name: 'Zweiloch', sizes: [], text: () => 'Zweiloch' },
  EW: { name: 'Einweg (nur Eindrehen)', sizes: [], text: () => 'Einweg' },
  VK: { name: 'Vierkantansatz (Mutter drehen)', sizes: [], text: () => '' },
  HAND: { name: 'von Hand (Rändel/Flügel)', sizes: [], text: () => '' },
  OHNE: { name: 'ohne Antrieb (mit Muttern)', sizes: [], text: () => '' },
  /** kein Antrieb und nichts zum Drehen (Holzdübel, Winkel, Verbinder) */
  NIX: { name: 'kein Antrieb', sizes: [], text: () => '' },
};

/** Wie die Größe geschrieben wird */
export type SizeUnit = 'metrisch' | 'holz' | 'blech' | 'stange' | 'mutter' | 'scheibe' | 'schulter' | 'liste' | 'duebel';
export interface SizeSpec { d?: number[]; l?: number[]; /** nur diese Paare Ø × Länge */ pairs?: [number, number][]; /** benannte Gewinde (z. B. „M14 × 1,5“, „G 1/4“) statt Durchmesser */ t?: string[] }
export interface CatalogType {
  id: string; name: string; unit: SizeUnit; sizes: SizeSpec;
  /** Kopfspalte (fest) bzw. zur Auswahl */ head: string; heads?: string[];
  drives: DriveId[]; norm?: string; alt?: string; note?: string;
  /** Vorbohren: Werkstattregel Holz, Maßtabelle (metrisch), Dübel, selbstbohrend oder nur laut Hersteller */
  drill?: DrillRule;
}
export type DrillRule = 'holz' | 'metrisch' | 'duebel' | 'kunststoff' | 'bolzen' | 'anker' | 'selbst' | 'hersteller' | 'packung' | 'holzduebel' | 'flachduebel' | 'verbinder';
export interface Family { id: string; name: string; area: string; types: string[]; also?: string }

// ── Größenreihen (Richtwerte: übliche Handelsgrößen) ──
const M_SMALL = [2, 2.5, 3, 4, 5, 6];
const M_STD = [3, 4, 5, 6, 8, 10, 12, 16];
const M_BIG = [6, 8, 10, 12, 16, 20, 24];
const L_M = [6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100];
const L_M_SHORT = [3, 4, 5, 6, 8, 10, 12, 16, 20, 25];
const L_M_LONG = [30, 40, 50, 60, 70, 80, 100, 120, 140, 160, 180, 200];
const WOOD_D = [3, 3.5, 4, 4.5, 5, 6, 8];
const WOOD_L = [16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120];
const ST_D = [2.9, 3.5, 3.9, 4.2, 4.8, 5.5, 6.3];
const ST_L = [9.5, 13, 16, 19, 22, 25, 32, 38, 45, 50];
const FEIN = ['M10 × 1', 'M12 × 1,5', 'M14 × 1,5', 'M16 × 1,5', 'M18 × 1,5', 'M20 × 1,5', 'M22 × 1,5', 'M24 × 1,5'];
const ZOLL = ['G 1/8', 'G 1/4', 'G 3/8', 'G 1/2', 'G 3/4', 'G 1'];

const T = (id: string, name: string, unit: SizeUnit, sizes: SizeSpec, head: string, drives: DriveId[], more: Partial<CatalogType> = {}): CatalogType => ({ id, name, unit, sizes, head, drives, ...more });
const metric = (id: string, name: string, head: string, drives: DriveId[], more: Partial<CatalogType> = {}, sizes: SizeSpec = { d: M_STD, l: L_M }) => T(id, name, 'metrisch', sizes, head, drives, { drill: 'metrisch', ...more });
const wood = (id: string, name: string, head: string, drives: DriveId[], more: Partial<CatalogType> = {}, sizes: SizeSpec = { d: WOOD_D, l: WOOD_L }) => T(id, name, 'holz', sizes, head, drives, { drill: 'holz', ...more });
const named = (id: string, name: string, t: string[], head: string, drives: DriveId[], more: Partial<CatalogType> = {}, l?: number[]) => T(id, name, 'liste', { t, l }, head, drives, more);

export const CATALOG_TYPES: CatalogType[] = [
  // ── Holz ──
  wood('holz-senk', 'Holzschraube Senkkopf', 'Senkkopf', ['SL', 'PZ'], { norm: 'DIN 97' }),
  wood('holz-halbrund', 'Holzschraube Halbrundkopf', 'Halbrundkopf', ['SL', 'PZ'], { norm: 'DIN 96' }),
  wood('holz-linsensenk', 'Holzschraube Linsensenkkopf', 'Linsensenkkopf', ['SL', 'PZ'], { norm: 'DIN 95' }),
  wood('spanplatte', 'Spanplattenschraube', '', ['TX', 'PZ', 'PH', 'SW'], { heads: ['Senkkopf', 'Linsenkopf', 'Linsensenkkopf', 'Halbrundkopf', 'Tellerkopf', 'Zylinderkopf', 'Sechskant'], note: 'Keine DIN-Norm; Maße und Bit laut Hersteller. Sechskant (SW) nur bei Sechskantkopf.' }, { d: WOOD_D, l: [...WOOD_L, 140, 160, 180, 200] }),
  wood('holzbau-senk', 'Holzbauschraube Senkkopf', 'Senkkopf', ['TX'], { drill: 'hersteller', heads: ['Senkkopf', 'Tellerkopf', 'Zylinderkopf'], note: 'Bemessung nur nach der Zulassung (ETA) des Herstellers.' }, { d: [5, 6, 8, 10, 12], l: [60, 80, 100, 120, 140, 160, 180, 200, 240, 280, 300] }),
  wood('konstr-vg', 'Konstruktionsschraube Vollgewinde', 'Zylinderkopf', ['TX'], { drill: 'hersteller', heads: ['Zylinderkopf', 'Senkkopf'], note: 'Bemessung nur nach der Zulassung (ETA) des Herstellers.' }, { d: [6, 8, 10, 12], l: [80, 100, 120, 140, 160, 180, 200, 240, 280, 300, 340, 400, 500, 600] }),
  wood('konstr-tg', 'Konstruktionsschraube Teilgewinde', 'Tellerkopf', ['TX', 'SW'], { drill: 'hersteller', heads: ['Tellerkopf', 'Senkkopf', 'Sechskant'], note: 'Bemessung nur nach der Zulassung (ETA) des Herstellers.' }, { d: [6, 8, 10, 12], l: [80, 100, 120, 140, 160, 180, 200, 240, 280, 300, 340, 400] }),
  wood('schluessel', 'Sechskant-Holzschraube (Schlüsselschraube)', 'Sechskant', ['SW'], { norm: 'DIN 571' }, { d: [6, 8, 10, 12, 16], l: [30, 40, 50, 60, 70, 80, 100, 120, 140, 160, 180, 200] }),
  wood('terrasse', 'Terrassenschraube', '', ['TX'], { heads: ['Zylinderkopf', 'Linsenkopf', 'Senkkopf'], note: 'Meist Edelstahl (A2/A4) oder gehärtet beschichtet – Werkstoff ins dritte Feld.' }, { d: [4.5, 5, 5.5, 6], l: [40, 45, 50, 55, 60, 70, 80] }),
  wood('diele', 'Dielenschraube', 'Senkkopf', ['TX', 'PZ'], { heads: ['Senkkopf', 'Zylinderkopf'] }, { d: [3.5, 4, 4.5, 5], l: [40, 45, 50, 55, 60, 70] }),
  wood('distanz-holz', 'Distanzschraube (Unterkonstruktion)', 'Zylinderkopf', ['TX'], { drill: 'hersteller', note: 'Zum Ausrichten von Latten oder Rahmen mit Abstand zum Untergrund.' }, { d: [6, 7.5], l: [80, 100, 120, 140, 160, 180, 200, 240, 280, 300] }),
  T('stock', 'Stockschraube', 'liste', { t: ['M6', 'M8', 'M10', 'M12'], l: [40, 50, 60, 80, 100, 120, 140, 160, 200] }, 'Stockschraube', ['OHNE'], { note: 'Holzgewinde und metrisches Gewinde; eindrehen mit gekonterten Muttern.' }),
  T('stock-sanitaer', 'Sanitär-Stockschraube (WC, Waschtisch)', 'liste', { t: ['M8', 'M10', 'M12'], l: [80, 100, 120, 140, 160, 180, 200] }, 'Stockschraube', ['OHNE']),
  wood('haken-holz', 'Hakenschraube (Holzgewinde)', 'Haken', ['HAND'], {}, { d: [3, 3.5, 4, 5, 6, 8], l: [20, 30, 40, 50, 60, 80, 100] }),
  wood('ring-holz', 'Ringschraube mit Holzgewinde', 'Ring', ['HAND'], { note: 'Keine Lastangabe – nur nach Herstellerangabe belasten.' }, { d: [3, 3.5, 4, 5, 6, 8], l: [20, 30, 40, 50, 60, 80] }),
  // ── Metall & Maschinenbau ──
  metric('zylinder', 'Zylinderkopfschraube', 'Zylinderkopf', ['ISK'], { norm: 'ISO 4762', alt: 'DIN 912' }, { d: M_STD, l: L_M }),
  metric('zylinder-niedrig', 'Zylinderkopfschraube niedriger Kopf', 'Zylinderkopf niedrig', ['ISK'], { norm: 'DIN 7984' }),
  metric('sechskant', 'Sechskantschraube', 'Sechskant', ['SW'], { norm: 'ISO 4017', alt: 'DIN 933 · Gewinde bis Kopf' }),
  metric('sechskant-schaft', 'Sechskantschraube mit Schaft', 'Sechskant', ['SW'], { norm: 'ISO 4014', alt: 'DIN 931' }, { d: M_BIG, l: L_M_LONG }),
  metric('senkkopf', 'Senkkopfschraube', 'Senkkopf', ['ISK'], { norm: 'ISO 10642', alt: 'DIN 7991' }),
  metric('linsen-isk', 'Linsenkopfschraube Innensechskant', 'Linsenkopf', ['ISK', 'TX'], { norm: 'ISO 7380' }),
  metric('zylinder-schlitz', 'Zylinderkopfschraube Schlitz', 'Zylinderkopf', ['SL'], { norm: 'ISO 1207', alt: 'DIN 84' }, { d: M_SMALL, l: L_M_SHORT.concat([30, 40]) }),
  metric('flach-kreuz', 'Flachkopfschraube Kreuzschlitz', 'Flachkopf', ['PH', 'PZ'], { norm: 'ISO 7045', alt: 'DIN 7985' }, { d: M_SMALL, l: L_M_SHORT.concat([30, 40]) }),
  metric('senk-kreuz', 'Senkkopfschraube Kreuzschlitz', 'Senkkopf', ['PH', 'PZ'], { norm: 'ISO 7046', alt: 'DIN 965' }, { d: M_SMALL, l: L_M_SHORT.concat([30, 40]) }),
  metric('linsensenk-kreuz', 'Linsensenkkopfschraube Kreuzschlitz', 'Linsensenkkopf', ['PH', 'PZ'], { norm: 'ISO 7047', alt: 'DIN 966' }, { d: M_SMALL, l: L_M_SHORT.concat([30, 40]) }),
  metric('flansch', 'Sechskantschraube mit Flansch', 'Flansch', ['SW'], { norm: 'EN 1665', alt: 'DIN 6921' }, { d: [5, 6, 8, 10, 12, 16], l: L_M }),
  metric('bund', 'Bundschraube (Sechskant mit Bund)', 'Bund', ['SW', 'TX'], {}, { d: [4, 5, 6, 8, 10, 12], l: L_M }),
  T('gewindestange', 'Gewindestange', 'stange', { d: [3, 4, 5, 6, 8, 10, 12, 16, 20, 24], l: [1000, 2000, 3000] }, 'Gewindestange', ['OHNE'], { norm: 'DIN 975' }),
  metric('stift-kegel', 'Gewindestift mit Kegelstumpf', 'Gewindestift', ['ISK'], { norm: 'ISO 4026', alt: 'DIN 913 · Madenschraube' }, { d: M_SMALL.concat([8, 10]), l: L_M_SHORT }),
  metric('stift-spitze', 'Gewindestift mit Spitze', 'Gewindestift', ['ISK'], { norm: 'ISO 4027', alt: 'DIN 914 · Madenschraube' }, { d: M_SMALL.concat([8, 10]), l: L_M_SHORT }),
  metric('stift-zapfen', 'Gewindestift mit Zapfen', 'Gewindestift', ['ISK'], { norm: 'ISO 4028', alt: 'DIN 915 · Madenschraube' }, { d: M_SMALL.concat([8, 10]), l: L_M_SHORT }),
  metric('stift-ring', 'Gewindestift mit Ringschneide', 'Gewindestift', ['ISK'], { norm: 'ISO 4029', alt: 'DIN 916 · Madenschraube' }, { d: M_SMALL.concat([8, 10]), l: L_M_SHORT }),
  metric('stift-schlitz', 'Gewindestift mit Schlitz', 'Gewindestift', ['SL'], {}, { d: M_SMALL.concat([8]), l: L_M_SHORT }),
  metric('justier-fein', 'Justierschraube (Feingewinde)', 'Justierschraube', ['ISK', 'SL', 'HAND'], { note: 'Feingewinde-Steigung im zweiten Feld ergänzen, z. B. M6 × 0,5.' }, { d: [3, 4, 5, 6, 8, 10], l: L_M_SHORT.concat([30, 40]) }),
  metric('stell', 'Stellschraube', 'Stellschraube', ['ISK', 'SL', 'SW', 'HAND'], { note: 'Ohne Kopf meist ein Gewindestift (ISO 4026 – 4029).' }),
  metric('pass', 'Sechskant-Passschraube', 'Sechskant', ['SW'], { norm: 'DIN 609' }, { d: [8, 10, 12, 16, 20], l: L_M_LONG }),
  T('schulter', 'Passschulterschraube', 'schulter', { d: [6, 8, 10, 12, 16], l: [10, 12, 16, 20, 25, 30, 40, 50, 60, 80] }, 'Zylinderkopf', ['ISK'], { norm: 'ISO 7379', note: 'Größe = Ø und Länge der Schulter; Gewinde laut Norm kleiner.' }),
  metric('dehn', 'Dehnschraube', 'Sechskant', ['SW', 'ISK'], { norm: 'DIN 2510' }, { d: [8, 10, 12, 16, 20, 24], l: L_M_LONG }),
  metric('stehbolzen-1d', 'Stiftschraube Einschraubende 1 d', 'Stiftschraube', ['OHNE'], { norm: 'DIN 938' }, { d: M_STD, l: L_M_LONG.slice(0, 8) }),
  metric('stehbolzen-125d', 'Stiftschraube Einschraubende 1,25 d', 'Stiftschraube', ['OHNE'], { norm: 'DIN 939' }, { d: M_STD, l: L_M_LONG.slice(0, 8) }),
  metric('stehbolzen-2d', 'Stiftschraube Einschraubende 2 d', 'Stiftschraube', ['OHNE'], { norm: 'DIN 835' }, { d: M_STD, l: L_M_LONG.slice(0, 8) }),
  metric('stehbolzen-25d', 'Stiftschraube Einschraubende 2,5 d', 'Stiftschraube', ['OHNE'], { norm: 'DIN 940' }, { d: M_STD, l: L_M_LONG.slice(0, 8) }),
  metric('ring', 'Ringschraube', 'Ring', ['HAND'], { drill: 'metrisch', norm: 'DIN 580', note: 'Keine Lastangabe hier – nur nach Kennzeichnung und Herstellerangabe belasten.' }, { d: [6, 8, 10, 12, 16, 20, 24, 30] }),
  metric('augen', 'Augenschraube', 'Auge', ['OHNE'], { norm: 'DIN 444' }, { d: [5, 6, 8, 10, 12, 16, 20], l: [20, 25, 30, 40, 50, 60, 80, 100, 120] }),
  metric('haken-metr', 'Hakenschraube (metrisch)', 'Haken', ['OHNE'], {}, { d: [4, 5, 6, 8, 10, 12], l: [30, 40, 50, 60, 80, 100] }),
  metric('hammer', 'Hammerschraube', 'Hammerkopf', ['OHNE'], { norm: 'DIN 186 / DIN 188', note: 'Für Aluprofile: Hammerkopfschraube passend zur Nutbreite.' }, { d: [6, 8, 10, 12, 16, 20], l: [20, 25, 30, 40, 50, 60, 80, 100] }),
  metric('tnut', 'T-Nutenschraube', 'T-Kopf', ['OHNE'], { norm: 'DIN 787' }, { d: [8, 10, 12, 16, 20], l: [30, 40, 50, 60, 80, 100, 125, 160] }),
  metric('raendel-hoch', 'Rändelschraube hohe Form', 'Rändelkopf', ['HAND'], { norm: 'DIN 464' }, { d: [3, 4, 5, 6, 8], l: [6, 8, 10, 12, 16, 20, 25, 30] }),
  metric('raendel-flach', 'Rändelschraube flache Form', 'Rändelkopf', ['HAND'], { norm: 'DIN 653' }, { d: [3, 4, 5, 6, 8], l: [6, 8, 10, 12, 16, 20, 25, 30] }),
  metric('fluegel', 'Flügelschraube', 'Flügel', ['HAND'], { norm: 'DIN 316' }, { d: [4, 5, 6, 8, 10, 12], l: [10, 12, 16, 20, 25, 30, 40, 50, 60] }),
  metric('anschlag', 'Anschlagschraube', 'Anschlag', ['ISK', 'SW'], {}),
  metric('spann', 'Spannschraube', 'Spannschraube', ['SW', 'ISK', 'HAND']),
  metric('druck', 'Druckschraube', 'Druckschraube', ['SW', 'ISK', 'HAND']),
  metric('zug', 'Zugschraube', 'Zugschraube', ['SW', 'ISK'], {}, { d: M_BIG, l: L_M_LONG }),
  metric('sicherung', 'Schraube mit Sicherung (Klemmteil/beschichtet)', 'Sechskant', ['SW', 'ISK', 'TX'], { heads: ['Sechskant', 'Zylinderkopf', 'Flansch'] }),
  metric('sperrzahn', 'Sperrzahnschraube', 'Flansch', ['SW', 'ISK'], {}, { d: [5, 6, 8, 10, 12], l: L_M }),
  metric('gewindefurchend', 'Gewindefurchende Schraube', '', ['TX', 'PZ', 'SW'], { drill: 'hersteller', norm: 'DIN 7500', heads: ['Linsenkopf', 'Zylinderkopf', 'Senkkopf', 'Sechskant'] }, { d: [2.5, 3, 4, 5, 6, 8], l: [4, 5, 6, 8, 10, 12, 16, 20, 25, 30] }),
  metric('gewindeschneidend', 'Gewindeschneidende Schraube', '', ['SW', 'SL'], { drill: 'hersteller', norm: 'DIN 7513', heads: ['Sechskant', 'Zylinderkopf', 'Senkkopf'] }, { d: [3, 4, 5, 6, 8], l: [6, 8, 10, 12, 16, 20, 25, 30] }),
  // ── Blech, Dach & Fassade ──
  T('blech-linsen', 'Blechschraube Linsenkopf', 'blech', { d: ST_D, l: ST_L }, 'Linsenkopf', ['PH', 'PZ', 'TX'], { norm: 'ISO 7049', alt: 'DIN 7981' }),
  T('blech-senk', 'Blechschraube Senkkopf', 'blech', { d: ST_D, l: ST_L }, 'Senkkopf', ['PH', 'PZ', 'TX'], { norm: 'ISO 7050', alt: 'DIN 7982' }),
  T('blech-linsensenk', 'Blechschraube Linsensenkkopf', 'blech', { d: ST_D, l: ST_L }, 'Linsensenkkopf', ['PH', 'PZ'], { norm: 'ISO 7051', alt: 'DIN 7983' }),
  T('blech-sechskant', 'Blechschraube Sechskant', 'blech', { d: ST_D, l: ST_L }, 'Sechskant', ['SW'], { norm: 'ISO 1479', alt: 'DIN 7976' }),
  T('bohr-sechskant', 'Bohrschraube Sechskant mit Bund', 'blech', { d: [3.5, 3.9, 4.2, 4.8, 5.5, 6.3], l: [13, 16, 19, 22, 25, 32, 38, 45, 50, 60] }, 'Sechskant mit Bund', ['SW'], { norm: 'ISO 15480', alt: 'DIN 7504 K' }),
  T('bohr-linsen', 'Bohrschraube Linsenkopf', 'blech', { d: [3.5, 3.9, 4.2, 4.8, 5.5], l: [13, 16, 19, 22, 25, 32, 38] }, 'Linsenkopf', ['PH', 'TX'], { norm: 'ISO 15481', alt: 'DIN 7504 M' }),
  T('bohr-senk', 'Bohrschraube Senkkopf', 'blech', { d: [3.5, 3.9, 4.2, 4.8, 5.5], l: [13, 16, 19, 22, 25, 32, 38, 45, 50] }, 'Senkkopf', ['PH', 'TX'], { norm: 'ISO 15482', alt: 'DIN 7504 P' }),
  T('bohr-linsensenk', 'Bohrschraube Linsensenkkopf', 'blech', { d: [3.5, 3.9, 4.2, 4.8], l: [13, 16, 19, 22, 25, 32, 38] }, 'Linsensenkkopf', ['PH'], { norm: 'ISO 15483', alt: 'DIN 7504 O' }),
  T('schnellbau-fein', 'Schnellbauschraube Feingewinde (Metallprofil)', 'holz', { d: [3.5, 3.9, 4.2], l: [25, 35, 45, 55, 65] }, 'Trompetenkopf', ['PH'], { norm: 'DIN 18182-2' }),
  T('schnellbau-grob', 'Schnellbauschraube Grobgewinde (Holzlatte)', 'holz', { d: [3.5, 3.9, 4.2], l: [25, 35, 45, 55, 65] }, 'Trompetenkopf', ['PH'], { norm: 'DIN 18182-2' }),
  T('schnellbau-bohr', 'Schnellbauschraube mit Bohrspitze (Profil bis 2,25 mm)', 'holz', { d: [3.5, 3.9], l: [25, 35, 45, 55] }, 'Trompetenkopf', ['PH']),
  T('fassade', 'Fassadenschraube', 'holz', { d: [4.8, 5.5, 6], l: [25, 32, 35, 38, 45, 50] }, 'Linsenkopf', ['TX'], { note: 'Oft farbig lackierter Kopf – Farbe ins dritte Feld.' }),
  T('dach-bohr', 'Dachschraube Bohrspitze mit Dichtscheibe', 'blech', { d: [4.8, 5.5, 6.3], l: [19, 22, 25, 32, 38, 45, 50, 60, 80, 100, 120, 150] }, 'Sechskant mit Dichtscheibe', ['SW'], { note: 'Dichtscheibe (EPDM) im dritten Feld vermerken, z. B. „mit Ø 16 Dichtscheibe“.' }),
  T('dach-holz', 'Dachschraube für Holz mit Dichtscheibe', 'holz', { d: [4.5, 6.5], l: [25, 35, 45, 60, 80, 100, 120, 150, 180] }, 'Sechskant mit Dichtscheibe', ['SW']),
  T('spengler', 'Spenglerschraube', 'holz', { d: [4.5], l: [20, 25, 30, 35, 40, 50] }, 'Linsenkopf mit Dichtscheibe', ['TX', 'SW'], { heads: ['Linsenkopf mit Dichtscheibe', 'Sechskant mit Dichtscheibe'], note: 'Meist Edelstahl, Kopf oft farbig.' }),
  // ── Beton & Mauerwerk ──
  T('beton', 'Betonschraube', 'holz', { d: [6, 7.5, 8, 10, 12, 14], l: [40, 50, 60, 70, 80, 100, 120, 140, 160, 200, 240, 300] }, '', ['SW', 'TX'], { heads: ['Sechskant mit Bund', 'Senkkopf', 'Linsenkopf', 'Flachkopf'], note: 'Ø bezeichnet je nach Hersteller den Schrauben- oder Bohrdurchmesser – Bohr-Ø laut Hersteller ins dritte Feld. Tragfähigkeit nur nach Zulassung.' }),
  T('rahmen', 'Rahmenschraube', 'holz', { d: [7.5], l: [52, 62, 72, 82, 92, 102, 112, 132, 152, 182, 212] }, '', ['TX'], { heads: ['Zylinderkopf', 'Senkkopf'], note: 'Für Tür- und Fensterrahmen ohne Dübel; Bohr-Ø laut Hersteller.' }),
  T('fensterbau', 'Fensterbauschraube', 'holz', { d: [7.5], l: [52, 62, 72, 82, 92, 102, 112, 132, 152, 182, 212] }, '', ['TX'], { heads: ['Zylinderkopf', 'Senkkopf'] }),
  wood('duebel', 'Dübelschraube (für Kunststoffdübel)', '', ['TX', 'PZ', 'SW'], { drill: 'duebel', heads: ['Senkkopf', 'Linsenkopf', 'Sechskant'] }, { d: [4, 4.5, 5, 6, 8, 10], l: [30, 35, 40, 50, 60, 70, 80, 100, 120] }),
  metric('anker', 'Ankerstange (Injektion)', 'Ankerstange', ['OHNE'], { drill: 'anker', note: 'Nur nach Zulassung des Injektionssystems verwenden.' }, { d: [8, 10, 12, 16, 20, 24], l: [110, 130, 160, 190, 200, 260, 300] }),
  metric('stein', 'Steinschraube (Fundamentschraube)', 'Steinschraube', ['OHNE'], { drill: 'anker', norm: 'DIN 529' }, { d: [10, 12, 16, 20, 24], l: [100, 125, 160, 200, 250, 300, 400, 500] }),
  T('geruest', 'Gerüstschraube (Ringöse)', 'holz', { d: [12, 14], l: [90, 120, 160, 190, 230, 300, 350] }, 'Ringöse', ['HAND'], { note: 'Verankerung nur nach Aufbau- und Verwendungsanleitung des Gerüsts.' }),
  // ── Möbel & Innenausbau ──
  T('confirmat', 'Confirmat-Schraube (Möbelverbinder)', 'holz', { d: [5, 6.3, 7], l: [40, 50, 60, 70] }, 'Senkkopf', ['ISK', 'PZ'], { note: 'Bohrung mit Stufenbohrer laut Hersteller.' }),
  T('euro', 'Euroschraube (Beschläge, System 32)', 'holz', { d: [6.3], l: [10.5, 13.5, 16] }, 'Senkkopf', ['PZ'], { note: 'Für Bohrungen Ø 5 mm (Lochreihe).' }),
  metric('moebel-verbinder', 'Möbelverbinder (Hülse und Schraube)', 'Flachkopf', ['ISK'], {}, { d: [4, 6], l: [15, 20, 25, 30, 35, 40, 45, 50] }),
  wood('moebel', 'Möbelschraube Flachkopf', 'Flachkopf', ['PZ', 'TX', 'ISK'], {}, { d: [3.5, 4, 4.5, 5], l: [12, 16, 20, 25, 30, 35, 40, 50] }),
  wood('rueckwand', 'Rückwandschraube', 'Flachkopf', ['PZ', 'TX'], {}, { d: [3, 3.5], l: [12, 15, 16, 20, 25] }),
  wood('beschlag', 'Beschlagschraube', 'Senkkopf', ['PZ', 'TX'], { heads: ['Senkkopf', 'Linsenkopf'] }, { d: [3.5, 4, 4.5, 5], l: [12, 13, 15, 16, 17, 20, 25, 30] }),
  wood('sockel', 'Sockelleistenschraube', 'Senkkopf', ['TX', 'PZ'], { drill: 'duebel', note: 'Oft mit Dübel im Set.' }, { d: [3.5, 4, 4.5], l: [30, 35, 40, 45, 50, 60] }),
  wood('kunststoff-direkt', 'Schraube für Kunststoff (Direktverschraubung)', '', ['TX', 'PZ'], { drill: 'hersteller', heads: ['Linsenkopf', 'Senkkopf', 'Zylinderkopf'], note: 'Kernloch laut Hersteller (abhängig vom Kunststoff).' }, { d: [2.2, 2.5, 3, 3.5, 4, 5], l: [6, 8, 10, 12, 14, 16, 20, 25, 30] }),
  // ── Fahrzeug & Motor ──
  named('rad-kegel', 'Radschraube Kegelbund 60°', ['M12 × 1,5', 'M12 × 1,25', 'M14 × 1,5', 'M14 × 1,25'], 'Kegelbund 60°', ['SW'], { note: 'Bundform und Länge passend zu Felge und Fahrzeug (Gutachten/Hersteller).' }, [22, 24, 26, 28, 30, 35, 40, 45, 50]),
  named('rad-kugel', 'Radschraube Kugelbund', ['M12 × 1,5', 'M14 × 1,5'], 'Kugelbund', ['SW'], { note: 'Bundform und Länge passend zu Felge und Fahrzeug (Gutachten/Hersteller).' }, [22, 24, 26, 28, 30, 35, 40, 45, 50]),
  named('rad-flach', 'Radschraube Flachbund', ['M12 × 1,5', 'M14 × 1,5'], 'Flachbund', ['SW'], { note: 'Bundform und Länge passend zu Felge und Fahrzeug (Gutachten/Hersteller).' }, [22, 24, 26, 28, 30, 35, 40, 45, 50]),
  named('zylkopf-motor', 'Zylinderkopfschraube (Motor)', ['M8', 'M10', 'M12', 'M14'], 'Zylinderkopfschraube', ['ISK', 'TX', 'SW'], { note: 'Fahrzeugspezifisch – Gewinde, Länge und Teilenummer laut Hersteller (Teilenummer ins dritte Feld). Oft Dehnschrauben, die nach Herstellervorgabe ersetzt werden.' }, [80, 100, 120, 140, 160, 180, 200]),
  named('oelablass', 'Ölablassschraube', ['M12 × 1,5', 'M14 × 1,5', 'M16 × 1,5', 'M18 × 1,5', 'M20 × 1,5', 'M22 × 1,5'], 'Ölablassschraube', ['SW', 'ISK'], { note: 'Fahrzeugabhängig; Dichtring im dritten Feld, z. B. „Dichtring Cu 14 × 20“.' }),
  named('entlueft', 'Entlüftungsschraube', ['M6 × 1', 'M7 × 1', 'M8 × 1', 'M8 × 1,25', 'M10 × 1', 'G 1/8', 'G 1/4'], 'Entlüftungsschraube', ['SW', 'SL', 'VK'], { note: 'Bremse, Kühler oder Heizkörper – Gewinde laut Hersteller.' }),
  named('hohl', 'Hohlschraube', ['M8 × 1', 'M10 × 1', 'M12 × 1,5', 'M14 × 1,5', 'M16 × 1,5', 'M18 × 1,5', 'G 1/8', 'G 1/4', 'G 3/8', 'G 1/2'], 'Hohlschraube', ['SW'], { norm: 'DIN 7643' }),
  named('verschluss-bund', 'Verschlussschraube mit Bund, Innensechskant', [...FEIN, ...ZOLL], 'Bund', ['ISK'], { norm: 'DIN 908' }),
  named('verschluss-sechskant', 'Verschlussschraube mit Bund, Sechskant', [...FEIN, ...ZOLL], 'Sechskant mit Bund', ['SW'], { norm: 'DIN 910' }),
  named('verschluss-kegel', 'Verschlussschraube kegelig, Innensechskant', ['M10 × 1', 'M12 × 1,5', 'M14 × 1,5', 'M16 × 1,5', 'R 1/8', 'R 1/4', 'R 3/8', 'R 1/2'], 'kegelig', ['ISK'], { norm: 'DIN 906' }),
  // ── Elektro, Sanitär, Heizung, Geräte ──
  metric('erdung', 'Erdungsschraube (mit Zahnscheibe)', 'Sechskant', ['SW', 'PZ', 'TX'], { heads: ['Sechskant', 'Zylinderkopf', 'Linsenkopf'], note: 'Kennzeichnung PE/Erde ins dritte Feld.' }, { d: [4, 5, 6, 8, 10], l: [8, 10, 12, 16, 20, 25, 30] }),
  metric('klemm', 'Klemmschraube', 'Klemmschraube', ['SL', 'PZ', 'ISK'], {}, { d: [2.5, 3, 3.5, 4, 5, 6], l: [4, 5, 6, 8, 10, 12, 16, 20] }),
  metric('dose', 'Geräteschraube für Elektrodosen', 'Linsenkopf', ['PZ', 'SL'], {}, { d: [2.5, 3, 3.5], l: [10, 15, 20, 25, 30, 40] }),
  metric('leiterplatte', 'Leiterplattenschraube', 'Linsenkopf', ['PH', 'TX'], {}, { d: [2, 2.5, 3], l: [3, 4, 5, 6, 8, 10, 12] }),
  metric('distanz-bolzen', 'Distanzbolzen (Abstandshalter)', 'Sechskant', ['SW'], { heads: ['Innen-/Innengewinde', 'Innen-/Außengewinde'] }, { d: [2.5, 3, 4, 5, 6], l: [5, 8, 10, 12, 15, 20, 25, 30, 40] }),
  metric('geraet', 'Geräteschraube (klein)', 'Linsenkopf', ['PH', 'PZ', 'TX'], { heads: ['Linsenkopf', 'Zylinderkopf', 'Senkkopf'] }, { d: M_SMALL, l: L_M_SHORT }),
  wood('heizkoerper', 'Heizkörper-Befestigung (Schraube und Dübel)', 'Sechskant', ['SW', 'TX'], { drill: 'duebel', heads: ['Sechskant', 'Linsenkopf'] }, { d: [6, 8, 10], l: [60, 70, 80, 100, 120] }),
  // ── Sicherheits- & Sonderschrauben ──
  metric('sicher-tr', 'Sicherheitsschraube Torx mit Stift', '', ['TR'], { heads: ['Linsenkopf', 'Senkkopf', 'Zylinderkopf'] }),
  metric('sicher-zw', 'Sicherheitsschraube Zweiloch', '', ['ZW'], { heads: ['Linsenkopf', 'Senkkopf'] }),
  metric('sicher-ew', 'Einwegschraube', '', ['EW'], { heads: ['Linsenkopf', 'Senkkopf'] }),
  metric('abreiss', 'Abreißschraube', 'Abreißkopf', ['SW'], { note: 'Kopf reißt beim Anziehen ab; Lösen nur durch Ausbohren.' }, { d: [6, 8, 10, 12], l: [10, 12, 16, 20, 25, 30, 40, 50] }),
  metric('schloss', 'Schlossschraube', 'Flachrundkopf', ['VK'], { norm: 'DIN 603', alt: 'ISO 8677 · Flachrundschraube mit Vierkantansatz' }, { d: [5, 6, 8, 10, 12, 16], l: [16, 20, 25, 30, 40, 50, 60, 70, 80, 100, 120, 140, 160, 200] }),
  metric('reparatur', 'Reparaturschraube (Übermaß)', 'Sechskant', ['SW', 'ISK'], { note: 'Für ausgerissene Gewinde – Übermaß laut Hersteller ins zweite Feld.' }),
  metric('befestigung', 'Befestigungsschraube allgemein', '', ['SW', 'ISK', 'TX', 'PZ'], { heads: ['Sechskant', 'Zylinderkopf', 'Senkkopf', 'Linsenkopf'] }),
  // ── Trockenbau ──
  T('gipsfaser', 'Gipsfaserplattenschraube', 'holz', { d: [3.9], l: [19, 22, 30, 40] }, 'Senkkopf', ['PH'], { note: 'Für Gipsfaserplatten auf Holz- oder Metallständern; Länge nach Plattendicke laut Plattenhersteller.' }),
  // ── Dübel & Anker (keine Lastwerte – siehe Zulassung bzw. Packung) ──
  T('d-spreiz', 'Spreizdübel (Kunststoff)', 'duebel', { pairs: [[5, 25], [6, 30], [8, 40], [10, 50], [12, 60], [14, 70]] }, 'Spreizdübel', ['OHNE'], { drill: 'kunststoff', note: 'Für Beton und Vollstein.' }),
  T('d-universal', 'Universaldübel', 'duebel', { pairs: [[5, 25], [6, 30], [8, 40], [10, 50], [12, 60], [14, 70]] }, 'Universaldübel', ['OHNE'], { drill: 'kunststoff', note: 'Für Voll-, Loch- und Plattenbaustoffe.' }),
  T('d-nagel', 'Nageldübel (Schlagdübel)', 'duebel', { d: [5, 6, 8], l: [30, 40, 50, 60, 80, 100] }, 'Nageldübel', ['OHNE'], { drill: 'kunststoff', note: 'Durchsteckmontage durch das Anbauteil.' }),
  T('d-rahmen', 'Rahmendübel (Langschaft)', 'duebel', { d: [8, 10], l: [60, 80, 100, 120, 140, 160] }, 'Rahmendübel', ['OHNE'], { drill: 'kunststoff', note: 'Durchsteckmontage; Verankerungstiefe laut Hersteller.' }),
  T('d-porenbeton', 'Porenbetondübel', 'duebel', { d: [8, 10, 12, 14], l: [50, 60, 70, 80] }, 'Porenbetondübel', ['OHNE'], { drill: 'packung', note: 'Ohne Schlag bohren; Bohr-Ø meist kleiner als der Dübel – laut Packung.' }),
  T('d-gipskarton', 'Gipskartondübel (selbstbohrend)', 'duebel', {}, 'Gipskartondübel', ['OHNE'], { drill: 'selbst', note: 'Nur für leichte Teile; Größe laut Packung unten eintragen.' }),
  // ── Holzdübel und Flachdübel (Holzverbindung, kein Dübel für die Wand) ──
  T('d-holz-riffel', 'Holzdübel geriffelt (Riffeldübel)', 'duebel', { d: [5, 6, 8, 10, 12], l: [25, 30, 35, 40, 50, 60] }, 'Holzdübel', ['NIX'], { drill: 'holzduebel', note: 'Rund, mit Längsriffeln für den Leim. Meist Buche.' }),
  T('d-holz-spiral', 'Holzdübel mit Spiralnut', 'duebel', { d: [5, 6, 8, 10, 12], l: [25, 30, 35, 40, 50, 60] }, 'Holzdübel', ['NIX'], { drill: 'holzduebel', note: 'Rund, Leim verteilt sich über die Spiralnut.' }),
  T('d-holz-glatt', 'Holzdübel glatt (Rundstab)', 'duebel', { d: [6, 8, 10, 12, 16, 20] }, 'Rundstab', ['NIX'], { drill: 'holzduebel', note: 'Glatter Rundstab, wird selbst abgelängt – Länge unten eintragen.' }),
  named('d-flach', 'Flachdübel (Lamelle)', ['Größe 0', 'Größe 10', 'Größe 20'], 'Flachdübel', ['NIX'], { drill: 'flachduebel', note: 'Ungefähre Maße (Richtwert, je Hersteller leicht anders): Größe 0 ≈ 47 × 15 mm, Größe 10 ≈ 53 × 19 mm, Größe 20 ≈ 56 × 23 mm, etwa 4 mm dick.' }),
  // ── Winkel und Verbinder (Holzverbinder aus Stahlblech) – Größen: übliche Handelsgrößen, keine Aussage zur Belastbarkeit ──
  named('w-loch', 'Winkelverbinder (Lochwinkel)', ['40 × 40 × 40', '50 × 50 × 35', '60 × 60 × 45', '70 × 70 × 55', '90 × 90 × 65', '105 × 105 × 90'], 'Winkel', ['NIX'], { drill: 'verbinder', note: 'Maße: Schenkel × Schenkel × Breite in mm.' }),
  named('w-rippe', 'Winkelverbinder mit Rippe (verstärkt)', ['70 × 70 × 55', '90 × 90 × 65', '105 × 105 × 90'], 'Winkel mit Rippe', ['NIX'], { drill: 'verbinder', note: 'Maße: Schenkel × Schenkel × Breite in mm.' }),
  named('w-stuhl', 'Stuhlwinkel (Möbelwinkel)', ['30 mm', '40 mm', '50 mm', '60 mm', '75 mm', '100 mm'], 'Stuhlwinkel', ['NIX'], { drill: 'verbinder', note: 'Maß = Schenkellänge. Schmaler Winkel zum Verschrauben mit Holzschrauben.' }),
  named('w-flach', 'Flachverbinder (Lochplatte)', [], 'Lochplatte', ['NIX'], { drill: 'verbinder', note: 'Größe (Länge × Breite) laut Packung unten eintragen.' }),
  named('w-lochband', 'Lochband', ['20 mm breit', '25 mm breit', '30 mm breit', '40 mm breit', '60 mm breit'], 'Lochband', ['NIX'], { drill: 'verbinder', note: 'Meist als Rolle; Länge und Dicke laut Packung.' }),
  named('w-balkenschuh', 'Balkenschuh', [], 'Balkenschuh', ['NIX'], { drill: 'verbinder', note: 'Größe (Balkenbreite × Balkenhöhe) laut Packung unten eintragen.' }),
  named('w-t', 'T-Verbinder', [], 'T-Verbinder', ['NIX'], { drill: 'verbinder', note: 'Größe laut Packung unten eintragen.' }),
  T('d-hohlraum', 'Metall-Hohlraumdübel', 'liste', { t: ['M4', 'M5', 'M6', 'M8'] }, 'Hohlraumdübel', ['OHNE'], { drill: 'packung', note: 'Länge nach Plattendicke (Klemmbereich) laut Packung im zweiten Feld.' }),
  T('d-kipp', 'Kippdübel', 'liste', { t: ['M4', 'M5', 'M6'] }, 'Kippdübel', ['OHNE'], { drill: 'packung', note: 'Hohlraum hinter der Platte muss tief genug sein.' }),
  T('d-bolzen', 'Bolzenanker (Durchsteckanker)', 'metrisch', { d: [8, 10, 12, 16], l: [75, 90, 100, 115, 120, 140, 160] }, 'Bolzenanker', ['SW'], { drill: 'bolzen', note: 'Tragfähigkeit, Setztiefe und Randabstand nur laut Zulassung.' }),
  T('d-einschlag', 'Einschlaganker', 'liste', { t: ['M6', 'M8', 'M10', 'M12', 'M16'] }, 'Einschlaganker', ['OHNE'], { drill: 'hersteller', note: 'Bohrtiefe exakt einhalten; mit Setzwerkzeug verspreizen.' }),
  // ── Muttern ──
  T('mutter', 'Sechskantmutter', 'mutter', { d: [3, 4, 5, 6, 8, 10, 12, 16, 20, 24] }, 'Mutter', ['SW'], { norm: 'ISO 4032', alt: 'DIN 934' }),
  T('mutter-niedrig', 'Sechskantmutter niedrig (Kontermutter)', 'mutter', { d: [3, 4, 5, 6, 8, 10, 12, 16, 20, 24] }, 'Mutter niedrig', ['SW'], { norm: 'ISO 4035', alt: 'DIN 439' }),
  T('mutter-sicher-niedrig', 'Sicherungsmutter mit Kunststoffring, niedrig', 'mutter', { d: [3, 4, 5, 6, 8, 10, 12, 16, 20, 24] }, 'Sicherungsmutter', ['SW'], { norm: 'ISO 10511', alt: 'DIN 985 · Stoppmutter' }),
  T('mutter-sicher-hoch', 'Sicherungsmutter mit Kunststoffring, hoch', 'mutter', { d: [3, 4, 5, 6, 8, 10, 12, 16, 20, 24] }, 'Sicherungsmutter', ['SW'], { norm: 'ISO 7040', alt: 'DIN 982 · Stoppmutter' }),
  T('mutter-flansch', 'Flanschmutter', 'mutter', { d: [5, 6, 8, 10, 12, 16] }, 'Flanschmutter', ['SW'], { norm: 'EN 1661', alt: 'DIN 6923' }),
  T('mutter-hut', 'Hutmutter hohe Form', 'mutter', { d: [4, 5, 6, 8, 10, 12, 16] }, 'Hutmutter', ['SW'], { norm: 'DIN 1587' }),
  T('mutter-hut-niedrig', 'Hutmutter niedrige Form', 'mutter', { d: [4, 5, 6, 8, 10, 12, 16] }, 'Hutmutter niedrig', ['SW'], { norm: 'DIN 917' }),
  T('mutter-fluegel', 'Flügelmutter', 'mutter', { d: [4, 5, 6, 8, 10, 12] }, 'Flügelmutter', ['HAND'], { norm: 'DIN 315' }),
  T('mutter-raendel-hoch', 'Rändelmutter hohe Form', 'mutter', { d: [3, 4, 5, 6, 8, 10] }, 'Rändelmutter', ['HAND'], { norm: 'DIN 466' }),
  T('mutter-raendel-flach', 'Rändelmutter flache Form', 'mutter', { d: [3, 4, 5, 6, 8, 10] }, 'Rändelmutter', ['HAND'], { norm: 'DIN 467' }),
  T('mutter-ring', 'Ringmutter', 'mutter', { d: [6, 8, 10, 12, 16, 20, 24] }, 'Ringmutter', ['HAND'], { norm: 'DIN 582', note: 'Keine Lastangabe hier – nur nach Kennzeichnung und Herstellerangabe belasten.' }),
  T('mutter-vierkant', 'Vierkantmutter', 'mutter', { d: [3, 4, 5, 6, 8, 10, 12] }, 'Vierkantmutter', ['SW'], { norm: 'DIN 557' }),
  T('mutter-lang', 'Langmutter (Verbindungsmutter)', 'mutter', { d: [4, 5, 6, 8, 10, 12, 16, 20] }, 'Langmutter', ['SW'], { norm: 'DIN 6334' }),
  T('mutter-kronen', 'Kronenmutter', 'mutter', { d: [6, 8, 10, 12, 16, 20, 24] }, 'Kronenmutter', ['SW'], { norm: 'DIN 935' }),
  T('mutter-schweiss', 'Sechskant-Schweißmutter', 'mutter', { d: [4, 5, 6, 8, 10, 12, 16] }, 'Schweißmutter', ['SW'], { norm: 'DIN 929' }),
  T('mutter-tnut', 'T-Nutenmutter', 'mutter', { d: [6, 8, 10, 12, 16, 20] }, 'T-Nutenmutter', ['OHNE'], { norm: 'DIN 508', note: 'Nutbreite im zweiten Feld ergänzen.' }),
  T('mutter-nut', 'Nutmutter (Wellenmutter)', 'mutter', { d: [10, 12, 15, 17, 20, 25, 30, 35, 40] }, 'Nutmutter', ['OHNE'], { norm: 'DIN 981', note: 'Feingewinde-Steigung laut Norm im zweiten Feld ergänzen; Hakenschlüssel nötig.' }),
  T('mutter-einschlag', 'Einschlagmutter', 'mutter', { d: [4, 5, 6, 8, 10] }, 'Einschlagmutter', ['OHNE']),
  T('mutter-einniet', 'Einnietmutter (Blindnietmutter)', 'mutter', { d: [3, 4, 5, 6, 8, 10, 12] }, 'Einnietmutter', ['OHNE'], { heads: ['Flachrundkopf', 'Senkkopf', 'Kleiner Senkkopf'] }),
  T('mutter-kaefig', 'Käfigmutter', 'mutter', { d: [5, 6, 8] }, 'Käfigmutter', ['OHNE'], { note: 'Für Schaltschrank- und Rack-Lochungen; Lochgröße im zweiten Feld.' }),
  // ── Scheiben ──
  T('scheibe', 'Unterlegscheibe', 'scheibe', { d: [3, 4, 5, 6, 8, 10, 12, 16, 20, 24] }, 'Scheibe', ['OHNE'], { norm: 'ISO 7089', alt: 'DIN 125' }),
  T('scheibe-gross', 'Große Scheibe (Karosseriescheibe)', 'scheibe', { d: [3, 4, 5, 6, 8, 10, 12, 16] }, 'Scheibe groß', ['OHNE'], { norm: 'DIN 9021', alt: 'ISO 7093' }),
  T('scheibe-holz', 'Scheibe für Holzverbindungen', 'scheibe', { d: [8, 10, 12, 16, 20, 24] }, 'Scheibe Holzbau', ['OHNE'], { norm: 'DIN 440' }),
  T('scheibe-zahn', 'Zahnscheibe', 'scheibe', { d: [3, 4, 5, 6, 8, 10, 12] }, 'Zahnscheibe', ['OHNE'], { norm: 'DIN 6798' }),
  T('scheibe-feder', 'Federring', 'scheibe', { d: [3, 4, 5, 6, 8, 10, 12, 16, 20] }, 'Federring', ['OHNE'], { norm: 'DIN 127', note: 'Norm zurückgezogen, im Handel weiter üblich.' }),
];

/** Vorbohr-Regel der übrigen Arten */
const DRILL_SET: Record<string, DrillRule> = {
  'blech-linsen': 'hersteller', 'blech-senk': 'hersteller', 'blech-linsensenk': 'hersteller', 'blech-sechskant': 'hersteller',
  'bohr-sechskant': 'selbst', 'bohr-linsen': 'selbst', 'bohr-senk': 'selbst', 'bohr-linsensenk': 'selbst',
  'schnellbau-fein': 'selbst', 'schnellbau-grob': 'selbst', 'schnellbau-bohr': 'selbst', gipsfaser: 'selbst', 'dach-bohr': 'selbst',
  fassade: 'hersteller', 'dach-holz': 'hersteller', spengler: 'hersteller', beton: 'hersteller', rahmen: 'hersteller', fensterbau: 'hersteller',
  geruest: 'hersteller', confirmat: 'hersteller', euro: 'hersteller', stock: 'hersteller', 'stock-sanitaer': 'hersteller',
  'mutter-einniet': 'hersteller', 'mutter-einschlag': 'hersteller',
};
for (const t of CATALOG_TYPES) if (DRILL_SET[t.id]) t.drill = DRILL_SET[t.id];

/** Hauptarten so, wie sie im Handel und in der Werkstatt heißen – jede mit ihren Unterarten */
export const FAMILIES: Family[] = [
  { id: 'holz', name: 'Holzschrauben', area: 'Holz', types: ['holz-senk', 'holz-halbrund', 'holz-linsensenk', 'schluessel'] },
  { id: 'spanplatte', name: 'Spanplattenschrauben', area: 'Holz', types: ['spanplatte'] },
  { id: 'holzbau', name: 'Holzbauschrauben', area: 'Holz', types: ['holzbau-senk', 'konstr-vg', 'konstr-tg'] },
  { id: 'konstruktion', name: 'Konstruktionsschrauben', area: 'Holz', types: ['konstr-vg', 'konstr-tg', 'holzbau-senk'] },
  { id: 'schluessel', name: 'Schlüsselschrauben', area: 'Holz', types: ['schluessel'] },
  { id: 'terrasse', name: 'Terrassenschrauben', area: 'Holz', types: ['terrasse'] },
  { id: 'diele', name: 'Dielenschrauben', area: 'Holz', types: ['diele'] },
  { id: 'stock', name: 'Stockschrauben', area: 'Holz', types: ['stock', 'stock-sanitaer'] },
  { id: 'distanz', name: 'Distanzschrauben', area: 'Holz', types: ['distanz-holz', 'distanz-bolzen'] },
  { id: 'haken', name: 'Hakenschrauben', area: 'Holz', types: ['haken-holz', 'haken-metr'] },
  { id: 'maschine', name: 'Maschinenschrauben', area: 'Metall & Maschinenbau', types: ['zylinder', 'zylinder-niedrig', 'sechskant', 'sechskant-schaft', 'senkkopf', 'linsen-isk', 'zylinder-schlitz', 'flach-kreuz', 'senk-kreuz', 'linsensenk-kreuz'] },
  { id: 'gewindestange', name: 'Gewindestangen', area: 'Metall & Maschinenbau', types: ['gewindestange'] },
  { id: 'made', name: 'Madenschrauben', area: 'Metall & Maschinenbau', types: ['stift-kegel', 'stift-spitze', 'stift-zapfen', 'stift-ring', 'stift-schlitz'], also: 'Gewindestift' },
  { id: 'justier', name: 'Justierschrauben', area: 'Metall & Maschinenbau', types: ['justier-fein', 'stift-kegel', 'stift-zapfen'] },
  { id: 'stell', name: 'Stellschrauben', area: 'Metall & Maschinenbau', types: ['stell', 'stift-kegel', 'stift-spitze'] },
  { id: 'pass', name: 'Passschrauben', area: 'Metall & Maschinenbau', types: ['pass', 'schulter'] },
  { id: 'schulter', name: 'Schulterschrauben', area: 'Metall & Maschinenbau', types: ['schulter'] },
  { id: 'dehn', name: 'Dehnschrauben', area: 'Metall & Maschinenbau', types: ['dehn'] },
  { id: 'flansch', name: 'Flanschschrauben', area: 'Metall & Maschinenbau', types: ['flansch', 'sperrzahn'] },
  { id: 'bund', name: 'Bundschrauben', area: 'Metall & Maschinenbau', types: ['bund', 'flansch'] },
  { id: 'stehbolzen', name: 'Stehbolzen', area: 'Metall & Maschinenbau', types: ['stehbolzen-1d', 'stehbolzen-125d', 'stehbolzen-2d', 'stehbolzen-25d'], also: 'Stiftschraube' },
  { id: 'ring', name: 'Ringschrauben', area: 'Metall & Maschinenbau', types: ['ring', 'ring-holz'] },
  { id: 'augen', name: 'Augenschrauben', area: 'Metall & Maschinenbau', types: ['augen'] },
  { id: 'hammer', name: 'Hammerkopfschrauben', area: 'Metall & Maschinenbau', types: ['hammer'] },
  { id: 'tnut', name: 'T-Nutenschrauben', area: 'Metall & Maschinenbau', types: ['tnut'] },
  { id: 'raendel', name: 'Rändelschrauben', area: 'Metall & Maschinenbau', types: ['raendel-hoch', 'raendel-flach'] },
  { id: 'fluegel', name: 'Flügelschrauben', area: 'Metall & Maschinenbau', types: ['fluegel'] },
  { id: 'spann', name: 'Spannschrauben', area: 'Metall & Maschinenbau', types: ['spann'] },
  { id: 'druck', name: 'Druckschrauben', area: 'Metall & Maschinenbau', types: ['druck'] },
  { id: 'zug', name: 'Zugschrauben', area: 'Metall & Maschinenbau', types: ['zug'] },
  { id: 'anschlag', name: 'Anschlagschrauben', area: 'Metall & Maschinenbau', types: ['anschlag'] },
  { id: 'sicherung', name: 'Sicherungsschrauben', area: 'Metall & Maschinenbau', types: ['sicherung', 'sperrzahn'] },
  { id: 'furchend', name: 'Gewindefurchende Schrauben', area: 'Metall & Maschinenbau', types: ['gewindefurchend'] },
  { id: 'schneidend', name: 'Gewindeschneidende Schrauben', area: 'Metall & Maschinenbau', types: ['gewindeschneidend'] },
  { id: 'blech', name: 'Blechschrauben', area: 'Trockenbau, Blech & Dach', types: ['blech-linsen', 'blech-senk', 'blech-linsensenk', 'blech-sechskant'] },
  { id: 'bohr', name: 'Bohrschrauben', area: 'Trockenbau, Blech & Dach', types: ['bohr-sechskant', 'bohr-linsen', 'bohr-senk', 'bohr-linsensenk'] },
  { id: 'trockenbau', name: 'Trockenbauschrauben', area: 'Trockenbau, Blech & Dach', types: ['schnellbau-fein', 'schnellbau-grob', 'schnellbau-bohr', 'gipsfaser'], also: 'Gipskarton Rigips Schnellbau' },
  { id: 'schnellbau', name: 'Schnellbauschrauben', area: 'Trockenbau, Blech & Dach', types: ['schnellbau-fein', 'schnellbau-grob', 'schnellbau-bohr'], also: 'Trockenbau Gipskarton' },
  { id: 'fassade', name: 'Fassadenschrauben', area: 'Trockenbau, Blech & Dach', types: ['fassade'] },
  { id: 'dach', name: 'Dachschrauben', area: 'Trockenbau, Blech & Dach', types: ['dach-bohr', 'dach-holz'] },
  { id: 'spengler', name: 'Spenglerschrauben', area: 'Trockenbau, Blech & Dach', types: ['spengler'] },
  { id: 'beton', name: 'Betonschrauben', area: 'Beton & Mauerwerk', types: ['beton'] },
  { id: 'rahmen', name: 'Rahmenschrauben', area: 'Beton & Mauerwerk', types: ['rahmen'] },
  { id: 'fensterbau', name: 'Fensterbauschrauben', area: 'Beton & Mauerwerk', types: ['fensterbau'] },
  { id: 'duebel', name: 'Dübelschrauben', area: 'Beton & Mauerwerk', types: ['duebel'] },
  { id: 'anker', name: 'Ankerschrauben', area: 'Beton & Mauerwerk', types: ['anker', 'stein'] },
  { id: 'fundament', name: 'Fundamentschrauben', area: 'Beton & Mauerwerk', types: ['stein', 'anker'] },
  { id: 'geruest', name: 'Gerüstschrauben', area: 'Beton & Mauerwerk', types: ['geruest'] },
  { id: 'moebel', name: 'Möbelschrauben', area: 'Möbel & Innenausbau', types: ['moebel', 'moebel-verbinder'] },
  { id: 'confirmat', name: 'Confirmatschrauben', area: 'Möbel & Innenausbau', types: ['confirmat'] },
  { id: 'euro', name: 'Euroschrauben', area: 'Möbel & Innenausbau', types: ['euro'] },
  { id: 'rueckwand', name: 'Rückwandschrauben', area: 'Möbel & Innenausbau', types: ['rueckwand'] },
  { id: 'beschlag', name: 'Beschlagschrauben', area: 'Möbel & Innenausbau', types: ['beschlag', 'euro'] },
  { id: 'sockel', name: 'Sockelleistenschrauben', area: 'Möbel & Innenausbau', types: ['sockel'] },
  { id: 'kunststoff', name: 'Kunststoff-Direktverschraubungsschrauben', area: 'Möbel & Innenausbau', types: ['kunststoff-direkt'] },
  { id: 'rad', name: 'Radschrauben', area: 'Fahrzeug & Motor', types: ['rad-kegel', 'rad-kugel', 'rad-flach'] },
  { id: 'zylkopf', name: 'Zylinderkopfbefestigungsschrauben', area: 'Fahrzeug & Motor', types: ['zylkopf-motor'] },
  { id: 'oelablass', name: 'Ölablassschrauben', area: 'Fahrzeug & Motor', types: ['oelablass'] },
  { id: 'entlueft', name: 'Entlüftungsschrauben', area: 'Fahrzeug & Motor', types: ['entlueft'] },
  { id: 'hohl', name: 'Hohlschrauben', area: 'Fahrzeug & Motor', types: ['hohl'] },
  { id: 'verschluss', name: 'Verschlussschrauben', area: 'Fahrzeug & Motor', types: ['verschluss-bund', 'verschluss-sechskant', 'verschluss-kegel'] },
  { id: 'erdung', name: 'Erdungsschrauben', area: 'Elektro, Sanitär & Heizung', types: ['erdung'] },
  { id: 'klemm', name: 'Klemmschrauben', area: 'Elektro, Sanitär & Heizung', types: ['klemm'] },
  { id: 'dose', name: 'Elektrodosenschrauben', area: 'Elektro, Sanitär & Heizung', types: ['dose'] },
  { id: 'leiterplatte', name: 'Leiterplattenschrauben', area: 'Elektro, Sanitär & Heizung', types: ['leiterplatte', 'distanz-bolzen'] },
  { id: 'geraet', name: 'Geräteschrauben', area: 'Elektro, Sanitär & Heizung', types: ['geraet'] },
  { id: 'sanitaer', name: 'Sanitärbefestigungsschrauben', area: 'Elektro, Sanitär & Heizung', types: ['stock-sanitaer', 'duebel'] },
  { id: 'heizkoerper', name: 'Heizkörperschrauben', area: 'Elektro, Sanitär & Heizung', types: ['heizkoerper', 'entlueft', 'verschluss-bund'] },
  { id: 'sicherheit', name: 'Sicherheitsschrauben', area: 'Sicherheits- & Sonderschrauben', types: ['sicher-tr', 'sicher-zw', 'sicher-ew', 'abreiss'] },
  { id: 'abreiss', name: 'Abreißschrauben', area: 'Sicherheits- & Sonderschrauben', types: ['abreiss'] },
  { id: 'schloss', name: 'Schlossschrauben', area: 'Sicherheits- & Sonderschrauben', types: ['schloss'] },
  { id: 'reparatur', name: 'Reparaturschrauben', area: 'Sicherheits- & Sonderschrauben', types: ['reparatur'] },
  { id: 'befestigung', name: 'Befestigungsschrauben', area: 'Sicherheits- & Sonderschrauben', types: ['befestigung', 'sechskant', 'zylinder', 'spanplatte'] },
  { id: 'winkel', name: 'Winkel', area: 'Winkel & Verbinder', types: ['w-loch', 'w-rippe', 'w-stuhl'], also: 'Winkelverbinder Lochwinkel Möbelwinkel' },
  { id: 'verbinder', name: 'Flachverbinder und Lochband', area: 'Winkel & Verbinder', types: ['w-flach', 'w-lochband', 'w-t'] },
  { id: 'balkenschuh', name: 'Balkenschuhe', area: 'Winkel & Verbinder', types: ['w-balkenschuh'] },
  { id: 'kunststoffduebel', name: 'Kunststoffdübel', area: 'Dübel & Anker', types: ['d-spreiz', 'd-universal', 'd-nagel'] },
  { id: 'holzduebel', name: 'Holzdübel und Flachdübel', area: 'Dübel & Anker', types: ['d-holz-riffel', 'd-holz-spiral', 'd-holz-glatt', 'd-flach'], also: 'Riffeldübel Lamello Lamelle Holzverbindung' },
  { id: 'rahmenduebel', name: 'Rahmendübel', area: 'Dübel & Anker', types: ['d-rahmen'] },
  { id: 'hohlraumduebel', name: 'Hohlraum- und Gipskartondübel', area: 'Dübel & Anker', types: ['d-gipskarton', 'd-hohlraum', 'd-kipp'] },
  { id: 'porenbetonduebel', name: 'Porenbetondübel', area: 'Dübel & Anker', types: ['d-porenbeton'] },
  { id: 'schwerlast', name: 'Schwerlastanker', area: 'Dübel & Anker', types: ['d-bolzen', 'd-einschlag', 'anker', 'beton'], also: 'Metallanker Injektion Verbundanker' },
  { id: 'muttern', name: 'Muttern', area: 'Muttern & Scheiben', types: ['mutter', 'mutter-niedrig', 'mutter-sicher-niedrig', 'mutter-sicher-hoch', 'mutter-flansch', 'mutter-hut', 'mutter-hut-niedrig', 'mutter-fluegel', 'mutter-raendel-hoch', 'mutter-raendel-flach', 'mutter-ring', 'mutter-vierkant', 'mutter-lang', 'mutter-kronen', 'mutter-schweiss', 'mutter-tnut', 'mutter-nut', 'mutter-einschlag', 'mutter-einniet', 'mutter-kaefig'] },
  { id: 'scheiben', name: 'Scheiben', area: 'Muttern & Scheiben', types: ['scheibe', 'scheibe-gross', 'scheibe-holz', 'scheibe-zahn', 'scheibe-feder'] },
];
export const AREAS = [...new Set(FAMILIES.map((f) => f.area))];

const norm = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').replace(/[-\s]+/g, ' ').trim();
/** Suche in Hauptart, Unterart, Norm und alter DIN-Nummer; Treffer als Unterart mit ihrer Hauptart */
export function searchCatalog(q: string): { family: Family; type: CatalogType }[] {
  const n = norm(q);
  if (!n) return [];
  const words = n.split(' ');
  const out: { family: Family; type: CatalogType }[] = [], seen = new Set<string>();
  for (const f of FAMILIES) for (const id of f.types) {
    if (seen.has(id)) continue;
    const t = CATALOG_TYPES.find((x) => x.id === id)!;
    const hay = norm(`${f.name} ${f.also ?? ''} ${t.name} ${t.norm ?? ''} ${t.alt ?? ''} ${t.head} ${(t.heads ?? []).join(' ')}`);
    if (words.every((w) => hay.includes(w) || hay.replace(/ /g, '').includes(w))) { seen.add(id); out.push({ family: f, type: t }); }
  }
  return out;
}
