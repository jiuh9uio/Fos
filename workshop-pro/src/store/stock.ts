/** Material- und Lagerverwaltung: Artikel, Bestandsbuchungen mit Historie, Bestellvorschlag. */
import { today } from '../calc/maintenance';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

export interface Article {
  id: string;
  number: string;
  name: string;
  category: string;
  location: string;
  unit: string;
  qty: number;
  minQty: number;
  price: number | null;
  supplier: string;
  notes: string;
}
export interface Movement { id: string; articleId: string; date: string; delta: number; reason: string; ref: string; balance: number }
export interface StockDb { articles: Article[]; movements: Movement[]; counter: number }

export const STOCK_CATEGORIES = ['Schrauben & Befestigung', 'Holz & Platten', 'Beschläge', 'Elektromaterial', 'Sanitär & Heizung', 'Farben & Chemie', 'Schleif- & Verbrauchsmittel', 'Ersatzteile', 'Sonstiges'];

export const stockStore = createStore<StockDb>('wp.stock', { articles: [], movements: [], counter: 0 }, (raw) => {
  const r = (raw ?? {}) as Partial<StockDb>;
  return {
    articles: Array.isArray(r.articles) ? r.articles.filter((a) => a && typeof a.id === 'string') : [],
    movements: Array.isArray(r.movements) ? r.movements.filter((m) => m && typeof m.articleId === 'string') : [],
    counter: typeof r.counter === 'number' ? r.counter : 0,
  };
});
export const useStock = () => useStore(stockStore);

export function addArticle(name: string): Article {
  let created!: Article;
  stockStore.set((db) => {
    const n = db.counter + 1;
    created = { id: uid('art'), number: `ART-${String(n).padStart(4, '0')}`, name: name.trim() || 'Neuer Artikel', category: STOCK_CATEGORIES[0], location: '', unit: 'Stk.', qty: 0, minQty: 0, price: null, supplier: '', notes: '' };
    return { ...db, articles: [...db.articles, created], counter: n };
  });
  return created;
}
/** Stammdaten ändern – der Bestand wird ausschließlich über Buchungen verändert. */
export const updateArticle = (id: string, p: Partial<Omit<Article, 'qty' | 'id'>>) => stockStore.set((db) => ({ ...db, articles: db.articles.map((a) => (a.id === id ? { ...a, ...p } : a)) }));
export const removeArticle = (id: string) => stockStore.set((db) => ({ ...db, articles: db.articles.filter((a) => a.id !== id), movements: db.movements.filter((m) => m.articleId !== id) }));

/** Bestandsbuchung. Wirft, wenn der Bestand negativ würde oder die Menge ungültig ist. */
export function book(articleId: string, delta: number, reason: string, ref = '', date = today()): Movement {
  if (!Number.isFinite(delta) || delta === 0) throw new Error('Die Buchungsmenge muss eine Zahl ungleich 0 sein.');
  const art = stockStore.get().articles.find((a) => a.id === articleId);
  if (!art) throw new Error('Artikel nicht gefunden.');
  const balance = Math.round((art.qty + delta) * 1000) / 1000;
  if (balance < 0) throw new Error(`Bestand reicht nicht: vorhanden ${art.qty} ${art.unit}, Entnahme ${-delta} ${art.unit}.`);
  const mv: Movement = { id: uid('buc'), articleId, date, delta, reason: reason.trim() || (delta > 0 ? 'Zugang' : 'Entnahme'), ref, balance };
  stockStore.set((db) => ({ ...db, articles: db.articles.map((a) => (a.id === articleId ? { ...a, qty: balance } : a)), movements: [mv, ...db.movements].slice(0, 5000) }));
  return mv;
}

export const stockValue = (articles: Article[]) => articles.reduce((s, a) => s + a.qty * (a.price ?? 0), 0);
/** Artikel unter Mindestbestand mit der Menge, die bis zum Mindestbestand fehlt. */
export const orderList = (articles: Article[]) => articles.filter((a) => a.minQty > 0 && a.qty < a.minQty).map((a) => ({ article: a, missing: Math.round((a.minQty - a.qty) * 1000) / 1000 }));
