/**
 * Unterlagen zum Verteiler (reine Rechenlogik): Beschriftungsstreifen je Hutschienenreihe und der einpolige Übersichtsplan.
 * Der Streifen übernimmt die Plätze aus dem Baukasten (boardLayout). Die Breite je Teilungseinheit ist eine Eingabe –
 * Abdeckstreifen sind je Hersteller verschieden, deshalb am eigenen Verteiler nachmessen.
 */
import { balance, type Board, type DbCircuit, type Phase } from './distribution';
import { boardLayout, rcdNames, type Layout } from './boardLayout';
import { cableText, EXTRAS } from './boardPlan';

export interface StripCell { col: number; te: number; /** große Zeile, z. B. „F3“ */ head: string; /** kleine Zeile, z. B. „Küche“ */ text: string; kind: 'ls' | 'rcd' | 'extra' | 'frei' }
export interface Strip { row: number; cells: StripCell[]; perRow: number }

/** Je Reihe die Felder des Beschriftungsstreifens, Lücken als freie Felder – zusammen immer genau `perRow` TE. */
export function labelStrips(board: Board, lay: Layout = boardLayout(board)): Strip[] {
  const out: Strip[] = [];
  for (let row = 0; row < lay.rows; row++) {
    const devs = lay.devices.filter((d) => d.row === row).sort((a, b) => a.col - b.col);
    const cells: StripCell[] = [];
    let at = 0;
    for (const d of devs) {
      if (d.col > at) cells.push({ col: at, te: d.col - at, head: '', text: '', kind: 'frei' });
      cells.push(d.kind === 'ls'
        ? { col: d.col, te: d.te, head: d.circuit?.nr.trim() ?? '', text: d.circuit?.name.trim() ?? '', kind: 'ls' }
        : d.kind === 'rcd' ? { col: d.col, te: d.te, head: d.rcd, text: 'Fehlerstromschutz', kind: 'rcd' }
        : { col: d.col, te: d.te, head: d.extra ? EXTRAS[d.extra].label : '', text: '', kind: 'extra' });
      at = d.col + d.te;
    }
    if (at < lay.perRow) cells.push({ col: at, te: lay.perRow - at, head: '', text: '', kind: 'frei' });
    out.push({ row, cells, perRow: lay.perRow });
  }
  return out;
}

export interface LineBranch { circuit: DbCircuit; phases: Phase[]; device: string; cable: string }
export interface LineGroup { /** '' = direkt an der Einspeisung */ rcd: string; rcdText: string; branches: LineBranch[] }
export interface SingleLine { supply: string; extras: string[]; groups: LineGroup[]; count: number }

const de = (v: number) => String(v).replace('.', ',');
/** Bezeichnung des Schutzgeräts eines Stromkreises, wie sie im Plan steht */
export function deviceText(c: DbCircuit): string {
  const ls = `${c.characteristic}${Number.isFinite(c.rated) ? de(c.rated) : '?'}`;
  return [c.rcbo ? `FI/LS ${ls}` : ls, c.kind === '3' ? '3-polig' : '', c.afdd ? '+ AFDD' : ''].filter(Boolean).join(' ');
}

/** Einpoliger Übersichtsplan: Einspeisung → Zusatzgeräte → Gruppen (ohne RCD, je RCD) → Stromkreise. */
export function singleLine(board: Board): SingleLine {
  const assigned = balance(board.circuits).assigned;
  const branch = (c: DbCircuit): LineBranch => ({ circuit: c, phases: c.kind === '3' ? ['L1', 'L2', 'L3'] : [assigned[c.id] ?? 'L1'], device: deviceText(c), cable: cableText(c) });
  const groups: LineGroup[] = [];
  const none = board.circuits.filter((c) => c.rcbo || !c.rcd.trim());
  if (none.length) groups.push({ rcd: '', rcdText: '', branches: none.map(branch) });
  for (const r of rcdNames(board)) {
    const i = board.rcdInfo?.[r];
    groups.push({ rcd: r, rcdText: ['30 mA', i?.type ? `Typ ${i.type}` : '', i?.rated ? `${de(i.rated)} A` : ''].filter(Boolean).join(' · '), branches: board.circuits.filter((c) => !c.rcbo && c.rcd.trim() === r).map(branch) });
  }
  const p = board.plan;
  const supply = [p?.supplyCable?.trim(), p && Number.isFinite(p.supplyFuse) && p.supplyFuse > 0 ? `Vorsicherung ${de(p.supplyFuse)} A` : ''].filter(Boolean).join(' · ');
  return { supply, extras: (board.extras ?? []).filter((e) => EXTRAS[e]).map((e) => EXTRAS[e].label), groups, count: board.circuits.length };
}

export interface LinePlace { group: number; first: boolean; line: number; col: number; span: number; branches: LineBranch[] }
/** Gruppen auf Zeilen mit höchstens `perLine` Abgängen verteilen; lange Gruppen laufen in der nächsten Zeile weiter. */
export function placeLines(groups: LineGroup[], perLine = 12): { places: LinePlace[]; lines: number } {
  const places: LinePlace[] = [];
  let line = 0, col = 0;
  groups.forEach((g, gi) => {
    const need = Math.max(1, g.branches.length);
    if (col > 0 && Math.min(need, perLine) > perLine - col) { line++; col = 0; }
    let rest = [...g.branches], first = true;
    do {
      if (col >= perLine) { line++; col = 0; }
      const take = rest.splice(0, perLine - col), span = Math.max(1, take.length);
      places.push({ group: gi, first, line, col, span, branches: take });
      col += span; first = false;
    } while (rest.length);
  });
  return { places, lines: places.length ? line + 1 : 0 };
}

export interface CaseFit { rows: number; perRow: number; places: number; used: number; free: number; /** freie Plätze in % */ freeShare: number; /** vom Schema belegte Reihen */ needRows: number; fits: boolean }
/** Passt die Bestückung in ein Gehäuse mit `rows` Reihen? Gezählt wird das Schema aus dem Baukasten (Reihen und belegte Plätze). */
export function caseFit(lay: Pick<Layout, 'rows' | 'perRow' | 'used' | 'devices'>, rows: number): CaseFit {
  const needRows = lay.devices.length ? lay.rows : 0, places = rows * lay.perRow, free = places - lay.used;
  return { rows, perRow: lay.perRow, places, used: lay.used, free, freeShare: places > 0 ? Math.max(0, (free / places) * 100) : 0, needRows, fits: needRows <= rows && free >= 0 };
}
