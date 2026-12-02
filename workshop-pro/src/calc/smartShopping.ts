/**
 * Smarter Einkauf: führt alle Einkaufslisten, eigene Positionen und Nachbestellungen aus dem Lager zu einer
 * Gesamtliste zusammen. Gleiche Artikel werden addiert (auch wenn sie in verschiedenen Vorhaben oder Gruppen stehen),
 * vorhandener Lagerbestand wird abgezogen, die Liste ist nach Abteilungen des Baumarkts sortiert und rechnet mit
 * gemerkten Preisen. Reine Logik ohne Oberfläche.
 */
import type { ShopItem } from './shopping';

export interface SmartSource { title: string; qty: number }
export interface SmartRow {
  key: string;
  dept: string;
  name: string;
  unit: string;
  /** Bedarf aus allen Quellen */
  need: number;
  /** davon im Lager vorhanden (abgezogen) */
  fromStock: number;
  /** zu kaufen */
  buy: number;
  sources: SmartSource[];
  detail: string;
  price?: number;
  sum?: number;
}
export interface StockLike { name: string; unit: string; qty: number; minQty: number; price: number | null }
export interface ManualItem { id: string; name: string; qty: number; unit: string }
export interface SmartInput {
  lists: { title: string; items: ShopItem[] }[];
  manual: ManualItem[];
  stock: StockLike[];
  /** Lagerbestand vom Bedarf abziehen */
  useStock: boolean;
  /** Artikel unter Mindestbestand mit auf die Liste nehmen */
  reorder: boolean;
  /** gemerkte Preise je Artikelschlüssel */
  prices: Record<string, number>;
}
export interface SmartPlan { rows: SmartRow[]; depts: string[]; total: number; missingPrices: number; merged: number; savedByStock: number }

/** Vergleichsform eines Artikelnamens: Groß-/Kleinschreibung, ×/x, Kommas, Leerzeichen und Satzzeichen egal. */
export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/ß/g, 'ss').replace(/[×x*]/g, 'x').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\s*x\s*(?=\d)/g, '$1x').replace(/[^a-z0-9äöü.x]+/g, ' ').trim().replace(/\s+/g, ' ');
}
const UNIT: Record<string, string> = { stk: 'Stück', 'stk.': 'Stück', stück: 'Stück', st: 'Stück', pkg: 'Pakete', paket: 'Pakete', pakete: 'Pakete', pack: 'Pakete', rolle: 'Rollen', rollen: 'Rollen', sack: 'Säcke', säcke: 'Säcke', eimer: 'Eimer', dose: 'Dosen', dosen: 'Dosen', kartusche: 'Kartuschen', kartuschen: 'Kartuschen', m: 'm', lfm: 'm', 'm²': 'm²', m2: 'm²', qm: 'm²', kg: 'kg', l: 'l', liter: 'l', platte: 'Platten', platten: 'Platten' };
export const normalizeUnit = (u: string): string => UNIT[u.trim().toLowerCase()] ?? u.trim();
export const rowKey = (name: string, unit: string) => `${normalizeName(name)}|${normalizeUnit(unit).toLowerCase()}`;

/** Abteilungen in der Reihenfolge eines typischen Gangs durch den Baumarkt. */
export const DEPARTMENTS: { id: string; words: string[] }[] = [
  { id: 'Platten & Holz', words: ['platte', 'gipskarton', 'osb', 'mdf', 'spanplatte', 'multiplex', 'sperrholz', 'leiste', 'latte', 'kantholz', 'diele', 'brett', 'balken', 'holz', 'rückwand', 'hdf'] },
  { id: 'Profile & Metall', words: ['profil', 'cw', 'uw', 'cd', 'ud', 'abhänger', 'verbinder', 'winkel', 'schiene', 'blech', 'rohr', 'stahl'] },
  { id: 'Schrauben, Dübel & Beschläge', words: ['schraube', 'dübel', 'anker', 'nagel', 'niet', 'mutter', 'scheibe', 'scharnier', 'beschlag', 'griff', 'führung', 'auszug', 'bodenträger', 'kantenband', 'umleimer', 'klammer'] },
  { id: 'Boden & Fliesen', words: ['fliese', 'laminat', 'parkett', 'vinyl', 'sockel', 'trittschall', 'unterlage', 'fugenmörtel', 'fliesenkleber', 'fugenkreuz', 'stelzlager', 'terrass', 'pflaster'] },
  { id: 'Farbe, Putz & Spachtel', words: ['farbe', 'lack', 'lasur', 'grundierung', 'tiefengrund', 'spachtel', 'putz', 'tapete', 'kleister', 'krepp', 'fugendeckstreifen', 'fugenband', 'abdeck', 'pinsel', 'rolle farb'] },
  { id: 'Dämmung & Dichtung', words: ['dämm', 'mineralwolle', 'dichtung', 'dichtband', 'silikon', 'acryl', 'trennstreifen', 'folie', 'dampf', 'schaum'] },
  { id: 'Beton, Mörtel & Steine', words: ['beton', 'zement', 'mörtel', 'estrich', 'stein', 'ziegel', 'kies', 'sand', 'schotter', 'ausgleichsmasse'] },
  { id: 'Sanitär & Heizung', words: ['armatur', 'siphon', 'eckventil', 'schlauch', 'heizkörper', 'thermostat', 'ventil', 'wc', 'spül', 'fitting', 'hanf', 'teflon'] },
  { id: 'Elektro', words: ['kabel', 'leitung', 'steckdose', 'schalter', 'klemme', 'sicherung', 'leuchte', 'lampe', 'kabelkanal', 'nym'] },
  { id: 'Werkzeug & Verbrauch', words: ['bohrer', 'sägeblatt', 'schleif', 'klinge', 'bit', 'handschuh', 'maske', 'eimer', 'kelle'] },
  { id: 'Garten & Außen', words: ['garten', 'rasen', 'streusalz', 'streugut', 'schnee', 'pflanz', 'blumenerde', 'mulch', 'unkraut', 'gartenschlauch'] },
  { id: 'Reinigung & Arbeitsschutz', words: ['reiniger', 'reinigung', 'müllbeutel', 'müllsack', 'besen', 'lappen', 'schwamm', 'schutzbrille', 'gehörschutz', 'warnweste', 'putztuch'] },
];
export const OTHER_DEPT = 'Sonstiges';
export function departmentOf(name: string, group = ''): string {
  // Abteilung aus der Artikeldatenbank direkt übernehmen
  if (DEPARTMENTS.some((d) => d.id === group)) return group;
  const n = ` ${normalizeName(`${name} ${group}`)} `;
  // spezifischere Treffer zuerst: Schrauben und Dübel vor „Platte“ (Spanplattenschraube), Kleber/Mörtel vor „Fliese“
  const order = [2, 3, 4, 5, 6, 7, 8, 11, 10, 9, 1, 0];
  for (const i of order) if (DEPARTMENTS[i].words.some((w) => n.includes(w))) return DEPARTMENTS[i].id;
  return OTHER_DEPT;
}

/** „3x Silikon weiß“, „2 Rollen Malerkrepp“, „5 m Kabelkanal“, „Pinsel“ → Menge, Einheit, Name. */
export function parseQuick(text: string): { qty: number; unit: string; name: string } | null {
  const t = text.trim().replace(/\s+/g, ' ');
  if (!t) return null;
  // Menge nur, wenn danach ein Leerzeichen oder „x“ vor einem Wort folgt – „10er Dübel“, „6x60 Schrauben“, „M8“ sind Bezeichnungen
  const m = /^(\d+(?:[.,]\d+)?)(?:\s*(?:x|×|\*)\s*(?=[^\d\s])|\s+)(.*)$/i.exec(t);
  if (!m) return { qty: 1, unit: 'Stück', name: t };
  // „4 mm Bohrer“, „6 cm Rohr“: Maßangabe, keine Menge
  if (/^(mm|cm|zoll|")(\s|$)/i.test(m[2].trim())) return { qty: 1, unit: 'Stück', name: t };
  const qty = Number(m[1].replace(',', '.'));
  const rest = m[2].trim();
  if (!rest || !(qty > 0)) return null;
  const [first, ...more] = rest.split(' ');
  const unit = UNIT[first.toLowerCase()];
  if (unit && more.length > 0) return { qty, unit, name: more.join(' ') };
  return { qty, unit: 'Stück', name: rest };
}

const round = (v: number) => Math.round(v * 100) / 100;

export function smartPlan(i: SmartInput): SmartPlan {
  const rows = new Map<string, SmartRow>();
  let positions = 0;
  const add = (name: string, unit: string, qty: number, source: string, group: string, detail: string, price?: number) => {
    if (!(qty > 0)) return;
    positions++;
    const key = rowKey(name, unit);
    const have = rows.get(key);
    if (have) {
      have.need = round(have.need + qty);
      const s = have.sources.find((x) => x.title === source);
      if (s) s.qty = round(s.qty + qty); else have.sources.push({ title: source, qty });
      if (have.price === undefined && price !== undefined) have.price = price;
    } else rows.set(key, { key, dept: departmentOf(name, group), name, unit: normalizeUnit(unit), need: round(qty), fromStock: 0, buy: 0, sources: [{ title: source, qty }], detail, price });
  };
  for (const l of i.lists) for (const it of l.items) add(it.name, it.unit, it.qty, l.title, it.group, it.detail, typeof it.price === 'number' && it.price >= 0 ? it.price : undefined);
  for (const m of i.manual) add(m.name, m.unit, m.qty, 'Eigene Position', '', '');
  const projectKeys = new Set(rows.keys());
  let savedByStock = 0;
  for (const a of i.stock) {
    const key = rowKey(a.name, a.unit), row = rows.get(key);
    if (i.useStock && row && projectKeys.has(key) && a.qty > 0) {
      // nur abziehen, was über dem Mindestbestand liegt – der soll im Lager bleiben
      const free = Math.max(0, a.qty - Math.max(0, a.minQty));
      // mehrere Lagerartikel gleichen Namens/gleicher Einheit: Bestände zusammenzählen
      const before = row.fromStock;
      row.fromStock = round(Math.min(row.need, before + free));
      if (row.price === undefined && a.price !== null && a.price >= 0) row.price = a.price;
      if (typeof row.price === 'number') savedByStock += (row.fromStock - before) * row.price;
    }
    if (i.reorder && a.minQty > 0 && a.qty < a.minQty) add(a.name, a.unit, round(a.minQty - a.qty), 'Lager: Mindestbestand', a.name, 'fehlt bis zum Mindestbestand', a.price !== null && a.price >= 0 ? a.price : undefined);
  }
  let total = 0, missingPrices = 0;
  const list = [...rows.values()].map((r) => {
    const buy = round(Math.max(0, r.need - r.fromStock));
    // selbst eingetragener Preis im Gesamtzettel geht vor
    const price = i.prices[r.key] ?? r.price;
    const sum = typeof price === 'number' ? round(buy * price) : undefined;
    if (buy > 0) { if (sum === undefined) missingPrices++; else total += sum; }
    return { ...r, buy, price, sum };
  });
  const order = [...DEPARTMENTS.map((d) => d.id), OTHER_DEPT];
  list.sort((a, b) => order.indexOf(a.dept) - order.indexOf(b.dept) || a.name.localeCompare(b.name, 'de'));
  return { rows: list, depts: order.filter((d) => list.some((r) => r.dept === d)), total: round(total), missingPrices, merged: positions - list.length, savedByStock: round(savedByStock) };
}

export function smartText(plan: SmartPlan): string {
  const f = (v: number) => String(v).replace('.', ',');
  return ['Einkaufsliste', ...plan.depts.flatMap((d) => ['', `${d}:`, ...plan.rows.filter((r) => r.dept === d && r.buy > 0).map((r) => `☐ ${f(r.buy)} ${r.unit} – ${r.name}`)])].join('\n');
}

export type StoreId = 'obi' | 'bauhaus' | 'hornbach' | 'toom' | 'alle';
export const STORES: { id: StoreId; label: string; site: string }[] = [
  { id: 'obi', label: 'OBI', site: 'obi.de' }, { id: 'bauhaus', label: 'Bauhaus', site: 'bauhaus.info' }, { id: 'hornbach', label: 'Hornbach', site: 'hornbach.de' }, { id: 'toom', label: 'toom', site: 'toom.de' }, { id: 'alle', label: 'alle Märkte', site: '' },
];
/** Suche nach dem Artikel im gewählten Markt – über die Websuche, weil die Märkte keine offene Suchschnittstelle bieten. */
export function storeSearchUrl(name: string, store: StoreId): string {
  const s = STORES.find((x) => x.id === store) ?? STORES[0];
  return `https://www.google.com/search?q=${encodeURIComponent(`${s.site ? `site:${s.site} ` : ''}${name}${s.site ? '' : ' Baumarkt Preis'}`)}`;
}
