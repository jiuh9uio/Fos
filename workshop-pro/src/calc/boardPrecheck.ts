/**
 * Mess-Vorschau für den Verteiler: Welche Werte dürfte ein Installationstester an jedem Stromkreis zeigen,
 * und wie weit liegen sie vom Grenzwert weg? Reine Rechnung aus Planungsdaten (Länge, Querschnitt, Schutzgerät).
 *
 *   Schutzleiter (niederohmig):  R_PE ≈ L / (κ · A)                         (PE mit gleichem Querschnitt, 20 °C, ohne Übergänge)
 *   Schleifenimpedanz am Ende:   Zs ≈ Zv + 2 · L / (κ · A)                  (kalter Leiter – so misst das Gerät)
 *   Grenzwert für Messwerte:     Zs ≤ 2/3 · U0 / Ia,  Ia = 5 / 10 / 20 · In (B / C / D) – wie in calc/inspection.ts
 *   Spannungsfall:               wie calc/boardPlan.dropPercent, Planungswert 3 %
 *
 * Grenzen: Die Rechnung erkennt Auslegungsfehler (Leitung zu lang, zu dünn, Schutzgerät zu groß). Sie erkennt keine
 * Montagefehler – vertauschte oder lose Adern, beschädigte Isolierung, N auf der falschen Schiene. Darum gibt sie
 * keine Wahrscheinlichkeit aus. Faktor 2/3 und Abschaltfaktoren sind übliche Prüfwerte (Fachliteratur zu
 * DIN VDE 0100-600 / DIN EN 60898-1), die Normtexte wurden nicht eingesehen.
 */
import { BREAKER_TRIP, CROSS_SECTIONS } from '../data/cableData';
import { DROP_LIMIT, KAPPA_CU, dropPercent } from './boardPlan';
import type { Board, DbCircuit } from './distribution';

export const U0 = 230;
export const ZS_FACTOR = 2 / 3;
/** ab diesem Anteil am Grenzwert gilt ein Wert als „knapp“ – eigene Festlegung der App, kein Normwert */
export const TIGHT_SHARE = 0.8;
export type PreState = 'ok' | 'knapp' | 'fail' | 'offen';
export interface PreRow {
  id: string; nr: string; name: string;
  /** erwarteter Schutzleiterwiderstand bis zum Ende in Ω */ rpe: number;
  /** Leitungsanteil der Schleife (hin und zurück) in Ω */ loop: number;
  /** erwartete Schleifenimpedanz am Ende in Ω; NaN ohne Wert am Verteiler */ zs: number;
  /** Grenzwert für den Messwert in Ω */ zsLimit: number;
  /** so viel darf am Verteiler höchstens anliegen, damit dieser Stromkreis den Grenzwert hält */ zvMax: number;
  drop: number;
  /** kleinster größerer Querschnitt in mm², mit dem Schleife und Spannungsfall im grünen Bereich lägen (nur bei „knapp“/„reicht nicht“) */ betterArea?: number;
  zsState: PreState; dropState: PreState; state: PreState; missing: string[];
}
export interface Precheck { rows: PreRow[]; zv: number; /** kleinster zulässiger Wert am Verteiler über alle berechenbaren Stromkreise */ zvMax: number; ok: number; tight: number; fail: number; open: number; notes: string[] }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const worst = (a: PreState, b: PreState): PreState => (a === 'fail' || b === 'fail' ? 'fail' : a === 'offen' || b === 'offen' ? 'offen' : a === 'knapp' || b === 'knapp' ? 'knapp' : 'ok');
const judge = (v: number, limit: number): PreState => (!isNum(v) || !isNum(limit) ? 'offen' : v > limit + 1e-9 ? 'fail' : v > limit * TIGHT_SHARE ? 'knapp' : 'ok');

export function precheckRow(c: DbCircuit, zv: number): PreRow {
  const row = baseRow(c, zv);
  if (row.state !== 'knapp' && row.state !== 'fail') return row;
  const betterArea = CROSS_SECTIONS.find((a) => a > c.area && baseRow({ ...c, area: a }, zv).state === 'ok');
  return betterArea ? { ...row, betterArea } : row;
}
function baseRow(c: DbCircuit, zv: number): PreRow {
  const missing: string[] = [];
  const hasLine = isNum(c.length) && c.length > 0 && isNum(c.area) && c.area > 0;
  if (!(isNum(c.length) && c.length > 0)) missing.push('Leitungslänge');
  if (!(isNum(c.area) && c.area > 0)) missing.push('Querschnitt');
  if (!(isNum(c.rated) && c.rated > 0)) missing.push('Nennstrom');
  const rpe = hasLine ? c.length! / (KAPPA_CU * c.area) : NaN;
  const loop = hasLine ? 2 * rpe : NaN;
  const zsLimit = isNum(c.rated) && c.rated > 0 ? (ZS_FACTOR * U0) / (BREAKER_TRIP[c.characteristic] * c.rated) : NaN;
  const zs = isNum(zv) && zv > 0 ? zv + loop : NaN;
  const zvMax = isNum(zsLimit) && isNum(loop) ? zsLimit - loop : NaN;
  // ohne Wert am Verteiler: Der Leitungsanteil allein kann den Grenzwert schon reißen – das ist sicher ein Fehler
  const zsState: PreState = isNum(zs) ? judge(zs, zsLimit) : isNum(zvMax) && zvMax <= 0 ? 'fail' : 'offen';
  const drop = dropPercent(c);
  const dropState = judge(drop, DROP_LIMIT);
  // Spannungsfall ohne Leistung ist keine Lücke der Messung – nur die Schleife entscheidet dann
  return { id: c.id, nr: c.nr, name: c.name, rpe, loop, zs, zsLimit, zvMax, drop, zsState, dropState, state: isNum(drop) ? worst(zsState, dropState) : zsState, missing };
}

export function boardPrecheck(board: Board): Precheck {
  const zv = board.plan?.zv ?? NaN;
  const rows = board.circuits.map((c) => precheckRow(c, zv));
  const maxes = rows.map((r) => r.zvMax).filter(isNum);
  const count = (s: PreState) => rows.filter((r) => r.state === s).length;
  const notes: string[] = [];
  if ((board.extras ?? []).includes('spd')) notes.push('Überspannungsschutz eingeplant: Er kann die Isolationsmessung verfälschen. Vor dem Messen nach Herstellerangabe abklemmen oder die dort genannte Prüfspannung nehmen.');
  if (board.circuits.some((c) => c.afdd || c.rcbo)) notes.push('Brandschutzschalter und FI/LS enthalten Elektronik: Für die Isolationsmessung die Herstellerangabe beachten (oft ausschalten oder Abgang abklemmen).');
  const groups = new Set(board.circuits.filter((c) => !c.rcbo && c.rcd.trim()).map((c) => c.rcd.trim()));
  if (groups.size > 1) notes.push(`${groups.size} RCD: Jeder Neutralleiter muss auf der N-Schiene seines eigenen RCD liegen. Ein N auf der falschen Schiene ist die häufigste Ursache dafür, dass ein RCD beim Einschalten oder bei der Prüfung sofort auslöst.`);
  return { rows, zv, zvMax: maxes.length ? Math.min(...maxes) : NaN, ok: count('ok'), tight: count('knapp'), fail: count('fail'), open: count('offen'), notes };
}

/** Was nur die Messung zeigt – Reihenfolge wie bei der Erstprüfung üblich (Besichtigen, spannungsfrei messen, unter Spannung messen) */
export const BEFORE_TEST: { title: string; text: string }[] = [
  { title: 'Besichtigen', text: 'Alle Klemmen mit dem Drehmoment vom Geräteaufdruck angezogen, keine blanken Adern, Abdeckungen passen, jeder Stromkreis beschriftet.' },
  { title: 'Schutzleiter', text: 'Jeder Schutzleiter liegt auf der PE-Schiene. Hinter einem RCD gibt es keine Verbindung zwischen N und PE.' },
  { title: 'Neutralleiter', text: 'Jeder N liegt auf der Schiene seines RCD, in derselben Reihenfolge wie die Sicherungen.' },
  { title: 'Vor der Isolationsmessung', text: 'Spannungsfrei, Verbraucher ausgesteckt, Schalter eingeschaltet, empfindliche Geräte nach Herstellerangabe getrennt.' },
  { title: 'Unter Spannung', text: 'Erst Drehfeld und Spannung, dann Schleifenimpedanz, dann jeden RCD mit dem Tester und zuletzt mit der Prüftaste.' },
];
