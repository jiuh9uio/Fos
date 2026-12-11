/** Einkaufszettel: Listen aus allen Modulen, gesammelt für einen Einkauf (lokal, im Backup enthalten). */
import type { ShopItem } from '../calc/shopping';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';
import { settingsStore } from './settings';
import { rowKey } from '../calc/smartShopping';

export interface ShopList {
  id: string; title: string; source: string; items: ShopItem[]; addedAt: string; checked: string[];
  /** zugeordneter Raum (Modul Räume) */ roomId?: string | null;
  /** zugehöriges Projekt (null = frei) */ projectId?: string | null;
  /** Markt, z. B. OBI, Bauhaus */ store?: string;
}
export const FREE_SOURCE = 'Eigene Liste';
const valid = (l: unknown): l is ShopList => {
  const x = l as ShopList;
  return !!x && typeof x.id === 'string' && typeof x.title === 'string' && Array.isArray(x.items);
};
export const shoppingStore = createStore<ShopList[]>('wp.shopping', [], (raw) => (Array.isArray(raw) ? raw.filter(valid).map((l) => ({ ...l, checked: Array.isArray(l.checked) ? l.checked : [] })) : []));
export const useShopping = () => useStore(shoppingStore);

/** Legt die Liste auf den Einkaufszettel; eine Liste gleicher Herkunft und gleichen (oder erweiterten) Titels wird ersetzt. */
export function putOnShoppingList(title: string, source: string, items: ShopItem[]): ShopList {
  const entry: ShopList = { id: uid('ek'), title, source, items: items.map((i) => ({ ...i })), addedAt: new Date().toISOString(), checked: [], projectId: settingsStore.get().activeProjectId ?? null };
  // Beim Ersetzen bleiben Raumzuordnung und bereits eingetragene Preise erhalten
  shoppingStore.set((all) => {
    // dieselbe Liste – oder ein Vorhaben, das inzwischen um Bauteile erweitert wurde (Titel beginnt gleich): ersetzen statt doppelt führen
    const old = all.find((l) => l.source === source && (l.title === title || title.startsWith(`${l.title},`) || l.title.startsWith(`${title},`)));
    if (old) {
      entry.roomId = old.roomId;
      entry.projectId = old.projectId !== undefined ? old.projectId : entry.projectId;
      entry.store = old.store;
      entry.items = entry.items.map((i) => ({ ...i, price: i.price ?? old.items.find((o) => o.name === i.name && o.unit === i.unit)?.price }));
      // von Hand ergänzte Positionen (addListItem) und schon gesetzte Haken überleben das Ersetzen
      const have = new Set(entry.items.map((i) => rowKey(i.name, i.unit)));
      entry.items.push(...old.items.filter((o) => o.key.startsWith('pos') && !have.has(rowKey(o.name, o.unit))).map((o) => ({ ...o })));
      const keys = new Set(entry.items.map((i) => i.key));
      entry.checked = old.checked.filter((c) => keys.has(c));
    }
    return [entry, ...all.filter((l) => l !== old)];
  });
  return entry;
}
export const removeShopList = (id: string) => shoppingStore.set((all) => all.filter((l) => l.id !== id));

/* ---------- freie und projektbezogene Listen ---------- */
/** Neue, leere Liste – frei („Einkauf vom 25.11.“) oder zu einem Projekt. */
export function createShopList(title: string, opts: { projectId?: string | null; store?: string } = {}): ShopList {
  const l: ShopList = { id: uid('ek'), title: title.trim() || 'Einkauf', source: FREE_SOURCE, items: [], addedAt: new Date().toISOString(), checked: [], projectId: opts.projectId ?? null, store: opts.store || undefined };
  shoppingStore.set((all) => [l, ...all]);
  return l;
}
const keyOf = rowKey;
/** Position hinzufügen; gleicher Artikel (Name und Einheit) wird zusammengezählt. */
export function addListItem(listId: string, it: { name: string; qty: number; unit: string; group?: string; detail?: string }) {
  if (!it.name.trim() || !(it.qty > 0)) return;
  shoppingStore.set((all) => all.map((l) => {
    if (l.id !== listId) return l;
    const k = keyOf(it.name, it.unit), same = l.items.find((i) => keyOf(i.name, i.unit) === k);
    if (same) return { ...l, items: l.items.map((i) => (i === same ? { ...i, qty: Math.round((i.qty + it.qty) * 100) / 100 } : i)), checked: l.checked.filter((c) => c !== same.key) };
    return { ...l, items: [...l.items, { key: uid('pos'), group: it.group ?? '', name: it.name.trim(), qty: it.qty, unit: it.unit, detail: it.detail ?? '' }] };
  }));
}
/** Menge ändern; 0 oder weniger entfernt die Position. */
export const setListItemQty = (listId: string, key: string, qty: number) => shoppingStore.set((all) => all.map((l) => (l.id === listId ? { ...l, items: qty > 0 ? l.items.map((i) => (i.key === key ? { ...i, qty } : i)) : l.items.filter((i) => i.key !== key), checked: qty > 0 ? l.checked : l.checked.filter((c) => c !== key) } : l)));
export const removeListItem = (listId: string, key: string) => setListItemQty(listId, key, 0);
export const patchShopList = (id: string, p: Partial<Pick<ShopList, 'title' | 'projectId' | 'store'>>) => shoppingStore.set((all) => all.map((l) => (l.id === id ? { ...l, ...p } : l)));
/** Listen eines Projekts (null = ohne Projekt). */
export const listsOfProject = (lists: ShopList[], projectId: string | null) => lists.filter((l) => (l.projectId ?? null) === projectId);
export const toggleShopItem = (id: string, key: string) => shoppingStore.set((all) => all.map((l) => (l.id === id ? { ...l, checked: l.checked.includes(key) ? l.checked.filter((k) => k !== key) : [...l.checked, key] } : l)));
export const setShopListRoom = (id: string, roomId: string | null) => shoppingStore.set((all) => all.map((l) => (l.id === id ? { ...l, roomId } : l)));
export const setShopItemPrice = (id: string, key: string, price: number | undefined) => shoppingStore.set((all) => all.map((l) => (l.id === id ? { ...l, items: l.items.map((i) => (i.key === key ? { ...i, price } : i)) } : l)));

/* ---------- Smarter Einkauf: eigene Positionen, gemerkte Preise, Optionen ---------- */
export interface ShopExtra { id: string; name: string; qty: number; unit: string }
export interface SmartState { extras: ShopExtra[]; prices: Record<string, number>; checked: string[]; useStock: boolean; reorder: boolean; store: 'obi' | 'bauhaus' | 'hornbach' | 'toom' | 'alle' }
const SMART_DEFAULT: SmartState = { extras: [], prices: {}, checked: [], useStock: true, reorder: true, store: 'obi' };
export const smartStore = createStore<SmartState>('wp.shopping.smart', SMART_DEFAULT, (raw) => {
  const r = (raw ?? {}) as Partial<SmartState>;
  return {
    extras: Array.isArray(r.extras) ? r.extras.filter((e) => e && typeof e.name === 'string' && typeof e.qty === 'number' && e.qty > 0) : [],
    prices: r.prices && typeof r.prices === 'object' ? Object.fromEntries(Object.entries(r.prices).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0)) : {},
    checked: Array.isArray(r.checked) ? r.checked.filter((x) => typeof x === 'string') : [],
    useStock: r.useStock !== false, reorder: r.reorder !== false,
    store: r.store === 'bauhaus' || r.store === 'hornbach' || r.store === 'toom' || r.store === 'alle' ? r.store : 'obi',
  };
});
export const useSmart = () => useStore(smartStore);
export const patchSmart = (p: Partial<SmartState>) => smartStore.set((s) => ({ ...s, ...p }));
export const addShopExtra = (e: Omit<ShopExtra, 'id'>) => smartStore.set((s) => ({ ...s, extras: [...s.extras, { ...e, id: uid('ex') }] }));
export const removeShopExtra = (id: string) => smartStore.set((s) => ({ ...s, extras: s.extras.filter((e) => e.id !== id) }));
export const toggleSmartRow = (key: string) => smartStore.set((s) => ({ ...s, checked: s.checked.includes(key) ? s.checked.filter((k) => k !== key) : [...s.checked, key] }));
export const rememberPrice = (key: string, price: number | undefined) => smartStore.set((s) => { const prices = { ...s.prices }; if (price === undefined || !Number.isFinite(price)) delete prices[key]; else prices[key] = price; return { ...s, prices }; });
/** Einkauf erledigt: Listen, eigene Positionen und Haken leeren – die gemerkten Preise bleiben für das nächste Mal. */
/** Einkauf abschließen: nur die Listen des gewählten Bereichs leeren („alle“, „frei“ = ohne bekanntes Projekt, sonst Projekt-ID). */
export function finishShopping(scope = 'alle', knownProject: (id?: string | null) => boolean = () => true, bought?: string[]) {
  const inScope = (l: ShopList) => scope === 'alle' || (scope === 'frei' ? !knownProject(l.projectId) : l.projectId === scope);
  if (bought) {
    // Nur Abgehaktes verschwindet – was noch nicht im Wagen liegt, bleibt auf dem Zettel
    const got = new Set(bought);
    shoppingStore.set((all) => all.flatMap((l) => { if (!inScope(l)) return [l]; const items = l.items.filter((i) => !got.has(rowKey(i.name, i.unit))); return items.length === l.items.length ? [l] : items.length ? [{ ...l, items }] : []; }));
    smartStore.set((s) => ({ ...s, extras: scope === 'alle' ? s.extras.filter((e) => !got.has(rowKey(e.name, e.unit))) : s.extras, checked: s.checked.filter((k) => !got.has(k)) }));
    return;
  }
  shoppingStore.set((all) => all.filter((l) => !inScope(l)));
  smartStore.set((s) => ({ ...s, extras: scope === 'alle' ? [] : s.extras, checked: [] }));
}
