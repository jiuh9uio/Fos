/** Eigene Produktfotos für den Einkaufszettel: klein gerechnet, lokal gespeichert (Artikel-ID → Bild). */
import { createStore, useStore } from './storage';

/** Kantenlänge, auf die ein Foto verkleinert wird – genug für die Vorschau, klein im Speicher. */
export const PRODUCT_IMAGE_MAX = 320;
export const productImageStore = createStore<Record<string, string>>('wp.shop.bilder', {}, (raw) => (raw && typeof raw === 'object' && !Array.isArray(raw)
  ? Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([, v]) => typeof v === 'string' && v.startsWith('data:image/')) as [string, string][])
  : {}));
export const useProductImages = () => useStore(productImageStore);
export const setProductImage = (id: string, src: string) => productImageStore.set((all) => ({ ...all, [id]: src }));
/** Quelle eines aus dem Internet übernommenen Bildes (Artikel-ID → Text und Seite). */
export interface ImageCredit { text: string; page: string }
export const productCreditStore = createStore<Record<string, ImageCredit>>('wp.shop.bildquelle', {}, (raw) => (raw && typeof raw === 'object' && !Array.isArray(raw)
  ? Object.fromEntries(Object.entries(raw as Record<string, ImageCredit>).filter(([, v]) => v && typeof v.text === 'string' && typeof v.page === 'string' && v.page.startsWith('https://')))
  : {}));
export const useProductCredits = () => useStore(productCreditStore);
const dropCredit = (id: string) => productCreditStore.set((all) => { const n = { ...all }; delete n[id]; return n; });
/** Bild aus dem Internet übernehmen – mit Quellenangabe. */
export const setProductImageFrom = (id: string, src: string, credit: ImageCredit) => { setProductImage(id, src); productCreditStore.set((all) => ({ ...all, [id]: credit })); };
export const removeProductImage = (id: string) => { productImageStore.set((all) => { const n = { ...all }; delete n[id]; return n; }); dropCredit(id); };
/** Eigenes Foto: ersetzt ein übernommenes Bild samt Quellenangabe. */
export const setOwnProductImage = (id: string, src: string) => { setProductImage(id, src); dropCredit(id); };
/** Bildersuche im Browser – die App lädt selbst keine fremden Bilder. */
export const imageSearchUrl = (name: string) => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(name)}`;
