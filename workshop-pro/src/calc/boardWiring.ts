/**
 * Allpoliger Stromlaufplan des Verteilers (reine Rechenlogik: wer hängt woran, wo steht was).
 * Leiter: L1, L2, L3, N als Schienen oben, PE als Schiene unten. Ein RCD schaltet L1–L3 und N und speist eigene
 * Abgangsschienen; jeder Stromkreis nimmt seinen Außenleiter und seinen Neutralleiter von dort (nie vom N eines anderen RCD).
 * Stromkreise ohne gemeinsamen RCD und FI/LS hängen direkt an den Hauptschienen.
 * Maße in „Spuren“ (eine Spur = ein senkrechter Leiter); die Oberfläche rechnet in Pixel um.
 */
import { balance, type Board, type DbCircuit, type Phase } from './distribution';
import { rcdNames } from './boardLayout';
import { cableText, EXTRAS } from './boardPlan';
import { deviceText } from './boardDocs';

export type Conductor = Phase | 'N' | 'PE';
export interface WireBranch { circuit: DbCircuit; phases: Phase[]; /** erste Spur des Abgangs in der Zeile */ lane: number; /** Spuren: je Außenleiter eine, dann N, dann PE */ lanes: number; device: string; cable: string; /** Klemmen in Spurreihenfolge */ terminals: Conductor[] }
export interface WireSeg { /** '' = direkt an den Hauptschienen */ rcd: string; rcdText: string; first: boolean; lane: number; lanes: number; branches: WireBranch[] }
export interface WireLine { segs: WireSeg[]; lanes: number }
export interface Wiring { lines: WireLine[]; main: boolean; spd: boolean; supply: string; count: number; /** Stromkreise ohne Fehlerstromschutz (weder RCD noch FI/LS) */ unprotected: number }

export const RCD_LANES = 5; // vier Pole + Abstand
const GAP = 1;
const de = (v: number) => String(v).replace('.', ',');

export function boardWiring(board: Board, maxLanes = 70): Wiring {
  const assigned = balance(board.circuits).assigned;
  const mk = (c: DbCircuit): Omit<WireBranch, 'lane'> => {
    const phases: Phase[] = c.kind === '3' ? ['L1', 'L2', 'L3'] : [assigned[c.id] ?? 'L1'];
    return { circuit: c, phases, lanes: phases.length + 2 + GAP, device: deviceText(c), cable: cableText(c), terminals: [...phases, 'N', 'PE'] };
  };
  const groups: { rcd: string; rcdText: string; list: DbCircuit[] }[] = [];
  const none = board.circuits.filter((c) => c.rcbo || !c.rcd.trim());
  if (none.length) groups.push({ rcd: '', rcdText: '', list: none });
  for (const r of rcdNames(board)) {
    const i = board.rcdInfo?.[r];
    groups.push({ rcd: r, rcdText: ['30 mA', i?.type ? `Typ ${i.type}` : '', i?.rated ? `${de(i.rated)} A` : ''].filter(Boolean).join(' · '), list: board.circuits.filter((c) => !c.rcbo && c.rcd.trim() === r) });
  }
  const lines: WireLine[] = [{ segs: [], lanes: 0 }];
  for (const g of groups) {
    const head = g.rcd ? RCD_LANES : 0;
    let line = lines[lines.length - 1];
    const firstNeed = head + (g.list[0] ? mk(g.list[0]).lanes : 2);
    if (line.lanes > 0 && line.lanes + firstNeed > maxLanes) { line = { segs: [], lanes: 0 }; lines.push(line); }
    let seg: WireSeg = { rcd: g.rcd, rcdText: g.rcdText, first: true, lane: line.lanes, lanes: head, branches: [] };
    line.segs.push(seg); line.lanes += head;
    for (const c of g.list) {
      const b = mk(c);
      if (seg.branches.length > 0 && line.lanes + b.lanes > maxLanes) {
        line = { segs: [], lanes: 0 }; lines.push(line);
        // Fortsetzung: die Abgangsschienen des RCD laufen in der nächsten Zeile weiter
        seg = { rcd: g.rcd, rcdText: g.rcdText, first: false, lane: 0, lanes: 0, branches: [] };
        line.segs.push(seg);
      }
      seg.branches.push({ ...b, lane: line.lanes });
      seg.lanes += b.lanes; line.lanes += b.lanes;
    }
    if (!g.list.length) { seg.lanes += 2; line.lanes += 2; }
    line.lanes += GAP; // Abstand zur nächsten Gruppe
  }
  const p = board.plan;
  const supply = [p?.supplyCable?.trim(), p && Number.isFinite(p.supplyFuse) && p.supplyFuse > 0 ? `Vorsicherung ${de(p.supplyFuse)} A` : ''].filter(Boolean).join(' · ');
  const extras = (board.extras ?? []).filter((e) => EXTRAS[e]);
  return { lines: lines.filter((l) => l.segs.length), main: extras.includes('haupt'), spd: extras.includes('spd'), supply, count: board.circuits.length, unprotected: board.circuits.filter((c) => !c.rcbo && !c.rcd.trim()).length };
}
