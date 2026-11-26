/**
 * Befestigungsplan aus den Maßen eines Objekts: Gewicht schätzen, Anzahl und Lage der Befestigungspunkte vorschlagen,
 * Hebelwirkung über den Dübel-Berater (`advise`) rechnen.
 *
 * Gewicht: Volumen der Bauteile · Dichte (obere Grenze des Richtwerts aus der Materialdatenbank, Glas 2500 kg/m³) + Inhalt.
 * Lage: obere Reihe 5 cm unter der Oberkante, Drehpunkt an der Unterkante → Hebelhöhe = Höhe − 5 cm.
 *   Punkte je Reihe aus der Breite (Randabstand 5 cm, höchstens 60 cm Abstand – Richtwert der App), bei auskragenden,
 *   ausreichend hohen Teilen eine zweite Reihe unten. Danach so lange Punkte ergänzen, bis die Last je Punkt in der
 *   Sortierklasse der App für die Wand liegt (Hohlraumwand/Dämmung: leicht, sonst mittel).
 * Das ist ein Vorschlag zur Aufteilung – ob der gewählte Dübel die Last trägt, steht im Datenblatt des Herstellers.
 */
import { CalcError } from '../core/num';
import { MATERIALS } from '../data/materialsDb';
import type { WallId } from '../data/fischerAnchors';
import { advise, CLASS_LIMITS, G, type AdvisorResult, type Mount } from './anchorAdvisor';

export type ObjKind = 'platte' | 'spiegel' | 'korpus' | 'regal' | 'frei';
export type Material = 'span' | 'mdf' | 'multiplex' | 'buche' | 'eiche' | 'fichte' | 'glas';
export const MATERIAL_LABEL: Record<Material, string> = { span: 'Spanplatte', mdf: 'MDF', multiplex: 'Multiplex', buche: 'Buche massiv', eiche: 'Eiche massiv', fichte: 'Fichte / Kiefer', glas: 'Glas / Spiegel' };
/** Dichte in kg/m³ – obere Grenze des Richtwerts (lieber etwas schwerer schätzen). */
export function densityOf(m: Material): number {
  if (m === 'glas') return 2500;
  const e = MATERIALS.find((x) => x.id === m);
  return e ? e.density[1] : 720;
}

export interface WeightInput { kind: ObjKind; B: number; H: number; T: number; material: Material; thickness: number; shelves: number; content: number; doors: boolean }
export interface WeightResult { own: number; total: number; steps: string[] }
const m3 = (a: number, b: number, c: number) => (a * b * c) / 1e9;
const f = (n: number, d = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: d });

/** Eigengewicht aus den Maßen (mm) plus Inhalt (kg). */
export function estimateWeight(i: WeightInput): WeightResult {
  if (!(i.B > 0 && i.H > 0)) throw new CalcError('Bitte Breite und Höhe eingeben.');
  const rho = densityOf(i.material), d = i.thickness;
  if (!(d > 0)) throw new CalcError('Bitte die Materialstärke eingeben.');
  let vol = 0; const steps: string[] = [];
  if (i.kind === 'platte' || i.kind === 'spiegel') {
    vol = m3(i.B, i.H, d);
    steps.push(`Platte ${f(i.B / 10, 0)} × ${f(i.H / 10, 0)} cm × ${f(d, 0)} mm`);
  } else if (i.kind === 'korpus') {
    if (!(i.T > 0)) throw new CalcError('Bitte die Tiefe eingeben.');
    const sides = 2 * m3(i.H, i.T, d), topBottom = 2 * m3(i.B, i.T, d), shelves = Math.max(0, i.shelves) * m3(i.B, i.T, d), front = i.doors ? m3(i.B, i.H, d) : 0;
    const back = m3(i.B, i.H, 3) * (densityOf('mdf') / rho); // Rückwand 3 mm Faserplatte, auf die Dichte des Korpus umgerechnet
    vol = sides + topBottom + shelves + front + back;
    steps.push(`Seiten, Boden, Deckel${i.shelves ? `, ${i.shelves} ${i.shelves === 1 ? 'Fachboden' : 'Fachböden'}` : ''}${i.doors ? ', Türen' : ''} aus ${f(d, 0)} mm, Rückwand 3 mm`);
  } else if (i.kind === 'regal') {
    if (!(i.T > 0)) throw new CalcError('Bitte die Tiefe eingeben.');
    vol = Math.max(1, i.shelves) * m3(i.B, i.T, d);
    steps.push(`${Math.max(1, i.shelves)} Brett(er) ${f(i.B / 10, 0)} × ${f(i.T / 10, 0)} cm × ${f(d, 0)} mm`);
  }
  const own = vol * rho;
  if (i.kind !== 'frei') steps.push(`Eigengewicht ≈ ${f(vol * 1000, 2)} dm³ · ${f(rho, 0)} kg/m³ = ${f(own)} kg (${MATERIAL_LABEL[i.material]}, Richtwert)`);
  const content = Math.max(0, i.content || 0);
  if (content > 0) steps.push(`+ Inhalt ${f(content)} kg (geschätzt)`);
  return { own, total: own + content, steps };
}

export interface PlanInput { mount: Mount; B: number; H: number; T: number; weight: number; wall: WallId; front: boolean; /** eigene Anzahl je Reihe statt Vorschlag */ top?: number }
export interface FixingPlan {
  top: number; bottom: number; total: number;
  /** x-Positionen (mm ab linker Kante) der Punkte je Reihe */
  xs: number[];
  topY: number; bottomY: number;
  /** Hebelhöhe obere Reihe → Unterkante, mm */
  arm: number;
  spacing: number;
  target: number;
  advice: AdvisorResult;
  reachedTarget: boolean;
  steps: string[];
}
export const EDGE = 50; // mm Randabstand – Richtwert der App
export const MAX_SPACING = 600; // mm größter Abstand in einer Reihe – Richtwert der App

export function planFixings(i: PlanInput): FixingPlan {
  if (!(i.B > 0 && i.H > 0)) throw new CalcError('Bitte Breite und Höhe eingeben.');
  if (!(i.weight > 0)) throw new CalcError('Bitte das Gewicht eingeben oder schätzen.');
  if (i.mount === 'ragt' && !(i.T > 0)) throw new CalcError('Bitte eingeben, wie weit das Teil von der Wand absteht.');
  const edge = Math.min(EDGE, i.B / 4, i.H / 4);
  const usable = Math.max(i.B - 2 * edge, 0);
  let top = i.B <= 300 && i.mount !== 'ragt' ? 1 : Math.max(2, Math.ceil(usable / MAX_SPACING) + 1);
  if (i.mount === 'decke') top = i.B <= 300 && i.H <= 300 ? 1 : Math.max(2, top);
  const twoRows = i.mount === 'ragt' && i.H >= 300;
  const arm = Math.max(i.H - edge, 1);
  const target = i.wall === 'gipskarton' || i.wall === 'wdvs' ? CLASS_LIMITS.leicht : CLASS_LIMITS.mittel;
  const run = (n: number) => advise({ wall: i.wall, weight: i.weight, points: twoRows ? 2 * n : n, top: n, mount: i.mount, depth: i.mount === 'ragt' ? i.T : 0, height: arm, front: i.front });
  if (i.top !== undefined) {
    if (!Number.isInteger(i.top) || i.top < 1 || i.top > 20) throw new CalcError('Anzahl Dübel: bitte eine ganze Zahl von 1 bis 20.');
    top = i.top;
  }
  let advice = run(top);
  const maxTop = Math.max(top, Math.floor(usable / 80) + 1, 2); // nicht enger als 8 cm
  while (i.top === undefined && advice.perPoint > target && top < Math.min(maxTop, 12)) { top += 1; advice = run(top); }
  const xs = top === 1 ? [i.B / 2] : Array.from({ length: top }, (_, k) => edge + (usable * k) / (top - 1));
  const spacing = top > 1 ? usable / (top - 1) : 0;
  const steps = [
    `${top} Punkt${top > 1 ? 'e' : ''} oben${twoRows ? ` und ${top} unten` : ''}${top > 1 ? `, Abstand ${f(spacing / 10, 0)} cm` : ''}, ${f(edge / 10, 0)} cm vom Rand`,
    ...(i.mount === 'ragt' ? [`Hebel: Gewicht ${i.front ? 'ganz vorn' : 'in der Mitte'} bei ${f((i.front ? i.T : i.T / 2) / 10, 0)} cm Ausladung, Drehpunkt an der Unterkante, Hebelhöhe ${f(arm / 10, 0)} cm`] : []),
    ...advice.steps,
  ];
  return { top, bottom: twoRows ? top : 0, total: twoRows ? 2 * top : top, xs, topY: edge, bottomY: i.H - edge, arm, spacing, target, advice, reachedTarget: advice.perPoint <= target, steps };
}

export const perPointKg = (n: number) => n / G;

/** Das Teil, das befestigt wird – gemeinsamer Zustand von Dübel-Berater und Befestigungsberater. */
export interface FixObject {
  /** gewähltes Beispiel (FIX_PRESETS) oder null = eigenes Teil */
  preset: string | null;
  kind: ObjKind; mount: Mount; front: boolean;
  B: number; H: number; T: number;
  /** true = Gewicht aus den Maßen schätzen (nur Platte, Spiegel, Korpus, Regal) */
  estimate: boolean;
  weight: number; material: Material; thickness: number; shelves: number; content: number; doors: boolean;
  /** eigene Anzahl Dübel je Reihe statt Vorschlag */
  custom: number | null;
}
export const FIX_OBJECT_DEFAULT: FixObject = { preset: null, kind: 'frei', mount: 'flach', front: false, B: 800, H: 600, T: 0, estimate: false, weight: 20, material: 'span', thickness: 16, shelves: 1, content: 0, doors: false, custom: null };

/** Beispiel übernehmen: Maße, Gewicht und Art; die Dübelanzahl wird wieder vorgeschlagen. */
export function objectFromPreset(p: { id: string; mount: Mount; front: boolean; kind: ObjKind; B: number; H: number; T: number; weight: number; material?: Material; thickness?: number; shelves?: number; content?: number; doors?: boolean }): FixObject {
  return { preset: p.id, kind: p.kind, mount: p.mount, front: p.front, B: p.B, H: p.H, T: p.T, estimate: p.kind !== 'frei', weight: p.weight, material: p.material ?? 'span', thickness: p.thickness ?? 16, shelves: p.shelves ?? 1, content: p.content ?? 0, doors: !!p.doors, custom: null };
}

export interface ObjectWeight { estimate: WeightResult | null; kg: number; error: string | null }
/** Gewicht des Teils: direkt eingegeben oder aus den Maßen geschätzt (Richtwert). */
export function objectWeight(o: FixObject): ObjectWeight {
  if (!(o.estimate && o.kind !== 'frei')) return { estimate: null, kg: o.weight, error: null };
  try {
    const estimate = estimateWeight({ kind: o.kind, B: o.B, H: o.H, T: o.T, material: o.material, thickness: o.thickness, shelves: o.shelves, content: o.content, doors: o.doors });
    return { estimate, kg: estimate.total, error: null };
  } catch (e) {
    if (e instanceof CalcError) return { estimate: null, kg: NaN, error: e.message };
    throw e;
  }
}

export interface ObjectPlan extends ObjectWeight { plan: FixingPlan | null; /** Fehler beim Gewicht oder beim Plan */ planError: string | null }
/** Gewicht und Befestigungsplan für ein Teil an einer Wand. Fehler als Text, nie als Ausnahme. */
export function planObject(o: FixObject, wall: WallId): ObjectPlan {
  const w = objectWeight(o);
  if (w.error) return { ...w, plan: null, planError: null };
  try {
    const plan = planFixings({ mount: o.mount, B: o.B, H: o.H, T: o.mount === 'ragt' ? o.T : 0, weight: w.kg, wall, front: o.mount === 'ragt' && o.front, top: o.custom ?? undefined });
    return { ...w, plan, planError: null };
  } catch (e) {
    if (e instanceof CalcError) return { ...w, plan: null, planError: e.message };
    throw e;
  }
}
