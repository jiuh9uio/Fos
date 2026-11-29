import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { GuidedSurvey } from '../modules/GuidedSurvey';
import { applyMeasurement, resetLaser } from '../ui/laser';

afterEach(() => { cleanup(); resetLaser(); localStorage.clear(); });

describe('Raum genau vermessen – Schritt für Schritt', () => {
  it('Viereck: fragt A→B … D→A, Diagonale, Kontrolle (überspringbar), Höhe; Ergebnis übernehmen', () => {
    const done = vi.fn();
    const { container, getByRole } = render(<GuidedSurvey onDone={done} onCancel={() => {}} />);
    fireEvent.click(container.querySelector('[data-shape="rechteck"]')!);
    const label = () => container.querySelector('.gs-label')!.textContent;
    const type = (v: string) => { const inp = container.querySelector('.gs-ask input') as HTMLInputElement; fireEvent.change(inp, { target: { value: v } }); fireEvent.click(getByRole('button', { name: /Nächstes Maß|Fertig|Überspringen/ })); };
    expect(label()).toBe('Wand von A nach B');
    expect(container.querySelector('.gs-on')).toBeTruthy(); // Strecke leuchtet in der Skizze
    type('4000'); expect(label()).toBe('Wand von B nach C');
    type('3000'); type('4000'); type('3000');
    expect(label()).toBe('Schräg durch den Raum: von A nach C');
    type('5000');
    expect(label()).toBe('Kontrolle: von B nach D');
    fireEvent.click(getByRole('button', { name: 'Überspringen' }));
    expect(label()).toBe('Raumhöhe');
    type('2600');
    expect(container.querySelector('[data-guided-survey="ergebnis"]')!.textContent).toContain('12 m²');
    fireEvent.click(container.querySelector('[data-survey-done]')!);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0].height).toBe(2600);
    expect(done.mock.calls[0][0].survey.walls).toEqual([4000, 3000, 4000, 3000]);
  });
  it('mit Laser: jede Messung springt von selbst zum nächsten Maß', async () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<GuidedSurvey onDone={() => {}} onCancel={() => {}} />);
      fireEvent.click(container.querySelector('[data-shape="rechteck"]')!);
      const inp = container.querySelector('.gs-ask input') as HTMLInputElement;
      act(() => { inp.focus(); applyMeasurement(4123); });
      act(() => { vi.advanceTimersByTime(500); });
      expect(container.querySelector('.gs-label')!.textContent).toBe('Wand von B nach C');
    } finally { vi.useRealTimers(); }
  });
  it('Maße passen nicht: Hinweis und jedes Maß einzeln änderbar', () => {
    const { container, getByRole } = render(<GuidedSurvey onDone={() => {}} onCancel={() => {}} />);
    fireEvent.click(container.querySelector('[data-shape="rechteck"]')!);
    const type = (v: string) => { const inp = container.querySelector('.gs-ask input') as HTMLInputElement; fireEvent.change(inp, { target: { value: v } }); fireEvent.click(getByRole('button', { name: /Nächstes Maß|Fertig|Überspringen/ })); };
    for (const v of ['4000', '3000', '4000', '3000', '9000', '', '2500']) type(v);
    expect(container.textContent).toContain('Die Maße passen nicht zusammen');
    expect(container.querySelectorAll('[data-guided-survey="ergebnis"] li').length).toBe(7);
  });
});
