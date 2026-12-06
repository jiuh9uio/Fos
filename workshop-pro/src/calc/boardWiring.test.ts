import { describe, expect, it } from 'vitest';
import type { Board, DbCircuit } from './distribution';
import { boardWiring, RCD_LANES } from './boardWiring';

let n = 0;
const c = (p: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, built: true, ...p });
const board = (circuits: DbCircuit[], x: Partial<Board> = {}): Board => ({ id: 'b', name: 'HV', circuits, ...x });

describe('Allpoliger Stromlaufplan: Rechenlogik', () => {
  it('jeder Stromkreis hat seine Außenleiter, N und PE als Klemmen', () => {
    const w = boardWiring(board([c({ rcd: 'FI 1', phase: 'L2' }), c({ rcd: 'FI 1', kind: '3' }), c({ rcbo: true, phase: 'L3' }), c({ phase: 'L1' })], { rcds: ['FI 1'], extras: ['haupt', 'spd'] }));
    const all = w.lines.flatMap((l) => l.segs.flatMap((s) => s.branches));
    expect(all).toHaveLength(4);
    expect(all.map((b) => b.terminals.join(' '))).toEqual(['L3 N PE', 'L1 N PE', 'L2 N PE', 'L1 L2 L3 N PE']);
    expect([w.main, w.spd, w.unprotected]).toEqual([true, true, 1]);
    // Gruppe ohne gemeinsamen RCD zuerst, dann der RCD mit vier Polen Platz
    expect(w.lines[0].segs.map((s) => [s.rcd, s.branches.length])).toEqual([['', 2], ['FI 1', 2]]);
    expect(w.lines[0].segs[1].lanes).toBe(RCD_LANES + 4 + 6);
  });

  it('Spuren überschneiden sich nicht und bleiben in der Zeilenbreite; lange Gruppen laufen weiter', () => {
    const w = boardWiring(board(Array.from({ length: 14 }, () => c({ rcd: 'FI 1' })), { rcds: ['FI 1'] }), 30);
    expect(w.lines.length).toBeGreaterThan(1);
    expect(w.lines.flatMap((l) => l.segs.flatMap((s) => s.branches))).toHaveLength(14);
    expect(w.lines.flatMap((l) => l.segs).filter((s) => s.first)).toHaveLength(1);
    for (const l of w.lines) {
      let at = -1;
      for (const s of l.segs) for (const b of s.branches) { expect(b.lane).toBeGreaterThan(at); at = b.lane + b.lanes - 1; expect(at).toBeLessThan(30); }
    }
  });

  it('leerer RCD bleibt sichtbar, leerer Verteiler ergibt keine Zeile', () => {
    expect(boardWiring(board([], { rcds: ['FI 1'] })).lines[0].segs[0].branches).toHaveLength(0);
    expect(boardWiring(board([])).lines).toHaveLength(0);
  });
});
