/**
 * Verkofferung (Rohr-/Schachtverkleidung) mit Gipskarton: Zuschnittteile, Unterkonstruktion und Einkaufsmengen.
 *
 * Eingaben sind die AUSSENMASSE des fertigen Koffers. Die Vorderseite (bzw. Unterseite) läuft über die Kanten der
 * Seitenteile durch; Seitenteile sind darum um die Plattendicke schmaler. Bei zwei Lagen wird die innere Lage
 * entsprechend kleiner.
 *
 * Abstände (Querstücke, Schrauben, Wandbefestigung) sind Eingaben. Vorgaben kommen aus `DRYWALL_DEFAULTS` (siehe dort:
 * Ständerachsabstand ≤ 625 mm und Schraubenabstand ≤ 250 mm aus Herstellerunterlagen mit Verweis auf DIN 18181,
 * Dübelabstand und Spachtelverbrauch sind übliche Werte). Für Holzlatten gelten dieselben Vorgaben als Richtwert.
 * Mengenermittlung für den Einkauf – keine Aussage zu Tragfähigkeit, Brand-, Schall- oder Feuchteschutz.
 */
import { CalcError } from '../core/num';
import { DRYWALL_DEFAULTS } from './drywall';
import { optimizePanels, type PartSpec } from './cutting/panel';
import { gkCutLength } from './cutting/gipskarton';
import { optimizeLinear, type LinPart } from './cutting/linear';
import type { ShopItem } from './shopping';

/** ecke = 2 sichtbare Seiten (Koffer in der Ecke), wand = 3 sichtbare Seiten (frei vor einer Wand) */
export type BoxKind = 'ecke' | 'wand';
export type BoxDir = 'senkrecht' | 'waagerecht';
export type BoxFrame = 'holz' | 'metall';

export interface BoxInput {
  kind: BoxKind; dir: BoxDir; frame: BoxFrame;
  /** Außenmaß der Vorderseite (senkrecht) bzw. der Unterseite (waagerecht), mm */
  width: number;
  /** Außenmaß von der Wand bzw. Decke bis zur Vorderkante, mm */
  depth: number;
  /** Höhe (senkrecht) bzw. Länge (waagerecht), mm */
  length: number;
  layers: 1 | 2;
  boardLength: number; boardWidth: number; boardThickness: number;
  /** Abstand der Querstücke, mm */
  spacing: number;
  /** Schraubenabstand der (äußeren) Plattenlage, mm */
  screwSpacing: number;
  /** Schraubenabstand der inneren Lage bei zwei Lagen, mm */
  screwSpacingInner: number;
  /** Abstand der Befestigungen an Wand/Decke/Boden, mm */
  anchorSpacing: number;
  /** Lieferlänge der Latten bzw. Profile, mm */
  barLength: number;
  /** Lieferlänge der UW-Profile (nur Metall), mm */
  uwLength: number;
  /** Spachtel je m Fuge, kg */
  fillerPerMeter: number;
}

export const BOX_DEFAULTS: BoxInput = {
  kind: 'ecke', dir: 'senkrecht', frame: 'holz',
  width: 300, depth: 250, length: 2500, layers: 1,
  boardLength: 2000, boardWidth: 1250, boardThickness: 12.5,
  spacing: DRYWALL_DEFAULTS.studSpacing, screwSpacing: DRYWALL_DEFAULTS.screwWall, screwSpacingInner: DRYWALL_DEFAULTS.screwWallFirstLayer,
  anchorSpacing: DRYWALL_DEFAULTS.anchorSpacing, barLength: 3000, uwLength: DRYWALL_DEFAULTS.uwLength,
  fillerPerMeter: DRYWALL_DEFAULTS.fillerPerMeter,
};

export interface BoxFace { name: string; width: number; layer: number }
export interface BoxResult {
  faces: BoxFace[];
  /** Zuschnittteile Gipskarton (gleiche Maße zusammengefasst) */
  parts: PartSpec[];
  sheets: number;
  /** Schnittkanten, die du selbst anfasen musst (mm Gesamtlänge; Annahme: Platten mit ab Werk gefassten Längskanten) */
  chamferLength: number;
  /** dasselbe, wenn die Platten ungefasst sind (alle Kanten) */
  chamferLengthAll: number;
  /** Unterkonstruktion: Teile zum Ablängen und Stangenbedarf */
  frameParts: { group: 'wand' | 'ecke' | 'quer'; name: string; length: number; qty: number }[];
  bars: number; uwBars: number;
  crossPositions: number;
  items: ShopItem[];
  steps: string[];
  warnings: string[];
}

const up = (v: number) => Math.ceil(v - 1e-9);
const r1 = (v: number) => Math.round(v * 10) / 10;
const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const pos = (v: number, name: string) => {
  if (!(typeof v === 'number' && Number.isFinite(v) && v > 0)) throw new CalcError(`${name} fehlt oder ist nicht größer als 0.`);
  return v;
};
/** Länge in Stücke ≤ max zerlegen (volle Stücke + Rest) */
export const splitLength = (len: number, max: number): number[] => {
  const out: number[] = [];
  let rest = len;
  while (rest > max + 1e-9) { out.push(max); rest -= max; }
  if (rest > 1e-9) out.push(r1(rest));
  return out;
};

export function boxing(i: BoxInput): BoxResult {
  const B = pos(i.width, 'Breite'), T = pos(i.depth, 'Tiefe'), H = pos(i.length, i.dir === 'senkrecht' ? 'Höhe' : 'Länge');
  const d = pos(i.boardThickness, 'Plattendicke'), BL = pos(i.boardLength, 'Plattenlänge'), BW = pos(i.boardWidth, 'Plattenbreite');
  const n = i.layers === 2 ? 2 : 1;
  const s = i.kind === 'wand' ? 2 : 1; // Zahl der Seitenteile
  const steps: string[] = [], warnings: string[] = [];
  const frontName = i.dir === 'senkrecht' ? 'Vorderseite' : 'Unterseite';
  const sideName = i.dir === 'senkrecht' ? 'Seitenteil' : 'Seitenteil (senkrecht)';

  // 1) Flächen je Lage (k = 1 innen … n außen)
  const faces: BoxFace[] = [];
  for (let k = 1; k <= n; k++) {
    const o = (n - k) * d;
    const fw = r1(B - s * o), sw = r1(T - o - d);
    if (fw <= 0 || sw <= 0) throw new CalcError('Breite oder Tiefe ist zu klein für die Plattendicke.');
    faces.push({ name: `${frontName}${n === 2 ? ` (Lage ${k})` : ''}`, width: fw, layer: k });
    for (let j = 0; j < s; j++) faces.push({ name: `${sideName}${s === 2 ? (j === 0 ? ' links' : ' rechts') : ''}${n === 2 ? ` (Lage ${k})` : ''}`, width: sw, layer: k });
  }
  steps.push(`${frontName}: ${fm(B, 0)} mm breit, läuft über die Seitenkanten. ${sideName}: Tiefe ${fm(T, 0)} − Plattendicke ${fm(d)} = ${fm(T - d)} mm.`);
  if (n === 2) steps.push(`Innere Lage je Seite um ${fm(d)} mm kleiner. Stöße der zweiten Lage gegenüber der ersten versetzen.`);

  // 2) Zuschnittteile: Länge in Plattenlängen, Breite in Plattenbreiten teilen
  const map = new Map<string, PartSpec>();
  let jointLen = 0;
  for (const f of faces) {
    const ls = splitLength(H, BL), ws = splitLength(f.width, BW);
    if (f.layer === n) jointLen += (ls.length - 1) * f.width + (ws.length - 1) * H;
    for (const l of ls) for (const w of ws) {
      const key = `${f.name.replace(/ (links|rechts)/, '')}|${l}|${w}`;
      const e = map.get(key);
      if (e) e.qty += 1;
      else map.set(key, { id: `k${map.size + 1}`, name: f.name.replace(/ (links|rechts)/, ''), length: Math.max(l, w), width: Math.min(l, w), qty: 1, grain: 'egal' });
    }
  }
  const parts = [...map.values()];
  if (H > BL) steps.push(`${i.dir === 'senkrecht' ? 'Höhe' : 'Länge'} ${fm(H, 0)} mm ist länger als die Platte (${fm(BL, 0)} mm) – jede Seite wird gestoßen: ${splitLength(H, BL).map((x) => fm(x, 0)).join(' + ')} mm.`);
  const plan = optimizePanels(parts, [{ id: 'gk', name: 'Platte', length: BL, width: BW, qty: null }], { kerf: 0, trim: 0, minRemnantLength: 300, minRemnantWidth: 150 });
  const sheets = plan.best?.stats.sheetCount ?? 0;
  if (plan.errors.length) warnings.push(...plan.errors);
  const sheetLayouts = plan.best?.sheets ?? [];
  const chamferLength = gkCutLength(sheetLayouts, true), chamferLengthAll = gkCutLength(sheetLayouts, false);
  // Kanten anfasen gehört bei jeder Verkofferung dazu – ohne Fase lassen sich Stöße und Ecken nicht sauber verspachteln (Verarbeitungshinweis)
  steps.push(`Alle selbst geschnittenen Kanten anfasen (leicht schräg, etwa 45°, mit Hobel oder Raspel) – auch die Stöße und Ecken. Die ab Werk gefasste Längskante der Platte bleibt. Zusammen ca. ${fm(chamferLength / 1000, 1)} m Schnittkante (bei ungefasster Platte ${fm(chamferLengthAll / 1000, 1)} m). Maß der Fase und Spachtelfuge laut Plattenhersteller.`);

  // 3) Unterkonstruktion
  const crossPositions = Math.max(0, up(H / pos(i.spacing, 'Abstand der Querstücke')) - 1);
  const endRun = B + s * T; // Umfang der offenen Kofferform an einem Ende
  const frameParts: BoxResult['frameParts'] = [
    { group: 'wand', name: i.dir === 'senkrecht' ? 'Anschluss an der Wand (senkrecht)' : 'Anschluss an Wand/Decke (längs)', length: H, qty: 2 },
    { group: 'wand', name: i.dir === 'senkrecht' ? 'Anschluss Boden und Decke (Vorderseite)' : 'Anschluss an den Enden (Unterseite)', length: B, qty: 2 },
    { group: 'wand', name: i.dir === 'senkrecht' ? 'Anschluss Boden und Decke (Seite)' : 'Anschluss an den Enden (Seite)', length: T, qty: 2 * s },
    { group: 'ecke', name: 'Außenecke', length: H, qty: s },
    ...(crossPositions > 0 ? [
      { group: 'quer' as const, name: `Querstück ${frontName}`, length: B, qty: crossPositions },
      { group: 'quer' as const, name: 'Querstück Seite', length: T, qty: crossPositions * s },
    ] : []),
  ];
  steps.push(`Unterkonstruktion: 2 Anschlüsse an der ${i.dir === 'senkrecht' ? 'Wand' : 'Wand/Decke'}, ${s} Außenecke${s > 1 ? 'n' : ''}, oben und unten ein Rahmen (${fm(endRun, 0)} mm)` +
    (crossPositions ? `, dazwischen ${crossPositions} Querstück-Ebene${crossPositions > 1 ? 'n' : ''} (Abstand höchstens ${fm(i.spacing, 0)} mm).` : '.'));

  const bar = pos(i.barLength, 'Lieferlänge'), uwBar = i.frame === 'metall' ? pos(i.uwLength, 'Lieferlänge UW') : bar;
  const barsFor = (list: BoxResult['frameParts'], stock: number) => {
    const lp: LinPart[] = [];
    list.forEach((p, pi) => splitLength(p.length, stock).forEach((l, li) => lp.push({ id: `f${pi}-${li}`, name: p.name, length: l, qty: p.qty })));
    if (!lp.length) return 0;
    return optimizeLinear(lp, [{ id: 'bar', name: 'Stange', length: stock, qty: null }], { kerf: 0, minRest: 0, trimStart: 0 }).best?.stats.barCount ?? 0;
  };
  let bars: number, uwBars = 0;
  if (i.frame === 'metall') {
    uwBars = barsFor(frameParts.filter((p) => p.group === 'wand'), uwBar);
    bars = barsFor(frameParts.filter((p) => p.group !== 'wand'), bar);
  } else bars = barsFor(frameParts, bar);
  const metersOf = (g: (p: BoxResult['frameParts'][number]) => boolean) => frameParts.filter(g).reduce((a, p) => a + p.length * p.qty, 0) / 1000;

  // 4) Befestigung
  const anchor = pos(i.anchorSpacing, 'Befestigungsabstand');
  const anchors = frameParts.filter((p) => p.group === 'wand').reduce((a, p) => a + p.qty * (up(p.length / anchor) + 1), 0);
  const screwsAlong = (len: number, sp: number) => up(len / sp) + 1;
  let boardScrews = 0;
  for (const f of faces) {
    const sp = n === 2 && f.layer === 1 ? pos(i.screwSpacingInner, 'Schraubenabstand innere Lage') : pos(i.screwSpacing, 'Schraubenabstand');
    boardScrews += 2 * screwsAlong(H, sp) + (crossPositions + 2) * screwsAlong(f.width, sp);
  }
  const joints = 2 * frameParts.filter((p) => p.group === 'quer').reduce((a, p) => a + p.qty, 0) + 2 * s * 2; // Enden der Querstücke + Ecken an den Rahmen
  const corner = s * H / 1000;
  const jointM = jointLen / 1000 + corner;

  const items: ShopItem[] = [
    { key: 'gk', group: 'Platten', name: `Gipskartonplatte ${fm(BL, 0)} × ${fm(BW, 0)} × ${fm(d)} mm`, qty: sheets, unit: 'Stk', detail: `${parts.reduce((a, p) => a + p.qty, 0)} Zuschnittteile, laut Schnittplan` },
    ...(i.frame === 'metall' ? [
      { key: 'uw', group: 'Unterkonstruktion', name: `UW-Profil ${fm(uwBar / 1000, 2)} m (Anschlüsse)`, qty: uwBars, unit: 'Stk', detail: `${fm(metersOf((p) => p.group === 'wand'), 2)} m Anschlüsse an Wand, Boden, Decke` },
      { key: 'cw', group: 'Unterkonstruktion', name: `CW-Profil ${fm(bar / 1000, 2)} m (Ecken, Querstücke)`, qty: bars, unit: 'Stk', detail: `${fm(metersOf((p) => p.group !== 'wand'), 2)} m Ecken und Querstücke` },
      { key: 'blech', group: 'Befestigung', name: 'Profilverbindungen (Blechschraube oder Crimpen)', qty: joints, unit: 'Stellen', detail: 'Profil an Profil, je Verbindungsstelle' },
    ] : [
      { key: 'latte', group: 'Unterkonstruktion', name: `Holzlatte ${fm(bar / 1000, 2)} m`, qty: bars, unit: 'Stk', detail: `${fm(metersOf(() => true), 2)} m gesamt. Querschnitt passend zum Abstand wählen` },
      { key: 'holzschr', group: 'Befestigung', name: 'Holzschrauben für Lattenverbindungen', qty: joints, unit: 'Stk', detail: 'eine je Verbindungsstelle, Länge passend zur Latte' },
    ]),
    { key: 'duebel', group: 'Befestigung', name: 'Befestigung an Wand/Decke/Boden (Dübel + Schraube)', qty: anchors, unit: 'Stk', detail: `Abstand ${fm(anchor, 0)} mm, je Anschluss +1 – Dübel passend zum Untergrund wählen` },
    { key: 'gkschr', group: 'Befestigung', name: `Schnellbauschrauben für ${i.frame === 'metall' ? 'Metall' : 'Holz'}`, qty: boardScrews, unit: 'Stk', detail: `Schraubenabstand ${fm(i.screwSpacing, 0)} mm${n === 2 ? `, innere Lage ${fm(i.screwSpacingInner, 0)} mm` : ''} – Länge nach Plattendicke und Lagen` },
    { key: 'eck', group: 'Verspachtelung', name: 'Kantenschutz für Außenecken', qty: r1(corner), unit: 'm', detail: `${s} Außenecke${s > 1 ? 'n' : ''} × ${fm(H / 1000, 2)} m` },
    { key: 'band', group: 'Verspachtelung', name: 'Fugendeckstreifen', qty: r1(jointLen / 1000), unit: 'm', detail: 'Plattenstöße der äußeren Lage; je nach Spachtel und Kantenform' },
    { key: 'spachtel', group: 'Verspachtelung', name: 'Fugenspachtel', qty: r1(Math.max(0.1, jointM * i.fillerPerMeter)), unit: 'kg', detail: `${fm(jointM, 2)} m Fugen und Ecken × ${fm(i.fillerPerMeter, 2)} kg/m (üblicher Wert, Herstellerangabe beachten)` },
  ];
  if (B > 1000 || T > 1000) warnings.push('Großer Koffer: Abstände und Unterkonstruktion mit dem Systemhersteller abgleichen.');
  return { faces, parts, sheets, chamferLength, chamferLengthAll, frameParts, bars, uwBars, crossPositions, items, steps, warnings };
}
