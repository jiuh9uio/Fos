/** Läden für den Einkaufszettel: feste Vorschläge plus eigene Läden (lokal gespeichert, im Backup enthalten). */
import { createStore, useStore } from './storage';

/** Vorschläge – nur Namen, keine Angaben zu Sortiment, Preisen oder Öffnungszeiten. */
export const SHOP_PRESETS: { name: string; kind: string }[] = [
  { name: 'OBI', kind: 'Baumarkt' },
  { name: 'Bauhaus', kind: 'Baumarkt' },
  { name: 'Hornbach', kind: 'Baumarkt' },
  { name: 'toom', kind: 'Baumarkt' },
  { name: 'Leitermann', kind: 'Baumarkt' },
  { name: 'Würth', kind: 'Fachhandel' },
  { name: 'FEGA & Schmitt', kind: 'Elektro-Großhandel' },
  { name: 'Großhandel', kind: 'Fachhandel' },
  { name: 'Internet', kind: 'online bestellen' },
];
export const SHOP_NAME_MAX = 40;
const clean = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, SHOP_NAME_MAX) : '');
const same = (a: string, b: string) => a.toLocaleLowerCase('de') === b.toLocaleLowerCase('de');

export const shopsStore = createStore<string[]>('wp.shops', [], (raw) => {
  const out: string[] = [];
  for (const x of Array.isArray(raw) ? raw : []) { const n = clean(x); if (n && !out.some((o) => same(o, n)) && !SHOP_PRESETS.some((p) => same(p.name, n))) out.push(n); }
  return out;
});
export const useOwnShops = () => useStore(shopsStore);
/** Alle wählbaren Läden: Vorschläge, dann die eigenen. */
export const allShops = (own: string[]): string[] => [...SHOP_PRESETS.map((p) => p.name), ...own];
/** Eigenen Laden anlegen; gibt den Namen zurück, unter dem er wählbar ist (bei Dubletten den vorhandenen), oder '' bei leerer Eingabe. */
export function addShop(name: string): string {
  const n = clean(name);
  if (!n) return '';
  const have = allShops(shopsStore.get()).find((x) => same(x, n));
  if (have) return have;
  shopsStore.set((all) => [...all, n]);
  return n;
}
export const removeShop = (name: string) => shopsStore.set((all) => all.filter((x) => x !== name));
