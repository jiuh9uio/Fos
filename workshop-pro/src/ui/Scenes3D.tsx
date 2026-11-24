/**
 * Räumliche Skizzen der Fachmodule. Beschriftet werden ausschließlich Eingabewerte bzw. bereits berechnete Ergebnisse
 * der jeweiligen Rechenlogik – die Skizzen rechnen nichts Eigenes. Dünne Teile sind zur Lesbarkeit teils dicker gezeichnet.
 */
import type { CabinetInput, CabinetResult } from '../calc/cabinet';
import type { SheetLayout } from '../calc/cutting/panel';
import type { Bar } from '../calc/cutting/linear';
import type { DeckInput, DeckResult } from '../calc/deck';
import type { DovetailInput, DovetailResult, FingerResult } from '../calc/dovetail';
import type { DrawerInput, DrawerResult } from '../calc/furniture';
import type { CalcDef, InputDef } from '../core/calcdef';
import { fmt } from '../core/num';
import { hexSection, smooth, sweepFacets, twistSection, type Facet, type RGB, type Sweep } from './Mesh3D';
import { boxDims, Iso, MarkLegend, type Box, type Dim3, type Mark, type Poly } from './Iso';

const mm = (v: number) => `${fmt(v, 1)} mm`;
const ok = (...v: number[]) => v.every((x) => Number.isFinite(x) && x > 0);

export function Cabinet3D({ s, r, thumb }: { s: CabinetInput; r?: CabinetResult; thumb?: boolean }) {
  const { width: W, height: H, depth: D, thickness: t } = s;
  if (!ok(W, H, D, t) || 2 * t >= W) return null;
  const p = Math.max(0, s.plinthHeight || 0), bt = Math.max(s.backThickness || 0, Math.max(W, H, D) * 0.008);
  const sideFull = s.construction !== 'boeden';
  const boxes: Box[] = [
    { key: 'rueckwand', x: t, y: p, z: 0, w: W - 2 * t, h: H - p, d: bt, c: 'back' },
    { key: 'seite-l', x: 0, y: sideFull ? 0 : p + t, z: 0, w: t, h: sideFull ? H : H - p - 2 * t, d: D },
    { key: 'seite-r', x: W - t, y: sideFull ? 0 : p + t, z: 0, w: t, h: sideFull ? H : H - p - 2 * t, d: D },
    { key: 'boden', x: sideFull ? t : 0, y: p, z: bt, w: sideFull ? W - 2 * t : W, h: t, d: D - bt },
    { key: 'deckel', x: sideFull ? t : 0, y: H - t, z: bt, w: sideFull ? W - 2 * t : W, h: t, d: D - bt },
    ...(r?.shelfHeights ?? []).map((y, i): Box => ({ key: `fach-${i}`, x: t, y: y - t, z: bt, w: W - 2 * t, h: t, d: (D - bt) * 0.94, c: 'wood2' })),
  ];
  if (p > 0) boxes.push({ key: 'sockel', x: t, y: 0, z: D - t - D * 0.08, w: W - 2 * t, h: p, d: t, c: 'wood2' });
  return <Iso thumb={thumb} boxes={boxes} dims={boxDims(W, H, D, `Breite ${mm(W)}`, `Höhe ${mm(H)}`, `Tiefe ${mm(D)}`)} label={`Räumliche Skizze: Korpus ${mm(W)} × ${mm(H)} × ${mm(D)} mit ${s.shelves} Fachböden`} note={s.shelves > 0 ? `${s.shelves} Fachböden` : undefined} />;
}

export function Drawer3D({ i, r, thumb }: { i: DrawerInput; r: DrawerResult; thumb?: boolean }) {
  const W = r.outerWidth, D = i.depth, H = i.height, t = i.sideThickness;
  if (!ok(W, D, H, t) || 2 * t >= W || 2 * t >= D) return null;
  const tb = Math.max(i.bottomThickness, H * 0.05), inset = Math.max(0, i.bottomInset || 0);
  const boxes: Box[] = [
    { key: 'hinten', x: t, y: 0, z: 0, w: W - 2 * t, h: H, d: t, c: 'wood2' },
    { key: 'seite-l', x: 0, y: 0, z: 0, w: t, h: H, d: D },
    { key: 'boden', x: t, y: inset, z: t, w: W - 2 * t, h: tb, d: D - 2 * t, c: 'back' },
    { key: 'seite-r', x: W - t, y: 0, z: 0, w: t, h: H, d: D },
    { key: 'vorn', x: t, y: 0, z: D - t, w: W - 2 * t, h: H, d: t, c: 'wood2' },
  ];
  return <Iso thumb={thumb} boxes={boxes} dims={boxDims(W, H, D, `Breite ${mm(W)}`, `Höhe ${mm(H)}`, `Länge ${mm(D)}`)} label={`Räumliche Skizze: Schubkasten ${mm(W)} × ${mm(D)} × ${mm(H)}`} />;
}

/** Terrasse: Unterkonstruktion vollständig, Dielen von hinten her teilweise verlegt. */
export function Deck3D({ d, r, thumb }: { d: DeckInput; r: DeckResult; thumb?: boolean }) {
  const L = d.length, W = d.width;
  if (!ok(L, W, d.boardWidth) || r.rows < 1 || r.joists < 1) return null;
  const u = Math.max(L, W), jh = u * 0.03, jw = u * 0.02, bh = u * 0.012;
  const boxes: Box[] = [];
  const nj = Math.min(r.joists, 40);
  for (let k = 0; k < nj; k++) boxes.push({ key: `uk-${k}`, x: nj > 1 ? (k * (L - jw)) / (nj - 1) : (L - jw) / 2, y: 0, z: 0, w: jw, h: jh, d: W, c: 'wood2' });
  const pitch = d.boardWidth + (d.gap || 0);
  const rows = Math.min(r.rows, 80), laid = Math.max(1, Math.round(rows * 0.62));
  const scale = r.rows > 80 ? r.rows / 80 : 1;
  for (let k = 0; k < laid; k++) boxes.push({ key: `diele-${k}`, x: 0, y: jh, z: k * pitch * scale, w: L, h: bh, d: Math.min(d.boardWidth * scale, W - k * pitch * scale), c: 'wood' });
  const m = (v: number) => `${fmt(v / 1000, 2)} m`;
  return <Iso thumb={thumb} boxes={boxes} dims={boxDims(L, 0, W, `Länge ${m(L)}`, '', `Breite ${m(W)}`)} label={`Räumliche Skizze: Terrasse ${m(L)} × ${m(W)}, ${r.rows} Dielenreihen auf ${r.joists} Unterkonstruktionsbalken`} note={`${r.rows} Reihen · ${r.joists} Balken`} />;
}

/** Zuschnitt: Rohplatte liegend, die Teile als erhabene Stücke mit sichtbarer Schnittfuge. */
export function Panel3D({ sheet, kerf, thumb }: { sheet: SheetLayout; kerf: number; thumb?: boolean }) {
  const L = sheet.length, W = sheet.width;
  if (!ok(L, W)) return null;
  const u = Math.max(L, W), th = u * 0.012, g = Math.max(kerf, u * 0.004) / 2;
  const boxes: Box[] = [{ key: 'platte', x: 0, y: 0, z: 0, w: L, h: th, d: W, c: 'back' }];
  for (const p of sheet.placements) boxes.push({ key: `teil-${p.label}`, x: p.x + g, y: th, z: p.y + g, w: p.w - 2 * g, h: th * 1.6, d: p.h - 2 * g, c: 'wood' });
  return <Iso thumb={thumb} boxes={boxes} dims={boxDims(L, 0, W, `${mm(L)}`, '', `${mm(W)}`)} label={`Räumliche Skizze: Platte ${mm(L)} × ${mm(W)} mit ${sheet.placements.length} Teilen`} note={`${sheet.placements.length} Teile`} />;
}

/** Leistenzuschnitt: Stangen nebeneinander, Teile farbig, Rest dunkel. */
export function Bars3D({ bars, thumb }: { bars: Bar[]; thumb?: boolean }) {
  const shown = bars.slice(0, 8);
  if (shown.length === 0) return null;
  const L = Math.max(...shown.map((b) => b.length));
  if (!ok(L)) return null;
  const s = L * 0.035, gap = s * 0.9, g = L * 0.004;
  const boxes: Box[] = [];
  shown.forEach((b, k) => {
    const z = k * (s + gap);
    b.cuts.forEach((c, i) => boxes.push({ key: `s${k}-t${i}`, x: c.start + g, y: 0, z, w: Math.max(c.length - 2 * g, g), h: s, d: s, c: i % 2 ? 'wood2' : 'wood' }));
    const end = b.cuts.length ? Math.max(...b.cuts.map((c) => c.start + c.length)) : 0;
    if (b.length - end > 3 * g) boxes.push({ key: `s${k}-rest`, x: end + 2 * g, y: 0, z, w: b.length - end - 2 * g, h: s, d: s, c: 'back' });
  });
  const D = shown.length * (s + gap) - gap;
  return <Iso thumb={thumb} boxes={boxes} dims={[{ a: [0, 0, D + s], b: [L, 0, D + s], text: mm(L), dx: -1, anchor: 'end' }]} label={`Räumliche Skizze: ${bars.length} Stangen mit Zuschnitt`} note={bars.length > shown.length ? `${shown.length} von ${bars.length} Stangen` : `${bars.length} ${bars.length === 1 ? 'Stange' : 'Stangen'}`} />;
}

/** Eckverbindung mit Fingerzinken: Finger abwechselnd an Brett A (vorn) und Brett B (rechts). */
export function Finger3D({ width, thickness, r, thumb }: { width: number; thickness: number; r: FingerResult; thumb?: boolean }) {
  if (!ok(width, thickness) || r.count < 3) return null;
  const B = width, t = thickness, Lx = Math.max(B * 0.9, t * 5), Lz = Lx, fw = B / r.count;
  // Jedes Brett ist ein durchgehender Körper; nur an der Ecke wechseln sich die Finger ab (sonst entstünden
  // Linien quer über die ganze Brettfläche, die es am Werkstück nicht gibt).
  const boxes: Box[] = [
    { key: 'brett-a', x: 0, y: 0, z: Lz - t, w: Lx - t, h: B, d: t, c: 'wood' },
    { key: 'brett-b', x: Lx - t, y: 0, z: 0, w: t, h: B, d: Lz - t, c: 'wood2' },
  ];
  for (let i = 0; i < r.count; i++) boxes.push({ key: `${i % 2 === 0 ? 'a' : 'b'}-${i}`, x: Lx - t, y: i * fw, z: Lz - t, w: t, h: fw, d: t, c: i % 2 === 0 ? 'wood' : 'wood2' });
  const o = B * 0.12;
  const dims: Dim3[] = [{ a: [-o, 0, Lz], b: [-o, B, Lz], text: mm(B), dx: -0.6, dy: 0.3, anchor: 'end' }];
  return <Iso thumb={thumb} boxes={boxes} dims={dims} label={`Räumliche Skizze: Fingerzinken, ${r.count} Teilungen zu ${mm(r.fingerWidth)}`} note={`${r.count} Finger · je ${mm(r.fingerWidth)}`} />;
}

/** Offene Schwalbenschwanzzinkung an der Ecke: Schwalben auf der Fläche des vorderen Bretts, ihr Hirnholz am rechten Brett. */
export function Dovetail3D({ i, r, thumb }: { i: DovetailInput; r: DovetailResult; thumb?: boolean }) {
  const B = i.width, tp = i.pinBoardThickness, tt = i.tailBoardThickness;
  if (!ok(B, tp, tt)) return null;
  const Lx = Math.max(B * 0.9, tp * 5), Lz = Lx;
  const boxes: Box[] = [
    { key: 'schwalbenbrett', x: 0, y: 0, z: Lz - tt, w: Lx - tp, h: B, d: tt, c: 'wood' },
    { key: 'zinkenbrett', x: Lx - tp, y: 0, z: 0, w: tp, h: B, d: Lz, c: 'wood2' },
  ];
  const polys: Poly[] = [];
  r.segments.filter((s) => s.type === 'schwalbe').forEach((s, k) => {
    polys.push({ key: `schwalbe-${k}`, c: 'wood', shade: 'l', pts: [[Lx - tp, s.x0Base, Lz], [Lx, s.x0End, Lz], [Lx, s.x1End, Lz], [Lx - tp, s.x1Base, Lz]] });
    polys.push({ key: `hirn-${k}`, c: 'wood', shade: 'r', pts: [[Lx, s.x0End, Lz - tt], [Lx, s.x0End, Lz], [Lx, s.x1End, Lz], [Lx, s.x1End, Lz - tt]] });
  });
  const o = B * 0.12;
  const dims: Dim3[] = [{ a: [-o, 0, Lz], b: [-o, B, Lz], text: mm(B), dx: -0.6, dy: 0.3, anchor: 'end' }];
  return <Iso thumb={thumb} boxes={boxes} polys={polys} dims={dims} label={`Räumliche Skizze: Schwalbenschwanzzinkung mit ${i.tails} Schwalben`} note={`${i.tails} Schwalben · ${fmt(r.angle, 1)}°`} />;
}

/* ───────── Rechner (CalcDef) mit räumlicher Skizze ───────── */

interface Ctx { v: Record<string, number>; t: (key: string, prefix?: string) => string }
type Scene = (c: Ctx) => { boxes: Box[]; polys?: Poly[]; dims?: Dim3[]; marks?: Mark[]; note?: string } | null;

const unitOf = (i: InputDef) => (i.kind === 'length' ? 'mm' : i.kind === 'angle' ? '°' : i.kind === 'percent' ? '%' : i.kind === 'mass' ? 'kg' : i.kind === 'count' ? '' : i.unit ?? '');
/** Proportionen lesbar halten: kein Maß kleiner als ein Bruchteil des größten. */
const norm = (a: number[], min = 0.08): number[] => { const m = Math.max(...a); return a.map((x) => Math.max(x, m * min)); };

const slab = (lw: number, dw: number, thick: number, c: string, tl: string, td: string, th: string, note?: string) => ({ boxes: [{ x: 0, y: 0, z: 0, w: lw, h: thick, d: dw, c }] as Box[], dims: boxDims(lw, thick, dw, tl, th, td), note });
const areaSlab = (c: Ctx, cls: string, key = 'a', thickKey?: string): ReturnType<Scene> => { if (!ok(c.v[key])) return null; const s = Math.sqrt(Math.max(c.v[key], 0.01)); return slab(s * 1.25, s * 0.8, s * 0.07, cls, c.t(key, 'Fläche '), '', thickKey ? c.t(thickKey, '') : ''); };
const room = (l: number, b: number, h: number, tl: string, tb: string, th: string, note?: string): ReturnType<Scene> => {
  const [L, Bq, H] = norm([l, b, h], 0.25), t = Math.max(L, Bq, H) * 0.035;
  return { boxes: [{ x: 0, y: -t, z: 0, w: L, h: t, d: Bq, c: 'floor' }, { x: 0, y: 0, z: -t, w: L, h: H, d: t, c: 'wall' }, { x: -t, y: 0, z: 0, w: t, h: H, d: Bq, c: 'wall' }], dims: boxDims(L, 0, Bq, tl, '', tb).concat(th ? [{ a: [L, 0, -t], b: [L, H, -t], text: th, dx: 0.6, dy: 0.3, anchor: 'start' }] : []), note };
};
const bricks = (c: Ctx, note: string): ReturnType<Scene> => {
  const sl = c.v.sl || 240, sh = c.v.sh || 113, st = c.v.st ?? 10, la = c.v.la ?? 12, dp = c.v.d || sl * 0.48;
  if (!ok(sl, sh)) return null;
  const boxes: Box[] = [];
  for (let row = 0; row < 5; row++) for (let k = 0; k < 5; k++) {
    const off = row % 2 ? (sl + st) / 2 : 0, x = k * (sl + st) - off;
    const x0 = Math.max(0, x), x1 = Math.min(5 * (sl + st) - st - (sl + st) / 2, x + sl);
    if (x1 - x0 > st) boxes.push({ x: x0, y: row * (sh + la), z: 0, w: x1 - x0, h: sh, d: dp, c: 'brick' });
  }
  return { boxes, note };
};
const gable = (b: number, wallH: number, ridge: number, len: number, over: number): { boxes: Box[]; polys: Poly[] } => {
  const o = over;
  return {
    boxes: [{ x: 0, y: 0, z: 0, w: len, h: wallH, d: b, c: 'wall' }],
    polys: [
      { c: 'wall', shade: 'r', pts: [[len, wallH, 0], [len, wallH, b], [len, wallH + ridge, b / 2]] },
      { c: 'brick', shade: 't', pts: [[-o, wallH - (o * ridge) / (b / 2), b + o], [len + o, wallH - (o * ridge) / (b / 2), b + o], [len + o, wallH + ridge, b / 2], [-o, wallH + ridge, b / 2]] },
    ],
  };
};

const SCENES: Record<string, Scene> = {
  quader: (c) => { const [l, h, b] = norm([c.v.l, c.v.h, c.v.b]); return ok(c.v.l, c.v.h, c.v.b) ? { boxes: [{ x: 0, y: 0, z: 0, w: l, h, d: b }], dims: boxDims(l, h, b, c.t('l', 'l '), c.t('h', 'h '), c.t('b', 'b ')) } : null; },
  steinbedarf: (c) => bricks(c, `${c.t('a', 'Wand ')} · Stein ${c.t('sl')} × ${c.t('sh')}`),
  moertel: (c) => bricks(c, `${c.t('a', 'Wand ')} · ${c.t('d', 'Dicke ')}`),
  putz: (c) => { const s = Math.sqrt(Math.max(c.v.a, 0.01)), L = s * 1.3, H = s * 0.77, t = L * 0.06; return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: H, d: t, c: 'brick' }, { x: 0, y: 0, z: t, w: L * 0.62, h: H, d: t * 0.35, c: 'plaster' }], note: `${c.t('a', 'Fläche ')} · ${c.t('d', 'Dicke ')}` }; },
  fundament: (c) => { const [l, b, h] = norm([Math.min(c.v.l * 100, c.v.b * 8), c.v.b, c.v.h], 0.12); return ok(c.v.l, c.v.b, c.v.h) ? { boxes: [{ x: 0, y: 0, z: 0, w: l, h, d: b, c: 'concrete' }], dims: boxDims(l, h, b, c.t('l', 'Länge '), c.t('h', 'Höhe '), c.t('b', 'Breite ')) } : null; },
  schalung: (c) => { const h = Math.max(c.v.h, 1), l = h * 4, b = h * 1.2, t = h * 0.08; return { boxes: [{ x: 0, y: 0, z: 0, w: l, h, d: b, c: 'concrete' }, { x: 0, y: 0, z: b, w: l, h: h * 1.08, d: t, c: 'wood' }, ...(c.v.s >= 2 ? [{ x: 0, y: 0, z: -t, w: l, h: h * 1.08, d: t, c: 'wood' } as Box] : [])], note: `${c.t('u', 'Länge ')} · ${c.t('h', 'Höhe ')} · ${c.t('s', '')} Seiten` }; },
  bewehrung: (c) => { const e = Math.max(c.v.e, 1), n = Math.max(2, Math.min(14, Math.floor((c.v.l * 100) / e) + 1)), L = n * 10, d = 1.4; return { boxes: Array.from({ length: n }, (_, k): Box => ({ x: 0, y: 0, z: k * 10, w: L * 0.9, h: d, d, c: 'metal' })), note: `${c.t('e', 'Abstand ')} · ${c.t('d', 'Ø ')}` }; },
  treppe: (c) => {
    if (!ok(c.v.h, c.v.sw, c.v.a)) return null;
    const n = Math.max(2, Math.min(20, Math.round(c.v.h / c.v.sw))), s = c.v.h / n, a = c.v.a, w = a * 3.2;
    return { boxes: Array.from({ length: n }, (_, k): Box => ({ key: `stufe-${k}`, x: k * a, y: 0, z: 0, w: a, h: (n - k) * s, d: w, c: k % 2 ? 'concrete' : 'concrete2' })), dims: [{ a: [-a * 0.5, 0, w], b: [-a * 0.5, c.v.h, w], text: c.t('h', 'Höhe '), dx: -0.6, dy: 0.3, anchor: 'end' }], note: `${n} Steigungen · ${c.t('a', 'Auftritt ')}` };
  },
  daemmstoff: (c) => areaSlab(c, 'ins'),
  ausgleich: (c) => areaSlab(c, 'plaster', 'a', 'd'),
  paket: (c) => areaSlab(c, 'wood'),
  pflaster: (c) => areaSlab(c, 'concrete'),
  schuettgut: (c) => areaSlab(c, 'earth', 'a', 'd'),
  fliesen: (c) => {
    if (!ok(c.v.fl, c.v.fb)) return null;
    const fl = c.v.fl, fb = c.v.fb, fu = Math.max(c.v.fu || 0, fl * 0.02), nx = 4, nz = fl / fb > 1.6 ? 5 : 4, boxes: Box[] = [];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) boxes.push({ x: i * (fl + fu), y: 0, z: k * (fb + fu), w: fl, h: fl * 0.04, d: fb, c: 'tile' });
    return { boxes, note: `${c.t('a', 'Fläche ')} · Fliese ${c.t('fl')} × ${c.t('fb')}` };
  },
  aushub: (c) => { const [l, b, t] = norm([c.v.l, c.v.b, c.v.t], 0.12); return ok(c.v.l, c.v.b, c.v.t) ? { boxes: [{ x: 0, y: 0, z: 0, w: l, h: t, d: b, c: 'earth' }], dims: boxDims(l, t, b, c.t('l', 'Länge '), c.t('t', 'Tiefe '), c.t('b', 'Breite ')) } : null; },
  beton: (c) => { const [l, b, d] = norm([c.v.l * 100, c.v.b * 100, c.v.d], 0.05); return ok(c.v.l, c.v.b, c.v.d) ? { boxes: [{ x: 0, y: 0, z: 0, w: l, h: d, d: b, c: 'concrete' }], dims: boxDims(l, d, b, c.t('l', 'Länge '), c.t('d', 'Dicke '), c.t('b', 'Breite ')) } : null; },
  zaun: (c) => {
    if (!ok(c.v.l, c.v.fb)) return null;
    const total = Math.ceil(c.v.l / c.v.fb - 1e-9), n = Math.min(total, 7), fb = 10, ph = 6, pw = 0.5, boxes: Box[] = [];
    for (let k = 0; k <= n; k++) boxes.push({ key: `pfosten-${k}`, x: k * fb, y: 0, z: 0, w: pw, h: ph, d: pw, c: 'metal' });
    for (let k = 0; k < n; k++) boxes.push({ x: k * fb + pw, y: ph * 0.12, z: pw * 0.3, w: fb - pw, h: ph * 0.78, d: pw * 0.3, c: 'fence' });
    return { boxes, note: `${c.t('l', 'Länge ')} · ${c.t('fb', 'Feld ')}${total > n ? ` · ${n} von ${total} Feldern gezeichnet` : ''}` };
  },
  sparren: (c) => { if (!ok(c.v.g) || !(c.v.n > 0 && c.v.n < 85)) return null; const g = c.v.g, r = g * Math.tan((c.v.n * Math.PI) / 180), sc = gable(2 * g, g * 0.7, r, g * 2.2, c.v.ue || 0); return { ...sc, note: `${c.t('g', 'Grundmaß ')} · ${c.t('n', 'Neigung ')}` }; },
  dachflaeche: (c) => { if (!ok(c.v.l, c.v.b) || !(c.v.n > 0 && c.v.n < 85)) return null; const r = (c.v.b / 2) * Math.tan((c.v.n * Math.PI) / 180), sc = gable(c.v.b, c.v.b * 0.4, r, c.v.l, c.v.ue || 0); return { ...sc, dims: boxDims(c.v.l, 0, c.v.b, c.t('l', 'Länge '), '', c.t('b', 'Breite ')), note: c.t('n', 'Neigung ') }; },
  giebel: (c) => { if (!ok(c.v.b, c.v.h)) return null; const sc = gable(c.v.b, c.v.b * 0.4, c.v.h, c.v.b * 1.1, 0); return { ...sc, note: `${c.t('b', 'Breite ')} · ${c.t('h', 'Firsthöhe ')}` }; },
  fassade: (c) => { if (!ok(c.v.u, c.v.h)) return null; const s = c.v.u / 4; return { ...gable(s * 0.9, c.v.h, s * 0.35, s * 1.1, 0), note: `${c.t('u', 'Umfang ')} · ${c.t('h', 'Wandhöhe ')}` }; },
  ziegel: (c) => { const s = Math.sqrt(Math.max(c.v.a, 1)) / 1.6; return { ...gable(s, s * 0.4, s * 0.35, s * 1.3, s * 0.05), note: c.t('a', 'Dachfläche ') }; },
  wandflaeche: (c) => (ok(c.v.l, c.v.b, c.v.h) ? room(c.v.l, c.v.b, c.v.h, c.t('l', 'Länge '), c.t('b', 'Breite '), c.t('h', 'Höhe ')) : null),
  luftwechsel: (c) => (ok(c.v.l, c.v.b, c.v.h) ? room(c.v.l, c.v.b, c.v.h, c.t('l', 'Länge '), c.t('b', 'Breite '), c.t('h', 'Höhe ')) : null),
  tapete: (c) => (ok(c.v.u, c.v.h) ? room(c.v.u / 4, c.v.u / 4, c.v.h, '', '', c.t('h', 'Höhe '), c.t('u', 'Umfang ')) : null),
  farbe: (c) => { const s = Math.sqrt(Math.max(c.v.a, 1) / 2); return room(s * 1.2, s, s * 0.6, '', '', '', `${c.t('a', 'Fläche ')} · ${c.t('n', '')} Anstriche`); },
  heizlast: (c) => { const s = Math.cbrt(Math.max(c.v.v, 1)); return room(s * 1.3, s, s * 0.7, '', '', '', `${c.t('v', 'Raum ')} · innen ${c.t('ti')} / außen ${c.t('ta')}`); },
  'kanal-rechteck': (c) => { if (!ok(c.v.a, c.v.b)) return null; const l = Math.max(c.v.a, c.v.b) * 3.5, t = Math.max(c.v.a, c.v.b) * 0.04; return { boxes: [{ x: 0, y: 0, z: 0, w: l, h: t, d: c.v.a, c: 'metal' }, { x: 0, y: t, z: 0, w: l, h: c.v.b - 2 * t, d: t, c: 'metal' }, { x: 0, y: c.v.b - t, z: 0, w: l, h: t, d: c.v.a, c: 'metal' }], dims: boxDims(l, c.v.b, c.v.a, '', c.t('b', 'b '), c.t('a', 'a ')) }; },
  glasgewicht: (c) => { if (!ok(c.v.b, c.v.h, c.v.d)) return null; const t = Math.max(c.v.d, Math.max(c.v.b, c.v.h) * 0.03); return { boxes: [{ x: 0, y: 0, z: 0, w: c.v.b, h: c.v.h, d: t, c: 'glass' }], dims: boxDims(c.v.b, c.v.h, t, c.t('b', 'Breite '), c.t('h', 'Höhe '), ''), note: c.t('d', 'Glas ') }; },
  tuermass: (c) => { if (!ok(c.v.b, c.v.h)) return null; const b = c.v.b, h = c.v.h, s = b * 0.55, t = b * 0.28, top = h * 0.2; return { boxes: [{ x: 0, y: 0, z: 0, w: s, h: h + top, d: t, c: 'wall' }, { x: s, y: h, z: 0, w: b, h: top, d: t, c: 'wall' }, { x: s + b, y: 0, z: 0, w: s, h: h + top, d: t, c: 'wall' }], dims: [{ a: [s, 0, t * 1.6], b: [s + b, 0, t * 1.6], text: c.t('b', 'Öffnung '), anchor: 'middle' }, { a: [s + b * 0.5, 0, t], b: [s + b * 0.5, h, t], text: c.t('h', ''), dx: 0.5, dy: 0, anchor: 'start' }] }; },
};

/* ───────── Werkstatt, Metall, Haustechnik: Körper mit Zylindern ───────── */
const cx = (x: number, len: number, dia: number, o: Partial<Box> = {}): Box => ({ x, y: -dia / 2, z: -dia / 2, w: len, h: dia, d: dia, cyl: 'x', c: 'metal', ...o });
const cy = (y: number, len: number, dia: number, o: Partial<Box> = {}): Box => ({ x: -dia / 2, y, z: -dia / 2, w: dia, h: len, d: dia, cyl: 'y', c: 'metal', ...o });
/** Stablänge für die Zeichnung begrenzen, damit der Querschnitt erkennbar bleibt. */
const barLen = (l: number, cross: number) => Math.min(Math.max(l, cross * 2), cross * 7);
const pipe = (c: Ctx, diaKey: string, cls: string, note: string): ReturnType<Scene> => { const d = c.v[diaKey]; return ok(d) ? { boxes: [cx(0, d * 6, d * 1.25, { c: cls, bore: 0.8 })], note } : null; };
const hydCyl = (c: Ctx, note: string): ReturnType<Scene> => { const D = c.v.dk, d = c.v.ds; if (!ok(D, d) || d >= D) return null; const L = D * 2.6; return { boxes: [cx(0, L, D * 1.15, { c: 'tank' }), cx(L, L * 0.7, d, { c: 'tool' })], note }; };
const kessel = (c: Ctx, note: string): ReturnType<Scene> => { const D = 10, L = 24; return ok(c.v.v) ? { boxes: [cx(0, L, D, { c: 'tank' }), { x: L * 0.15, y: -D * 0.75, z: -D * 0.3, w: 1.2, h: D * 0.3, d: D * 0.6, c: 'metal' }, { x: L * 0.8, y: -D * 0.75, z: -D * 0.3, w: 1.2, h: D * 0.3, d: D * 0.6, c: 'metal' }], note } : null; };
const cable = (c: Ctx, note: string): ReturnType<Scene> => {
  const n = c.v.ph === 3 ? 5 : 3, D = 10, L = 30, r = D * 0.27, cd = D * 0.26;
  const boxes: Box[] = [cx(0, L, D, { c: 'cable' })];
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + 0.4; boxes.push({ x: L, y: Math.sin(a) * r - cd / 2, z: Math.cos(a) * r - cd / 2, w: L * 0.22, h: cd, d: cd, cyl: 'x', c: 'copper', key: `ader-${i}` }); }
  return { boxes, note };
};
const cutter = (c: Ctx, dKey: string | null, note: string, wood = true): ReturnType<Scene> => {
  const W = 60, D = 34, H = 12, d = 12;
  return { boxes: [{ x: 0, y: 0, z: 0, w: W, h: H, d: D, c: wood ? 'wood' : 'metal' }, cy(H * 0.45, H * 1.6, d, { x: W * 0.62, z: D - d * 0.7, c: 'tool', spin: true, helix: 1.6 }), cy(H * 2.05, H * 0.8, d * 0.6, { x: W * 0.62 + d * 0.2, z: D - d * 0.5, c: 'tool' })], note: dKey ? `${c.t(dKey, 'Ø ')} · ${note}` : note };
};
const sawScene = (c: Ctx, note: string): ReturnType<Scene> => {
  // Dicke und Überstand werden zur Erkennbarkeit überhöht gezeichnet; die echten Werte stehen in der Beschriftung.
  const D = ok(c.v.d) ? c.v.d : 300, s = Math.max(ok(c.v.s) ? c.v.s : 0, D * 0.09), u = Math.max(c.v.u >= 0 ? c.v.u : 0, D * 0.16);
  const W = D * 1.5, depth = D * 0.45, k = D * 0.012, r = D / 2, mx = W / 2, my = s + u - r;
  // Vom Sägeblatt ist nur der Teil über dem Werkstück zu sehen (Blattüberstand); der Rest steckt in Werkstück und Tisch.
  const arc: [number, number, number][] = [];
  for (let i = 0; i <= 40; i++) { const t = Math.PI * (i / 40), y = my + r * Math.sin(t); if (y >= s) arc.push([mx + r * Math.cos(t), y, depth + k / 2]); }
  if (arc.length >= 2) { arc.push([arc[arc.length - 1][0], s, depth + k / 2]); arc.unshift([arc[0][0], s, depth + k / 2]); }
  return { boxes: [
    { x: 0, y: -D * 0.03, z: -depth * 0.2, w: W, h: D * 0.03, d: depth * 2.4 + k, c: 'back' },
    { key: 'werkstueck-hinten', x: 0, y: 0, z: 0, w: W, h: s, d: depth, c: 'wood' },
    { key: 'werkstueck-vorn', x: 0, y: 0, z: depth + k, w: W, h: s, d: depth, c: 'wood' },
  ], polys: arc.length >= 3 ? [{ key: 'blatt', c: 'tool', shade: 't', pts: arc }] : [], note };
};

Object.assign(SCENES, {
  flachstahl: (c) => { const { b, s: t, l } = c.v; if (!ok(b, t, l)) return null; const L = barLen(l, b); return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: Math.max(t, b * 0.06), d: b, c: 'metal' }], dims: boxDims(L, 0, b, c.t('l', 'Länge '), '', c.t('b', 'Breite ')), note: c.t('s', 'Dicke ') }; },
  rundstahl: (c) => { const { d, l } = c.v; return ok(d, l) ? { boxes: [cx(0, barLen(l, d), d)], note: `${c.t('d', 'Ø ')} · ${c.t('l', 'Länge ')}` } : null; },
  vierkantstahl: (c) => { const { a, l } = c.v; if (!ok(a, l)) return null; const L = barLen(l, a); return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: a, d: a, c: 'metal' }], dims: boxDims(L, 0, a, c.t('l', 'Länge '), '', c.t('a', 'Kante ')) }; },
  rundrohr: (c) => { const { da, t, l } = c.v; return ok(da, t, l) && 2 * t < da ? { boxes: [cx(0, barLen(l, da), da, { bore: (da - 2 * t) / da })], note: `${c.t('da', 'Ø ')} · ${c.t('t', 'Wand ')} · ${c.t('l', 'Länge ')}` } : null; },
  rechteckrohr: (c) => { const { b, h, t, l } = c.v; if (!ok(b, h, t, l) || 2 * t >= Math.min(b, h)) return null; const L = barLen(l, Math.max(b, h)), w = Math.max(t, Math.max(b, h) * 0.05); return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: w, d: b, c: 'metal' }, { x: 0, y: w, z: 0, w: L, h: h - 2 * w, d: w, c: 'metal' }, { x: 0, y: w, z: b - w, w: L, h: h - 2 * w, d: w, c: 'metal' }, { x: 0, y: h - w, z: 0, w: L, h: w, d: b, c: 'metal' }], dims: boxDims(L, h, b, c.t('l', 'Länge '), c.t('h', 'Höhe '), c.t('b', 'Breite ')), note: c.t('t', 'Wand ') }; },
  winkelprofil: (c) => { const { a, t, l } = c.v; if (!ok(a, t, l) || t >= a) return null; const L = barLen(l, a), w = Math.max(t, a * 0.07); return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: a, d: w, c: 'metal' }, { x: 0, y: 0, z: w, w: L, h: w, d: a - w, c: 'metal' }], dims: boxDims(L, a, a, c.t('l', 'Länge '), c.t('a', 'Schenkel '), ''), note: c.t('t', 'Dicke ') }; },
  blech: (c) => { const { l, b, s: t } = c.v; if (!ok(l, b, t)) return null; const [L, Bq] = norm([l, b], 0.3); return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: Math.max(t, Math.max(L, Bq) * 0.012), d: Bq, c: 'metal' }], dims: boxDims(L, 0, Bq, c.t('l', 'Länge '), '', c.t('b', 'Breite ')), note: c.t('s', 'Dicke ') }; },
  'metall-ausdehnung': (c) => (ok(c.v.l) ? { boxes: [{ x: 0, y: 0, z: 0, w: 60, h: 5, d: 8, c: 'metal' }, { x: 60, y: 0, z: 0, w: 5, h: 5, d: 8, c: 'hot' }], note: `${c.t('l', 'Länge ')} · ${c.t('dt', 'ΔT ')}` } : null),
  laengenausdehnung: (c) => (ok(c.v.l) ? { boxes: [cx(0, 60, 7, { c: 'copper', bore: 0.75 }), cx(60, 5, 7, { c: 'hot', bore: 0.75 })], note: `${c.t('l', 'Länge ')} · ${c.t('dt', 'ΔT ')}` } : null),
  drehen: (c) => { const { d, l } = c.v; if (!ok(d, l)) return null; const L = barLen(l, d); return { boxes: [{ x: -d * 0.5, y: -d * 0.8, z: -d * 0.8, w: d * 0.5, h: d * 1.6, d: d * 1.6, cyl: 'x', c: 'tool' }, cx(0, L, d, { spin: true }), { x: L * 0.55, y: -d * 0.12, z: d * 0.5, w: d * 0.3, h: d * 0.24, d: d * 0.9, c: 'hot' }], note: `${c.t('d', 'Ø ')} · ${c.t('l', 'L ')} · ${c.t('ap', 'ap ')}` }; },
  'fraesen-metall': (c) => cutter(c, 'd', `${c.t('ae', 'ae ')} · ${c.t('ap', 'ap ')}`, false),
  gewindeschneiden: (c) => cutter(c, 'd', `${c.t('p', 'Steigung ')} · ${c.t('t', 'Tiefe ')}`, false),
  'senken-reiben': (c) => cutter(c, 'd', c.t('vc', 'vc '), false),
  'fraes-drehzahl': (c) => cutter(c, 'd', c.t('vc', 'vc ')),
  'fraes-vorschub': (c) => cutter(c, null, `${c.t('fz', 'fz ')} · ${c.t('z', 'z ')} · ${c.t('n', 'n ')}`),
  'fraes-zahnvorschub': (c) => cutter(c, null, `${c.t('vf', 'vf ')} · ${c.t('z', 'z ')} · ${c.t('n', 'n ')}`),
  'fraes-zeit': (c) => cutter(c, null, `${c.t('l', 'Länge ')} · ${c.t('t', 'Tiefe ')} · ${c.t('ap', 'je Durchgang ')}`),
  kehlnaht: (c) => { const a = ok(c.v.a) ? c.v.a : 0; if (!a) return null; const L = 60, W = 40, t = 5, w = Math.min(Math.max(a * 1.6, 4), 12), zv = W / 2 + t / 2; return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: t, d: W, c: 'metal' }, { x: 0, y: t, z: W / 2 - t / 2, w: L, h: 26, d: t, c: 'metal' }], polys: [{ key: 'naht', c: 'hot', shade: 't', pts: [[0, t + w, zv], [L, t + w, zv], [L, t, zv + w], [0, t, zv + w]] }, { c: 'hot', shade: 'r', pts: [[L, t, zv], [L, t + w, zv], [L, t, zv + w]] }], note: `${c.t('a', 'a-Maß ')} · ${c.t('l', 'Länge ')}` }; },
  'v-naht': (c) => { const { s: t, w, b } = c.v; if (!ok(t) || !(w > 0 && w < 170)) return null; const L = t * 7, W = t * 3, v = 2 * t * Math.tan((w * Math.PI) / 360) + (b || 0), g = Math.max(b || 0, t * 0.05), zc = W + g / 2; return { boxes: [{ x: 0, y: 0, z: 0, w: L, h: t, d: W, c: 'metal' }, { x: 0, y: 0, z: W + g, w: L, h: t, d: W, c: 'metal' }], polys: [{ key: 'naht', c: 'hot', shade: 't', pts: [[0, t, zc - v / 2], [L, t, zc - v / 2], [L, t, zc + v / 2], [0, t, zc + v / 2]] }, { c: 'hot', shade: 'r', pts: [[L, t, zc - v / 2], [L, t, zc + v / 2], [L, 0, zc]] }], note: `${c.t('s', 'Blech ')} · ${c.t('w', 'Winkel ')} · ${c.t('b', 'Spalt ')}` }; },
  zylinderkraft: (c) => hydCyl(c, `${c.t('dk', 'Kolben Ø ')} · ${c.t('ds', 'Stange Ø ')} · ${c.t('p', '')}`),
  hubgeschwindigkeit: (c) => hydCyl(c, `${c.t('dk', 'Kolben Ø ')} · ${c.t('h', 'Hub ')}`),
  'zylinder-luftverbrauch': (c) => hydCyl(c, `${c.t('dk', 'Kolben Ø ')} · ${c.t('h', 'Hub ')} · ${c.t('p', '')}`),
  kesselfuellzeit: (c) => kessel(c, `${c.t('v', 'Kessel ')} · bis ${c.t('p2')}`),
  'kessel-nutzluft': (c) => kessel(c, `${c.t('v', 'Kessel ')} · ${c.t('pmin')} bis ${c.t('pmax')}`),
  'druckluft-geschwindigkeit': (c) => pipe(c, 'di', 'metal', `${c.t('di', 'innen Ø ')} · ${c.t('p', '')}`),
  rohrinhalt: (c) => pipe(c, 'di', 'copper', `${c.t('di', 'innen Ø ')} · ${c.t('l', 'Länge ')}`),
  fliessgeschwindigkeit: (c) => pipe(c, 'di', 'copper', `${c.t('di', 'innen Ø ')} · ${c.t('q', '')}`),
  'rohr-druckverlust': (c) => pipe(c, 'di', 'copper', `${c.t('di', 'innen Ø ')} · ${c.t('l', 'Länge ')} · ${c.t('q', '')}`),
  'kanal-rund': (c) => pipe(c, 'd', 'metal', `${c.t('d', 'innen Ø ')} · ${c.t('q', '')}`),
  'kanal-druckverlust': (c) => pipe(c, 'd', 'metal', `${c.t('d', 'Ø ')} · ${c.t('l', 'Länge ')} · ${c.t('v', '')}`),
  pufferspeicher: (c) => (ok(c.v.v) ? { boxes: [cy(0, 22, 11, { c: 'tank' }), cy(22, 1.2, 4, { c: 'metal' })], note: `${c.t('v', 'Speicher ')} · ${c.t('tmin')} bis ${c.t('tmax')}` } : null),
  fuellzeit: (c) => (ok(c.v.v) ? { boxes: [cy(0, 16, 14, { c: 'tank', bore: 0.9 })], note: `${c.t('v', 'Behälter ')} · ${c.t('q', 'Zulauf ')}` } : null),
  fussbodenheizung: (c) => { if (!ok(c.v.a, c.v.va)) return null; const L = 60, W = 44, n = Math.max(4, Math.min(14, Math.round(44 / Math.max(c.v.va / 5, 3)))), boxes: Box[] = [{ x: 0, y: 0, z: 0, w: L, h: 2, d: W, c: 'concrete' }]; for (let i = 0; i < n; i++) boxes.push({ key: `rohr-${i}`, x: 3, y: 2, z: 3 + (i * (W - 6 - 1.2)) / (n - 1), w: L - 6, h: 1.2, d: 1.2, cyl: 'x', c: 'hot' }); return { boxes, note: `${c.t('a', 'Fläche ')} · ${c.t('va', 'Abstand ')}` }; },
  heizkoerper: (c) => { if (!ok(c.v.pn)) return null; const n = 10, boxes: Box[] = []; for (let i = 0; i < n; i++) boxes.push({ x: i * 5, y: 0, z: 0, w: 3.6, h: 30, d: 6, c: 'plaster' }); boxes.push({ x: -1, y: 27, z: 2, w: n * 5 + 0.6, h: 2, d: 2, cyl: 'x', c: 'metal' }, { x: -1, y: 1, z: 2, w: n * 5 + 0.6, h: 2, d: 2, cyl: 'x', c: 'metal' }); return { boxes, note: `${c.t('pn', 'Norm ')} · ${c.t('tv')}/${c.t('tr')}/${c.t('ti')}` }; },
  'u-wert': (c) => { const ds = [c.v.d1, c.v.d2, c.v.d3].map((d) => (d > 0 ? d : 0)); if (!ok(ds[0])) return null; const m = Math.max(...ds), cls = ['brick', 'ins', 'plaster'], boxes: Box[] = []; let z = 0; ds.forEach((d, i) => { if (d > 0) { const t = Math.max(d, m * 0.12); boxes.push({ key: `schicht-${i + 1}`, x: 0, y: 0, z, w: m * 3, h: m * 2.2, d: t, c: cls[i] }); z += t; } }); return { boxes, note: ds.filter((d) => d > 0).map((_, i) => c.t(`d${i + 1}`)).join(' + ') }; },
  spannungsfall: (c) => cable(c, `${c.t('l', 'Länge ')} · ${c.t('a', '')} · ${c.t('i', '')}`),
  querschnitt: (c) => cable(c, `${c.t('l', 'Länge ')} · ${c.t('i', '')}`),
  'max-laenge': (c) => cable(c, `${c.t('a', '')} · ${c.t('i', '')}`),
  leitungswiderstand: (c) => cable(c, `${c.t('l', 'Länge ')} · ${c.t('a', '')}`),
  'saege-vc': (c) => sawScene(c, `${c.t('d', 'Blatt Ø ')} · ${c.t('n', 'n ')} · ${c.t('z', 'z ')}`),
  'saege-eingriff': (c) => sawScene(c, `${c.t('d', 'Blatt Ø ')} · ${c.t('s', 'Dicke ')} · ${c.t('u', 'Überstand ')}`),
  'saege-zahnvorschub': (c) => sawScene(c, `${c.t('vf', 'vf ')} · ${c.t('z', 'z ')} · ${c.t('n', 'n ')}`),
  fugenverlust: (c) => { const { n, l, k } = c.v; if (!ok(n, l)) return null; const m = Math.min(Math.round(n), 8), g = Math.max(k || 0, l * 0.04), boxes: Box[] = []; for (let i = 0; i < m; i++) boxes.push({ key: `teil-${i}`, x: i * (l + g), y: 0, z: 0, w: l, h: l * 0.12, d: l * 0.5, c: i % 2 ? 'wood2' : 'wood' }); return { boxes, note: `${c.t('n', '')} Teile · ${c.t('l', 'je ')} · ${c.t('k', 'Fuge ')}` }; },
  rahmenlaenge: (c) => { const { l, b } = c.v; if (!ok(l, b)) return null; const o = l + 2 * b, t = b * 0.5; return { boxes: [{ x: 0, y: 0, z: 0, w: o, h: t, d: b, c: 'wood' }, { x: 0, y: 0, z: b, w: b, h: t, d: l, c: 'wood2' }, { x: o - b, y: 0, z: b, w: b, h: t, d: l, c: 'wood2' }, { x: 0, y: 0, z: b + l, w: o, h: t, d: b, c: 'wood' }], note: `${c.t('l', 'Lichtmaß ')} · ${c.t('b', 'Leiste ')}` }; },
} satisfies Record<string, Scene>);

/** Schraube in einer Platte mit Schlüssel – zeigt, wo gedreht und wo gezogen wird. */
const wrench = (note: string, len = 60, ext = 0): NonNullable<ReturnType<Scene>> => {
  const hx = 0, boxes: Box[] = [
    { key: 'bauteil', x: -22, y: -6, z: -16, w: 44, h: 6, d: 32, c: 'metal' },
    { key: 'kopf', x: hx - 5, y: 0, z: -5, w: 10, h: 5, d: 10, cyl: 'y', c: 'tool' },
    ...(ext > 0 ? [{ key: 'verlaengerung', x: hx - 3, y: 5, z: -3, w: ext + 6, h: 4, d: 6, c: 'hot' } as Box] : []),
    { key: 'schluessel', x: hx + ext - 3, y: ext > 0 ? 9 : 5, z: -3, w: len, h: 4, d: 6, c: 'tool' },
    { key: 'griff', x: hx + ext + len - 20, y: ext > 0 ? 8.5 : 4.5, z: -3.5, w: 20, h: 5, d: 7, c: 'cable' },
  ];
  return { boxes, note, marks: [
    { n: 1, at: [hx, 7, 0], title: 'Hier sitzt der Schlüssel', text: 'Gerade aufsetzen, ganz auf den Schraubenkopf schieben.' },
    { n: 2, at: [hx + ext + len - 10, ext > 0 ? 14 : 10, 0], title: 'Hier ziehen', text: 'In der Mitte des Griffs, gleichmäßig und im rechten Winkel zum Schlüssel – nicht rucken.' },
    ...(ext > 0 ? [{ n: 3, at: [hx + ext / 2, 10, 0] as [number, number, number], title: 'Verlängerung', text: 'Verlängert den Hebel – deshalb am Schlüssel weniger einstellen.' }] : []),
  ] };
};
Object.assign(SCENES, {
  anzugsmoment: (c) => wrench(`M${c.v.d} · ${c.t('mu', 'μ ')}`),
  hebel: (c) => (ok(c.v.f, c.v.l) ? wrench(`${c.t('f', 'Kraft ')} · ${c.t('l', 'Hebel ')}`) : null),
  verlaengerung: (c) => (ok(c.v.m, c.v.l) ? wrench(`${c.t('m', 'Soll ')} · ${c.t('l', 'L ')} · ${c.t('e', 'E ')}`, 60, 16) : null),
} satisfies Record<string, Scene>);

/* ───────── Mechanik ───────── */
const disc = (x: number, y: number, dia: number, thick: number, o: Partial<Box> = {}): Box => ({ x: x - dia / 2, y: y - dia / 2, z: 0, w: dia, h: dia, d: thick, cyl: 'z', c: 'metal', spin: true, ...o });
const gears = (c: Ctx, note: string): ReturnType<Scene> => {
  const { z1, z2 } = c.v; if (!ok(z1, z2)) return null;
  const d1 = z1, d2 = z2, t = Math.max(d1, d2) * 0.18;
  return { boxes: [disc(0, 0, d1, t, { key: 'rad-1' }), disc(0, 0, d1 * 0.25, t * 1.6, { key: 'welle-1', c: 'tool', spin: false }), disc((d1 + d2) / 2, 0, d2, t, { key: 'rad-2', c: 'tank' }), disc((d1 + d2) / 2, 0, d2 * 0.2, t * 1.6, { key: 'welle-2', c: 'tool', spin: false })],
    marks: [{ n: 1, at: [0, d1 / 2, t], title: `Treibendes Rad: ${c.t('z1', '')} Zähne`, text: 'Hier kommt der Antrieb an.' }, { n: 2, at: [(d1 + d2) / 2, d2 / 2, t], title: `Getriebenes Rad: ${c.t('z2', '')} Zähne`, text: 'Mehr Zähne = dreht langsamer, aber kräftiger. Die Drehrichtung kehrt sich um.' }], note };
};
const leverBeam = (c: Ctx): ReturnType<Scene> => {
  const { l1, l2 } = c.v; if (!ok(l1, l2)) return null;
  const [a, b] = norm([l1, l2], 0.15), h = (a + b) * 0.05, w = (a + b) * 0.12, ph = (a + b) * 0.14;
  return { boxes: [{ key: 'balken', x: -a, y: ph, z: 0, w: a + b, h, d: w, c: 'metal' }, { key: 'last', x: b - w, y: ph + h, z: 0, w, h: w, d: w, c: 'hot' }],
    polys: [{ key: 'auflager', c: 'tool', shade: 'l', pts: [[-ph * 0.6, 0, w], [ph * 0.6, 0, w], [0, ph, w]] }, { c: 'tool', shade: 'r', pts: [[ph * 0.6, 0, w], [ph * 0.6, 0, 0], [0, ph, 0], [0, ph, w]] }],
    marks: [{ n: 1, at: [-a, ph + h * 2.5, w / 2], title: `Hier drückst du: ${c.t('f1', '')}`, text: `Langer Arm ${c.t('l1', '')} – je länger, desto weniger Kraft brauchst du.` }, { n: 2, at: [0, ph * 0.45, w], title: 'Drehpunkt', text: 'Hier liegt der Hebel auf.' }, { n: 3, at: [b - w / 2, ph + h + w * 1.5, w / 2], title: 'Hier wirkt die Kraft auf die Last', text: `Kurzer Arm ${c.t('l2', '')} – hier kommt die verstärkte Kraft an.` }] };
};
Object.assign(SCENES, {
  'zahnrad-uebersetzung': (c) => gears(c, c.t('n1', 'Antrieb ')),
  'zahnrad-modul': (c) => gears(c, c.t('m', 'Modul ')),
  riemen: (c) => {
    const { d1, d2, a } = c.v; if (!ok(d1, d2, a) || a <= (d1 + d2) / 2) return null;
    const t = Math.max(d1, d2) * 0.2, bt = Math.max(d1, d2) * 0.03, zb = t * 0.5;
    return { boxes: [disc(0, 0, d1, t, { key: 'scheibe-1' }), disc(a, 0, d2, t, { key: 'scheibe-2', c: 'tank' })],
      polys: [{ key: 'riemen-oben', c: 'cable', shade: 'l', pts: [[0, d1 / 2, zb + t * 0.5], [a, d2 / 2, zb + t * 0.5], [a, d2 / 2 + bt, zb + t * 0.5], [0, d1 / 2 + bt, zb + t * 0.5]] }, { key: 'riemen-unten', c: 'cable', shade: 'l', pts: [[0, -d1 / 2, zb + t * 0.5], [a, -d2 / 2, zb + t * 0.5], [a, -d2 / 2 - bt, zb + t * 0.5], [0, -d1 / 2 - bt, zb + t * 0.5]] }],
      marks: [{ n: 1, at: [0, 0, t], title: `Treibende Scheibe ${c.t('d1', 'Ø ')}`, text: c.t('n1', 'dreht mit ') }, { n: 2, at: [a, 0, t], title: `Getriebene Scheibe ${c.t('d2', 'Ø ')}`, text: 'Größere Scheibe = langsamer und kräftiger.' }], note: c.t('a', 'Achsabstand ') };
  },
  feder: (c) => {
    if (!ok(c.v.c1)) return null;
    const boxes: Box[] = [{ x: -9, y: -2, z: -9, w: 18, h: 2, d: 18, c: 'tool' }];
    for (let i = 0; i < 8; i++) boxes.push({ key: `windung-${i}`, x: -6, y: i * 3.2, z: -6, w: 12, h: 1.4, d: 12, cyl: 'y', c: 'metal', bore: 0.72 });
    boxes.push({ x: -9, y: 8 * 3.2, z: -9, w: 18, h: 2, d: 18, c: 'hot' });
    return { boxes, marks: [{ n: 1, at: [0, 8 * 3.2 + 4, 0], title: 'Hier wird gedrückt', text: `Federweg ${c.t('s', '')}` }, { n: 2, at: [6, 12, 6], title: `Feder ${c.t('c1', '')}`, text: 'Härtere Feder = mehr Kraft je Millimeter.' }] };
  },
} satisfies Record<string, Scene>);
const wrenchOrBeam: Scene = (c) => (c.v.f1 !== undefined ? leverBeam(c) : ok(c.v.f, c.v.l) ? wrench(`${c.t('f', 'Kraft ')} · ${c.t('l', 'Hebel ')}`) : null);
SCENES.hebel = wrenchOrBeam;

/**
 * Bohren: Werkstück mit Bohrloch (verdeckte Kontur an der Vorderseite), Späne, der gewählte Bohrertyp in seiner
 * typischen Form und ein Bohrfutter. Durchmesser und Tiefe sind maßstäblich zueinander, der Rest ist schematisch.
 */
export function Drill3D({ d, depth, labels, tool = 'spiral', material = 'holz' }: { d: number; depth: number; labels: string[]; tool?: string; material?: 'holz' | 'metall' | 'kunststoff' }) {
  if (!ok(d)) return null;
  const dep = ok(depth) ? depth : d * 3, H = Math.max(dep * 1.2, d * 2), W = Math.max(d * 4.6, H * 1.15), D = W * 0.7;
  const cxw = W / 2, czw = D / 2, gap = d * 0.18;
  const yc = (y: number, len: number, dia: number, o: Partial<Box> = {}): Box => ({ x: cxw - dia / 2, y, z: czw - dia / 2, w: dia, h: len, d: dia, cyl: 'y', c: 'tool', ...o });
  const wp = material === 'metall' ? 'metal' : material === 'kunststoff' ? 'plaster' : 'wood', chip = material === 'metall' ? 'chipm' : 'chip';
  const boxes: Box[] = [{ key: 'werkstueck', x: 0, y: 0, z: 0, w: W, h: H, d: D, c: wp }, yc(H, d * 0.02, d * 1.04, { key: 'bohrloch', c: 'cable' })];
  // Späne rund um das Loch
  [[1.1, 0.5], [0.9, -1.0], [-1.2, 0.7], [-0.7, -1.2], [1.5, -0.3], [-1.6, -0.2], [0.2, 1.4]].forEach(([dx, dz], i) => boxes.push({ key: `span-${i}`, x: cxw + dx * d - d * 0.14, y: H, z: czw + dz * d - d * 0.1, w: d * (0.22 + (i % 3) * 0.07), h: d * 0.07, d: d * 0.16, c: chip }));
  // Bohrer und Futter als beleuchtete Körper (siehe Mesh3D): Formen nach dem üblichen Aufbau der Bohrertypen.
  const R = d / 2, facets: Facet[] = [];
  const STEEL: RGB = [186, 196, 208], DARK: RGB = [92, 100, 112], BLACK: RGB = [58, 64, 74], GOLD: RGB = [222, 176, 72], WHITE: RGB = [226, 230, 236];
  let y = H + gap;
  const body = (key: string, len: number, o: Partial<Sweep> & { radius: Sweep['radius'] }) => { facets.push(...sweepFacets({ key, cx: cxw, cz: czw, y0: y, y1: y + len, rings: Math.max(2, Math.round(len / (d * 0.09))), seg: 44, color: STEEL, shine: 0.55, capTop: true, ...o })); y += len; };
  const cyl = (key: string, len: number, r: number, o: Partial<Sweep> = {}) => body(key, len, { radius: () => r, rings: 2, ...o });
  const lead = Math.PI * d / Math.tan((30 * Math.PI) / 180); // Drallsteigung bei rund 30° Drallwinkel
  let shankR = R * 0.98;
  if (tool === 'forstner') {
    const hh = Math.max(d * 0.4, 8), sp = d * 0.13;
    body('zentrierspitze', sp, { radius: (t) => d * 0.085 * t, rings: 6, seg: 16, capTop: false });
    y -= sp * 0.15;
    // Kopf: Umfangsschneide als Ring, zwei offene Spanräume vor den Hauptschneiden, oben Schulter zum Schaft
    const open = (th: number) => { const a = ((th % Math.PI) + Math.PI) % Math.PI; return a > 0.3 * Math.PI && a < 0.72 * Math.PI; };
    shankR = Math.max(Math.min(d * 0.14, 5), d * 0.1);
    body('bohrer', hh, { rings: 16, seg: 72, radius: (t) => (t < 0.7 ? R : R - (R - shankR * 1.5) * smooth(0.7, 1, t)), section: (th, t) => (t < 0.62 && open(th) ? 0.34 : 1) });
    cyl('schaft', Math.max(dep * 0.6, d * 1.5), shankR, { capTop: false });
  } else if (tool === 'flachfraes') {
    const sp = d * 0.45, blade = d * 1.15;
    body('zentrierspitze', sp, { radius: (t) => d * 0.12 * t, section: (th) => 0.25 + 0.75 * Math.abs(Math.cos(th)), rings: 8, seg: 20, capTop: false });
    const flat = (th: number) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(th)), 8) + Math.pow(Math.abs(Math.sin(th)) / 0.1, 8), 1 / 8);
    y -= sp * 0.25;
    shankR = Math.max(d * 0.16, 3);
    body('bohrer', blade, { rings: 14, seg: 64, section: flat, radius: (t) => (t < 0.8 ? R : R - (R - shankR * 2.2) * smooth(0.8, 1, t)) });
    body('schaft', Math.max(dep, d * 3), { radius: () => shankR * 1.15, section: (th) => hexSection(th), rings: 2, seg: 24, capTop: false });
  } else if (tool === 'lochsaege') {
    const pilot = d * 0.09, cup = Math.max(d * 0.9, 20);
    body('zentrierbohrer', d * 0.5, { rings: 14, seg: 20, radius: (t) => pilot * Math.min(1, t / 0.25), section: twistSection(0.4), twist: (t) => (2 * Math.PI * t * d * 0.5) / (pilot * 11), capTop: false });
    y -= d * 0.28;
    body('zahnkranz', cup * 0.13, { rings: 3, seg: 96, color: DARK, radius: () => R, section: (th) => 1 + 0.03 * (((th * 28) / (2 * Math.PI)) % 1 < 0.5 ? 1 : -1), capTop: false });
    body('bohrer', cup * 0.87, { rings: 8, seg: 56, color: WHITE, shine: 0.25, radius: () => R * 0.985 });
    shankR = Math.max(d * 0.12, 4);
    body('schaft', d * 0.7, { radius: () => shankR * 1.15, section: (th) => hexSection(th), rings: 2, seg: 24, capTop: false });
  } else if (tool === 'stufen') {
    const steps = 6, sl = d * 0.24;
    body('spitze', d * 0.16, { color: GOLD, radius: (t) => R * 0.26 * t, rings: 5, seg: 24, capTop: false });
    const nut = (th: number) => (Math.abs((((th + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) < 0.3 ? 0.62 : 1);
    body('bohrer', steps * sl, { color: GOLD, shine: 0.7, rings: steps * 6, seg: 72, section: nut, radius: (t) => { const k = Math.min(steps - 1, Math.floor(t * steps)), f = t * steps - k; return R * (0.26 + (0.74 * k) / (steps - 1)) * (f < 0.12 ? 0.94 + 0.5 * f : 1); } });
    shankR = d * 0.19;
    body('schaft', d * 1.3, { radius: () => shankR * 1.15, section: (th) => hexSection(th), rings: 2, seg: 24, capTop: false });
  } else if (tool === 'schlangen') {
    const fl = Math.max(dep * 1.15, d * 7), sp = d * 0.4, pitch = d * 1.15;
    body('zentrierspitze', sp, { radius: (t) => d * 0.13 * t, section: (th) => 0.75 + 0.25 * Math.cos(th), twist: (t) => t * 2 * Math.PI * 3, rings: 14, seg: 20, capTop: false });
    y -= sp * 0.2;
    // eingängige, tiefe Wendel um einen dünnen Kern
    body('bohrer', fl, { color: BLACK, shine: 0.35, rings: Math.round(fl / (d * 0.05)), seg: 40, radius: (t) => R * Math.min(1, 0.55 + t * 30), section: (th) => 0.3 + 0.7 * Math.pow(smooth(0, 1, (Math.cos(th) + 1) / 2), 2.2), twist: (t) => (2 * Math.PI * t * fl) / pitch });
    shankR = d * 0.3;
    body('schaft', d * 1.4, { radius: () => shankR * 1.15, section: (th) => hexSection(th), rings: 2, seg: 24, capTop: false });
  } else {
    const fl = Math.max(dep * 1.15, d * 5.5), rings = Math.round(fl / (d * 0.06));
    const tw = (len: number) => (t: number) => (2 * Math.PI * t * len) / lead;
    if (tool === 'holzspiral') {
      const sp = d * 0.3;
      body('zentrierspitze', sp, { radius: (t) => d * 0.1 * t, rings: 6, seg: 16, capTop: false });
      // zwei Vorschneider außen an den Stegen
      for (const sgn of [1, -1]) facets.push(...sweepFacets({ key: 'vorschneider', cx: cxw + sgn * R * 0.82, cz: czw, y0: y - sp * 0.55, y1: y, rings: 4, seg: 12, radius: (t) => d * 0.07 * t, color: STEEL, shine: 0.5 }));
      body('bohrer', fl, { rings, section: twistSection(0.3), twist: tw(fl), radius: () => R });
    } else {
      // Kegelspitze mit 118°: Höhe = Radius / tan(59°); die Spannuten laufen bis in die Spitze
      const pt = R / Math.tan((59 * Math.PI) / 180), len = pt + fl;
      body('bohrer', len, { rings, section: twistSection(0.34), twist: tw(len), radius: (t) => R * Math.min(1, (t * len) / pt), color: material === 'metall' ? [150, 158, 170] : STEEL });
    }
    cyl('schaft', d * 1.6, shankR, { capTop: false });
  }
  // Schnellspannbohrfutter: Kegelnase, geriffelte Hülse, Bund
  const cr = Math.max(shankR * 2.7, d * 0.75), ch = cr * 2.5;
  y -= shankR * 1.2;
  body('futterspitze', cr * 0.75, { color: STEEL, rings: 8, seg: 48, radius: (t) => cr * (0.52 + 0.44 * smooth(0, 1, t)), capTop: false });
  body('futter', ch * 0.52, { color: BLACK, shine: 0.3, rings: 6, seg: 96, radius: () => cr, section: (th) => 1 + 0.022 * (((th * 30) / (2 * Math.PI)) % 1 < 0.5 ? 1 : -1), capTop: false });
  body('futterbund', cr * 0.18, { color: STEEL, rings: 2, seg: 48, radius: () => cr * 0.9, capTop: false });
  body('futterring', cr * 0.5, { color: DARK, rings: 3, seg: 48, radius: () => cr * 0.98 });
  cyl('spindel', cr * 0.6, cr * 0.42, { color: STEEL });
  const hd = Math.min(dep, H), polys: Poly[] = [{ key: 'bohrloch-tiefe', hidden: true, pts: [[cxw - d / 2, H, D], [cxw + d / 2, H, D], [cxw + d / 2, H - hd, D], [cxw - d / 2, H - hd, D]] }];
  const dims: Dim3[] = ok(depth) ? [{ a: [W, H - hd, D], b: [W, H, D], text: labels[1] ?? '', dx: 1.2, dy: 0.3, anchor: 'start' }] : [];
  return <div className="d3-stage calc-3d" data-art3d="bohren" data-tool={tool}><Iso boxes={boxes} facets={facets} polys={polys} dims={dims} note={[labels[0], ...labels.slice(2)].filter(Boolean).join(' · ')} label="Räumliche Skizze: Bohrer mit Bohrfutter über dem Werkstück" /></div>;
}

export const hasCalc3D = (id: string) => id in SCENES;

export function Calc3D({ def, values, thumb }: { def: CalcDef; values: Record<string, number>; thumb?: boolean }) {
  const scene = SCENES[def.id];
  if (!scene) return null;
  const num = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100).replace('.', ',') : '–');
  const t = (key: string, prefix = '') => {
    const i = def.inputs.find((x) => x.key === key);
    if (!i) return '';
    const u = unitOf(i);
    return `${prefix}${num(values[key])}${u ? ` ${u}` : ''}`;
  };
  const s = scene({ v: values, t });
  if (!s) return <div className="d3-empty muted small">Skizze erscheint, sobald alle Maße gültig sind.</div>;
  return <div className="d3-stage calc-3d" data-art3d={def.id}><Iso thumb={thumb} boxes={s.boxes} polys={s.polys} dims={s.dims} marks={s.marks} note={s.note} label={`Räumliche Skizze: ${def.title}`} />{!thumb && s.marks && <MarkLegend marks={s.marks} />}</div>;
}
