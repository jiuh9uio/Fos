import { describe, expect, it } from 'vitest';
import type { Board, DbCircuit } from './distribution';
import { caseFit, deviceText, labelStrips, placeLines, singleLine } from './boardDocs';
import { boardLayout } from './boardLayout';

const c = (p: Partial<DbCircuit>): DbCircuit => ({ id: p.nr ?? 'x', nr: 'F1', name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, built: true, ...p });
const board: Board = {
  id: 'b', name: 'HV', rowTe: 12, extras: ['haupt'], rcds: ['FI 1'], rcdInfo: { 'FI 1': { type: 'A', rated: 40 } },
  circuits: [c({ nr: 'F1', name: 'Küche', rcd: 'FI 1' }), c({ nr: 'F2', name: 'Bad', rcd: 'FI 1' }), c({ nr: 'F3', name: 'Herd', kind: '3', rcd: 'FI 1', area: 2.5 }), c({ nr: 'F4', name: 'Heizung', rcbo: true })],
};

describe('Unterlagen zum Verteiler', () => {
  it('Beschriftungsstreifen: jede Reihe ergibt genau die Reihenbreite, Lücken sind freie Felder', () => {
    const strips = labelStrips(board);
    expect(strips.length).toBeGreaterThanOrEqual(2);
    for (const s of strips) expect(s.cells.reduce((a, x) => a + x.te, 0)).toBe(12);
    const all = strips.flatMap((s) => s.cells);
    expect(all.filter((x) => x.kind === 'ls').map((x) => x.head).sort()).toEqual(['F1', 'F2', 'F3', 'F4']);
    expect(all.find((x) => x.head === 'F3')!.te).toBe(3); // 3-polig = 3 Felder breit
    expect(all.find((x) => x.kind === 'rcd')!.head).toBe('FI 1');
    expect(all.some((x) => x.kind === 'frei')).toBe(true);
  });

  it('Übersichtsplan: Gruppen ohne RCD und je RCD, mit Gerät, Leitung und Außenleiter', () => {
    const s = singleLine(board);
    expect(s.extras).toEqual(['Hauptschalter']);
    expect(s.groups.map((g) => [g.rcd, g.branches.length])).toEqual([['', 1], ['FI 1', 3]]);
    expect(s.groups[1].rcdText).toBe('30 mA · Typ A · 40 A');
    const herd = s.groups[1].branches[2];
    expect([herd.device, herd.cable, herd.phases.length]).toEqual(['B16 3-polig', '5 × 2,5 mm²', 3]);
    expect(deviceText(c({ rcbo: true, afdd: true }))).toBe('FI/LS B16 + AFDD');
  });

  it('Gehäuse: zu wenige Reihen passen nicht, freie Plätze werden gezählt', () => {
    const lay = boardLayout(board);
    expect(caseFit(lay, lay.rows - 1).fits).toBe(false);
    const f = caseFit(lay, lay.rows + 1);
    expect([f.fits, f.places, f.free]).toEqual([true, (lay.rows + 1) * 12, (lay.rows + 1) * 12 - lay.used]);
    expect(f.freeShare).toBeCloseTo((f.free / f.places) * 100);
  });

  it('lange Gruppen laufen in der nächsten Zeile weiter, kein Abgang geht verloren', () => {
    const many = { rcd: 'FI 1', rcdText: '', branches: singleLine({ ...board, circuits: Array.from({ length: 15 }, (_, i) => c({ nr: `F${i + 1}`, id: `i${i}`, rcd: 'FI 1' })) }).groups[0].branches };
    const { places, lines } = placeLines([many, { rcd: 'FI 2', rcdText: '', branches: [] }], 6);
    expect(lines).toBe(3);
    expect(places.filter((p) => p.group === 0).reduce((a, p) => a + p.branches.length, 0)).toBe(15);
    expect(places.filter((p) => p.first)).toHaveLength(2);
    for (const p of places) expect(p.col + p.span).toBeLessThanOrEqual(6);
  });
});
