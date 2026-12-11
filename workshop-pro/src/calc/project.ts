/**
 * Projektmanagement – reine Logik: Angebotspositionen aus der Kalkulation, Ist-Kosten, Nachkalkulation.
 *
 * Angebot aus Kalkulation: Gemeinkosten, Gewinn und Rabatt werden anteilig auf die Kostengruppen verteilt,
 *   Faktor = Netto-Angebotspreis / Herstellkosten;  Position = Gruppenkosten · Faktor (auf Cent gerundet).
 *   Die Rundungsdifferenz wird der größten Position zugeschlagen, sodass die Summe exakt dem Nettopreis entspricht.
 * Angebotssummen: Netto = Σ round(Menge · Einzelpreis), USt = round(Netto · Satz), Brutto = Netto + USt.
 * Nachkalkulation: Ist-Selbstkosten = (Ist-Material · (1 + MGK) + Ist-Arbeit + Ist-Sonstiges) · (1 + VwGK);
 *   Ergebnis = Auftragswert netto − Ist-Selbstkosten.
 */
import { CalcError, isNum } from '../core/num';
import type { CostingInput, CostingResult } from './costing';

export const cents = (v: number) => Math.round((v + Math.sign(v) * 1e-9) * 100) / 100;

export interface OfferLine { id: string; text: string; qty: number; unit: string; price: number }
export interface OfferTotals { lines: number[]; net: number; vat: number; gross: number }

export function offerTotals(lines: OfferLine[], vatPercent: number): OfferTotals {
  if (!isNum(vatPercent) || vatPercent < 0 || vatPercent > 100) throw new CalcError('Umsatzsteuersatz muss zwischen 0 und 100 % liegen.');
  const sums = lines.map((l, i) => {
    if (!isNum(l.qty) || !isNum(l.price) || l.qty < 0) throw new CalcError(`Position ${i + 1}: Menge und Einzelpreis müssen gültige Zahlen sein.`);
    return cents(l.qty * l.price);
  });
  const net = cents(sums.reduce((a, b) => a + b, 0));
  const vat = cents((net * vatPercent) / 100);
  return { lines: sums, net, vat, gross: cents(net + vat) };
}

/** Pauschalpositionen je Kostengruppe, Summe = Netto-Angebotspreis der Kalkulation. */
export function offerFromCosting(r: CostingResult): { text: string; amount: number }[] {
  const groups = [
    { text: 'Material', amount: r.material + r.materialOverhead },
    { text: 'Arbeitsleistung', amount: r.labor },
    { text: 'Maschineneinsatz', amount: r.machines },
    { text: 'Fremdleistungen', amount: r.external },
  ].filter((g) => g.amount > 0);
  const full = r.laborFull ?? 0;
  if ((!groups.length || r.production <= 0) && full <= 0) return [];
  // Arbeit zum Vollkostensatz bekommt keinen Aufschlag, nur den Rabatt
  const keep = r.listNet > 0 ? 1 - r.discount / r.listNet : 1;
  const fullNet = full * keep;
  const factor = r.production > 0 ? (r.net - fullNet) / r.production : 0;
  const out = groups.map((g) => ({ text: g.text, amount: cents(g.amount * factor + (g.text === 'Arbeitsleistung' ? fullNet : 0)) }));
  if (full > 0 && !groups.some((g) => g.text === 'Arbeitsleistung')) out.push({ text: 'Arbeitsleistung', amount: cents(fullNet) });
  const diff = cents(cents(r.net) - out.reduce((a, g) => a + g.amount, 0));
  if (diff !== 0) {
    const big = out.reduce((a, g) => (g.amount > a.amount ? g : a), out[0]);
    big.amount = cents(big.amount + diff);
  }
  return out;
}

export interface TimeEntry { id: string; date: string; hours: number; rate: number; who: string; text: string }
export interface Expense { id: string; date: string; text: string; amount: number; material: boolean }

export interface ActualInput {
  times: TimeEntry[];
  expenses: Expense[];
  /** Materialentnahmen aus dem Lager (netto, positiv) */
  stockMaterial: number;
}
export interface Actuals { hours: number; labor: number; material: number; other: number; direct: number }

export function actuals(i: ActualInput): Actuals {
  const hours = i.times.reduce((a, t) => a + (isNum(t.hours) ? t.hours : 0), 0);
  const labor = i.times.reduce((a, t) => a + (isNum(t.hours) && isNum(t.rate) ? t.hours * t.rate : 0), 0);
  const expMat = i.expenses.filter((e) => e.material).reduce((a, e) => a + (isNum(e.amount) ? e.amount : 0), 0);
  const other = i.expenses.filter((e) => !e.material).reduce((a, e) => a + (isNum(e.amount) ? e.amount : 0), 0);
  const material = expMat + (isNum(i.stockMaterial) ? i.stockMaterial : 0);
  return { hours, labor, material, other, direct: labor + material + other };
}

export interface PostCalc {
  plannedHours: number; actualHours: number; hoursDiff: number;
  plannedCost: number; actualCost: number; costDiff: number;
  orderValue: number; plannedResult: number; actualResult: number; actualMarginPercent: number;
}

/** Soll-Ist-Vergleich. `plan` ist die Kalkulation (Eingaben und Ergebnis), `orderValue` der vereinbarte Nettopreis. */
export function postCalculation(plan: { input: CostingInput; result: CostingResult } | null, a: Actuals, orderValue: number): PostCalc {
  const mgk = plan ? plan.input.materialOverheadPercent / 100 : 0;
  const vwgk = plan ? plan.input.overheadPercent / 100 : 0;
  const actualCost = (a.material * (1 + mgk) + a.labor + a.other) * (1 + vwgk);
  const plannedCost = plan ? plan.result.cost : 0;
  const plannedHours = plan ? plan.result.laborHours : 0;
  return {
    plannedHours, actualHours: a.hours, hoursDiff: a.hours - plannedHours,
    plannedCost, actualCost, costDiff: actualCost - plannedCost,
    orderValue, plannedResult: orderValue - plannedCost, actualResult: orderValue - actualCost,
    actualMarginPercent: orderValue > 0 ? ((orderValue - actualCost) / orderValue) * 100 : 0,
  };
}

/** Laufzeit einer Stoppuhr in Stunden, auf volle Minuten gerundet. */
export function timerHours(startIso: string, now: Date): number {
  const start = Date.parse(startIso);
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.round((now.getTime() - start) / 60000)) / 60;
}

export type TaskStatus = 'offen' | 'laeuft' | 'erledigt';
export interface ProjectTask {
  /** Punkte für „erledigt“ schon vergeben (nur einmal je Aufgabe) */ rewarded?: boolean;
  id: string; title: string; status: TaskStatus; due: string; who: string;
  /** geführter Ablauf (Projekt-Konfigurator): Erklärung, Ziel in der App und vorzubereitende Eingaben */
  hint?: string; path?: string; action?: string;
  /** gehört zum geführten Ablauf aus dem Konfigurator */
  guided?: boolean;
  /** Bereich, z. B. Planung, Material, Ausführung (frei wählbar) */
  category?: string;
  /** Unteraufgaben zum Abhaken */
  sub?: SubTask[];
  /** Stelle im Raumgrundriss (mm), z. B. wo der Mangel ist */
  mark?: { x: number; y: number } | null;
}
export interface SubTask { id: string; title: string; done: boolean }

/** Vorgeschlagene Bereiche in der Reihenfolge eines typischen Projekts; eigene Bereiche sind erlaubt. */
export const TASK_CATEGORIES = ['Planung', 'Material', 'Vorbereitung', 'Ausführung', 'Abnahme'] as const;
export const OTHER_CATEGORY = 'Sonstiges';
export const categoryOf = (t: ProjectTask) => (t.category && t.category.trim()) || OTHER_CATEGORY;

/** Aufgaben nach Bereich gruppieren: feste Bereiche zuerst in Ablaufreihenfolge, dann eigene, „Sonstiges“ zuletzt. */
export function groupByCategory(tasks: ProjectTask[]): { category: string; tasks: ProjectTask[] }[] {
  const map = new Map<string, ProjectTask[]>();
  for (const t of tasks) { const c = categoryOf(t); map.set(c, [...(map.get(c) ?? []), t]); }
  const rank = (c: string) => { const i = (TASK_CATEGORIES as readonly string[]).indexOf(c); return i >= 0 ? i : c === OTHER_CATEGORY ? 1000 : 100; };
  return [...map.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0], 'de')).map(([category, list]) => ({ category, tasks: list }));
}

/** Stand einer Aufgabe mit Unteraufgaben: sind alle Unteraufgaben erledigt, gilt sie als erledigt. */
export const subProgress = (t: ProjectTask) => ({ done: (t.sub ?? []).filter((s) => s.done).length, total: (t.sub ?? []).length });

export type ProjectPhase = 'geplant' | 'laeuft' | 'fertig';
export const PHASE_LABEL: Record<ProjectPhase, string> = { geplant: 'Noch nicht begonnen', laeuft: 'In Arbeit', fertig: 'Fertig' };
/** Stand eines Projekts aus seinen Aufgaben (bzw. Status „abgeschlossen“). */
export function projectPhase(tasks: ProjectTask[], closed = false): ProjectPhase {
  if (closed) return 'fertig';
  if (tasks.length > 0 && tasks.every((t) => t.status === 'erledigt')) return 'fertig';
  // die beim Anlegen schon erledigte Raumskizze zählt noch nicht als „angefangen“
  if (tasks.some((t) => (t.status !== 'offen' && t.action !== 'skizze') || (t.sub ?? []).some((s) => s.done))) return 'laeuft';
  return 'geplant';
}
/** Nächste offene Aufgabe (in Arbeit befindliche zuerst). */
export const nextTask = (tasks: ProjectTask[]) => tasks.find((t) => t.status === 'laeuft') ?? tasks.find((t) => t.status === 'offen') ?? null;
export const progress = (tasks: ProjectTask[]) => (tasks.length ? (tasks.filter((t) => t.status === 'erledigt').length / tasks.length) * 100 : 0);
