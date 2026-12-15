/**
 * Mess-Assistent im Plattenzuschnitt: Zweck eines gemessenen Teils und Prüfung, ob es auf eine vorhandene Platte passt.
 * Die Faserrichtung je Zweck ist nur ein Vorschlag (Gestaltung/Optik), keine Norm- oder Festigkeitsangabe –
 * der Nutzer kann sie immer ändern.
 */
import { optimizePanels, type Grain, type PanelOptions, type PartSpec, type SheetLayout, type StockSpec } from './panel';

export interface PartUse { id: string; label: string; grain: Grain; hint: string }
export const PART_USES: PartUse[] = [
  { id: 'seite', label: 'Seitenwand', grain: 'laengs', hint: 'Maserung meist senkrecht, also längs zum Teil' },
  { id: 'boden', label: 'Boden / Deckel', grain: 'laengs', hint: 'Maserung meist von links nach rechts' },
  { id: 'fach', label: 'Fachboden', grain: 'laengs', hint: 'Maserung meist von links nach rechts' },
  { id: 'front', label: 'Tür / Front', grain: 'laengs', hint: 'Maserung meist senkrecht' },
  { id: 'rueck', label: 'Rückwand', grain: 'egal', hint: 'Richtung meist egal' },
  { id: 'blende', label: 'Blende / Sockel', grain: 'laengs', hint: 'Maserung meist längs' },
  { id: 'sonst', label: 'Sonstiges', grain: 'egal', hint: '' },
];
/** Zwecke für Gipskartonplatten – ohne Maserung, Richtung egal. */
export const GK_USES: PartUse[] = [
  { id: 'wand', label: 'Wandstück', grain: 'egal', hint: '' },
  { id: 'decke', label: 'Deckenstück', grain: 'egal', hint: '' },
  { id: 'laibung', label: 'Laibung', grain: 'egal', hint: 'Fenster- oder Türlaibung' },
  { id: 'koffer', label: 'Verkleidung / Koffer', grain: 'egal', hint: 'z. B. Rohr- oder Schachtverkleidung' },
  { id: 'sonst', label: 'Sonstiges', grain: 'egal', hint: '' },
];
/** Rohe Werkstoffe ohne sichtbare Maserung: Faserrichtung standardmäßig egal (bessere Ausnutzung). Beschichtet/Dekor/Furnier
 *  kann ein Holzbild haben – dann gilt der Vorschlag des Zwecks. */
export const NO_GRAIN = /\b(mdf|span|hdf|osb)|gips/i;
const DECOR = /beschicht|dekor|furnier|hpl|melamin/i;
export const suggestGrain = (use: PartUse, material: string): Grain => (NO_GRAIN.test(material) && !DECOR.test(material) ? 'egal' : use.grain);

export interface FitResult { ok: boolean; stock?: string; rotated?: boolean; text: string }
/**
 * Passt das Teil (Länge × Breite, mm) auf mindestens eine Rohplatte? Nutzbar ist die Platte abzüglich Besäumzugabe
 * an jeder Kante. Faserrichtung „längs“: Teillänge entlang der Plattenlänge; „quer“: entlang der Plattenbreite; „egal“: beides.
 */
export function fitsOnStock(length: number, width: number, grain: Grain, stocks: Pick<StockSpec, 'name' | 'length' | 'width' | 'qty'>[], trim = 0): FitResult {
  if (!(length > 0) || !(width > 0)) return { ok: false, text: 'Länge und Breite fehlen noch.' };
  const usable = stocks.filter((s) => s.qty === null || s.qty === undefined || s.qty > 0).map((s) => ({ name: s.name, L: s.length - 2 * trim, W: s.width - 2 * trim }));
  if (!usable.length) return { ok: false, text: 'Keine Rohplatte angegeben – oben bei Schritt 2 eine Platte eintragen.' };
  for (const s of usable) {
    const straight = length <= s.L && width <= s.W, turned = length <= s.W && width <= s.L;
    if ((grain === 'laengs' || grain === 'egal') && straight) return { ok: true, stock: s.name, text: `Passt auf „${s.name}“.` };
    if ((grain === 'quer' || grain === 'egal') && turned) return { ok: true, stock: s.name, rotated: grain === 'egal', text: `Passt auf „${s.name}“${grain === 'egal' ? ' (gedreht)' : ''}.` };
  }
  const anyTurn = grain !== 'egal' && usable.some((s) => (grain === 'laengs' ? length <= s.W && width <= s.L : length <= s.L && width <= s.W));
  return { ok: false, text: anyTurn ? 'Mit dieser Faserrichtung zu groß für die Platten – mit „Richtung egal“ würde es gedreht passen.' : 'Zu groß für jede eingetragene Platte (abzüglich Besäumzugabe). Größere Platte eintragen oder Maß prüfen.' };
}

export interface RemnantFit {
  /** je Teil: wie viele Stück passen auf das Reststück, von wie vielen benötigten */
  parts: { name: string; placed: number; needed: number }[];
  placedCount: number;
  neededCount: number;
  /** belegter Anteil der Reststückfläche 0…1 */
  utilization: number;
  sheet: SheetLayout | null;
}
/**
 * Was passt auf ein (gemessenes) Reststück? Verteilt die Teile mit demselben Optimierer wie der Schnittplan auf genau
 * dieses eine Stück. Heuristik (durchgehende Schnitte) – ein guter, nicht garantiert der beste Vorschlag.
 */
export function remnantFit(parts: PartSpec[], length: number, width: number, options: PanelOptions): RemnantFit {
  const neededCount = parts.reduce((a, p) => a + Math.max(0, Math.round(p.qty) || 0), 0);
  const empty = { parts: parts.map((p) => ({ name: p.name, placed: 0, needed: p.qty })), placedCount: 0, neededCount, utilization: 0, sheet: null };
  if (!(length > 0 && width > 0) || !parts.length) return empty;
  const res = optimizePanels(parts, [{ id: 'rest', name: 'Reststück', length, width, qty: 1, remnant: true }], options).best;
  const sheet = res?.sheets[0] ?? null;
  if (!sheet) return empty;
  const count = (id: string) => sheet.placements.filter((p) => p.partId === id).length;
  return {
    parts: parts.map((p) => ({ name: p.name, placed: count(p.id), needed: p.qty })),
    placedCount: sheet.placements.length, neededCount,
    utilization: sheet.partsArea / (length * width), sheet,
  };
}
