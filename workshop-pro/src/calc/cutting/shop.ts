/**
 * Zuschnittplan → Einkaufszettel: zählt, wie viele Stangen bzw. Platten je Sorte gekauft werden müssen.
 * Reststücke aus dem eigenen Lager stehen nicht auf dem Zettel – die sind schon da.
 */
import type { ShopItem } from '../shopping';

export interface CutStockUse { stockId: string; stockName: string; price: number | null; remnant: boolean; detail: string }

export function cutShopItems(used: CutStockUse[], group: string): ShopItem[] {
  const map = new Map<string, ShopItem>();
  for (const u of used) {
    if (u.remnant) continue;
    const key = `${u.stockId}|${u.detail}`;
    const have = map.get(key);
    if (have) have.qty += 1;
    else map.set(key, { key: `z-${key}`, group, name: u.stockName.trim() || group, qty: 1, unit: 'Stk', detail: u.detail, ...(u.price !== null && Number.isFinite(u.price) && u.price > 0 ? { price: u.price } : {}) });
  }
  return [...map.values()];
}
