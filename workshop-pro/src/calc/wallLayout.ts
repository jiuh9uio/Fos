/**
 * Verlegeplan für Wände: Fliesen, Platten, Paneele und Holzverkleidung in allen Mustern des Bodenplaners
 * (Fischgrät, Chevron, Verbände, Würfel …) – mit Türen, Fenstern und anderen Aussparungen an ihrer Position.
 *
 * Gerechnet wird mit derselben, getesteten Musterberechnung wie am Boden (layPattern). Die Wand wird dafür in
 * Rechtecke ohne Aussparungen zerlegt. Koordinaten: x von links, y von oben (Decke = 0); Aussparungen werden
 * wie am Bau üblich mit Abstand von links und Unterkante über dem Boden eingegeben.
 */
import { CalcError, fmt as fm } from '../core/num';
import type { Box } from './flooring';
import { layPattern, type PatternId, type PatternResult } from './parquet';
import { tileShopping, type ShopItem, type TileShopOptions } from './shopping';

export type OpeningKind = 'tuer' | 'fenster' | 'sonstiges';
export interface WallOpening { id: string; kind: OpeningKind; /** Abstand von der linken Wandkante (mm) */ x: number; /** Unterkante über dem Boden (mm) */ y: number; w: number; h: number }
export interface WallLayoutInput {
  width: number; height: number; openings: WallOpening[];
  /** Fuge/Abstand an Wandrändern und um Aussparungen (Silikon-, Dehnfuge) in mm */ edgeGap: number;
  pattern: PatternId;
  /** Maß eines Stücks (Fliese, Paneel, Stab) ohne Fuge */ pieceLength: number; pieceWidth: number;
  /** Fugenbreite zwischen den Stücken (Fliesen); 0 bei Paneelen/Nut und Feder */ joint: number;
  direction: 'waagrecht' | 'senkrecht'; diagonal: boolean;
  offsetX: number; offsetY: number; wastePercent: number;
}
export interface WallLayoutResult {
  plan: PatternResult; boxes: Box[];
  grossArea: number; openingArea: number; netArea: number;
  /** Länge aller Anschlüsse (Wandränder + Laibungskanten) – für Silikon, Abschluss- oder Eckprofile */ edgeLength: number;
  warnings: string[];
}
const OPENING_LABEL: Record<OpeningKind, string> = { tuer: 'Tür', fenster: 'Fenster', sonstiges: 'Aussparung' };
export const openingLabel = (k: OpeningKind) => OPENING_LABEL[k];

/** Wand ohne Aussparungen als disjunkte Rechtecke (Raster aus allen Kanten, Zellen zeilenweise zusammengefasst). */
export function wallBoxes(W: number, H: number, openings: WallOpening[], gap: number): Box[] {
  const ax0 = gap, ay0 = gap, ax1 = W - gap, ay1 = H - gap;
  if (!(ax1 > ax0 && ay1 > ay0)) throw new CalcError('Die Randfuge ist größer als die halbe Wand.');
  // Aussparungen in Wandkoordinaten (y von oben), um die Fuge vergrößert und auf die Fläche begrenzt
  const holes = openings.map((o) => ({ x0: Math.max(ax0, o.x - gap), x1: Math.min(ax1, o.x + o.w + gap), y0: Math.max(ay0, H - o.y - o.h - gap), y1: Math.min(ay1, H - o.y + gap) })).filter((h) => h.x1 > h.x0 && h.y1 > h.y0);
  const xs = [...new Set([ax0, ax1, ...holes.flatMap((h) => [h.x0, h.x1])])].sort((a, b) => a - b);
  const ys = [...new Set([ay0, ay1, ...holes.flatMap((h) => [h.y0, h.y1])])].sort((a, b) => a - b);
  const out: Box[] = [];
  for (let j = 0; j + 1 < ys.length; j++) {
    let run: Box | null = null;
    for (let i = 0; i + 1 < xs.length; i++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      const free = !holes.some((h) => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1);
      if (free && run && Math.abs(run.x1 - xs[i]) < 1e-9) run.x1 = xs[i + 1];
      else if (free) { run = { x0: xs[i], y0: ys[j], x1: xs[i + 1], y1: ys[j + 1] }; out.push(run); }
      else run = null;
    }
  }
  return out;
}

/** Umfang einer Fläche aus disjunkten Rechtecken: Summe der Rechteckumfänge minus doppelt gezählte gemeinsame Kanten. */
export function unionPerimeter(boxes: Box[]): number {
  const eq = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const ov = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  let p = boxes.reduce((s, b) => s + 2 * (b.x1 - b.x0 + b.y1 - b.y0), 0);
  for (let a = 0; a < boxes.length; a++) for (let b = 0; b < boxes.length; b++) {
    if (a === b) continue;
    const A = boxes[a], B = boxes[b];
    if (eq(A.x1, B.x0)) p -= 2 * ov(A.y0, A.y1, B.y0, B.y1);
    if (eq(A.y1, B.y0)) p -= 2 * ov(A.x0, A.x1, B.x0, B.x1);
  }
  return p;
}

export function wallLayout(i: WallLayoutInput): WallLayoutResult {
  const W = i.width, H = i.height;
  if (!(W > 0) || !(H > 0)) throw new CalcError('Wandbreite und -höhe müssen größer als 0 sein.');
  if (!(i.edgeGap >= 0)) throw new CalcError('Die Randfuge muss ≥ 0 sein.');
  if (!(i.joint >= 0)) throw new CalcError('Die Fugenbreite muss ≥ 0 sein.');
  if (!(i.pieceLength > 0) || !(i.pieceWidth > 0)) throw new CalcError('Länge und Breite eines Stücks müssen größer als 0 sein.');
  const warnings: string[] = [];
  // Fliesenspiegel/halbhohe Verkleidung: Aussparungen über der Belagshöhe werden abgeschnitten bzw. weggelassen
  const openings: WallOpening[] = [];
  for (const [k, o] of i.openings.entries()) {
    const n = `${openingLabel(o.kind)} ${k + 1}`;
    if (!(o.w > 0) || !(o.h > 0)) throw new CalcError(`${n}: Breite und Höhe müssen größer als 0 sein.`);
    if (!(o.x >= 0) || !(o.y >= 0) || o.x + o.w > W + 1e-6) throw new CalcError(`${n} liegt nicht ganz in der Wand (Abstand links + Breite darf höchstens die Wandbreite sein).`);
    if (o.y >= H) { warnings.push(`${n} liegt ganz über der Belagshöhe und wird nicht abgezogen.`); continue; }
    if (o.y + o.h > H + 1e-6) warnings.push(`${n} reicht über die Belagshöhe – abgezogen wird nur der Teil bis ${fm(H, 0)} mm.`);
    openings.push({ ...o, h: Math.min(o.h, H - o.y) });
  }
  for (let a = 0; a < openings.length; a++) for (let b = a + 1; b < openings.length; b++) {
    const p = openings[a], q = openings[b];
    if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) warnings.push(`${openingLabel(p.kind)} und ${openingLabel(q.kind)} überschneiden sich – Maße prüfen.`);
  }
  const boxes = wallBoxes(W, H, openings, i.edgeGap);
  if (!boxes.length) throw new CalcError('Nach Abzug der Aussparungen bleibt keine Fläche.');
  // Mit Fuge: Rastermaß = Stück + Fuge; die Stückzahl ergibt sich aus dem Raster, gekauft wird das Stück ohne Fuge
  const plan = layPattern({ pattern: i.pattern, room: { length: W, width: H, cutLength: 0, cutWidth: 0 }, gap: 0, boxes, plankLength: i.pieceLength + i.joint, plankWidth: i.pieceWidth + i.joint, direction: i.direction === 'waagrecht' ? 'laenge' : 'breite', diagonal: i.diagonal, offsetX: i.offsetX, offsetY: i.offsetY, wastePercent: i.wastePercent });
  // Belegte Fläche der Aussparungen (Überschneidungen nur einmal) und Länge aller Anschlüsse = Umfang der Belagsfläche
  const bare = wallBoxes(W, H, openings, 0);
  const openingArea = W * H - bare.reduce((s, b) => s + (b.x1 - b.x0) * (b.y1 - b.y0), 0);
  const edgeLength = unionPerimeter(bare);
  const thin = plan.pieces.filter((p) => !p.full && p.area < 0.15 * (i.pieceLength + i.joint) * (i.pieceWidth + i.joint)).length;
  if (thin > 0) warnings.push(`${thin} sehr kleine Zuschnitte (unter 15 % eines Stücks) – Muster mit den Reglern verschieben, damit an Rändern und Laibungen keine schmalen Streifen entstehen.`);
  return { plan: { ...plan, warnings: [...plan.warnings, ...warnings] }, boxes, grossArea: W * H, openingArea, netArea: plan.netArea, edgeLength, warnings: [...plan.warnings, ...warnings] };
}

export type WallMaterial = 'fliesen' | 'paneel';
/**
 * Einkaufsliste zur Wand. Fliesen: gleiche Formeln wie am Boden (Kleber, Fugenmörtel, Kreuze laut Datenblatt-Eingaben),
 * Silikon über die tatsächliche Anschlusslänge. Paneele/Holz: Stückzahl je Sorte und Abschlussleisten über die Anschlusslänge;
 * Unterkonstruktion und Befestigung hängen vom System ab und stehen nicht in der Liste.
 */
export function wallShopping(r: WallLayoutResult, i: WallLayoutInput, material: WallMaterial, tile: TileShopOptions, perPack: number): ShopItem[] {
  const need = r.plan.kinds.reduce((s, k) => s + k.need, 0);
  const edge = `${fm(r.edgeLength / 1000, 2)} m an Boden, Decke, Wandecken und um Türen/Fenster`;
  if (material === 'fliesen') {
    return tileShopping(need, r.netArea, { perimeter: r.edgeLength }, { ...tile, perPack, tileLength: i.pieceLength, tileWidth: i.pieceWidth, jointWidth: i.joint, doorWidth: 0, skirtingTileLength: 0 })
      .map((it) => (it.key === 'silikon' ? { ...it, detail: `${edge}; Kartuschen laut Ergiebigkeit auf dem Gebinde` } : it));
  }
  if (!Number.isInteger(perPack) || perPack < 0) throw new CalcError('Stück je Paket muss eine ganze Zahl ≥ 0 sein (0 = einzeln).');
  const items: ShopItem[] = r.plan.kinds.map((k) => ({ key: `stueck-${k.key}`, group: 'Verkleidung', name: `${r.plan.kinds.length > 1 ? `${k.label}, ` : ''}${fm(i.pieceLength, 0)} × ${fm(i.pieceWidth, 0)} mm`, qty: k.need, unit: 'Stück', detail: `${k.full} ganze + Zuschlag, ${k.cut} Zuschnitte` }));
  if (perPack > 0) items.push({ key: 'pakete', group: 'Verkleidung', name: `Pakete zu ${perPack} Stück`, qty: Math.ceil(need / perPack), unit: 'Pakete', detail: `${need} Stück – statt der Einzelstücke oben, nicht zusätzlich` });
  items.push({ key: 'leisten', group: 'Zubehör', name: 'Abschluss- und Eckleisten', qty: Math.ceil(r.edgeLength / 100) / 10, unit: 'm', detail: `${edge}; Leistenlänge und Zuschlag für Gehrungen selbst wählen` });
  return items;
}

/**
 * Mehrere Wände eines Raums zu einem Ergebnis für die Einkaufsliste zusammenzählen. Jede Wand ist für sich gelegt
 * (eigene Zuschnitte, eigener Zuschlag) – Stückzahlen, Flächen und Anschlusslängen werden addiert. Eine Raumecke
 * gehört zu zwei Wänden, ist aber nur eine Fuge: je gemeinsamer Ecke wird die Höhe einmal abgezogen.
 */
export function mergeWallLayouts(rs: WallLayoutResult[], sharedCorners: number, height: number): WallLayoutResult {
  if (!rs.length) throw new CalcError('Keine Wand zum Zusammenzählen.');
  const kinds = new Map<string, WallLayoutResult['plan']['kinds'][number]>();
  for (const r of rs) for (const k of r.plan.kinds) {
    const have = kinds.get(k.key);
    kinds.set(k.key, have ? { ...have, full: have.full + k.full, cut: have.cut + k.cut, need: have.need + k.need } : { ...k });
  }
  const sum = (f: (r: WallLayoutResult) => number) => rs.reduce((a, r) => a + f(r), 0);
  const netArea = sum((r) => r.netArea);
  const plan = { ...rs[0].plan, pieces: [], boxes: [], kinds: [...kinds.values()], netArea, laidArea: sum((r) => r.plan.laidArea), purchaseArea: sum((r) => r.plan.purchaseArea), full: sum((r) => r.plan.full), cut: sum((r) => r.plan.cut), warnings: [] };
  return { plan, boxes: [], grossArea: sum((r) => r.grossArea), openingArea: sum((r) => r.openingArea), netArea, edgeLength: Math.max(0, sum((r) => r.edgeLength) - Math.max(0, sharedCorners) * height), warnings: [] };
}
