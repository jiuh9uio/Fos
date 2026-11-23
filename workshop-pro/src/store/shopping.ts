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

/** Legt die Liste auf den Einkaufszettel; eine Liste gleicher Herkunft und gleichen Titels wird ersetzt. */
export function putOnShoppingList(title: string, source: string, items: ShopItem[]): ShopList {
  const entry: ShopList = { id: uid('ek'), title, source, items: items.map((i) => ({ ...i })), addedAt: new Date().toISOString(), checked: [] };
  // Beim Ersetzen bleiben Raumzuordnung und bereits eingetragene Preise erhalten
  shoppingStore.set((all) => {
    const old = all.find((l) => l.title === title && l.source === source);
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
