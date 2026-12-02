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
  /** TT-System: Bei vorhandenem RCD schaltet der RCD ab – maßgeblich R_A · IΔn ≤ 50 V, nicht die Abschaltbedingung der Sicherung */ tt?: boolean;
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
  // TT mit RCD: Zs enthält R_A, daher ist Zs ≤ 50 V / IΔn auf der sicheren Seite (Abschaltung über den RCD)
  const ttRcd = !!i.tt && hasRcd;
  const rows: IoRow[] = [
    { key: 'rpe', label: 'Schutzleiter durchgängig', verdict: judge(i.rpe, (v) => v >= 0 && v <= 1), measured: isNum(i.rpe) ? `${f(i.rpe)} Ω` : '–', limit: '≤ 1 Ω', source: 'Praxis-Richtwert – die Norm nennt keinen festen Grenzwert', note: 'Zum Vergleich: Leitungswiderstand = Länge / (56 · Querschnitt), plus Übergangswiderstände.' },
    { key: 'riso', label: 'Isolationswiderstand', verdict: judge(i.riso, (v) => v >= risoMin), measured: isNum(i.riso) ? `${f(i.riso)} MΩ` : '–', limit: `≥ ${f(risoMin, 1)} MΩ`, source: S_ANLAGE, note: i.circuit === 'selv' ? 'Kleinspannung (SELV/PELV), Prüfspannung 250 V.' : 'Stromkreise bis 500 V, Prüfspannung 500 V.' },
    ttRcd ? { key: 'zs', label: 'Schleifenimpedanz (TT, Abschaltung über RCD)', verdict: judge(i.zs, (v) => v > 0 && v <= raLimit + 1e-9), measured: isNum(i.zs) ? `${f(i.zs)} Ω` : '–', limit: `≤ ${f(raLimit, 0)} Ω`, source: S_ANLAGE, note: `Im TT-System schaltet der RCD ab: maßgeblich ist R_A · IΔn ≤ 50 V. Zs enthält R_A, darum ist Zs ≤ 50 V / ${f(i.rcdRated, 0)} mA auf der sicheren Seite.` } :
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

/**
 * Vereinfachte Prüfung nur mit zweipoligem Spannungsprüfer (z. B. Duspol) und Multimeter.
 * Deckt ab, was diese beiden Geräte hergeben – Isolationswiderstand, Schleifenimpedanz, RCD-Auslösezeit und
 * -strom sowie die normgerechte niederohmige Schutzleitermessung (Prüfstrom ≥ 200 mA) sind damit NICHT möglich.
 */
export type Yn = '' | 'io' | 'nio';
export interface SimpleInput {
  threePhase: boolean; hasRcd: boolean; dropMax: number;
  free: Yn; rpe: number; uLN: number; uLPE: number; nPE: Yn; polarity: Yn; uLL: number; field: Yn;
  rcdButton: Yn; rcdLoad: Yn; uIdle: number; uLoad: number; funktion: Yn;
}
export const SIMPLE_DEFAULTS: SimpleInput = { threePhase: false, hasRcd: true, dropMax: 3, free: '', rpe: NaN, uLN: NaN, uLPE: NaN, nPE: '', polarity: '', uLL: NaN, field: '', rcdButton: '', rcdLoad: '', uIdle: NaN, uLoad: NaN, funktion: '' };
export interface SimpleStep { key: string; title: string; tool: 'Spannungsprüfer' | 'Multimeter' | 'beide' | '–'; how: string; live: boolean; rows: IoRow[] }
export const NOT_POSSIBLE = ['Isolationswiderstand (braucht 500 V Prüfspannung)', 'Schleifenimpedanz / Kurzschlussstrom (Abschaltbedingung)', 'RCD-Auslösezeit und Auslösestrom', 'Schutzleiter normgerecht niederohmig (Prüfstrom mindestens 200 mA)', 'Erdungswiderstand'];

const S_EINFACH = 'vereinfachte Prüfung – ersetzt keine Messung nach DIN VDE 0100-600';
export function checkSimple(i: SimpleInput): SimpleStep[] {
  const yn = (key: string, label: string, v: Yn, limit: string, note?: string): IoRow => ({ key, label, verdict: (v || 'offen') as IoVerdict, measured: v === 'io' ? 'in Ordnung' : v === 'nio' ? 'nicht in Ordnung' : '–', limit, source: S_EINFACH, note });
  const volt = (key: string, label: string, v: number, lo: number, hi: number): IoRow => ({ key, label, verdict: judge(v, (x) => x >= lo && x <= hi), measured: isNum(v) ? `${f(v, 0)} V` : '–', limit: `${lo} … ${hi} V`, source: 'Nennspannung ± 10 % (Netznorm DIN EN 50160)' });
  const drop = isNum(i.uIdle) && isNum(i.uLoad) && i.uIdle > 0 ? ((i.uIdle - i.uLoad) / i.uIdle) * 100 : NaN;
  return [
    { key: 'frei', tool: 'Spannungsprüfer', live: false, title: 'Freischalten und Spannungsfreiheit', how: 'Sicherung aus, gegen Wiedereinschalten sichern. Spannungsprüfer zuerst an einer sicher spannungsführenden Stelle testen, dann allpolig prüfen: L–N, L–PE, N–PE. Danach den Prüfer noch einmal an der spannungsführenden Stelle testen.', rows: [yn('free', 'Spannungsfrei festgestellt', i.free, 'keine Spannung an L, N, PE')] },
    { key: 'pe', tool: 'Multimeter', live: false, title: 'Schutzleiter durchgängig', how: 'Spannungsfrei. Multimeter auf Widerstand (Ω), Messleitungen kurzschließen und den angezeigten Wert abziehen. Von der Schutzleiterschiene im Verteiler zum Schutzkontakt der entferntesten Steckdose messen (lange Messleitung oder N/PE am Ende brücken und zurückmessen – dann den Wert halbieren).', rows: [{ key: 'rpe', label: 'Schutzleiter-Widerstand', verdict: judge(i.rpe, (v) => v >= 0 && v <= 1), measured: isNum(i.rpe) ? `${f(i.rpe)} Ω` : '–', limit: '≤ 1 Ω', source: 'Praxis-Richtwert – nur orientierend', note: 'Ein Multimeter misst mit sehr kleinem Strom. Lose oder korrodierte Klemmstellen fallen damit nicht sicher auf – das zeigt erst die Messung mit mindestens 200 mA.' }] },
    { key: 'spannung', tool: 'beide', live: true, title: 'Spannungen', how: 'Einschalten. Mit dem Multimeter (Bereich Wechselspannung, mindestens CAT III 300 V) L–N und L–PE messen. Mit dem Spannungsprüfer N–PE prüfen: es darf nichts anzeigen.', rows: [volt('uLN', 'Spannung L–N', i.uLN, 207, 253), volt('uLPE', 'Spannung L–PE', i.uLPE, 207, 253), yn('nPE', 'N–PE ohne Spannung', i.nPE, 'Spannungsprüfer zeigt nichts an', 'Zeigt L–PE keine oder deutlich weniger Spannung als L–N, ist der Schutzleiter unterbrochen oder hochohmig.')] },
    { key: 'polaritaet', tool: 'Spannungsprüfer', live: true, title: 'Polarität', how: 'Einpolige Schalter und Sicherungen müssen den Außenleiter (L) schalten: bei ausgeschaltetem Schalter am Leuchtenanschluss gegen PE prüfen – es darf keine Spannung anliegen. An der Lampenfassung liegt L am Fußkontakt.', rows: [yn('polarity', 'Außenleiter wird geschaltet', i.polarity, 'ausgeschaltet keine Spannung gegen PE')] },
    ...(i.threePhase ? [{ key: 'drehfeld', tool: 'beide' as const, live: true, title: 'Drehstrom', how: 'Zwischen den Außenleitern messen (L1–L2, L2–L3, L1–L3) und den kleinsten bzw. auffälligsten Wert eintragen. Drehfeld mit der Drehfeldanzeige des Spannungsprüfers prüfen.', rows: [volt('uLL', 'Spannung zwischen den Außenleitern', i.uLL, 360, 440), yn('field', 'Rechtsdrehfeld', i.field, 'Anzeige „rechts“ (R)')] }] : []),
    ...(i.hasRcd ? [{ key: 'rcd', tool: 'Spannungsprüfer' as const, live: true, title: 'Fehlerstromschutzschalter (RCD)', how: 'Prüftaste am RCD drücken – er muss auslösen. Wieder einschalten. Dann mit dem Spannungsprüfer an der Steckdose zwischen L und PE die Lasttaste(n) drücken: ein 30-mA-RCD muss auslösen (Bedienungsanleitung des Prüfers beachten).', rows: [yn('rcdButton', 'Prüftaste löst aus', i.rcdButton, 'RCD schaltet ab'), yn('rcdLoad', 'Auslösung über Lasttaste L–PE', i.rcdLoad, 'RCD schaltet ab', 'Zeigt nur, dass der RCD auf einen Fehlerstrom über den Schutzleiter reagiert – nicht, wie schnell und bei welchem Strom.')] }] : []),
    { key: 'last', tool: 'Multimeter', live: true, title: 'Spannungsfall unter Last', how: 'An der entferntesten Steckdose die Spannung L–N ohne Last messen, dann mit einem kräftigen Verbraucher am selben Stromkreis (z. B. Heizlüfter 2 kW) noch einmal. Die App rechnet den Abfall in Prozent.', rows: [{ key: 'drop', label: 'Spannungsfall', verdict: judge(drop, (v) => v <= i.dropMax + 1e-9), measured: isNum(drop) ? `${f(Math.max(0, drop), 1)} % (${f(i.uIdle - i.uLoad, 1)} V)` : '–', limit: `≤ ${f(i.dropMax, 1)} %`, source: 'üblich 3 % hinter dem Zähler (DIN 18015-1) – einstellbar', note: 'Gilt für die Last, mit der gemessen wurde. Ein ungewöhnlich hoher Abfall deutet auf eine schlechte Klemmstelle oder zu dünne Leitung.' }] },
    { key: 'funktion', tool: '–', live: true, title: 'Funktion', how: 'Schalter, Steckdosen, Leuchten und fest angeschlossene Geräte prüfen; Beschriftung im Verteiler stimmt.', rows: [yn('funktion', 'Funktionsprüfung', i.funktion, 'alles arbeitet wie vorgesehen')] },
  ];
}
