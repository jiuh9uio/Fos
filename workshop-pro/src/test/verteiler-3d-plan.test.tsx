// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { boardLayout } from '../calc/boardLayout';
import type { Board, DbCircuit } from '../calc/distribution';
import { ElektroBoard } from '../modules/ElektroBoard';
import { EMPTY_PLAN, distributionStore } from '../store/distribution';
import { boardFaces } from '../ui/Board3D';

let n = 0;
const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, built: true, ...x });
const mk = (): Board => ({ id: 'b', name: 'HV', plan: { ...EMPTY_PLAN }, rcds: ['FI 1'], rowTe: 12, extras: ['haupt', 'spd'], circuits: [C({ name: 'Küche', rcd: 'FI 1' }), C({ name: 'Herd', kind: '3', rcd: 'FI 1' }), C({ name: 'Heizung', rcbo: true })] });
beforeEach(() => { localStorage.clear(); n = 0; });
afterEach(cleanup);
const show = () => render(<MemoryRouter><ElektroBoard /></MemoryRouter>).container;

describe('Verteiler: allpoliger Stromlaufplan und 3D-Ansicht', () => {
  it('Stromlaufplan zeichnet jeden Stromkreis mit allen Klemmen, den RCD vierpolig und Hauptschalter/SPD', () => {
    distributionStore.set({ boards: [mk()] });
    const c = show();
    const plan = c.querySelector('[data-wiring]')!;
    expect(plan.querySelectorAll('[data-wr-branch]')).toHaveLength(3);
    expect(plan.querySelectorAll('[data-wr-rcd]')).toHaveLength(1);
    expect(plan.querySelector('[data-wr-main]')).toBeTruthy();
    expect(plan.querySelector('[data-wr-spd]')).toBeTruthy();
    // Herd: L1 L2 L3 N PE = fünf Klemmen; Küche: L N PE = drei
    const terms = [...plan.querySelectorAll('[data-wr-branch]')].map((b) => b.querySelectorAll('.wr-term').length).sort();
    expect(terms).toEqual([3, 3, 5]);
    expect(c.querySelector('[data-board-pane="5"]')!.textContent).toMatch(/nicht normgeprüft/);
    expect(c.querySelector('[data-board-pane="5"]')!.textContent).toMatch(/Sache der Elektrofachkraft/);
  });

  it('3D: jedes Gerät steht als Körper im Kasten; Abdeckung lässt sich abnehmen', () => {
    const lay = boardLayout(mk());
    const withCover = boardFaces(lay, undefined, -0.45, 0.2, true), without = boardFaces(lay, undefined, -0.45, 0.2, false);
    expect(new Set(without.faces.filter((f) => f.key.startsWith('b:')).map((f) => f.key.split(':').slice(0, -1).join(':'))).size).toBe(lay.devices.length);
    expect(withCover.faces.some((f) => f.key.startsWith('cov'))).toBe(true);
    expect(without.faces.some((f) => f.key.startsWith('cov'))).toBe(false);
    expect(without.labels.map((l) => l.text)).toEqual(expect.arrayContaining(['F1', 'FI 1', 'Haupt', 'SPD']));
    // Gehäuse mit mehr Reihen als nötig wird höher gezeichnet
    expect(boardFaces(lay, lay.rows + 2, 0, 0, false).rows).toBe(lay.rows + 2);
    // von vorn sieht man keine Seitenflächen, schräg schon
    expect(boardFaces(lay, undefined, 0, 0, false).faces.every((f) => f.key.endsWith(':v'))).toBe(true);
    expect(without.faces.some((f) => f.key.endsWith(':o'))).toBe(true);
  });

  it('3D-Karte steht beim Bestücken und reagiert auf die Ansichtsknöpfe', () => {
    distributionStore.set({ boards: [mk()] });
    const c = show();
    const box = c.querySelector('[data-board-pane="2"] [data-board3d]')!;
    expect(box).toBeTruthy();
    fireEvent.click(box.querySelector('[data-view3d="vorn"]')!);
    expect([box.getAttribute('data-yaw'), box.getAttribute('data-pitch')]).toEqual(['0.00', '0.00']);
    const before = box.querySelectorAll('polygon').length;
    fireEvent.click(box.querySelector('[data-board3d-cover]')!);
    expect(box.querySelectorAll('polygon').length).toBeLessThan(before);
  });
});
