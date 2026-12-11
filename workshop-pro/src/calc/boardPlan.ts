/**
 * Unterverteilung planen: aus „was hängt dran“ Stromkreise vorschlagen, Querschnitt, RCD und AFDD prüfen,
 * Verlegeplan und Materialliste zusammenstellen.
 *
 * Woher die Vorschläge kommen – und was sie NICHT sind:
 *  - Querschnitt: kleinster Querschnitt, dessen Strombelastbarkeit Iz in der gewählten Verlegeart ≥ Nennstrom In ist
 *    (Tabelle data/cableData: Cu/PVC, 30 °C, ohne Häufung; dort steht, welche Zeilen abgeglichen sind). Mindestens 1,5 mm².
 *    Häufung, Temperatur und Abschaltbedingung rechnet der Rechner „Leitung“ – hier nicht.
 *  - Spannungsfall: Δu = k · L · Ib / (κ · A) mit κ = 56, cos φ = 1, k = 2 (1-phasig) bzw. √3 (Drehstrom); Vergleich mit 3 % (Richtwert).
 *  - Nennströme der Vorschläge (Steckdosen B16, Licht B10 …) sind übliche Praxis (Richtwert), keine Normwerte.
 *  - RCD: Hinweise nach DIN VDE 0100-410 so, wie sie im Verteiler-Planer schon stehen (Steckdosen bis 32 A, Außenbereich, Beleuchtung in Wohnungen, Bad).
 *  - AFDD: DIN VDE 0100-420 empfiehlt Fehlerlichtbogen-Schutzeinrichtungen für einphasige Endstromkreise bis 16 A u. a. in Schlafräumen
 *    und in Gebäuden aus brennbaren Baustoffen. Angabe aus Fachwissen, NICHT gegen die aktuelle Ausgabe geprüft – darum nur „prüfen“, nie „Pflicht“.
 *  - Anzugsmomente: stehen auf dem Gerät bzw. in der Herstellerunterlage. Das Programm gibt keine vor.
 * Der Plan ersetzt keine Planung und Prüfung durch die Elektrofachkraft.
 */
import type { ShopItem } from './shopping';
import { AMPACITY, CROSS_SECTIONS, type LayingMethod } from '../data/cableData';
import { circuitCurrent, type Board, type CircuitUse, type DbCircuit, type ExtraId } from './distribution';

export const KAPPA_CU = 56;
/** Planungswert: höchstens so viele Endstromkreise je 4-poligem RCD (Herstellerunterlage zur DIN 18015 – nicht am Normtext geprüft) */
export const RCD_MAX_CIRCUITS = 6;
export const DROP_LIMIT = 3;
export interface UseDef { id: CircuitUse; label: string; kind: '1' | '3'; rated: number; /** RCD 30 mA: gefordert (laut Hinweistext) oder nur prüfen */ rcd: 'ja' | 'pruefen'; name: string }
export const USES: UseDef[] = [
  { id: 'steckdosen', label: 'Steckdosen', kind: '1', rated: 16, rcd: 'ja', name: 'Steckdosen' },
  { id: 'licht', label: 'Licht', kind: '1', rated: 10, rcd: 'ja', name: 'Licht' },
  { id: 'herd', label: 'Herd / Kochfeld (Drehstrom)', kind: '3', rated: 16, rcd: 'pruefen', name: 'Herd' },
  { id: 'geraet', label: 'Einzelnes Gerät (Waschmaschine, Trockner …)', kind: '1', rated: 16, rcd: 'ja', name: 'Gerät' },
  { id: 'bad', label: 'Bad', kind: '1', rated: 16, rcd: 'ja', name: 'Bad' },
  { id: 'aussen', label: 'Außenbereich', kind: '1', rated: 16, rcd: 'ja', name: 'Außen' },
  { id: 'sonstiges', label: 'Sonstiges', kind: '1', rated: 16, rcd: 'pruefen', name: 'Stromkreis' },
];
export const useOf = (id: CircuitUse | undefined) => USES.find((u) => u.id === id);

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const de = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');

/** Strombelastbarkeit laut Tabelle; undefined, wenn der Querschnitt nicht in der Tabelle steht */
export function ampacity(area: number, kind: '1' | '3', method: LayingMethod): number | undefined {
  const k = CROSS_SECTIONS.findIndex((a) => Math.abs(a - area) < 1e-9);
  return k < 0 ? undefined : AMPACITY[method][kind === '3' ? 1 : 0][k];
}
/** Kleinster Tabellen-Querschnitt mit Iz ≥ In; undefined, wenn keiner reicht */
export function suggestArea(rated: number, kind: '1' | '3', method: LayingMethod): number | undefined {
  if (!isNum(rated) || rated <= 0) return undefined;
  return CROSS_SECTIONS.find((a) => (ampacity(a, kind, method) ?? 0) >= rated - 1e-9);
}
/** Spannungsfall in Prozent; NaN ohne Länge, Leistung oder Querschnitt */
export function dropPercent(c: Pick<DbCircuit, 'kind' | 'power' | 'area' | 'length'>): number {
  const i = circuitCurrent(c);
  if (!isNum(i) || !isNum(c.length) || c.length <= 0 || !isNum(c.area) || c.area <= 0) return NaN;
  return c.kind === '3' ? ((Math.sqrt(3) * c.length * i) / (KAPPA_CU * c.area) / 400) * 100 : ((2 * c.length * i) / (KAPPA_CU * c.area) / 230) * 100;
}
/** Leitung als Text: Aderzahl × Querschnitt (3 Adern 1-phasig, 5 Adern Drehstrom) */
export const cableText = (c: Pick<DbCircuit, 'kind' | 'area'>) => (isNum(c.area) ? `${c.kind === '3' ? 5 : 3} × ${de(c.area)} mm²` : '–');

/** AFDD kommt nur für einphasige Endstromkreise bis 16 A in Frage; empfohlen zu prüfen bei Schlafräumen oder Holzbau */
export const afddApplies = (c: DbCircuit) => c.kind === '1' && isNum(c.rated) && c.rated <= 16;
export const afddAdvised = (c: DbCircuit, wood: boolean) => afddApplies(c) && (c.sleep === true || wood);

export interface WizardSpec { sockets: number; lights: number; devices: number; bath: number; outdoor: number; herd: boolean; rcd: boolean; rcdCount: number; method: LayingMethod; /** Schlafräume: AFDD für Steckdosen- und Lichtkreise vormerken */ sleep: boolean }
export const EMPTY_SPEC: WizardSpec = { sockets: 3, lights: 2, devices: 0, bath: 0, outdoor: 0, herd: false, rcd: true, rcdCount: 2, method: 'C', sleep: false };
/**
 * Stromkreise aus den Angaben des Assistenten. Nummern ab `startNr` (F1, F2 …). Stromkreise mit RCD werden reihum auf die
 * RCDs verteilt, damit beim Auslösen nicht alles ausfällt. Leistung bleibt leer – die kennt nur, wer plant.
 */
export function generateCircuits(spec: WizardSpec, id: (n: number) => string, startNr = 1): DbCircuit[] {
  const out: DbCircuit[] = [];
  const n = (v: number) => Math.max(0, Math.min(40, Math.floor(isNum(v) ? v : 0)));
  const rcds = spec.rcd ? Math.max(1, Math.min(6, Math.floor(spec.rcdCount) || 1)) : 0;
  let r = 0;
  const add = (use: CircuitUse, count: number) => {
    const u = useOf(use)!;
    for (let k = 1; k <= count; k++) {
      const nr = startNr + out.length;
      const c: DbCircuit = { id: id(nr), nr: `F${nr}`, name: count > 1 ? `${u.name} ${k}` : u.name, kind: u.kind, phase: 'auto', power: NaN, characteristic: 'B', rated: u.rated, rcd: '', area: suggestArea(u.rated, u.kind, spec.method) ?? 1.5, use };
      if (rcds && u.rcd === 'ja') c.rcd = `FI ${(r++ % rcds) + 1}`;
      if (spec.sleep && (use === 'steckdosen' || use === 'licht')) { c.sleep = true; c.afdd = true; }
      out.push(c);
    }
  };
  add('steckdosen', n(spec.sockets)); add('licht', n(spec.lights)); add('geraet', n(spec.devices)); add('bad', n(spec.bath)); add('aussen', n(spec.outdoor));
  if (spec.herd) add('herd', 1);
  return out;
}

export type PlanCode = 'in-iz' | 'drop' | 'rcd-fehlt' | 'rcd-pruefen' | 'afdd' | 'afdd-unpassend' | 'rcd-voll' | 'rcd-einer' | 'vorsicherung' | 'zuleitung';
export interface PlanHint { id: string; /** Art des Hinweises – für die zentrale Bewertung */ code: PlanCode; kind: 'warn' | 'info'; text: string; /** Vorschlag, der sich übernehmen lässt */ fix?: Partial<DbCircuit> }
/** Prüfhinweise je Stromkreis: Querschnitt, Spannungsfall, RCD, AFDD */
export function planHints(board: Board): PlanHint[] {
  const method = board.plan?.method ?? 'C', wood = board.plan?.wood === true, out: PlanHint[] = [];
  for (const c of board.circuits) {
    const label = [c.nr, c.name].filter(Boolean).join(' ') || 'Stromkreis';
    const iz = ampacity(c.area, c.kind, method), want = suggestArea(c.rated, c.kind, method);
    if (isNum(c.rated) && iz !== undefined && c.rated > iz + 1e-9) {
      out.push(want !== undefined
        ? { id: c.id, code: 'in-iz', kind: 'warn', text: `${label}: ${de(c.area)} mm² trägt in Verlegeart ${method} etwa ${de(iz)} A – zu wenig für ${c.characteristic}${c.rated}. Vorschlag: ${de(want)} mm² (Tabellenwert ohne Häufung, 30 °C).`, fix: { area: want } }
        : { id: c.id, code: 'in-iz', kind: 'warn', text: `${label}: Für ${c.characteristic}${c.rated} reicht in Verlegeart ${method} kein Querschnitt der Tabelle – mit dem Rechner „Leitung“ bemessen.` });
    }
    const du = dropPercent(c);
    if (isNum(du) && du > DROP_LIMIT + 1e-9) out.push({ id: c.id, code: 'drop', kind: 'warn', text: `${label}: Spannungsfall etwa ${de(du)} % bei ${de(c.length!)} m – über dem Richtwert von ${DROP_LIMIT} %. Größeren Querschnitt wählen oder mit dem Rechner „Leitung“ prüfen.` });
    const u = useOf(c.use);
    if (u && !c.rcd.trim() && !c.rcbo) out.push(u.rcd === 'ja'
      ? { id: c.id, code: 'rcd-fehlt', kind: 'warn', text: `${label}: kein RCD eingetragen. Für ${u.label} ist zusätzlicher Schutz durch RCD mit höchstens 30 mA vorzusehen (DIN VDE 0100-410, siehe Hinweis bei den RCD-Gruppen).` }
      : { id: c.id, code: 'rcd-pruefen', kind: 'info', text: `${label}: kein RCD eingetragen – prüfen, ob hier einer nötig oder sinnvoll ist (Herstellerangabe des Geräts, Raumart).` });
    if (afddAdvised(c, wood) && !c.afdd) out.push({ id: c.id, code: 'afdd', kind: 'info', text: `${label}: Fehlerlichtbogen-Schutzeinrichtung (AFDD) prüfen – ${c.sleep ? 'der Stromkreis versorgt Schlafräume' : 'Gebäude aus brennbaren Baustoffen'}. DIN VDE 0100-420 (Ausgabe 2022-06) verlangt dafür eine Risikobewertung und empfiehlt den AFDD dort – eine Einbaupflicht gibt es nicht (Angabe aus Fachartikeln zur Norm, Normtext nicht eingesehen; Entscheidung trifft die Elektrofachkraft).`, fix: { afdd: true } });
    if (c.afdd && !afddApplies(c)) out.push({ id: c.id, code: 'afdd-unpassend', kind: 'info', text: `${label}: AFDD ist angekreuzt, der Stromkreis ist aber ${c.kind === '3' ? 'dreiphasig' : 'über 16 A'} – übliche AFDD sind für einphasige Stromkreise bis 16 A gebaut. Herstellerangabe prüfen.` });
  }
  const behind = board.circuits.filter((c) => c.rcd.trim() && !c.rcbo);
  const used = new Set(behind.map((c) => c.rcd.trim()));
  for (const r of used) { const k = behind.filter((c) => c.rcd.trim() === r).length; if (k > RCD_MAX_CIRCUITS) out.push({ id: `rcd-voll-${r}`, code: 'rcd-voll', kind: 'info', text: `${r}: ${k} Stromkreise hinter einem RCD. Als Planungswert gelten höchstens ${RCD_MAX_CIRCUITS} Endstromkreise je 4-poligem RCD (Angabe aus einer Herstellerunterlage zur DIN 18015, nicht am Normtext geprüft) – besser aufteilen oder FI/LS-Schalter nehmen.` }); }
  if (used.size === 1 && behind.length > 3 && !board.circuits.some((c) => c.rcbo)) out.push({ id: 'rcd-einer', code: 'rcd-einer', kind: 'info', text: 'Alle Stromkreise hängen an einem einzigen RCD: Löst er aus, ist alles dunkel. Licht und Steckdosen besser auf mindestens zwei RCDs verteilen.' });
  const p = board.plan;
  if (p && isNum(p.supplyFuse)) {
    const big = board.circuits.filter((c) => isNum(c.rated) && c.rated > p.supplyFuse);
    if (big.length) out.push({ id: 'vorsicherung', code: 'vorsicherung', kind: 'warn', text: `Vorsicherung ${de(p.supplyFuse, 0)} A ist kleiner als der Schutz von ${big.map((c) => c.nr || c.name).join(', ')}.` });
    if (isNum(p.supplyArea)) { const iz = ampacity(p.supplyArea, '3', p.method); if (iz !== undefined && p.supplyFuse > iz + 1e-9) out.push({ id: 'zuleitung', code: 'zuleitung', kind: 'warn', text: `Zuleitung ${de(p.supplyArea)} mm² trägt in Verlegeart ${p.method} etwa ${de(iz)} A (drei belastete Adern) – zu wenig für ${de(p.supplyFuse, 0)} A Vorsicherung. Mit dem Rechner „Leitung“ bemessen.` }); }
  }
  return out;
}

/** Zusatzgeräte im Einspeisefeld. Breiten sind Annahmen fürs Bild – je Hersteller verschieden. */
export const EXTRAS: Record<ExtraId, { label: string; hint: string; material: string; te: number; note: string }> = {
  haupt: { label: 'Hauptschalter', hint: 'alles auf einmal aus', material: 'Hauptschalter (Lasttrennschalter) 3-polig', te: 3, note: 'Bemessungsstrom passend zur Vorsicherung' },
  spd: { label: 'Überspannungsschutz', hint: 'SPD', material: 'Überspannungsschutz (SPD)', te: 4, note: 'Typ und Ausführung nach Netzform und Einspeisung – legt die Elektrofachkraft fest' },
  loesch: { label: 'Löschmodul', hint: 'löscht im Kasten', material: 'Löschmodul für die Hutschiene (Aerosol)', te: 2, note: 'Eignung, Zulassung und geschütztes Volumen laut Datenblatt' },
};
export interface MaterialLine { qty: number; unit: string; name: string; note?: string }
/** Materialliste: Schutzgeräte nach Bauart, Leitung nach Aderzahl und Querschnitt (nur Stromkreise mit Länge), Platzbedarf */
export function boardMaterial(board: Board): { lines: MaterialLine[]; units: number; cableMissing: number } {
  const count = new Map<string, MaterialLine>();
  const add = (name: string, qty: number, unit: string, note?: string) => { const x = count.get(name); if (x) x.qty += qty; else count.set(name, { qty, unit, name, ...(note ? { note } : {}) }); };
  let units = 0, missing = 0;
  for (const c of board.circuits) {
    if (!isNum(c.rated)) continue;
    const poles = c.kind === '3' ? 3 : 1;
    if (c.rcbo) { add(`FI/LS-Schalter ${c.characteristic}${c.rated} / 30 mA${c.kind === '3' ? ', 4-polig' : ''}${c.afdd && afddApplies(c) ? ' mit AFDD' : ''}`, 1, 'Stück', 'Breite je nach Hersteller'); units += c.kind === '3' ? 4 : 2; }
    else if (c.afdd && afddApplies(c)) add(`AFDD mit Leitungsschutz ${c.characteristic}${c.rated}`, 1, 'Stück', 'Breite je nach Hersteller');
    else { add(`Leitungsschutzschalter ${c.characteristic}${c.rated}, ${poles}-polig`, 1, 'Stück'); units += poles; }
  }
  const rcds = [...new Set([...(board.rcds ?? []), ...board.circuits.filter((c) => !c.rcbo).map((c) => c.rcd.trim())].filter(Boolean))];
  for (const r of rcds) { const i = board.rcdInfo?.[r]; add(`RCD (FI-Schutzschalter) 30 mA${i?.type ? `, Typ ${i.type}` : ''}${i?.rated ? `, ${i.rated} A` : ''}`, 1, 'Stück', i?.type && i?.rated ? undefined : 'Bemessungsstrom und Typ passend zur Vorsicherung und zu den Geräten wählen'); units += 4; }
  for (const e of board.extras ?? []) { const x = EXTRAS[e]; add(x.material, 1, 'Stück', x.note); units += x.te; }
  for (const c of board.circuits) {
    if (!isNum(c.area)) continue;
    if (!isNum(c.length) || c.length <= 0) { missing++; continue; }
    add(`Leitung ${cableText(c)}`, c.length, 'm');
  }
  const lines = [...count.values()].map((l) => (l.unit === 'm' ? { ...l, qty: Math.ceil(l.qty) } : l));
  return { lines, units, cableMissing: missing };
}

/** Materialliste → Einkaufszettel. Hersteller/Artikelnummer nur, wenn selbst eingetragen; Leitungslängen ohne Zuschlag. */
export function boardShopItems(board: Board): ShopItem[] {
  return boardMaterial(board).lines.map((l) => {
    const a = board.articles?.[l.name], art = [a?.maker, a?.nr].map((x) => x?.trim()).filter(Boolean).join(' ');
    return { key: `vt-${l.name}`, group: 'Elektro', name: l.name, qty: l.qty, unit: l.unit === 'Stück' ? 'Stk' : l.unit, detail: [art, l.unit === 'm' ? 'ohne Verschnittzuschlag' : l.note].filter(Boolean).join(' · ') };
  });
}
