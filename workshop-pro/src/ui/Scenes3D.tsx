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
import { boxDims, Iso, type Box, type Dim3, type Poly } from './Iso';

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
  const boxes: Box[] = [];
  for (let i = 0; i < r.count; i++) {
    const y = i * fw, a = i % 2 === 0;
    boxes.push({ key: `a-${i}`, x: 0, y, z: Lz - t, w: a ? Lx : Lx - t, h: fw, d: t, c: 'wood' });
    boxes.push({ key: `b-${i}`, x: Lx - t, y, z: 0, w: t, h: fw, d: a ? Lz - t : Lz, c: 'wood2' });
  }
  const o = B * 0.12;
  const dims: Dim3[] = [{ a: [-o, 0, Lz], b: [-o, B, Lz], text: `Brettbreite ${mm(B)}`, dx: -0.6, dy: 0.3, anchor: 'end' }];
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
  const dims: Dim3[] = [{ a: [-o, 0, Lz], b: [-o, B, Lz], text: `Brettbreite ${mm(B)}`, dx: -0.6, dy: 0.3, anchor: 'end' }];
  return <Iso thumb={thumb} boxes={boxes} polys={polys} dims={dims} label={`Räumliche Skizze: Schwalbenschwanzzinkung mit ${i.tails} Schwalben`} note={`${i.tails} Schwalben · ${fmt(r.angle, 1)}°`} />;
}

/* ───────── Rechner (CalcDef) mit räumlicher Skizze ───────── */

interface Ctx { v: Record<string, number>; t: (key: string, prefix?: string) => string }
type Scene = (c: Ctx) => { boxes: Box[]; polys?: Poly[]; dims?: Dim3[]; note?: string } | null;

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
  return <div className="d3-stage calc-3d" data-art3d={def.id}><Iso thumb={thumb} boxes={s.boxes} polys={s.polys} dims={s.dims} note={s.note} label={`Räumliche Skizze: ${def.title}`} /></div>;
}
