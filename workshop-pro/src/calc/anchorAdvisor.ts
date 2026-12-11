/**
 * Dübel-Berater: Last je Befestigungspunkt aus Gewicht, Punktzahl und Ausladung (reine Statik), grobe Einteilung in
 * leicht / mittel / schwer und dazu passende Produkte. KEIN Tragfähigkeitsnachweis: Ob ein Dübel die Last trägt,
 * entscheidet die empfohlene Last aus dem Datenblatt des Herstellers – die wird eingetragen und nur verglichen.
 */
import { CalcError, requireNonNegative, requirePositive } from '../core/num';
import type { LoadClass } from '../data/anchorData';
import { FISCHER, WALLS, type FischerProduct, type WallId } from '../data/fischerAnchors';

export type Mount = 'flach' | 'ragt' | 'decke';
export interface AdvisorInput {
  wall: WallId;
  /** Gewicht des Teils samt Inhalt in kg */
  weight: number;
  /** Anzahl Befestigungspunkte insgesamt */
  points: number;
  /** flach an der Wand · ragt in den Raum (Regal, Schrank, TV-Arm) · hängt an der Decke */
  mount: Mount;
  /** wie weit das Teil von der Wand absteht in mm (nur bei „ragt“) */
  depth: number;
  /** true = das Gewicht sitzt ganz vorn (Schwenkarm, Konsole mit Last an der Spitze); sonst mittig */
  front: boolean;
  /** senkrechter Abstand zwischen oberer Befestigung und unterer Auflagekante in mm (nur bei „ragt“) */
  height: number;
  /** Dübel in der oberen Reihe (nur bei „ragt“); fehlt = die Hälfte, aufgerundet */
  top?: number;
}
export interface AdvisorResult {
  /** Gewichtskraft gesamt in N */
  force: number;
  /** Querlast je Punkt (nach unten) in N */
  shear: number;
  /** Zuglast je oberem Punkt (aus der Wand heraus) in N; 0 bei flacher Montage */
  tension: number;
  /** maßgebende Last je Punkt in N */
  perPoint: number;
  perPointKg: number;
  topPoints: number;
  /** Hebelarm des Gewichts in mm (0 bei flacher Montage) */
  lever: number;
  /** Gesamtzug an der oberen Reihe als Vielfaches des Gewichts (Hebelwirkung) */
  leverFactor: number;
  cls: LoadClass;
  products: FischerProduct[];
  glue: FischerProduct[];
  steps: string[];
  warnings: string[];
}

export const G = 9.81;
/** Grobe Einteilung der App nach Last je Punkt – Sortierhilfe, keine Tragfähigkeitsangabe. */
export const CLASS_LIMITS = { leicht: 100, mittel: 500 };
export const classOf = (perPointN: number): LoadClass => (perPointN <= CLASS_LIMITS.leicht ? 'leicht' : perPointN <= CLASS_LIMITS.mittel ? 'mittel' : 'schwer');

export function advise(i: AdvisorInput): AdvisorResult {
  const wall = WALLS.find((w) => w.id === i.wall);
  if (!wall) throw new CalcError('Unbekannte Wandart.');
  const weight = requirePositive(i.weight, 'Gewicht');
  if (!Number.isInteger(i.points) || i.points < 1 || i.points > 40) throw new CalcError('Befestigungspunkte: Bitte eine ganze Zahl von 1 bis 40 eingeben.');
  const force = weight * G;
  const shear = force / i.points;
  let topPoints = Math.max(1, Math.ceil(i.points / 2));
  if (i.mount === 'ragt' && i.top !== undefined && Number.isFinite(i.top)) {
    if (!Number.isInteger(i.top) || i.top < 1 || i.top > i.points) throw new CalcError('Dübel oben: Bitte eine ganze Zahl von 1 bis zur Gesamtzahl der Dübel eingeben.');
    topPoints = i.top;
  }
  let tension = 0, lever = 0, leverFactor = 0, shearEff = shear;
  const f = (n: number, d = 0) => n.toFixed(d).replace('.', ',');
  const steps = [`Gewichtskraft = ${f(weight, 1)} kg · 9,81 = ${f(force)} N`];
  if (i.mount === 'decke') {
    shearEff = 0;
    tension = force / i.points;
    steps.push(`An der Decke zieht das ganze Gewicht aus dem Dübel: Zug je Punkt = ${f(force)} N / ${i.points} = ${f(tension)} N`);
  } else {
    steps.push(`Querlast je Punkt = ${f(force)} N / ${i.points} = ${f(shear)} N`);
    if (i.mount === 'ragt') {
      const depth = requireNonNegative(i.depth, 'Abstand von der Wand');
      const height = requirePositive(i.height, 'Höhe zwischen oberer Befestigung und Unterkante');
      lever = i.front ? depth : depth / 2;
      leverFactor = lever / height;
      tension = (force * lever) / (height * topPoints);
      steps.push(`Hebelarm = ${i.front ? 'ganze' : 'halbe'} Ausladung = ${f(lever)} mm`, `Zug je oberem Punkt = ${f(force)} N · ${f(lever)} mm / (${f(height)} mm · ${topPoints}) = ${f(tension)} N`);
    }
  }
  // Zug und Querlast gleichzeitig: auf der sicheren Seite addieren (lineare Überlagerung). Die Wurzelformel würde die Auslastung um bis zu 41 % zu günstig zeigen.
  const perPoint = shearEff + tension;
  if (tension > 0 && shearEff > 0) steps.push(`Maßgebend je Punkt = ${f(shear)} + ${f(tension)} = ${f(perPoint)} N (Zug und Querlast addiert – sichere Seite)`);
  const cls = classOf(perPoint);
  const order: LoadClass[] = ['leicht', 'mittel', 'schwer'];
  const fits = (p: FischerProduct) => p.walls.includes(i.wall) && p.classes.includes(cls) && (i.mount !== 'decke' || !!p.ceiling);
  const products = FISCHER.filter((p) => !p.glue && fits(p));
  const glue = FISCHER.filter((p) => p.glue && order.indexOf(cls) >= 1 && fits(p));
  const warnings: string[] = [];
  if (i.mount === 'decke') warnings.push('Über Kopf zieht die ganze Last aus dem Dübel. Die Vorschläge sind nach Fachwissen auf dafür gebräuchliche Arten begrenzt (Kunststoff-Spreizdübel sind ausgeblendet) – ob das Produkt für die Decke freigegeben ist, steht im Datenblatt. Dort die Zuglast vergleichen.');
  if (i.mount === 'ragt' && leverFactor > 1) warnings.push(`Ungünstiger Hebel: Die oberen Dübel müssen zusammen das ${f(leverFactor, 1)}-Fache des Gewichts halten. Höher befestigen, näher an die Wand rücken oder unten abstützen.`);
  if (i.mount === 'ragt' && tension > shear) warnings.push('Die Befestigung wird vor allem auf Zug belastet (aus der Wand heraus). Dafür zählt im Datenblatt die Zuglast, nicht die Querlast.');
  if (i.wall === 'gipskarton' && cls !== 'leicht') warnings.push('Hohlraumwand: Schweres gehört an die Metallständer, an eine eingebaute Verstärkung (Traverse, Holzplatte) oder verteilt auf viele Punkte.');
  if (i.wall === 'gipskarton' && cls === 'schwer') warnings.push('Für diese Last ist in der Platte allein kein Dübel hinterlegt.');
  if (i.wall === 'wdvs') warnings.push('Die Dämmung trägt nicht – alles außer sehr Leichtem muss in der Wand dahinter verankert werden.');
  if (i.wall === 'porenbeton' && cls === 'schwer') warnings.push('Porenbeton ist weich: Schweres einkleben und auf mehrere Punkte verteilen.');
  if (cls === 'schwer') warnings.push('Schwere oder sicherheitsrelevante Befestigungen (Geländer, Markisen, Vordächer, über Personen) müssen nach Zulassung bemessen werden – Herstellersoftware oder Fachplaner.');
  if (products.length === 0 && glue.length === 0) warnings.push('Für diese Wand und Last ist kein Produkt hinterlegt. Mehr Befestigungspunkte wählen oder in der tragenden Konstruktion verankern.');
  return { force, shear: shearEff, tension, perPoint, perPointKg: perPoint / G, topPoints, lever, leverFactor, cls, products, glue, steps, warnings };
}

export type LoadCheck = { ok: boolean; usage: number };
/** Vergleich mit der empfohlenen Last aus dem Datenblatt (in kN); usage = Auslastung in %. */
export function checkLoad(perPointN: number, datasheetKN: number): LoadCheck {
  const kn = requirePositive(datasheetKN, 'Empfohlene Last laut Datenblatt');
  const usage = (perPointN / (kn * 1000)) * 100;
  return { ok: usage <= 100 + 1e-9, usage };
}
