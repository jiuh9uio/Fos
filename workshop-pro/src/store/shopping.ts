/** Einkaufszettel: Listen aus allen Modulen, gesammelt für einen Einkauf (lokal, im Backup enthalten). */
import type { ShopItem } from '../calc/shopping';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

export interface ShopList { id: string; title: string; source: string; items: ShopItem[]; addedAt: string; checked: string[]; /** zugeordneter Raum (Modul Räume) */ roomId?: string | null }
const valid = (l: unknown): l is ShopList => {
  const x = l as ShopList;
  return !!x && typeof x.id === 'string' && typeof x.title === 'string' && Array.isArray(x.items);
};
export const shoppingStore = createStore<ShopList[]>('wp.shopping', [], (raw) => (Array.isArray(raw) ? raw.filter(valid).map((l) => ({ ...l, checked: Array.isArray(l.checked) ? l.checked : [] })) : []));
export const useShopping = () => useStore(shoppingStore);

/** Legt die Liste auf den Einkaufszettel; eine Liste gleicher Herkunft und gleichen (oder erweiterten) Titels wird ersetzt. */
export function putOnShoppingList(title: string, source: string, items: ShopItem[]): ShopList {
  const entry: ShopList = { id: uid('ek'), title, source, items: items.map((i) => ({ ...i })), addedAt: new Date().toISOString(), checked: [] };
  // Beim Ersetzen bleiben Raumzuordnung und bereits eingetragene Preise erhalten
  shoppingStore.set((all) => {
    // dieselbe Liste – oder ein Vorhaben, das inzwischen um Bauteile erweitert wurde (Titel beginnt gleich): ersetzen statt doppelt führen
    const old = all.find((l) => l.source === source && (l.title === title || title.startsWith(`${l.title},`) || l.title.startsWith(`${title},`)));
    if (old) {
      entry.roomId = old.roomId;
      entry.items = entry.items.map((i) => ({ ...i, price: i.price ?? old.items.find((o) => o.name === i.name && o.unit === i.unit)?.price }));
    }
    return [entry, ...all.filter((l) => l !== old)];
  });
  return entry;
}
export const removeShopList = (id: string) => shoppingStore.set((all) => all.filter((l) => l.id !== id));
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
export function finishShopping() { shoppingStore.set([]); smartStore.set((s) => ({ ...s, extras: [], checked: [] })); }
