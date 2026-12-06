import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FloorPlanner } from '../modules/FloorPlanner';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('Grundriss-Planer: Schritte und Muster-Vergleich', () => {
  it('zeigt immer genau einen Schritt und wechselt mit „Weiter“', () => {
    const { container } = render(<MemoryRouter><FloorPlanner /></MemoryRouter>);
    const pane = (n: number) => container.querySelector(`[data-floor-pane="${n}"]`)!;
    expect(pane(1).className).toBe('area-on');
    expect(pane(2).className).toBe('area-off');
    fireEvent.click(pane(1).querySelector('[data-floor-next]')!);
    expect(pane(1).className).toBe('area-off');
    expect(pane(2).className).toBe('area-on');
    fireEvent.click(container.querySelector('[data-floor-step="3"]')!);
    expect(pane(3).className).toBe('area-on');
  });

  it('Muster-Vergleich: Antippen übernimmt Muster und Stückzahl', () => {
    const { container } = render(<MemoryRouter><FloorPlanner /></MemoryRouter>);
    expect(container.querySelector('[data-pattern-compare]')).toBeNull(); // erst in Schritt 2 gerechnet
    fireEvent.click(container.querySelector('[data-floor-step="2"]')!);
    const tiles = [...container.querySelectorAll('[data-compare]')];
    expect(tiles.length).toBe(6); // Fliesen: drei Verbände, je gerade und diagonal
    const pick = container.querySelector('[data-compare="englisch-diagonal"]')!;
    const want = pick.querySelector('[data-compare-need]')!.textContent;
    fireEvent.click(pick);
    expect(container.querySelector('[data-floor-pane="2"] [data-need]')!.textContent).toBe(want);
    expect(container.querySelector('.cmp-tile.on')!.getAttribute('data-compare')).toBe('englisch-diagonal');
    expect(container.querySelectorAll('.cmp-tile .badge.good').length).toBeGreaterThan(0);
  });

  it('Schritt 1 ist aufgeräumt: Lage eingeklappt, Plan-Foto als Angebot', () => {
    const { container } = render(<MemoryRouter><FloorPlanner /></MemoryRouter>);
    const pane = container.querySelector('[data-floor-pane="1"]')!;
    const pos = [...pane.querySelectorAll('.field-label')].find((l) => l.textContent === 'Position X')!;
    expect(pos.closest('details')!.hasAttribute('open')).toBe(false);
    expect(pane.querySelector('[data-plan-photo-guide]')!.textContent).toContain('Foto vom Plan hinterlegen');
    expect(pane.querySelector('[data-plan-photo]')).toBeNull();
  });
});
