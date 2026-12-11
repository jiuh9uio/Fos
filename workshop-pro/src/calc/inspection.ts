/**
 * Elektro-Messprotokoll – Auswertungshilfe für Messwerte je Stromkreis.
 * Die Funktion bewertet NICHT die Anlage: Sie vergleicht eingetragene Messwerte mit den im Protokoll
 * hinterlegten Grenzwerten und liefert einen Vorschlag. Die Beurteilung trifft die prüfende Person.
 *
 *   Schleifenimpedanz:   Zs,mess ≤ Faktor · U0 / (k · In)   mit k = 5 / 10 / 20 (B / C / D), Faktor für Messwerte (Vorgabe 2/3)
 *   Isolationswiderstand: R_iso ≥ Grenzwert (Vorgabe 1 MΩ)
 *   RCD:                 Auslösezeit ≤ Grenzwert (Vorgabe 300 ms bei I_Δn); Auslösestrom > 0,5 · I_Δn und ≤ I_Δn
 *   Schutzleiter:        Vergleichswert R = L / (κ · A) als Plausibilitätshilfe (kein Grenzwert)
 * Die Vorgaben sind verbreitete Werte aus der Prüfpraxis nach DIN VDE 0100-600 und nicht am Normtext geprüft –
 * sie sind im Protokoll editierbar und vom Prüfer zu bestätigen.
 */
import { isNum } from '../core/num';
import { checkInstall, overall, type IoRow, type IoVerdict } from './ioCheck';

export interface InspectionLimits { u0: number; zsFactor: number; risoMin: number; rcdTimeMax: number }
export const DEFAULT_LIMITS: InspectionLimits = { u0: 230, zsFactor: 2 / 3, risoMin: 1, rcdTimeMax: 300 };

export interface CircuitRow {
  id: string;
  name: string;
  characteristic: 'B' | 'C' | 'D';
  /** Nennstrom der Schutzeinrichtung in A */
  rated: number;
  area: number;
  length: number;
  /** Messwerte; NaN = nicht gemessen */
  rpe: number;
  riso: number;
  zs: number;
  rcdRated: number;
  rcdTime: number;
  rcdCurrent: number;
  /** weitere Messwerte der geführten Prüfung (ältere Protokolle haben sie nicht) */
  touch?: number; voltage?: number; drop?: number; ra?: number;
  /** Prüfschritte ohne Messwert: '' = offen */
  polarity?: YesNo; rcdButton?: YesNo; funktion?: YesNo;
}
export type YesNo = '' | 'io' | 'nio';

/** Ein Schritt der geführten Prüfung: Reihenfolge wie in der Praxis – erst spannungsfrei, dann unter Spannung. */
export interface GuideStep { key: string; title: string; tool: string; how: string; live: boolean; rows: IoRow[] }

const yn = (key: string, label: string, v: YesNo | undefined, limit: string): IoRow => ({ key, label, verdict: (v || 'offen') as IoVerdict, measured: v === 'io' ? 'in Ordnung' : v === 'nio' ? 'nicht in Ordnung' : '–', limit, source: 'Prüfpraxis nach DIN VDE 0100-600' });
const n = (v: number | undefined) => (typeof v === 'number' ? v : NaN);

/** Alle Prüfungen eines Stromkreises in Prüfreihenfolge, mit Anleitung, Grenzwert und Ergebnis je Zeile. */
export function guideSteps(c: CircuitRow, lim: InspectionLimits, tt = false): GuideStep[] {
  const rows = checkInstall({ circuit: 'normal', characteristic: c.characteristic, rated: c.rated, u0: lim.u0, zsFactor: lim.zsFactor, rcdRated: isNum(c.rcdRated) ? c.rcdRated : 0, dropMax: 3, risoMin: lim.risoMin, rcdTimeMax: lim.rcdTimeMax, tt,
    rpe: c.rpe, riso: c.riso, zs: c.zs, rcdTime: c.rcdTime, rcdCurrent: c.rcdCurrent, touch: n(c.touch), ra: n(c.ra), voltage: n(c.voltage), drop: n(c.drop) });
  const r = (k: string) => rows.filter((x) => x.key === k);
  const hasRcd = isNum(c.rcdRated) && c.rcdRated > 0;
  const exp = isNum(c.length) && isNum(c.area) && c.length > 0 && c.area > 0 ? c.length / (56 * c.area) : null;
  const rpe = r('rpe').map((x) => ({ ...x, note: exp !== null ? `Rechnerisch für ${String(c.length).replace('.', ',')} m bei ${String(c.area).replace('.', ',')} mm²: etwa ${String(Math.round(exp * 100) / 100).replace('.', ',')} Ω – deutlich mehr deutet auf eine schlechte Klemmstelle.` : 'Länge und Querschnitt eintragen, dann zeigt die App den rechnerischen Leiterwiderstand zum Vergleich.' }));
  return [
    { key: 'rpe', tool: 'Niederohm-Messgerät (Prüfstrom ≥ 200 mA)', live: false, title: 'Schutzleiter durchgängig', how: 'Stromkreis freischalten und gegen Wiedereinschalten sichern, Spannungsfreiheit feststellen. Niederohmig messen (Prüfstrom mindestens 200 mA): von der Schutzleiterschiene im Verteiler zum Schutzkontakt der entferntesten Steckdose bzw. zum Leuchtenanschluss. Widerstand der Messleitungen abziehen (Nullabgleich).', rows: rpe },
    { key: 'riso', tool: 'Isolationsmessgerät (500 V)', live: false, title: 'Isolationswiderstand', how: 'Weiter spannungsfrei. Geräte ausstecken, Schalter einschalten, empfindliche Elektronik abklemmen. Mit 500 V Gleichspannung jeden aktiven Leiter gegen Schutzleiter messen; sind Geräte nicht abklemmbar, L und N miteinander verbinden und gemeinsam gegen PE messen. Den kleinsten Wert eintragen.', rows: r('riso') },
    { key: 'spannung', tool: 'Spannungsprüfer oder Multimeter', live: true, title: 'Spannung und Polarität', how: 'Einschalten. Spannung L–N und L–PE messen; zwischen N und PE darf praktisch keine Spannung anliegen. Einpolige Schalter und Sicherungen liegen im Außenleiter; Drehstromsteckdosen haben ein Rechtsdrehfeld.', rows: [...r('voltage'), yn('polarity', 'Polarität / Drehfeld', c.polarity, 'Außenleiter geschaltet, Rechtsdrehfeld')] },
    { key: 'zs', tool: 'Schleifenimpedanz-Messgerät', live: true, title: 'Schleifenimpedanz (Abschaltbedingung)', how: 'Unter Spannung an der entferntesten Stelle des Stromkreises zwischen L und PE messen. Die App rechnet den Grenzwert aus Sicherung und Nennstrom und den Kurzschlussstrom aus dem Messwert.', rows: [...r('zs'), ...r('drop')] },
    ...(hasRcd ? [{ key: 'rcd', tool: 'RCD-Prüfgerät', live: true, title: 'Fehlerstromschutzschalter (RCD)', how: 'Prüftaste drücken – der RCD muss auslösen. Dann mit dem RCD-Prüfgerät hinter dem RCD messen: Auslösezeit beim Bemessungsfehlerstrom, Auslösestrom mit ansteigendem Prüfstrom, dabei die Berührungsspannung ablesen.' + (tt ? ' Im TT-System zusätzlich den Erdungswiderstand.' : ''), rows: [yn('rcdButton', 'Prüftaste', c.rcdButton, 'RCD löst aus'), ...r('rcdTime'), ...r('rcdCurrent'), ...r('touch'), ...(tt ? r('ra') : [])] }] : []),
    { key: 'funktion', tool: 'kein Messgerät', live: true, title: 'Funktion', how: 'Schalter, Steckdosen, Leuchten und fest angeschlossene Geräte des Stromkreises auf ihre Funktion prüfen; Beschriftung im Verteiler stimmt mit dem Stromkreis überein.', rows: [yn('funktion', 'Funktionsprüfung', c.funktion, 'alles arbeitet wie vorgesehen')] },
  ];
}

/** Gesamtergebnis eines Stromkreises: n. i. O., sobald ein Wert außerhalb liegt; i. O. erst, wenn die Pflichtwerte vorliegen. */
export function circuitVerdict(c: CircuitRow, lim: InspectionLimits, tt = false): { verdict: IoVerdict; open: number; fail: string[] } {
  const all = guideSteps(c, lim, tt).flatMap((s) => s.rows);
  const must = all.filter((x) => !['drop', 'voltage', 'touch'].includes(x.key));
  const fail = all.filter((x) => x.verdict === 'nio').map((x) => x.label);
  const open = must.filter((x) => x.verdict === 'offen').length;
  return { verdict: fail.length ? 'nio' : open ? 'offen' : overall(all), open, fail };
}

export type Verdict = 'ok' | 'fail' | 'none';
export interface CircuitEval {
  zsLimit: number | null; zs: Verdict;
  riso: Verdict;
  rcdTime: Verdict; rcdCurrent: Verdict;
  rpeExpected: number | null;
  ik: number | null;
  overall: 'ok' | 'fail' | 'incomplete';
}

const TRIP = { B: 5, C: 10, D: 20 } as const;
const judge = (measured: number, ok: (v: number) => boolean): Verdict => (isNum(measured) ? (ok(measured) ? 'ok' : 'fail') : 'none');

/** Einzelmarken je Messwert (Tabelle). Das Gesamturteil eines Stromkreises liefert circuitVerdict. */
export function evaluateCircuit(c: CircuitRow, lim: InspectionLimits, tt = false): CircuitEval {
  const rcd = isNum(c.rcdRated) && c.rcdRated > 0;
  const zsLimit = tt && rcd ? 50 / (c.rcdRated / 1000) : isNum(c.rated) && c.rated > 0 ? (lim.zsFactor * lim.u0) / (TRIP[c.characteristic] * c.rated) : null;
  const zs = zsLimit === null ? 'none' : judge(c.zs, (v) => v > 0 && v <= zsLimit + 1e-9);
  const riso = judge(c.riso, (v) => v >= lim.risoMin - 1e-9);
  const hasRcd = isNum(c.rcdRated) && c.rcdRated > 0;
  const rcdTime = hasRcd ? judge(c.rcdTime, (v) => v > 0 && v <= lim.rcdTimeMax + 1e-9) : 'none';
  const rcdCurrent = hasRcd ? judge(c.rcdCurrent, (v) => v > 0.5 * c.rcdRated && v <= c.rcdRated + 1e-9) : 'none';
  const verdicts = [zs, riso, ...(hasRcd ? [rcdTime, rcdCurrent] : [])];
  return {
    zsLimit, zs, riso, rcdTime, rcdCurrent,
    rpeExpected: isNum(c.length) && isNum(c.area) && c.length > 0 && c.area > 0 ? c.length / (56 * c.area) : null,
    ik: isNum(c.zs) && c.zs > 0 ? lim.u0 / c.zs : null,
    overall: verdicts.includes('fail') ? 'fail' : verdicts.includes('none') ? 'incomplete' : 'ok',
  };
}

/** Zählung je Ergebnis – mit derselben Bewertung wie Prüfschritte und Ausdruck (circuitVerdict), damit Kachel, Zeile und Protokoll übereinstimmen. */
export function summary(rows: CircuitRow[], lim: InspectionLimits, tt = false): { ok: number; fail: number; incomplete: number } {
  const out = { ok: 0, fail: 0, incomplete: 0 };
  for (const r of rows) { const v = circuitVerdict(r, lim, tt).verdict; out[v === 'nio' ? 'fail' : v === 'io' ? 'ok' : 'incomplete'] += 1; }
  return out;
}

/**
 * Widersprüche zwischen gewählter Gesamtbeurteilung und den Daten. Das Programm gibt nie selbst frei –
 * es weist nur darauf hin, wenn „ohne Mängel“ gewählt ist, obwohl etwas fehlt oder nicht passt.
 */
export function resultConflicts(result: '' | 'ohne' | 'mit' | 'nicht', verdicts: { verdict: string }[], visual: { state: '' | 'io' | 'nio' | 'na' }[]): string[] {
  if (result !== 'ohne') return [];
  const open = verdicts.filter((v) => v.verdict === 'offen').length, visOpen = visual.filter((v) => v.state === '').length, visBad = visual.filter((v) => v.state === 'nio').length;
  return [
    open > 0 && `Bei ${open} Stromkreis(en) fehlen Messwerte – ohne sie lässt sich „ohne Mängel“ nicht belegen.`,
    visOpen > 0 && `${visOpen} Punkt(e) der Sichtprüfung sind noch nicht beurteilt.`,
    visBad > 0 && `${visBad} Punkt(e) der Sichtprüfung sind „nicht in Ordnung“.`,
  ].filter((x): x is string => !!x);
}
/** Vorschlag aus Messwerten und Sichtprüfung: Mangel → „mit“, Lücken → kein Vorschlag, sonst „ohne“. */
export function suggestResult(verdicts: { verdict: string }[], visual: { state: '' | 'io' | 'nio' | 'na' }[]): '' | 'ohne' | 'mit' {
  if (verdicts.some((v) => v.verdict === 'nio') || visual.some((v) => v.state === 'nio')) return 'mit';
  if (verdicts.some((v) => v.verdict === 'offen') || visual.some((v) => v.state === '')) return '';
  return 'ohne';
}
