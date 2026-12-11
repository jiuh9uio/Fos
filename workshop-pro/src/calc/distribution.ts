/**
 * Verteiler planen: Stromkreisliste eines Verteilers, Lastverteilung auf die drei Außenleiter, Summen und Prüfhinweise.
 *
 * Ströme aus der Anschlussleistung mit cos φ = 1: 1-phasig I = P / 230 V, 3-phasig (symmetrisch) I = P / (√3 · 400 V) je Außenleiter.
 * Neutralleiterstrom für ohmsche Lasten: I_N = √(I1² + I2² + I3² − I1·I2 − I2·I3 − I1·I3).
 * Automatische Zuordnung: Stromkreise mit „automatisch“ werden der Größe nach immer dem gerade am wenigsten belasteten
 * Außenleiter zugeteilt (fest zugeordnete und Drehstrom-Kreise zählen vorher mit).
 * Keine Gleichzeitigkeitsfaktoren: Die Summen sind Anschlusswerte (alles gleichzeitig an), nicht der tatsächliche Bedarf.
 */
import { AMPACITY, CROSS_SECTIONS, type LayingMethod } from '../data/cableData';
export type Phase = 'L1' | 'L2' | 'L3';
export const PHASES: Phase[] = ['L1', 'L2', 'L3'];
export interface DbCircuit {
  id: string;
  /** Betriebsmittelkennzeichen, z. B. „F3“ */ nr: string;
  /** was der Stromkreis versorgt */ name: string;
  kind: '1' | '3';
  phase: Phase | 'auto';
  /** Anschlussleistung in W */ power: number;
  characteristic: 'B' | 'C' | 'D';
  /** Nennstrom der Schutzeinrichtung in A */ rated: number;
  /** RCD-Zuordnung als Text, z. B. „FI 1 – 30 mA“; leer = ohne RCD */ rcd: string;
  /** Leiterquerschnitt in mm² */ area: number;
  /** was dranhängt (für Vorschläge zu RCD, AFDD und Querschnitt) */ use?: CircuitUse;
  /** einfache Leitungslänge in m */ length?: number;
  /** Raum, den der Stromkreis versorgt (nur Zuordnung, ohne Einfluss auf die Bewertung) */ roomId?: string;
  /** Fehlerlichtbogen-Schutzeinrichtung eingeplant */ afdd?: boolean;
  /** versorgt Schlafräume (Hotelzimmer, Schlafzimmer, Heim) – für den AFDD-Hinweis */ sleep?: boolean;
  /** FI/LS-Schalter (RCBO): eigener 30-mA-Fehlerstromschutz im Gerät, hängt nicht hinter einem gemeinsamen RCD */ rcbo?: boolean;
  /** im Baukasten gesetzt – unterscheidet das Gerät von der leeren Startzeile eines neuen Verteilers */ built?: boolean;
}
export type CircuitUse = 'steckdosen' | 'licht' | 'herd' | 'geraet' | 'bad' | 'aussen' | 'sonstiges';
/** Angaben zum ganzen Verteiler für den Verlegeplan. Anzugsmomente trägt der Nutzer vom Aufdruck der Geräte ein – das Programm gibt keine vor. */
export interface BoardPlan {
  /** Verlegeart der abgehenden Leitungen (Tabelle data/cableData) */ method: LayingMethod;
  /** Zuleitung: Leitung als Text (z. B. „NYM-J 5 × 10“), Querschnitt in mm², Vorsicherung in A, Länge in m */ supplyCable: string; supplyArea: number; supplyFuse: number; supplyLength: number;
  /** Gebäude überwiegend aus brennbaren Baustoffen (Holzbau) – für den AFDD-Hinweis */ wood: boolean;
  torqueLs: string; torqueRcd: string; torqueClamp: string;
  /** Schleifenimpedanz am Verteiler (L–PE) in Ω: gemessen oder vom Netzbetreiber – für die Mess-Vorschau */ zv?: number;
}
export interface Board { id: string; name: string; circuits: DbCircuit[]; plan?: BoardPlan; /** im Baukasten angelegte RCDs (auch noch ohne Stromkreis) */ rcds?: string[]; /** Teilungseinheiten je Reihe im Baukasten */ rowTe?: number; /** Zusatzgeräte im Einspeisefeld */ extras?: ExtraId[]; /** Typ und Bemessungsstrom je RCD (vom Nutzer gewählt) */ rcdInfo?: Record<string, RcdInfo>; /** Risikofragen für den Meister-Check */ risk?: BoardRisk; /** Hutschienenreihen im gewählten Gehäuse (für die Platzprüfung) */ caseRows?: number; /** vom Nutzer eingetragene Hersteller- und Artikelangaben je Materialzeile – das Programm gibt keine vor */ articles?: Record<string, ArticleInfo>; /** Freigabe-Eintrag einer Fachkraft (vom Nutzer eingetragen; das Programm prüft die Qualifikation nicht) */ release?: BoardRelease }
export interface BoardRelease { name: string; /** Datum JJJJ-MM-TT */ date: string; note?: string; /** Fingerabdruck der Planung zum Zeitpunkt der Freigabe */ stamp: string }
export interface ArticleInfo { maker?: string; nr?: string }
export type ExtraId = 'haupt' | 'spd' | 'loesch';
export const EXTRA_IDS: ExtraId[] = ['haupt', 'spd', 'loesch'];
export type RcdType = 'A' | 'F' | 'B';
export interface RcdInfo { type?: RcdType; rated?: number }
export interface BoardRisk { /** Neuanlage oder wesentliche Änderung/Erweiterung */ neu?: boolean; /** Einspeisung über Freileitung */ freileitung?: boolean; /** Räume mit Schlafgelegenheiten */ schlaf?: boolean; /** Gebäude/Räume aus brennbaren Baustoffen */ brennbar?: boolean; /** feuergefährdete Betriebsstätte (Holzstaub, Heu, brennbare Lagerstoffe) */ feuer?: boolean; /** unersetzbare Güter (Archiv, Sammlung) */ gueter?: boolean; /** Verteiler unbeaufsichtigt, schwer erreichbar oder im Fluchtweg */ unbeaufsichtigt?: boolean; /** Wallbox, PV-Wechselrichter, Wärmepumpe oder Frequenzumrichter angeschlossen */ dc?: boolean }
export const RISK_KEYS: (keyof BoardRisk)[] = ['neu', 'freileitung', 'schlaf', 'brennbar', 'feuer', 'gueter', 'unbeaufsichtigt', 'dc'];

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Strom je belastetem Außenleiter. */
export const circuitCurrent = (c: Pick<DbCircuit, 'kind' | 'power'>) => (!isNum(c.power) || c.power < 0 ? NaN : c.kind === '3' ? c.power / (Math.sqrt(3) * 400) : c.power / 230);
export const neutralCurrent = (i1: number, i2: number, i3: number) => Math.sqrt(Math.max(0, i1 * i1 + i2 * i2 + i3 * i3 - i1 * i2 - i2 * i3 - i1 * i3));

export interface PhaseLoad { phase: Phase; current: number; power: number; count: number }
export interface Balance {
  /** tatsächlich verwendeter Außenleiter je 1-phasigem Stromkreis */ assigned: Record<string, Phase>;
  phases: PhaseLoad[];
  neutral: number;
  /** Unterschied größter − kleinster Außenleiterstrom */ spread: number;
  totalPower: number;
  issues: { id: string; /** Art – für die zentrale Bewertung */ code: 'leistung-fehlt' | 'ib-in' | 'in-iz'; kind: 'warn' | 'info'; text: string }[];
}

export function balance(circuits: DbCircuit[]): Balance {
  const load: Record<Phase, PhaseLoad> = { L1: { phase: 'L1', current: 0, power: 0, count: 0 }, L2: { phase: 'L2', current: 0, power: 0, count: 0 }, L3: { phase: 'L3', current: 0, power: 0, count: 0 } };
  const assigned: Record<string, Phase> = {}, issues: Balance['issues'] = [];
  let total = 0;
  const add = (p: Phase, i: number, w: number) => { load[p].current += i; load[p].power += w; load[p].count += 1; };
  for (const c of circuits) {
    const i = circuitCurrent(c), w = isNum(c.power) && c.power > 0 ? c.power : 0;
    total += w;
    if (c.kind === '3') { for (const p of PHASES) add(p, isNum(i) ? i : 0, w / 3); continue; }
    if (c.phase !== 'auto') { assigned[c.id] = c.phase; add(c.phase, isNum(i) ? i : 0, w); }
  }
  // automatisch: größte zuerst, dann jeweils auf den am wenigsten belasteten Außenleiter (bei Gleichstand der mit den wenigsten 1-phasigen Stromkreisen, dann L1 vor L2 vor L3)
  const auto = circuits.filter((c) => c.kind === '1' && c.phase === 'auto').map((c, k) => ({ c, k, i: circuitCurrent(c) }));
  auto.sort((a, b) => (isNum(b.i) ? b.i : 0) - (isNum(a.i) ? a.i : 0) || a.k - b.k);
  const single: Record<Phase, number> = { L1: 0, L2: 0, L3: 0 };
  for (const q of Object.values(assigned)) single[q] += 1;
  for (const { c, i } of auto) {
    const p = PHASES.reduce((best, q) => (load[q].current < load[best].current - 1e-9 || (Math.abs(load[q].current - load[best].current) <= 1e-9 && single[q] < single[best]) ? q : best), 'L1' as Phase);
    assigned[c.id] = p; single[p] += 1; add(p, isNum(i) ? i : 0, isNum(c.power) && c.power > 0 ? c.power : 0);
  }
  for (const c of circuits) {
    const i = circuitCurrent(c), label = c.nr || c.name || 'Stromkreis';
    if (!isNum(c.power)) issues.push({ id: c.id, code: 'leistung-fehlt', kind: 'info', text: `${label}: Leistung fehlt – zählt in den Summen mit 0.` });
    else if (isNum(c.rated) && c.rated > 0 && i > c.rated + 1e-9) issues.push({ id: c.id, code: 'ib-in', kind: 'warn', text: `${label}: Betriebsstrom ${fmt(i)} A liegt über dem Nennstrom der Schutzeinrichtung (${c.characteristic}${c.rated}). Leistung prüfen oder aufteilen.` });
    // Schutz gegen Überlast: In ≤ Iz – hier nur die Grobprüfung gegen die GÜNSTIGSTE Verlegeart der Tabelle (30 °C, ohne Häufung)
    const k = CROSS_SECTIONS.findIndex((a) => Math.abs(a - c.area) < 1e-9);
    if (k >= 0 && isNum(c.rated) && c.rated > 0) {
      const izMax = Math.max(...(Object.keys(AMPACITY) as (keyof typeof AMPACITY)[]).map((m) => AMPACITY[m][c.kind === '3' ? 1 : 0][k]));
      if (c.rated > izMax + 1e-9) issues.push({ id: c.id, code: 'in-iz', kind: 'warn', text: `${label}: ${c.characteristic}${c.rated} ist für ${fmt(c.area)} mm² zu groß – selbst bei der günstigsten Verlegeart liegt die Strombelastbarkeit nur bei etwa ${fmt(izMax)} A (Richtwert-Tabelle Cu/PVC, 30 °C, ohne Häufung). Querschnitt erhöhen oder kleiner absichern; genau prüfen mit „Leitungsdimensionierung“.` });
    }
  }
  const cur = PHASES.map((p) => load[p].current);
  return { assigned, phases: PHASES.map((p) => load[p]), neutral: neutralCurrent(cur[0], cur[1], cur[2]), spread: Math.max(...cur) - Math.min(...cur), totalPower: total, issues };
}
const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Gruppenname für Stromkreise mit eigenem FI/LS-Schalter */
export const RCBO_GROUP = 'FI/LS (eigener Fehlerstromschutz)';
/** RCD-Gruppen: welche Stromkreise hängen an welchem RCD, und welche haben keinen. */
export function rcdGroups(circuits: DbCircuit[]): { rcd: string; circuits: DbCircuit[] }[] {
  const map = new Map<string, DbCircuit[]>();
  for (const c of circuits) { const k = c.rcbo ? RCBO_GROUP : c.rcd.trim(); map.set(k, [...(map.get(k) ?? []), c]); }
  return [...map.entries()].sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : a[0].localeCompare(b[0], 'de'))).map(([rcd, list]) => ({ rcd, circuits: list }));
}

/** Automatische Zuordnung festschreiben. */
export function fixAssignment(circuits: DbCircuit[]): DbCircuit[] {
  const b = balance(circuits);
  return circuits.map((c) => (c.kind === '1' && c.phase === 'auto' && b.assigned[c.id] ? { ...c, phase: b.assigned[c.id] } : c));
}
