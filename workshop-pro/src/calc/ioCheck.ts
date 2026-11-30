/**
 * Elektro-Schnelltest „i. O. / n. i. O.“ – vergleicht eingetippte Messwerte mit verbreiteten Grenzwerten.
 *
 * Anlage (Prüfpraxis nach DIN VDE 0100-600):
 *   Isolationswiderstand ≥ 1 MΩ (SELV/PELV ≥ 0,5 MΩ) · Schleifenimpedanz Zs ≤ Faktor · U0 / (k · In), k = 5/10/20 (B/C/D)
 *   RCD: Auslösezeit ≤ 300 ms bei I_Δn, Auslösestrom > 50 % und ≤ 100 % von I_Δn, Berührungsspannung ≤ 50 V
 *   Erdungswiderstand im TT-System R_A ≤ 50 V / I_Δn · Netzspannung 230 V ± 10 % · Spannungsfall ≤ 3 % (einstellbar)
 * Gerät (Prüfpraxis nach DIN EN 50678 / 50699, früher VDE 0701-0702):
 *   Schutzleiterwiderstand ≤ 0,3 Ω bis 5 m Leitung, je weitere 7,5 m + 0,1 Ω, höchstens 1 Ω
 *   Isolationswiderstand SK I ≥ 1 MΩ (mit Heizelementen ≥ 0,3 MΩ), SK II ≥ 2 MΩ, SK III ≥ 0,25 MΩ
 *   Schutzleiterstrom ≤ 3,5 mA (Heizgeräte über 3,5 kW: 1 mA je kW, höchstens 10 mA) · Berührungsstrom ≤ 0,5 mA
 *
 * Die Grenzwerte sind verbreitete Werte der Prüfpraxis und NICHT am Normtext geprüft. Die Funktion beurteilt
 * weder Anlage noch Gerät – sie zeigt nur, ob ein Messwert innerhalb des genannten Grenzwerts liegt.
 */
import { isNum } from '../core/num';

export type IoVerdict = 'io' | 'nio' | 'offen';
export interface IoRow { key: string; label: string; verdict: IoVerdict; measured: string; limit: string; source: string; note?: string }

const f = (v: number, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const judge = (v: number, ok: (x: number) => boolean): IoVerdict => (isNum(v) ? (ok(v) ? 'io' : 'nio') : 'offen');
export const overall = (rows: IoRow[]): IoVerdict => (rows.some((r) => r.verdict === 'nio') ? 'nio' : rows.some((r) => r.verdict === 'io') ? 'io' : 'offen');

const S_ANLAGE = 'Prüfpraxis nach DIN VDE 0100-600';
const S_GERAET = 'Prüfpraxis nach DIN EN 50678 / 50699 (früher VDE 0701-0702)';

export interface InstallInput {
  circuit: 'normal' | 'selv';
  characteristic: 'B' | 'C' | 'D';
  /** Nennstrom der Sicherung in A */ rated: number;
  u0: number; zsFactor: number;
  /** RCD-Bemessungsfehlerstrom in mA; 0 = kein RCD */ rcdRated: number;
  dropMax: number;
  /** abweichende Grenzwerte (Messprotokoll); leer = Vorgabe */
  risoMin?: number; rcdTimeMax?: number;
  /** Messwerte; NaN = nicht gemessen */
  rpe: number; riso: number; zs: number; rcdTime: number; rcdCurrent: number; touch: number; ra: number; voltage: number; drop: number;
}
export const INSTALL_DEFAULTS: InstallInput = { circuit: 'normal', characteristic: 'B', rated: 16, u0: 230, zsFactor: 2 / 3, rcdRated: 30, dropMax: 3, rpe: NaN, riso: NaN, zs: NaN, rcdTime: NaN, rcdCurrent: NaN, touch: NaN, ra: NaN, voltage: NaN, drop: NaN };
const TRIP = { B: 5, C: 10, D: 20 } as const;

export function checkInstall(i: InstallInput): IoRow[] {
  const risoMin = isNum(i.risoMin ?? NaN) ? i.risoMin! : i.circuit === 'selv' ? 0.5 : 1;
  const tMax = isNum(i.rcdTimeMax ?? NaN) ? i.rcdTimeMax! : 300;
  const zsLimit = isNum(i.rated) && i.rated > 0 && i.u0 > 0 && i.zsFactor > 0 ? (i.zsFactor * i.u0) / (TRIP[i.characteristic] * i.rated) : NaN;
  const hasRcd = isNum(i.rcdRated) && i.rcdRated > 0;
  const raLimit = hasRcd ? 50 / (i.rcdRated / 1000) : NaN;
  const rows: IoRow[] = [
    { key: 'rpe', label: 'Schutzleiter durchgängig', verdict: judge(i.rpe, (v) => v >= 0 && v <= 1), measured: isNum(i.rpe) ? `${f(i.rpe)} Ω` : '–', limit: '≤ 1 Ω', source: 'Praxis-Richtwert – die Norm nennt keinen festen Grenzwert', note: 'Zum Vergleich: Leitungswiderstand = Länge / (56 · Querschnitt), plus Übergangswiderstände.' },
    { key: 'riso', label: 'Isolationswiderstand', verdict: judge(i.riso, (v) => v >= risoMin), measured: isNum(i.riso) ? `${f(i.riso)} MΩ` : '–', limit: `≥ ${f(risoMin, 1)} MΩ`, source: S_ANLAGE, note: i.circuit === 'selv' ? 'Kleinspannung (SELV/PELV), Prüfspannung 250 V.' : 'Stromkreise bis 500 V, Prüfspannung 500 V.' },
    { key: 'zs', label: 'Schleifenimpedanz', verdict: isNum(zsLimit) ? judge(i.zs, (v) => v > 0 && v <= zsLimit + 1e-9) : 'offen', measured: isNum(i.zs) ? `${f(i.zs)} Ω` : '–', limit: isNum(zsLimit) ? `≤ ${f(zsLimit)} Ω` : '–', source: S_ANLAGE, note: isNum(zsLimit) ? `${i.characteristic}${f(i.rated, 0)}: ${f(i.zsFactor, 2)} · ${f(i.u0, 0)} V / (${TRIP[i.characteristic]} · ${f(i.rated, 0)} A)${isNum(i.zs) && i.zs > 0 ? ` · Kurzschlussstrom etwa ${f(i.u0 / i.zs, 0)} A` : ''}` : 'Sicherung eintragen.' },
    { key: 'voltage', label: 'Netzspannung', verdict: judge(i.voltage, (v) => v >= 207 && v <= 253), measured: isNum(i.voltage) ? `${f(i.voltage, 0)} V` : '–', limit: '207 … 253 V', source: '230 V ± 10 % (Netznorm DIN EN 50160)' },
    { key: 'drop', label: 'Spannungsfall', verdict: judge(i.drop, (v) => v >= 0 && v <= i.dropMax + 1e-9), measured: isNum(i.drop) ? `${f(i.drop, 1)} %` : '–', limit: `≤ ${f(i.dropMax, 1)} %`, source: 'üblich 3 % hinter dem Zähler (DIN 18015-1) – einstellbar' },
  ];
  if (hasRcd) rows.push(
    { key: 'rcdTime', label: 'RCD-Auslösezeit', verdict: judge(i.rcdTime, (v) => v > 0 && v <= tMax), measured: isNum(i.rcdTime) ? `${f(i.rcdTime, 0)} ms` : '–', limit: `≤ ${f(tMax, 0)} ms`, source: S_ANLAGE, note: 'Bei einfachem Bemessungsfehlerstrom, unverzögerter RCD. Selektive RCD (S) haben andere Werte.' },
    { key: 'rcdCurrent', label: 'RCD-Auslösestrom', verdict: judge(i.rcdCurrent, (v) => v > 0.5 * i.rcdRated && v <= i.rcdRated + 1e-9), measured: isNum(i.rcdCurrent) ? `${f(i.rcdCurrent, 1)} mA` : '–', limit: `über ${f(0.5 * i.rcdRated, 1)} bis ${f(i.rcdRated, 0)} mA`, source: S_ANLAGE },
    { key: 'touch', label: 'Berührungsspannung', verdict: judge(i.touch, (v) => v >= 0 && v <= 50), measured: isNum(i.touch) ? `${f(i.touch, 1)} V` : '–', limit: '≤ 50 V', source: S_ANLAGE },
    { key: 'ra', label: 'Erdungswiderstand (nur TT-System)', verdict: judge(i.ra, (v) => v > 0 && v <= raLimit + 1e-9), measured: isNum(i.ra) ? `${f(i.ra, 0)} Ω` : '–', limit: `≤ ${f(raLimit, 0)} Ω`, source: S_ANLAGE, note: `50 V / ${f(i.rcdRated, 0)} mA` },
  );
  return rows;
}

export interface DeviceInput {
  protection: 1 | 2 | 3;
  /** Länge der Anschlussleitung in m */ cable: number;
  heating: boolean;
  /** Leistung in kW (nur für Heizgeräte über 3,5 kW von Belang) */ power: number;
  visual: boolean | null;
  rpe: number; riso: number; ipe: number; itouch: number;
  funktion: boolean | null;
}
export const DEVICE_DEFAULTS: DeviceInput = { protection: 1, cable: 1.5, heating: false, power: NaN, visual: null, rpe: NaN, riso: NaN, ipe: NaN, itouch: NaN, funktion: null };

/** Grenzwert Schutzleiterwiderstand nach Leitungslänge. */
export function rpeLimit(cableM: number): number {
  const extra = isNum(cableM) && cableM > 5 ? Math.ceil((cableM - 5) / 7.5 - 1e-9) : 0;
  return Math.min(1, Math.round((0.3 + 0.1 * extra) * 10) / 10);
}

export function checkDevice(d: DeviceInput): IoRow[] {
  const yn = (v: boolean | null): IoVerdict => (v === null ? 'offen' : v ? 'io' : 'nio');
  const risoMin = d.protection === 1 ? (d.heating ? 0.3 : 1) : d.protection === 2 ? 2 : 0.25;
  const ipeMax = d.heating && isNum(d.power) && d.power > 3.5 ? Math.min(10, d.power) : 3.5;
  const rows: IoRow[] = [{ key: 'visual', label: 'Sichtprüfung', verdict: yn(d.visual), measured: d.visual === null ? '–' : d.visual ? 'ohne Mängel' : 'Mängel', limit: 'keine sichtbaren Mängel', source: S_GERAET, note: 'Gehäuse, Leitung, Stecker, Knickschutz, Zugentlastung, Lüftungsöffnungen, Aufschriften.' }];
  if (d.protection === 1) rows.push({ key: 'rpe', label: 'Schutzleiterwiderstand', verdict: judge(d.rpe, (v) => v >= 0 && v <= rpeLimit(d.cable) + 1e-9), measured: isNum(d.rpe) ? `${f(d.rpe)} Ω` : '–', limit: `≤ ${f(rpeLimit(d.cable), 1)} Ω`, source: S_GERAET, note: '0,3 Ω bis 5 m Leitung, je weitere 7,5 m + 0,1 Ω, höchstens 1 Ω.' });
  rows.push({ key: 'riso', label: 'Isolationswiderstand', verdict: judge(d.riso, (v) => v >= risoMin), measured: isNum(d.riso) ? `${f(d.riso)} MΩ` : '–', limit: `≥ ${f(risoMin)} MΩ`, source: S_GERAET, note: `Schutzklasse ${'I'.repeat(d.protection)}${d.protection === 1 && d.heating ? ' mit Heizelementen' : ''}.` });
  if (d.protection === 1) rows.push({ key: 'ipe', label: 'Schutzleiterstrom', verdict: judge(d.ipe, (v) => v >= 0 && v <= ipeMax + 1e-9), measured: isNum(d.ipe) ? `${f(d.ipe)} mA` : '–', limit: `≤ ${f(ipeMax, 1)} mA`, source: S_GERAET, note: ipeMax > 3.5 ? 'Heizgerät über 3,5 kW: 1 mA je kW, höchstens 10 mA.' : undefined });
  if (d.protection !== 3) rows.push({ key: 'itouch', label: 'Berührungsstrom', verdict: judge(d.itouch, (v) => v >= 0 && v <= 0.5), measured: isNum(d.itouch) ? `${f(d.itouch)} mA` : '–', limit: '≤ 0,5 mA', source: S_GERAET, note: 'An berührbaren leitfähigen Teilen, die nicht am Schutzleiter hängen.' });
  rows.push({ key: 'funktion', label: 'Funktionsprüfung', verdict: yn(d.funktion), measured: d.funktion === null ? '–' : d.funktion ? 'in Ordnung' : 'gestört', limit: 'Gerät arbeitet bestimmungsgemäß', source: S_GERAET });
  return rows;
}
