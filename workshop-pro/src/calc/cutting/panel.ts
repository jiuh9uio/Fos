/**
 * Plattenzuschnitt – zweidimensionale Guillotine-Optimierung.
 *
 * Verfahren: Freirechteck-Heuristik mit Guillotine-Teilung. Jedes Teil wird in die Ecke eines
 * freien Rechtecks gelegt; der Rest wird durch genau zwei durchgehende Schnitte in zwei neue
 * freie Rechtecke geteilt. Dadurch ist jeder Plan mit einer Formatkreissäge / Plattensäge
 * (nur durchgehende Schnitte) tatsächlich ausführbar, und die Schnittfolge ergibt sich direkt.
 *
 * Schnittfuge: Zwischen Teil und jedem Nachbarrechteck liegt genau eine Fugenbreite `kerf`.
 * Besäumung: Der nutzbare Bereich ist die Rohplatte abzüglich `trim` an allen vier Kanten.
 *
 * Koordinaten: x entlang der Plattenlänge, y entlang der Plattenbreite, Ursprung = Plattenecke, in mm.
 * Faser/Dekor läuft entlang der Plattenlänge (x).
 *
 * Es werden mehrere Strategien (Sortierung × Teilungsregel × Platzwahl) gerechnet und verglichen.
 * Das ist eine Heuristik: gefunden wird ein guter, nicht garantiert der mathematisch optimale Plan.
 */
import { EPS, isNum } from '../../core/num';

/** egal = frei drehbar · laengs = Teillänge parallel zur Plattenlänge · quer = Teillänge quer dazu */
export type Grain = 'egal' | 'laengs' | 'quer';

export interface PartSpec {
  id: string;
  name: string;
  length: number;
  width: number;
  qty: number;
  grain: Grain;
}

export interface StockSpec {
  id: string;
  name: string;
  length: number;
  width: number;
  /** verfügbare Stückzahl; null = unbegrenzt */
  qty: number | null;
  /** Nettopreis je Platte (optional) */
  price?: number | null;
  /** Reststück aus dem Lager – wird bevorzugt verwendet */
  remnant?: boolean;
}

export interface PanelOptions {
  kerf: number;
  trim: number;
  /** Mindestmaße, ab denen ein freies Rechteck als verwertbares Reststück zählt */
  minRemnantLength: number;
  minRemnantWidth: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Placement extends Rect {
  partId: string;
  name: string;
  /** Nummer „Position.Exemplar“, z. B. 3.2 */
  label: string;
  rotated: boolean;
}

export interface Cut {
  seq: number;
  /** Mittellinie der Schnittfuge */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SheetLayout {
  stockId: string;
  stockName: string;
  length: number;
  width: number;
  price: number | null;
  remnant: boolean;
  placements: Placement[];
  cuts: Cut[];
  /** alle verbleibenden freien Rechtecke */
  free: Rect[];
  /** davon verwertbare Reststücke (≥ Mindestmaß) */
  remnants: Rect[];
  partsArea: number;
}

export interface PanelStats {
  sheetCount: number;
  stockArea: number;
  partsArea: number;
  /** partsArea / stockArea */
  utilization: number;
  wasteArea: number;
  remnantArea: number;
  /** Verschnitt ohne verwertbare Reste */
  scrapArea: number;
  totalCutLength: number;
  totalCost: number | null;
  /** Kostenanteil des Verschnitts (inkl. Reste) */
  wasteCost: number | null;
  placedCount: number;
  unplacedCount: number;
}

export interface Unplaced {
  partId: string;
  name: string;
  qty: number;
  reason: string;
}

export interface PanelResult {
  strategy: string;
  sheets: SheetLayout[];
  unplaced: Unplaced[];
  stats: PanelStats;
}

export interface PanelSolution {
  best: PanelResult | null;
  /** bis zu drei unterschiedliche Varianten, beste zuerst */
  variants: PanelResult[];
  errors: string[];
  /** Theoretische Untergrenze der Plattenzahl (reine Flächenbetrachtung), nur bei genau einem Format */
  lowerBoundSheets: number | null;
}

interface Item {
  partId: string;
  name: string;
  label: string;
  length: number;
  width: number;
  grain: Grain;
}

type SortKey = 'flaeche' | 'laengsteSeite' | 'breite' | 'umfang';
type SplitRule = 'horizontal' | 'vertikal' | 'groessterRest';
type FitRule = 'flaeche' | 'kurzeSeite';

interface Strategy {
  sort: SortKey;
  split: SplitRule;
  fit: FitRule;
}

const SORT_LABEL: Record<SortKey, string> = {
  flaeche: 'Fläche',
  laengsteSeite: 'längste Seite',
  breite: 'Breite',
  umfang: 'Umfang',
};
const SPLIT_LABEL: Record<SplitRule, string> = {
  horizontal: 'Längsschnitte zuerst',
  vertikal: 'Querschnitte zuerst',
  groessterRest: 'größtes Reststück',
};

function sortItems(items: Item[], key: SortKey): Item[] {
  const val = (i: Item): number => {
    switch (key) {
      case 'flaeche': return i.length * i.width;
      case 'laengsteSeite': return Math.max(i.length, i.width) * 1e6 + Math.min(i.length, i.width);
      case 'breite': return Math.min(i.length, i.width) * 1e6 + Math.max(i.length, i.width);
      case 'umfang': return i.length + i.width;
    }
  };
  return [...items].sort((a, b) => val(b) - val(a));
}

/** Zulässige Ausrichtungen eines Teils als [Ausdehnung in x, Ausdehnung in y, gedreht]. */
export function orientations(length: number, width: number, grain: Grain): [number, number, boolean][] {
  if (grain === 'laengs') return [[length, width, false]];
  if (grain === 'quer') return [[width, length, true]];
  if (Math.abs(length - width) < EPS) return [[length, width, false]];
  return [[length, width, false], [width, length, true]];
}

interface PackedSheet {
  placements: Placement[];
  cuts: Cut[];
  free: Rect[];
  placedIdx: number[];
  partsArea: number;
}

/** Belegt eine einzelne Platte mit möglichst vielen der übergebenen Teile (Reihenfolge = Priorität). */
function packSheet(stock: StockSpec, items: Item[], opt: PanelOptions, s: Strategy): PackedSheet {
  const k = opt.kerf;
  // Reststücke haben bereits gesägte Kanten – nicht noch einmal besäumen
  const trim = stock.remnant ? 0 : opt.trim;
  const free: Rect[] = [
    { x: trim, y: trim, w: stock.length - 2 * trim, h: stock.width - 2 * trim },
  ];
  const placements: Placement[] = [];
  const cuts: Cut[] = [];
  const placedIdx: number[] = [];
  let partsArea = 0;
  if (free[0].w <= 0 || free[0].h <= 0) return { placements, cuts, free: [], placedIdx, partsArea };

  items.forEach((item, idx) => {
    let best: { fi: number; w: number; h: number; rot: boolean; score: number } | null = null;
    for (let fi = 0; fi < free.length; fi++) {
      const f = free[fi];
      for (const [w, h, rot] of orientations(item.length, item.width, item.grain)) {
        if (w > f.w + EPS || h > f.h + EPS) continue;
        const score = s.fit === 'flaeche' ? f.w * f.h - w * h : Math.min(f.w - w, f.h - h);
        if (!best || score < best.score - EPS) best = { fi, w, h, rot, score };
      }
    }
    if (!best) return;
    const f = free[best.fi];
    const { w, h } = best;
    placements.push({ partId: item.partId, name: item.name, label: item.label, x: f.x, y: f.y, w, h, rotated: best.rot });
    placedIdx.push(idx);
    partsArea += w * h;

    const restW = f.w - w; // Rest rechts neben dem Teil
    const restH = f.h - h; // Rest oberhalb des Teils
    let horizontal: boolean;
    if (s.split === 'horizontal') horizontal = true;
    else if (s.split === 'vertikal') horizontal = false;
    else {
      // Teilung wählen, bei der das größere der beiden Restrechtecke maximal wird
      const hMax = Math.max(f.w * Math.max(restH - k, 0), Math.max(restW - k, 0) * h);
      const vMax = Math.max(Math.max(restW - k, 0) * f.h, w * Math.max(restH - k, 0));
      horizontal = hMax >= vMax;
    }
    const right: Rect = { x: f.x + w + k, y: f.y, w: restW - k, h: horizontal ? h : f.h };
    const top: Rect = { x: f.x, y: f.y + h + k, w: horizontal ? f.w : w, h: restH - k };

    // Schnittfolge: erst der durchgehende Schnitt über das ganze freie Rechteck, dann der kurze.
    const cutH = (len: number): Cut => ({ seq: 0, x1: f.x, y1: f.y + h + k / 2, x2: f.x + len, y2: f.y + h + k / 2 });
    const cutV = (len: number): Cut => ({ seq: 0, x1: f.x + w + k / 2, y1: f.y, x2: f.x + w + k / 2, y2: f.y + len });
    const ordered: Cut[] = [];
    if (horizontal) {
      if (restH > EPS) ordered.push(cutH(f.w));
      if (restW > EPS) ordered.push(cutV(h));
    } else {
      if (restW > EPS) ordered.push(cutV(f.h));
      if (restH > EPS) ordered.push(cutH(w));
    }
    for (const c of ordered) cuts.push({ ...c, seq: cuts.length + 1 });

    free.splice(best.fi, 1);
    if (right.w > EPS && right.h > EPS) free.push(right);
    if (top.w > EPS && top.h > EPS) free.push(top);
  });
  return { placements, cuts, free, placedIdx, partsArea };
}

function isRemnant(r: Rect, opt: PanelOptions): boolean {
  const long = Math.max(r.w, r.h);
  const short = Math.min(r.w, r.h);
  const minL = Math.max(opt.minRemnantLength, opt.minRemnantWidth);
  const minS = Math.min(opt.minRemnantLength, opt.minRemnantWidth);
  return long >= minL - EPS && short >= minS - EPS;
}

function runStrategy(parts: PartSpec[], stocks: StockSpec[], opt: PanelOptions, s: Strategy): PanelResult {
  let items: Item[] = [];
  parts.forEach((p, pi) => {
    for (let n = 1; n <= p.qty; n++)
      items.push({ partId: p.id, name: p.name, label: `${pi + 1}.${n}`, length: p.length, width: p.width, grain: p.grain });
  });
  items = sortItems(items, s.sort);
  const left = new Map<string, number>(stocks.map((st) => [st.id, st.qty === null ? Infinity : st.qty]));
  const sheets: SheetLayout[] = [];

  while (items.length > 0) {
    let best: { stock: StockSpec; packed: PackedSheet; score: number } | null = null;
    for (const stock of stocks) {
      if ((left.get(stock.id) ?? 0) <= 0) continue;
      const packed = packSheet(stock, items, opt, s);
      if (packed.placedIdx.length === 0) continue;
      const area = stock.length * stock.width;
      // Reststücke aus dem Lager werden bevorzugt aufgebraucht; sonst zählt die Flächenausnutzung.
      const score = packed.partsArea / area + (stock.remnant ? 10 : 0);
      if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) <= 1e-9 && area < best.stock.length * best.stock.width))
        best = { stock, packed, score };
    }
    if (!best) break;
    const { stock, packed } = best;
    left.set(stock.id, (left.get(stock.id) ?? 0) - 1);
    const taken = new Set(packed.placedIdx);
    items = items.filter((_, i) => !taken.has(i));
    sheets.push({
      stockId: stock.id,
      stockName: stock.name,
      length: stock.length,
      width: stock.width,
      price: isNum(stock.price) ? stock.price : null,
      remnant: !!stock.remnant,
      placements: packed.placements,
      cuts: packed.cuts,
      free: packed.free,
      remnants: packed.free.filter((r) => isRemnant(r, opt)),
      partsArea: packed.partsArea,
    });
  }

  const unplacedMap = new Map<string, Unplaced>();
  for (const it of items) {
    const u = unplacedMap.get(it.partId);
    if (u) u.qty += 1;
    else {
      const fitsAny = stocks.some((st) =>
        orientations(it.length, it.width, it.grain).some(
          ([w, h]) => w <= st.length - 2 * opt.trim + EPS && h <= st.width - 2 * opt.trim + EPS,
        ),
      );
      unplacedMap.set(it.partId, {
        partId: it.partId,
        name: it.name,
        qty: 1,
        reason: fitsAny ? 'Nicht genügend Platten verfügbar' : 'Teil passt (mit Besäumung/Faserrichtung) auf kein Plattenformat',
      });
    }
  }

  const stockArea = sheets.reduce((a, sh) => a + sh.length * sh.width, 0);
  const partsArea = sheets.reduce((a, sh) => a + sh.partsArea, 0);
  const remnantArea = sheets.reduce((a, sh) => a + sh.remnants.reduce((b, r) => b + r.w * r.h, 0), 0);
  const allPriced = sheets.length > 0 && sheets.every((sh) => sh.price !== null);
  const totalCost = allPriced ? sheets.reduce((a, sh) => a + (sh.price as number), 0) : null;
  const wasteCost = allPriced
    ? sheets.reduce((a, sh) => a + (sh.price as number) * (1 - sh.partsArea / (sh.length * sh.width)), 0)
    : null;
  const placedCount = sheets.reduce((a, sh) => a + sh.placements.length, 0);
  return {
    strategy: `Sortierung nach ${SORT_LABEL[s.sort]}, ${SPLIT_LABEL[s.split]}`,
    sheets,
    unplaced: [...unplacedMap.values()],
    stats: {
      sheetCount: sheets.length,
      stockArea,
      partsArea,
      utilization: stockArea > 0 ? partsArea / stockArea : 0,
      wasteArea: stockArea - partsArea,
      remnantArea,
      scrapArea: stockArea - partsArea - remnantArea,
      totalCutLength: sheets.reduce((a, sh) => a + sh.cuts.reduce((b, c) => b + Math.abs(c.x2 - c.x1) + Math.abs(c.y2 - c.y1), 0), 0),
      totalCost,
      wasteCost,
      placedCount,
      unplacedCount: items.length,
    },
  };
}

export function validatePanelInput(parts: PartSpec[], stocks: StockSpec[], opt: PanelOptions): string[] {
  const e: string[] = [];
  if (!isNum(opt.kerf) || opt.kerf < 0) e.push('Schnittfuge muss ≥ 0 sein.');
  if (!isNum(opt.trim) || opt.trim < 0) e.push('Besäumzugabe muss ≥ 0 sein.');
  if (!isNum(opt.minRemnantLength) || !isNum(opt.minRemnantWidth) || opt.minRemnantLength < 0 || opt.minRemnantWidth < 0)
    e.push('Mindestmaße für Reststücke müssen ≥ 0 sein.');
  if (stocks.length === 0) e.push('Mindestens eine Rohplatte anlegen.');
  stocks.forEach((s, i) => {
    const n = s.name || `Rohplatte ${i + 1}`;
    if (!isNum(s.length) || !isNum(s.width) || s.length <= 0 || s.width <= 0) e.push(`${n}: Länge und Breite müssen > 0 sein.`);
    else if (isNum(opt.trim) && (s.length - 2 * opt.trim <= 0 || s.width - 2 * opt.trim <= 0)) e.push(`${n}: Besäumzugabe ist größer als die Platte.`);
    if (s.qty !== null && (!Number.isInteger(s.qty) || s.qty < 0)) e.push(`${n}: Anzahl muss eine ganze Zahl ≥ 0 sein (leer = unbegrenzt).`);
    if (s.price != null && (!isNum(s.price) || s.price < 0)) e.push(`${n}: Preis muss ≥ 0 sein.`);
  });
  if (parts.length === 0) e.push('Mindestens ein Werkstück anlegen.');
  parts.forEach((p, i) => {
    const n = p.name || `Werkstück ${i + 1}`;
    if (!isNum(p.length) || !isNum(p.width) || p.length <= 0 || p.width <= 0) e.push(`${n}: Länge und Breite müssen > 0 sein.`);
    if (!Number.isInteger(p.qty) || p.qty < 1) e.push(`${n}: Anzahl muss eine ganze Zahl ≥ 1 sein.`);
  });
  const total = parts.reduce((a, p) => a + (Number.isInteger(p.qty) ? p.qty : 0), 0);
  if (total > 2000) e.push('Zu viele Einzelteile (max. 2000 je Berechnung).');
  return e;
}

/** Rangfolge: alles platziert → geringste Kosten bzw. Plattenfläche → weniger Platten → mehr verwertbare Reste. */
function compareResults(a: PanelResult, b: PanelResult): number {
  if (a.stats.unplacedCount !== b.stats.unplacedCount) return a.stats.unplacedCount - b.stats.unplacedCount;
  if (a.stats.totalCost !== null && b.stats.totalCost !== null && Math.abs(a.stats.totalCost - b.stats.totalCost) > 1e-9)
    return a.stats.totalCost - b.stats.totalCost;
  if (Math.abs(a.stats.stockArea - b.stats.stockArea) > EPS) return a.stats.stockArea - b.stats.stockArea;
  if (a.stats.sheetCount !== b.stats.sheetCount) return a.stats.sheetCount - b.stats.sheetCount;
  if (Math.abs(a.stats.remnantArea - b.stats.remnantArea) > EPS) return b.stats.remnantArea - a.stats.remnantArea;
  return a.stats.totalCutLength - b.stats.totalCutLength;
}

export function optimizePanels(parts: PartSpec[], stocks: StockSpec[], opt: PanelOptions): PanelSolution {
  const errors = validatePanelInput(parts, stocks, opt);
  if (errors.length) return { best: null, variants: [], errors, lowerBoundSheets: null };

  const results: PanelResult[] = [];
  const sorts: SortKey[] = ['flaeche', 'laengsteSeite', 'breite', 'umfang'];
  const splits: SplitRule[] = ['horizontal', 'vertikal', 'groessterRest'];
  const fits: FitRule[] = ['flaeche', 'kurzeSeite'];
  for (const sort of sorts) for (const split of splits) for (const fit of fits) results.push(runStrategy(parts, stocks, opt, { sort, split, fit }));
  results.sort(compareResults);

  const variants: PanelResult[] = [];
  const seen = new Set<string>();
  for (const r of results) {
    const key = r.sheets
      .map((sh) => sh.stockId + ':' + sh.placements.map((p) => `${p.partId}@${Math.round(p.x)},${Math.round(p.y)},${p.rotated ? 1 : 0}`).sort().join('|'))
      .join('#');
    if (seen.has(key)) continue;
    seen.add(key);
    variants.push(r);
    if (variants.length === 3) break;
  }

  let lowerBoundSheets: number | null = null;
  if (stocks.length === 1) {
    const usable = (stocks[0].length - 2 * opt.trim) * (stocks[0].width - 2 * opt.trim);
    const area = parts.reduce((a, p) => a + p.length * p.width * p.qty, 0);
    lowerBoundSheets = Math.ceil(area / usable - 1e-9);
  }
  return { best: variants[0] ?? null, variants, errors: [], lowerBoundSheets };
}
