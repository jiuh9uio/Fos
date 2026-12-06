// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { boardLayout } from '../calc/boardLayout';
import type { Board, DbCircuit } from '../calc/distribution';
import { ElektroBoard } from '../modules/ElektroBoard';
import { EMPTY_PLAN, distributionStore } from '../store/distribution';
import { boardFaces, WIRE_COL } from '../ui/Board3D';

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
    expect(boardFaces(lay, undefined, 0, 0, false).faces.filter((f) => !f.wire).every((f) => f.key.endsWith(':v'))).toBe(true);
    expect(without.faces.some((f) => f.key.endsWith(':o'))).toBe(true);
  });

  it('3D: Leitungen je Pol, nur bei abgenommener Abdeckung und abschaltbar', () => {
    const lay = boardLayout(mk());
    const open = boardFaces(lay, undefined, -0.45, 0.2, false);
    const poles = lay.devices.reduce((n, d) => n + (d.kind === 'ls' ? d.phases.length : d.kind === 'rcd' ? 4 : 0), 0);
    expect(poles).toBeGreaterThan(0);
    // dazu drei Adern der Einspeisung in den Hauptschalter
    expect(open.wires).toBe(poles + 3);
    expect(open.faces.filter((f) => f.wire).length).toBe(poles + 3);
    expect(open.faces.filter((f) => f.key.startsWith('ws:')).length).toBe(3);
    // Abgang trägt die Farbe seines Außenleiters, der RCD bekommt auch den blauen Neutralleiter
    expect(open.faces.some((f) => f.wire && f.key.startsWith('wf:') && f.fill === WIRE_COL.N)).toBe(true);
    expect(open.faces.filter((f) => f.wire && f.key.startsWith('wo:')).every((f) => [WIRE_COL.L1, WIRE_COL.L2, WIRE_COL.L3].includes(f.fill as never))).toBe(true);
    expect(boardFaces(lay, undefined, -0.45, 0.2, false, false).wires).toBe(0);
    expect(boardFaces(lay, undefined, -0.45, 0.2, true).wires).toBe(0);
    // Klemmleisten für N und PE und die Phasenschienen sind da
    expect(open.labels.map((l) => l.text)).toEqual(expect.arrayContaining(['PE (Schutzleiter)', 'N (Neutralleiter)', '30 mA', 'T']));
    expect(open.faces.filter((f) => f.key.startsWith('bus')).length).toBeGreaterThan(0);
  });

  it('3D-Karte: Leitungen erscheinen erst ohne Abdeckung und lassen sich ausblenden', () => {
    distributionStore.set({ boards: [mk()] });
    const box = show().querySelector('[data-board-pane="2"] [data-board3d]')!;
    const wires = box.querySelector('[data-board3d-wires]') as HTMLInputElement;
    expect(wires.disabled).toBe(true);
    expect(box.querySelectorAll('[data-wire]').length).toBe(0);
    fireEvent.click(box.querySelector('[data-board3d-cover]')!);
    expect(wires.disabled).toBe(false);
    expect(box.querySelectorAll('[data-wire]').length).toBeGreaterThan(0);
    fireEvent.click(wires);
    expect(box.querySelectorAll('[data-wire]').length).toBe(0);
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
