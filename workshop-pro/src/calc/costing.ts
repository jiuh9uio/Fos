/**
 * Projektkalkulation (Zuschlagskalkulation), Netto und Brutto strikt getrennt.
 *   Materialkosten        = Σ Menge · Einzelpreis (netto)
 *   Materialgemeinkosten  = Materialkosten · MGK %
 *   Arbeitskosten         = Σ Stunden · Stundensatz
 *   Maschinenkosten       = Σ Stunden · Maschinenstundensatz
 *   Fremdleistungen       = Σ Beträge (netto)
 *   Herstellkosten        = Material + MGK + Arbeit + Maschinen + Fremdleistungen
 *   Verwaltungs-/Vertriebsgemeinkosten = Herstellkosten · VwGK %
 *   Selbstkosten          = Herstellkosten + VwGK
 *   Gewinn                = Selbstkosten · Gewinn %
 *   Angebotspreis netto   = Selbstkosten + Gewinn  (abzüglich Rabatt %)
 *   Umsatzsteuer          = Netto · USt %
 *   Brutto                = Netto + Umsatzsteuer
 *   Deckungsbeitrag       = Netto − variable Kosten (Material + Fremdleistungen + Maschinen, optional Arbeit)
 * Alle Geldbeträge werden erst in der Ausgabe auf Cent gerundet.
 */
import { CalcError, isNum } from '../core/num';

export interface CostLine { id: string; name: string; qty: number; price: number; /** Arbeitszeit zum eigenen Vollkostensatz: enthält Gemeinkosten und Gewinn schon – bekommt keinen weiteren Aufschlag */ full?: boolean }
export interface CostingInput {
  materials: CostLine[];
  labor: CostLine[];
  machines: CostLine[];
  external: CostLine[];
  materialOverheadPercent: number;
  overheadPercent: number;
  profitPercent: number;
  discountPercent: number;
  vatPercent: number;
  /** Arbeitskosten als variable Kosten behandeln (z. B. Aushilfen, Subunternehmer im Stundenlohn) */
  laborVariable: boolean;
}
export interface CostingResult {
  material: number; materialOverhead: number; labor: number; /** Arbeit zum Vollkostensatz (ohne weiteren Aufschlag) */ laborFull: number; laborHours: number; machines: number; external: number;
  production: number; overhead: number; cost: number; profit: number; listNet: number; discount: number;
  net: number; vat: number; gross: number; contribution: number; contributionPercent: number; marginPercent: number;
}

function sum(lines: CostLine[], what: string): number {
  return lines.reduce((a, l, i) => {
    if (!isNum(l.qty) || !isNum(l.price) || l.qty < 0 || l.price < 0) throw new CalcError(`${what} ${l.name || i + 1}: Menge und Preis müssen Zahlen ≥ 0 sein.`);
    return a + l.qty * l.price;
  }, 0);
}
function pct(v: number, name: string, max = 1000): number {
  if (!isNum(v) || v < 0 || v > max) throw new CalcError(`${name} muss zwischen 0 und ${max} % liegen.`);
  return v / 100;
}

export function costing(i: CostingInput): CostingResult {
  const material = sum(i.materials, 'Material');
  const labor = sum(i.labor.filter((l) => !l.full), 'Arbeit');
  const laborFull = sum(i.labor.filter((l) => l.full), 'Arbeit (Vollkostensatz)');
  const machines = sum(i.machines, 'Maschine');
  const external = sum(i.external, 'Fremdleistung');
  const materialOverhead = material * pct(i.materialOverheadPercent, 'Materialgemeinkosten');
  const production = material + materialOverhead + labor + machines + external;
  const overhead = production * pct(i.overheadPercent, 'Gemeinkosten');
  const cost = production + overhead;
  const profit = cost * pct(i.profitPercent, 'Gewinnaufschlag');
  // Vollkostensatz enthält Gemeinkosten und Gewinn bereits: kommt erst hier dazu, ohne zweiten Aufschlag
  const listNet = cost + profit + laborFull;
  const discount = listNet * pct(i.discountPercent, 'Rabatt', 100);
  // Netto auf Cent runden, USt aus dem gerundeten Netto: Netto + USt = Brutto stimmt auf den Cent (wie im Angebot)
  const net = Math.round((listNet - discount + Math.sign(listNet - discount) * 1e-9) * 100) / 100;
  const vat = Math.round((net * pct(i.vatPercent, 'Umsatzsteuer', 100) + 1e-9) * 100) / 100;
  const variable = material + external + machines + (i.laborVariable ? labor + laborFull : 0);
  const contribution = net - variable;
  return {
    material, materialOverhead, labor, laborFull, laborHours: i.labor.reduce((a, l) => a + l.qty, 0), machines, external,
    production, overhead, cost, profit, listNet, discount, net, vat, gross: net + vat,
    contribution, contributionPercent: net > 0 ? (contribution / net) * 100 : 0, marginPercent: net > 0 ? ((net - cost - laborFull) / net) * 100 : 0, // Gewinnanteil im Vollkostensatz ist hier nicht enthalten
  };
}

/** Stundenverrechnungssatz: (Jahreskosten + Unternehmerlohn/Gewinn) / produktive Stunden. */
export interface HourlyInput { yearlyCosts: number; ownerSalary: number; workDays: number; hoursPerDay: number; productivePercent: number; staff: number }
export interface HourlyResult { productiveHours: number; costRate: number; rate: number }
export function hourlyRate(i: HourlyInput): HourlyResult {
  for (const [k, v] of Object.entries(i)) if (!isNum(v) || v < 0) throw new CalcError(`Ungültiger Wert für ${k}.`);
  if (i.workDays > 366 || i.hoursPerDay > 24) throw new CalcError('Arbeitstage oder Stunden je Tag sind unplausibel.');
  const productiveHours = i.workDays * i.hoursPerDay * (i.productivePercent / 100) * i.staff;
  if (productiveHours <= 0) throw new CalcError('Es ergeben sich keine produktiven Stunden – Arbeitstage, Stunden, Produktivität und Personen prüfen.');
  return { productiveHours, costRate: i.yearlyCosts / productiveHours, rate: (i.yearlyCosts + i.ownerSalary) / productiveHours };
}
