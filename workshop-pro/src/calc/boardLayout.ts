/**
 * Baukasten für den Verteiler: Geräte auf Hutschienen anordnen (reine Rechenlogik, das Bild zeichnet die Oberfläche).
 *
 * Annahmen – im Bild so benannt:
 * - Breite in Teilungseinheiten (TE, 1 TE ≈ 18 mm): Leitungsschutzschalter 1 TE je Pol, RCD 4-polig 4 TE.
 *   AFDD mit Leitungsschutz wird mit 2 TE gezeichnet – die Breite ist je Hersteller verschieden (Annahme, kein Produktwert).
 * - Reihenfolge: zuerst Stromkreise ohne RCD (direkt an der Einspeisung), dann jeder RCD mit seinen Stromkreisen dahinter.
 * - Eine RCD-Gruppe beginnt in einer neuen Reihe, wenn sie nicht mehr in die angefangene passt; ist sie länger als eine Reihe,
 *   läuft sie in der nächsten weiter (Brücke).
 * Das Bild ist ein Schema zum Planen – kein Stromlaufplan nach Norm und keine Montageanleitung.
 */
import { balance, type Board, type DbCircuit, type Phase } from './distribution';
import { afddApplies, suggestArea } from './boardPlan';

export const ROW_TE = 12;
export const ROW_CHOICES = [12, 14, 18, 24];
export interface LayDev { key: string; kind: 'rcd' | 'ls'; rcd: string; te: number; row: number; col: number; seg: number; circuit?: DbCircuit; /** Außenleiter je Pol (LS) */ phases: Phase[]; afdd: boolean }
export interface LaySeg { rcd: string; row: number; col: number; te: number; /** erster Abschnitt der Gruppe (beginnt mit dem RCD bzw. an der Einspeisung) */ first: boolean }
export interface Layout { devices: LayDev[]; segs: LaySeg[]; rows: number; perRow: number; /** belegte TE */ used: number; rcds: string[] }

/** RCDs des Verteilers: zuerst die im Baukasten angelegten (auch leere), dann die nur in Stromkreisen genannten. */
export function rcdNames(board: Pick<Board, 'circuits' | 'rcds'>): string[] {
  return [...new Set([...(board.rcds ?? []).map((x) => x.trim()), ...board.circuits.map((c) => c.rcd.trim())].filter(Boolean))];
}
export function nextRcdName(board: Pick<Board, 'circuits' | 'rcds'>): string {
  const names = new Set(rcdNames(board));
  for (let n = 1; ; n++) if (!names.has(`FI ${n}`)) return `FI ${n}`;
}
/** nächste freie Nummer „F…“ */
export function nextCircuitNr(circuits: DbCircuit[], offset = 0): string {
  const max = circuits.reduce((m, c) => { const x = /^F(\d+)$/.exec(c.nr.trim()); return x ? Math.max(m, Number(x[1])) : m; }, 0);
  return `F${Math.max(max, 0) + 1 + offset}`;
}
/** frisch angelegter Verteiler: nur die eine leere Zeile, noch kein RCD */
export const isBlankBoard = (b: Board) => !(b.rcds ?? []).length && b.circuits.length === 1 && !b.circuits[0].name && !Number.isFinite(b.circuits[0].power) && !b.circuits[0].rcd && !b.circuits[0].use;
export const deviceTe = (c: DbCircuit) => (c.afdd && afddApplies(c) ? 2 : c.kind === '3' ? 3 : 1);

export function boardLayout(board: Board, perRow = board.rowTe ?? ROW_TE): Layout {
  const assigned = balance(board.circuits).assigned;
  const rcds = rcdNames(board);
  const groups: { rcd: string; list: DbCircuit[] }[] = [];
  const none = board.circuits.filter((c) => !c.rcd.trim());
  if (none.length) groups.push({ rcd: '', list: none });
  for (const r of rcds) groups.push({ rcd: r, list: board.circuits.filter((c) => c.rcd.trim() === r) });
  const devices: LayDev[] = [], segs: LaySeg[] = [];
  let row = 0, col = 0, used = 0;
  for (const g of groups) {
    const units: Omit<LayDev, 'row' | 'col' | 'seg'>[] = [];
    if (g.rcd) units.push({ key: `rcd:${g.rcd}`, kind: 'rcd', rcd: g.rcd, te: 4, phases: [], afdd: false });
    for (const c of g.list) units.push({ key: c.id, kind: 'ls', rcd: g.rcd, te: Math.min(deviceTe(c), perRow), circuit: c, phases: c.kind === '3' ? ['L1', 'L2', 'L3'] : [assigned[c.id] ?? 'L1'], afdd: !!c.afdd && afddApplies(c) });
    const total = units.reduce((s, u) => s + u.te, 0);
    // ohne RCD: immer am Reihenanfang (wird von links eingespeist); mit RCD: neue Reihe, wenn der Rest nicht reicht
    if (col > 0 && (!g.rcd || total > perRow - col)) { row++; col = 0; }
    let seg: LaySeg = { rcd: g.rcd, row, col, te: 0, first: true };
    segs.push(seg);
    for (const u of units) {
      if (u.te > perRow - col) { row++; col = 0; seg = { rcd: g.rcd, row, col, te: 0, first: false }; segs.push(seg); }
      devices.push({ ...u, row, col, seg: segs.length - 1 });
      col += u.te; seg.te += u.te; used += u.te;
    }
    // nach der Gruppe ohne RCD beginnt der erste RCD in einer neuen Reihe, damit die Einspeisung von links frei bleibt
    if (!g.rcd && col > 0) { row++; col = 0; }
  }
  const rows = Math.max(1, col === 0 && devices.length ? row : row + 1);
  return { devices, segs: segs.filter((s) => s.te > 0), rows, perRow, used, rcds };
}

/** Bausteine des Baukastens */
export interface BuildPart { id: string; label: string; hint: string; count: number; kind: '1' | '3'; characteristic: 'B' | 'C'; rated: number; afdd?: boolean }
export const BUILD_PARTS: BuildPart[] = [
  { id: 'b10', label: 'B10', hint: 'Licht', count: 1, kind: '1', characteristic: 'B', rated: 10 },
  { id: 'b16', label: 'B16', hint: 'Steckdosen', count: 1, kind: '1', characteristic: 'B', rated: 16 },
  { id: '3xb16', label: '3 × B16', hint: 'drei einzelne', count: 3, kind: '1', characteristic: 'B', rated: 16 },
  { id: 'c16', label: 'C16', hint: 'hoher Anlaufstrom', count: 1, kind: '1', characteristic: 'C', rated: 16 },
  { id: 'b16-3', label: 'B16 3-polig', hint: 'Herd, Drehstrom', count: 1, kind: '3', characteristic: 'B', rated: 16 },
  { id: 'afdd10', label: 'AFDD + B10', hint: 'Brandschutzschalter', count: 1, kind: '1', characteristic: 'B', rated: 10, afdd: true },
  { id: 'afdd16', label: 'AFDD + B16', hint: 'Brandschutzschalter', count: 1, kind: '1', characteristic: 'B', rated: 16, afdd: true },
];
/** Stromkreise für einen Baustein, hinter dem gewählten RCD (leer = ohne RCD). Querschnitt aus der Tabelle der Verlegeart. */
export function partCircuits(board: Board, part: BuildPart, rcd: string, id: (k: number) => string): DbCircuit[] {
  const area = suggestArea(part.rated, part.kind, board.plan?.method ?? 'C') ?? 1.5;
  return Array.from({ length: part.count }, (_, k) => ({ id: id(k), nr: nextCircuitNr(board.circuits, k), name: '', kind: part.kind, phase: 'auto' as const, power: NaN, characteristic: part.characteristic, rated: part.rated, rcd, area, ...(part.afdd ? { afdd: true } : {}) }));
}
/** RCD entfernen: seine Stromkreise bleiben erhalten und stehen danach ohne RCD da. */
export function removeRcd(board: Board, name: string): Board {
  return { ...board, rcds: (board.rcds ?? []).filter((x) => x !== name), circuits: board.circuits.map((c) => (c.rcd.trim() === name ? { ...c, rcd: '' } : c)) };
}
