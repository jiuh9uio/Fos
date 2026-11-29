import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Plan3D, planShape } from '../ui/Plan3D';
import SketchPage from '../modules/SketchPage';
import { sketchStore } from '../store/sketches';

afterEach(() => { cleanup(); localStorage.clear(); sketchStore.set({}); });
const rect = (x: number, y: number, w: number, d: number) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + d }, { x, y: y + d }];

describe('Grundriss in 3D', () => {
  it('Raum: Boden + vier Wände; hintere Wände in Raumhöhe, vordere niedrig; drehen geht', () => {
    const { container, getByRole } = render(<Plan3D rooms={[{ pts: rect(0, 0, 4000, 3000), height: 2500, name: 'Bad' }]} />);
    expect(container.querySelectorAll('.p3-floor').length).toBe(1);
    expect(container.querySelectorAll('.p3-wall').length).toBe(4);
    expect(container.querySelectorAll('.p3-wall.front').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.p3-wall:not(.front)').length).toBeGreaterThan(0);
    const before = container.querySelector('.p3-wall')!.getAttribute('points');
    fireEvent.click(getByRole('button', { name: 'Nach rechts drehen' }));
    expect(container.querySelector('.p3-wall')!.getAttribute('points')).not.toBe(before);
  });
  it('Bodenplaner-Grundriss mit Belagstücken', () => {
    const shape = planShape({ rooms: [{ id: 'r', name: 'R', x: 0, y: 0, w: 3000, h: 2000 }], cutouts: [] }, 2500)!;
    const { container } = render(<Plan3D shape={shape} pieces={[{ pts: rect(0, 0, 600, 600), fill: '#ddd' }, { pts: rect(600, 0, 600, 600), fill: '#ccc' }]} />);
    expect(container.querySelectorAll('.p3-piece').length).toBe(2);
    expect(container.querySelectorAll('.p3-wall').length).toBe(4);
  });
  it('Grundriss-Zeichner: Knopf 3D zeigt die Etage als Modell', () => {
    sketchStore.set({ 'et-1': { rooms: [{ id: 'a', name: 'Zimmer 101', pts: rect(0, 0, 4000, 3500), height: 2500 }, { id: 'b', name: 'Bad 101', pts: rect(4000, 0, 2000, 2000), height: 2400 }] } });
    const { container } = render(<MemoryRouter initialEntries={['/grundriss?etage=et-1']}><SketchPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-view3d]')!);
    expect(container.querySelector('[data-plan3d]')!.textContent).toContain('Zimmer 101');
    expect(container.querySelectorAll('[data-plan3d] .p3-floor').length).toBe(2);
  });
});
