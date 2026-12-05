// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BUILD_PARTS, boardLayout, nextCircuitNr, nextRcdName, partCircuits, rcdNames, removeRcd } from '../calc/boardLayout';
import { boardMaterial } from '../calc/boardPlan';
import type { Board, DbCircuit } from '../calc/distribution';
import { ElektroBoard } from '../modules/ElektroBoard';
import { cleanBoards, distributionStore } from '../store/distribution';

let n = 0;
const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: 'x', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, ...x });
const B = (circuits: DbCircuit[], more: Partial<Board> = {}): Board => ({ id: 'b', name: 'UV', circuits, ...more });
beforeEach(() => { n = 0; localStorage.clear(); distributionStore.set({ boards: [] }); });
afterEach(cleanup);

describe('Verteiler-Baukasten: Anordnung', () => {
  it('RCD-Namen: angelegte zuerst, auch leere; nächster freier Name und nächste Nummer', () => {
    const b = B([C({ rcd: 'FI 2' }), C({ nr: 'K7' })], { rcds: ['FI 1'] });
    expect(rcdNames(b)).toEqual(['FI 1', 'FI 2']);
    expect(nextRcdName(b)).toBe('FI 3');
    expect(nextCircuitNr(b.circuits)).toBe('F2');
    expect(nextCircuitNr([])).toBe('F1');
  });
  it('RCD 4 TE, dahinter seine Sicherungen; 3-polig 3 TE, AFDD 2 TE; ohne RCD steht vorn in eigener Reihe', () => {
    const b = B([C({ rcd: 'FI 1' }), C({ rcd: 'FI 1', kind: '3' }), C({ rcd: 'FI 1', rated: 10, afdd: true }), C({})], { rcds: ['FI 1'] });
    const l = boardLayout(b);
    expect(l.devices.map((d) => `${d.kind}${d.te}@${d.row}/${d.col}`)).toEqual(['ls1@0/0', 'rcd4@1/0', 'ls1@1/4', 'ls3@1/5', 'ls2@1/8']);
    expect(l.used).toBe(11);
    expect(l.rows).toBe(2);
    expect(l.devices[3].phases).toEqual(['L1', 'L2', 'L3']);
  });
  it('zweite Gruppe passt nicht mehr in die Reihe → neue Reihe; zu lange Gruppe läuft als zweiter Abschnitt weiter', () => {
    const many = (rcd: string, k: number) => Array.from({ length: k }, () => C({ rcd }));
    const l = boardLayout(B([...many('FI 1', 5), ...many('FI 2', 10)]));
    const fi2 = l.devices.find((d) => d.key === 'rcd:FI 2')!;
    expect([fi2.row, fi2.col]).toEqual([1, 0]);
    expect(l.segs.map((s) => `${s.rcd}:${s.row}/${s.col}+${s.te}${s.first ? '' : ' weiter'}`)).toEqual(['FI 1:0/0+9', 'FI 2:1/0+12', 'FI 2:2/0+2 weiter']);
    expect(l.rows).toBe(3);
    expect(Math.max(...l.devices.map((d) => d.col + d.te))).toBeLessThanOrEqual(12);
    // zwei kurze Gruppen teilen sich eine Reihe mit 18 TE
    expect(boardLayout(B([...many('FI 1', 3), ...many('FI 2', 3)]), 18).rows).toBe(1);
  });
  it('leerer RCD steht im Bild und in der Materialliste; Entfernen lässt die Stromkreise ohne RCD zurück', () => {
    const b = B([C({ rcd: 'FI 1' })], { rcds: ['FI 1', 'FI 2'] });
    expect(boardLayout(b).devices.filter((d) => d.kind === 'rcd')).toHaveLength(2);
    expect(boardMaterial(b).lines.find((x) => x.name.startsWith('RCD'))!.qty).toBe(2);
    const r = removeRcd(b, 'FI 1');
    expect(r.rcds).toEqual(['FI 2']);
    expect(r.circuits[0].rcd).toBe('');
  });
  it('Bausteine: 3 × B16 gibt drei Stromkreise mit fortlaufender Nummer hinter dem gewählten RCD; Querschnitt aus der Tabelle', () => {
    const b = B([C({})]);
    const list = partCircuits(b, BUILD_PARTS.find((p) => p.id === '3xb16')!, 'FI 1', (k) => `n${k}`);
    expect(list.map((c) => `${c.nr} ${c.characteristic}${c.rated} ${c.rcd} ${c.area}`)).toEqual(['F2 B16 FI 1 1.5', 'F3 B16 FI 1 1.5', 'F4 B16 FI 1 1.5']);
    const a2 = partCircuits({ ...b, plan: { method: 'A2' } as Board['plan'] }, BUILD_PARTS.find((p) => p.id === 'b16')!, '', (k) => `n${k}`);
    expect(a2[0].area).toBe(2.5);
    expect(partCircuits(b, BUILD_PARTS.find((p) => p.id === 'afdd10')!, '', (k) => `n${k}`)[0]).toMatchObject({ afdd: true, rated: 10 });
  });
});

describe('Verteiler-Baukasten: Oberfläche', () => {
  it('FI drücken, 3 × B16 drücken: Geräte erscheinen im Bild, hängen hinter dem FI und stehen in der Stromkreisliste', () => {
    const v = render(<MemoryRouter><ElektroBoard /></MemoryRouter>);
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    const all = (s: string) => [...v.container.querySelectorAll(s)] as HTMLElement[];
    fireEvent.click(q('[data-add-board]'));
    fireEvent.click(q('[data-build="fi"]'));
    // die leere Start-Zeile ist weg
    expect(distributionStore.get().boards[0].circuits).toHaveLength(0);
    expect(all('[data-dev="rcd"]')).toHaveLength(1);
    fireEvent.click(q('[data-build="3xb16"]'));
    expect(all('[data-dev="ls"]')).toHaveLength(3);
    expect(distributionStore.get().boards[0].circuits.map((c) => `${c.nr} ${c.rcd}`)).toEqual(['F1 FI 1', 'F2 FI 1', 'F3 FI 1']);
    expect(all('[data-board-table] tbody tr[data-circuit]')).toHaveLength(3);
    expect(q('[data-n-bar="FI 1"]').textContent).toContain('3 Neutralleiter');
    expect(q('[data-build-cart]').textContent).toContain('3 × Leitungsschutzschalter B16, 1-polig');
    expect(q('[data-build-space]').textContent).toContain('7 TE');
    // zweiter FI wird Ziel; „ohne FI“ wählbar
    fireEvent.click(q('[data-build="fi"]'));
    fireEvent.click(q('[data-build="b10"]'));
    expect(distributionStore.get().boards[0].circuits[3]).toMatchObject({ nr: 'F4', rcd: 'FI 2', rated: 10 });
    fireEvent.click(q('[data-target=""]'));
    fireEvent.click(q('[data-build="b16-3"]'));
    expect(distributionStore.get().boards[0].circuits[4]).toMatchObject({ rcd: '', kind: '3' });
    // Gerät antippen und entfernen
    fireEvent.click(all('[data-dev="ls"]').find((g) => g.getAttribute('data-dev-key') === distributionStore.get().boards[0].circuits[0].id)!);
    fireEvent.click(q('[data-build-remove]'));
    expect(distributionStore.get().boards[0].circuits).toHaveLength(4);
    // leeren FI entfernen (ohne Rückfrage, weil nichts dahinter hängt): erst FI 2 leeren
    expect(q('[data-build-svg]').textContent).toContain('Einspeisung');
  });
  it('gespeicherte RCD-Liste und Reihenbreite überstehen das Laden; Unsinn wird verworfen', () => {
    const [a, b] = cleanBoards({ boards: [{ id: 'a', name: 'A', circuits: [], rcds: ['FI 1', ' ', 5, 'FI 1'], rowTe: 18 }, { id: 'b', name: 'B', circuits: [], rowTe: 13 }] }).boards;
    expect(a.rcds).toEqual(['FI 1']);
    expect(a.rowTe).toBe(18);
    expect(b.rowTe).toBeUndefined();
  });
});
