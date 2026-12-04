/** Lager mit Regalen und Fächern (lokal, im Backup enthalten). Jedes Fach hat eine dauerhafte Kennung für den QR-Code. */
import { uid } from '../core/num';
import { binLabels, clampInt, MAX_COLS, MAX_ROWS, resizeBins, type Bin, type Depot, type Shelf } from '../calc/shelves';
import { createStore, useStore } from './storage';

export interface ShelfDb { depots: Depot[] }
const str = (v: unknown) => (typeof v === 'string' ? v : '');
function normBin(raw: unknown): Bin | null {
  const b = raw as Partial<Bin> | null;
  return b && typeof b.id === 'string' && typeof b.label === 'string' ? { id: b.id, label: b.label, contents: str(b.contents), note: str(b.note) } : null;
}
function normShelf(raw: unknown): Shelf | null {
  const s = raw as Partial<Shelf> | null;
  if (!s || typeof s.id !== 'string') return null;
  return { id: s.id, name: str(s.name), rows: clampInt(Number(s.rows), 1, MAX_ROWS), cols: clampInt(Number(s.cols), 1, MAX_COLS), bins: Array.isArray(s.bins) ? s.bins.map(normBin).filter((b): b is Bin => !!b) : [] };
}
export const shelfStore = createStore<ShelfDb>('wp.regale', { depots: [] }, (raw) => {
  const r = (raw ?? {}) as { depots?: unknown };
  return { depots: Array.isArray(r.depots) ? r.depots.map((d) => { const x = d as Partial<Depot> | null; return x && typeof x.id === 'string' ? { id: x.id, name: str(x.name), shelves: Array.isArray(x.shelves) ? x.shelves.map(normShelf).filter((s): s is Shelf => !!s) : [] } : null; }).filter((d): d is Depot => !!d) : [] };
});
export const useShelves = () => useStore(shelfStore);

const mapDepot = (id: string, f: (d: Depot) => Depot) => shelfStore.set((db) => ({ depots: db.depots.map((d) => (d.id === id ? f(d) : d)) }));
const mapShelf = (id: string, f: (s: Shelf) => Shelf) => shelfStore.set((db) => ({ depots: db.depots.map((d) => (d.shelves.some((s) => s.id === id) ? { ...d, shelves: d.shelves.map((s) => (s.id === id ? f(s) : s)) } : d)) }));

export function addDepot(name: string): Depot {
  const d: Depot = { id: uid('lager'), name: name.trim() || 'Lager', shelves: [] };
  shelfStore.set((db) => ({ depots: [...db.depots, d] }));
  return d;
}
export const renameDepot = (id: string, name: string) => mapDepot(id, (d) => ({ ...d, name }));
export const removeDepot = (id: string) => shelfStore.set((db) => ({ depots: db.depots.filter((d) => d.id !== id) }));

export function addShelf(depotId: string, name: string, rows: number, cols: number): Shelf {
  const r = clampInt(rows, 1, MAX_ROWS), c = clampInt(cols, 1, MAX_COLS);
  const s: Shelf = { id: uid('regal'), name: name.trim() || 'Regal', rows: r, cols: c, bins: binLabels(r, c).map((label) => ({ id: uid('fach'), label, contents: '', note: '' })) };
  mapDepot(depotId, (d) => ({ ...d, shelves: [...d.shelves, s] }));
  return s;
}
export const renameShelf = (id: string, name: string) => mapShelf(id, (s) => ({ ...s, name }));
export const removeShelf = (id: string) => shelfStore.set((db) => ({ depots: db.depots.map((d) => ({ ...d, shelves: d.shelves.filter((s) => s.id !== id) })) }));
/** Größe ändern; liefert die Fächer mit Inhalt, die dabei wegfielen (zum Nachfragen vorher: resizeBins) */
export function resizeShelf(id: string, rows: number, cols: number) {
  mapShelf(id, (s) => { const r = clampInt(rows, 1, MAX_ROWS), c = clampInt(cols, 1, MAX_COLS); return { ...s, rows: r, cols: c, bins: resizeBins(s.bins, r, c, () => uid('fach')).bins }; });
}
export const updateBin = (binId: string, p: Partial<Pick<Bin, 'contents' | 'note'>>) => shelfStore.set((db) => ({ depots: db.depots.map((d) => ({ ...d, shelves: d.shelves.map((s) => (s.bins.some((b) => b.id === binId) ? { ...s, bins: s.bins.map((b) => (b.id === binId ? { ...b, ...p } : b)) } : s)) })) }));

/** Fach mit Regal und Lager finden */
export function findBin(binId: string, db: ShelfDb = shelfStore.get()): { depot: Depot; shelf: Shelf; bin: Bin } | null {
  for (const depot of db.depots) for (const shelf of depot.shelves) { const bin = shelf.bins.find((b) => b.id === binId); if (bin) return { depot, shelf, bin }; }
  return null;
}
/** alle Fächer, für Auswahllisten */
export const allBins = (db: ShelfDb = shelfStore.get()) => db.depots.flatMap((depot) => depot.shelves.flatMap((shelf) => shelf.bins.map((bin) => ({ depot, shelf, bin }))));
