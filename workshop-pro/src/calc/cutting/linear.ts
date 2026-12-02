/**
 * Leisten- und Balkenzuschnitt – eindimensionale Zuschnittoptimierung.
 *
 * Fugenmodell: n Teile in einer Stange benötigen Σ Länge + (n − 1) · Fuge ≤ nutzbare Länge.
 * Äquivalent (so wird gerechnet): Σ (Länge + Fuge) ≤ nutzbare Länge + Fuge.
 * Nutzbare Länge = Stangenlänge − Anschnitt (Kappschnitt am Stangenanfang).
 *
 * Verfahren (Heuristiken, beste Lösung gewinnt):
 *  1. „Muster-Greedy“: je neue Stange wird per Teilsummen-DP die bestmögliche Füllung gesucht.
 *  2. „First Fit Decreasing“ je Ausgangslänge.
 * Gefunden wird eine gute, nicht garantiert die mathematisch optimale Lösung.
 */
import { EPS, isNum } from '../../core/num';

export interface LinPart { id: string; name: string; length: number; qty: number }
export interface LinStock { id: string; name: string; length: number; qty: number | null; price?: number | null; remnant?: boolean }
export interface LinOptions { kerf: number; minRest: number; trimStart: number }

export interface LinCut { partId: string; name: string; label: string; length: number; start: number }
export interface Bar {
  stockId: string;
  stockName: string;
  length: number;
  price: number | null;
  cuts: LinCut[];
  /** Restlänge am Stangenende nach dem letzten Trennschnitt */
  rest: number;
  restUsable: boolean;
}
export interface LinStats {
  barCount: number;
  stockLength: number;
  partsLength: number;
  utilization: number;
  /** verwertbare Reste (≥ Mindestrestlänge) */
  usableRest: number;
  /** Verlust durch Fugen, Anschnitt und nicht verwertbare Reste */
  scrap: number;
  totalCost: number | null;
  unplacedCount: number;
}
export interface LinResult { method: string; bars: Bar[]; unplaced: { partId: string; name: string; qty: number; reason: string }[]; stats: LinStats }
export interface LinSolution { best: LinResult | null; variants: LinResult[]; errors: string[] }

interface Piece { partId: string; name: string; label: string; length: number }

export function validateLinearInput(parts: LinPart[], stocks: LinStock[], opt: LinOptions): string[] {
  const e: string[] = [];
  if (!isNum(opt.kerf) || opt.kerf < 0) e.push('Schnittfuge muss ≥ 0 sein.');
  if (!isNum(opt.minRest) || opt.minRest < 0) e.push('Mindestrestlänge muss ≥ 0 sein.');
  if (!isNum(opt.trimStart) || opt.trimStart < 0) e.push('Anschnitt muss ≥ 0 sein.');
  else if (isNum(opt.kerf) && opt.trimStart > EPS && opt.trimStart < opt.kerf - EPS) e.push('Anschnitt (inkl. Schnittfuge) muss 0 oder mindestens so groß wie die Schnittfuge sein.');
  if (stocks.length === 0) e.push('Mindestens eine Ausgangslänge anlegen.');
  stocks.forEach((s, i) => {
    const n = s.name || `Ausgangslänge ${i + 1}`;
    if (!isNum(s.length) || s.length <= 0) e.push(`${n}: Länge muss > 0 sein.`);
    if (s.qty !== null && (!Number.isInteger(s.qty) || s.qty < 0)) e.push(`${n}: Anzahl muss eine ganze Zahl ≥ 0 sein (leer = unbegrenzt).`);
    if (s.price != null && (!isNum(s.price) || s.price < 0)) e.push(`${n}: Preis muss ≥ 0 sein.`);
  });
  if (parts.length === 0) e.push('Mindestens ein Werkstück anlegen.');
  parts.forEach((p, i) => {
    const n = p.name || `Werkstück ${i + 1}`;
    if (!isNum(p.length) || p.length <= 0) e.push(`${n}: Länge muss > 0 sein.`);
    if (!Number.isInteger(p.qty) || p.qty < 1) e.push(`${n}: Anzahl muss eine ganze Zahl ≥ 1 sein.`);
  });
  if (parts.reduce((a, p) => a + (Number.isInteger(p.qty) ? p.qty : 0), 0) > 2000) e.push('Zu viele Einzelteile (max. 2000 je Berechnung).');
  return e;
}

/**
 * Teilsummenproblem: Auswahl von Stücken mit maximaler Summe (Länge + Fuge) ≤ Kapazität.
 * Ganzzahlige DP in Schritten von `res` mm. Gewichte werden auf-, die Kapazität abgerundet –
 * die Lösung ist damit immer real ausführbar.
 */
function bestSubset(lengths: number[], kerf: number, capacity: number, res: number): number[] {
  const C = Math.floor((capacity + kerf + EPS) / res);
  if (C <= 0) return [];
  const w = lengths.map((l) => Math.ceil((l + kerf - EPS) / res));
  // Gleiche Stücke bündeln (1, 2, 4, … – jede Anzahl 0…k ist so genau darstellbar): gleiches Ergebnis wie Stück für Stück,
  // aber nur log₂(k) statt k Durchläufe je Länge – 2000 gleiche Leisten rechnen in Millisekunden statt Sekunden.
  const byW = new Map<number, number[]>();
  w.forEach((wi, i) => { const g = byW.get(wi); if (g) g.push(i); else byW.set(wi, [i]); });
  const bundles: { w: number; idx: number[] }[] = [];
  for (const [wi, idx] of byW) {
    let k = idx.length, at = 0;
    for (let m = 1; k > 0; m *= 2) { const take = Math.min(m, k); bundles.push({ w: wi * take, idx: idx.slice(at, at + take) }); at += take; k -= take; }
  }
  const from = new Int32Array(C + 1).fill(-1);
  from[0] = -2;
  let bestC = 0;
  for (let b = 0; b < bundles.length && bestC < C; b++) {
    const wb = bundles[b].w;
    for (let c = C; c >= wb; c--) {
      if (from[c] === -1 && from[c - wb] !== -1) {
        from[c] = b;
        if (c > bestC) bestC = c;
      }
    }
  }
  const chosen: number[] = [];
  let c = bestC;
  while (c > 0) {
    const b = from[c];
    chosen.push(...bundles[b].idx);
    c -= bundles[b].w;
  }
  return chosen;
}

function resolution(values: number[]): number {
  const isMult = (r: number) => values.every((v) => Math.abs(v / r - Math.round(v / r)) < 1e-6);
  if (isMult(1)) return 1;
  if (isMult(0.5)) return 0.5;
  return 0.1;
}

function makeBar(stock: LinStock, pieces: Piece[], opt: LinOptions): Bar {
  let pos = stock.remnant ? 0 : opt.trimStart; // Reststück: Ende ist schon gerade gesägt
  const cuts: LinCut[] = pieces.map((p) => {
    const cut = { partId: p.partId, name: p.name, label: p.label, length: p.length, start: pos };
    pos += p.length + opt.kerf;
    return cut;
  });
  // Nach dem letzten Teil fällt nur dann eine Fuge an, wenn noch Material übrig ist.
  const end = pos - opt.kerf;
  const rest = Math.max(0, stock.length - end - opt.kerf);
  return {
    stockId: stock.id,
    stockName: stock.name,
    length: stock.length,
    price: isNum(stock.price) ? stock.price : null,
    cuts,
    rest,
    restUsable: rest >= opt.minRest - EPS && rest > EPS,
  };
}

function finish(method: string, bars: Bar[], remaining: Piece[], stocks: LinStock[], opt: LinOptions): LinResult {
  const stockLength = bars.reduce((a, b) => a + b.length, 0);
  const partsLength = bars.reduce((a, b) => a + b.cuts.reduce((x, c) => x + c.length, 0), 0);
  const usableRest = bars.reduce((a, b) => a + (b.restUsable ? b.rest : 0), 0);
  const allPriced = bars.length > 0 && bars.every((b) => b.price !== null);
  const map = new Map<string, { partId: string; name: string; qty: number; reason: string }>();
  for (const p of remaining) {
    const u = map.get(p.partId);
    if (u) u.qty += 1;
    else {
      const fits = stocks.some((s) => p.length <= s.length - (s.remnant ? 0 : opt.trimStart) + EPS);
      map.set(p.partId, { partId: p.partId, name: p.name, qty: 1, reason: fits ? 'Nicht genügend Stangen verfügbar' : 'Teil ist länger als jede Ausgangslänge' });
    }
  }
  return {
    method,
    bars,
    unplaced: [...map.values()],
    stats: {
      barCount: bars.length,
      stockLength,
      partsLength,
      utilization: stockLength > 0 ? partsLength / stockLength : 0,
      usableRest,
      scrap: stockLength - partsLength - usableRest,
      totalCost: allPriced ? bars.reduce((a, b) => a + (b.price as number), 0) : null,
      unplacedCount: remaining.length,
    },
  };
}

function expand(parts: LinPart[]): Piece[] {
  const pieces: Piece[] = [];
  parts.forEach((p, pi) => {
    for (let n = 1; n <= p.qty; n++) pieces.push({ partId: p.id, name: p.name, label: `${pi + 1}.${n}`, length: p.length });
  });
  return pieces.sort((a, b) => b.length - a.length);
}

function patternGreedy(parts: LinPart[], stocks: LinStock[], opt: LinOptions): LinResult {
  let pieces = expand(parts);
  const res = resolution([opt.kerf, opt.trimStart, ...stocks.map((s) => s.length), ...parts.map((p) => p.length)]);
  const left = new Map(stocks.map((s) => [s.id, s.qty === null ? Infinity : s.qty]));
  const bars: Bar[] = [];
  while (pieces.length) {
    let best: { stock: LinStock; idx: number[]; score: number } | null = null;
    const lengths = pieces.map((p) => p.length);
    for (const stock of stocks) {
      if ((left.get(stock.id) ?? 0) <= 0) continue;
      const idx = bestSubset(lengths, opt.kerf, stock.length - (stock.remnant ? 0 : opt.trimStart), res);
      if (!idx.length) continue;
      const used = idx.reduce((a, i) => a + lengths[i], 0);
      const score = used / stock.length + (stock.remnant ? 10 : 0);
      if (!best || score > best.score + 1e-9) best = { stock, idx, score };
    }
    if (!best) break;
    left.set(best.stock.id, (left.get(best.stock.id) ?? 0) - 1);
    const set = new Set(best.idx);
    bars.push(makeBar(best.stock, pieces.filter((_, i) => set.has(i)), opt));
    pieces = pieces.filter((_, i) => !set.has(i));
  }
  return finish('Muster-Optimierung (beste Füllung je Stange)', bars, pieces, stocks, opt);
}

/** First Fit Decreasing; neue Stangen werden in der übergebenen Reihenfolge der Ausgangslängen geöffnet. */
function ffd(parts: LinPart[], stocks: LinStock[], order: LinStock[], opt: LinOptions, label: string): LinResult {
  const left = new Map(stocks.map((s) => [s.id, s.qty === null ? Infinity : s.qty]));
  const open: { stock: LinStock; pieces: Piece[]; used: number }[] = [];
  const remaining: Piece[] = [];
  for (const p of expand(parts)) {
    const need = p.length + opt.kerf;
    let target = open.find((b) => b.used + need <= b.stock.length - (b.stock.remnant ? 0 : opt.trimStart) + opt.kerf + EPS);
    if (!target) {
      const stock = order.find((s) => (left.get(s.id) ?? 0) > 0 && p.length <= s.length - (s.remnant ? 0 : opt.trimStart) + EPS);
      if (stock) {
        left.set(stock.id, (left.get(stock.id) ?? 0) - 1);
        target = { stock, pieces: [], used: 0 };
        open.push(target);
      }
    }
    if (!target) remaining.push(p);
    else {
      target.pieces.push(p);
      target.used += need;
    }
  }
  return finish(label, open.map((b) => makeBar(b.stock, b.pieces, opt)), remaining, stocks, opt);
}

function compare(a: LinResult, b: LinResult): number {
  if (a.stats.unplacedCount !== b.stats.unplacedCount) return a.stats.unplacedCount - b.stats.unplacedCount;
  if (a.stats.totalCost !== null && b.stats.totalCost !== null && Math.abs(a.stats.totalCost - b.stats.totalCost) > 1e-9)
    return a.stats.totalCost - b.stats.totalCost;
  if (Math.abs(a.stats.stockLength - b.stats.stockLength) > EPS) return a.stats.stockLength - b.stats.stockLength;
  if (a.stats.barCount !== b.stats.barCount) return a.stats.barCount - b.stats.barCount;
  return a.stats.scrap - b.stats.scrap;
}

export function optimizeLinear(parts: LinPart[], stocks: LinStock[], opt: LinOptions): LinSolution {
  const errors = validateLinearInput(parts, stocks, opt);
  if (errors.length) return { best: null, variants: [], errors };
  const remnantsFirst = (list: LinStock[]) => [...list].sort((a, b) => Number(!!b.remnant) - Number(!!a.remnant));
  const results: LinResult[] = [patternGreedy(parts, stocks, opt)];
  const desc = remnantsFirst([...stocks].sort((a, b) => b.length - a.length));
  const asc = remnantsFirst([...stocks].sort((a, b) => a.length - b.length));
  results.push(ffd(parts, stocks, desc, opt, 'First Fit Decreasing (lange Stangen zuerst)'));
  if (stocks.length > 1) results.push(ffd(parts, stocks, asc, opt, 'First Fit Decreasing (kurze Stangen zuerst)'));
  results.sort(compare);
  return { best: results[0], variants: results, errors: [] };
}
