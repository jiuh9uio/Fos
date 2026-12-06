// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Board, DbCircuit } from '../calc/distribution';
import { ElektroBoard } from '../modules/ElektroBoard';
import { EMPTY_PLAN, distributionStore } from '../store/distribution';

let n = 0;
const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, built: true, ...x });
const full: Board = { id: 'b', name: 'HV', plan: { ...EMPTY_PLAN }, rcds: ['FI 1'], rowTe: 12, circuits: [C({ name: 'Küche', rcd: 'FI 1' }), C({ name: 'Bad', rcd: 'FI 1' }), C({ name: 'Heizung', rcbo: true })] };
beforeEach(() => { localStorage.clear(); n = 0; });
afterEach(cleanup);
const show = () => render(<MemoryRouter><ElektroBoard /></MemoryRouter>).container;
const on = (c: HTMLElement) => c.querySelector('[data-board-steps] button.on')!.getAttribute('data-board-step');

describe('Verteiler planen in fünf Schritten', () => {
  it('bestückter Verteiler beginnt beim Bestücken; Weiter und die Leiste wechseln den Schritt', () => {
    distributionStore.set({ boards: [full] });
    const c = show();
    expect(c.querySelectorAll('[data-board-step]')).toHaveLength(5);
    expect(on(c)).toBe('2');
    expect(c.querySelector('[data-board-pane="2"]')!.className).toBe('area-on');
    expect(c.querySelector('[data-board-pane="3"]')!.className).toBe('area-off');
    fireEvent.click(c.querySelector('[data-board-next="2"]')!);
    expect(on(c)).toBe('3');
    expect(c.querySelector('[data-board-pane="3"] [data-board-table]')).toBeTruthy();
    fireEvent.click(c.querySelector('[data-board-step="5"]')!);
    expect(c.querySelector('[data-board-pane="5"]')!.className).toBe('area-on');
  });

  it('Unterlagen: Übersichtsplan zeigt jeden Stromkreis einmal, Streifen je Reihe in Millimetern', () => {
    distributionStore.set({ boards: [full] });
    const c = show();
    expect(c.querySelectorAll('[data-sl-branch]')).toHaveLength(3);
    expect([...c.querySelectorAll('[data-sl-group]')].map((g) => g.getAttribute('data-sl-group'))).toEqual(['direkt', 'FI 1']);
    const strips = [...c.querySelectorAll('[data-label-strip]')];
    expect(strips.length).toBeGreaterThanOrEqual(1);
    for (const s of strips) { expect(s.getAttribute('width')).toBe('210mm'); expect(s.getAttribute('height')).toBe('10mm'); } // 12 Plätze × 17,5 mm
    expect(c.querySelector('[data-strip-check]')!.getAttribute('width')).toBe('50mm');
    expect(c.querySelector('[data-board-pane="5"]')!.textContent).toMatch(/kein Stromlaufplan nach Norm/);
    // andere Platzbreite → anderer Streifen
    fireEvent.change(c.querySelector('[data-board-pane="5"] input[aria-label="Breite je Platz (1 TE)"], [data-board-pane="5"] .form-grid input')!, { target: { value: '18' } });
    expect(c.querySelector('[data-label-strip]')!.getAttribute('width')).toBe('216mm');
  });

  it('neuer, leerer Verteiler beginnt beim Bedarf', () => {
    distributionStore.set({ boards: [] });
    const c = show();
    fireEvent.click(c.querySelector('[data-add-board]')!);
    expect(on(c)).toBe('1');
  });
});
