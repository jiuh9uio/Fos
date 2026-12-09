import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { diaFromGirth, TUBES, tubesFor } from '../print/cableTube';
import { BUILTIN_CONSUMABLES } from '../print/consumables';
import { PT_TAPES } from '../print/ptouch';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('Kabel beschriften – Schrumpfschlauch', () => {
  it('Schlauchliste deckt sich mit Druckerbändern und Materialliste', () => {
    for (const t of TUBES) {
      expect(PT_TAPES.find((x) => x.kind === 'hse' && x.mm === t.mm)?.example).toBe(t.code);
      expect(BUILTIN_CONSUMABLES.find((c) => c.code === t.code)?.widthMm).toBe(t.mm);
      expect(t.min).toBeLessThan(t.max);
    }
  });
  it('passender Schlauch nach Durchmesser; Überlappung liefert zwei; außerhalb keinen', () => {
    expect(tubesFor(2).map((t) => t.code)).toEqual(['HSe-211']);
    expect(tubesFor(3).map((t) => t.code)).toEqual(['HSe-211', 'HSe-221']);
    expect(tubesFor(9).map((t) => t.code)).toEqual(['HSe-241', 'HSe-251']);
    expect(tubesFor(14.3).map((t) => t.code)).toEqual(['HSe-251']);
    expect(tubesFor(1.5)).toEqual([]); expect(tubesFor(15)).toEqual([]); expect(tubesFor(0)).toEqual([]); expect(tubesFor(NaN)).toEqual([]);
    expect(diaFromGirth(28.3)).toBe(9); expect(diaFromGirth(0)).toBe(0);
  });
  it('Seite: Maß eintragen → Schlauch → Text → Vorschau; Start über die Übersicht', () => {
    const s = render(<MemoryRouter initialEntries={['/drucken']}><PrintPage /></MemoryRouter>);
    expect(s.container.querySelector('[data-tube-start]')!.getAttribute('href')).toContain('kabel=1');
    cleanup();
    const v = render(<MemoryRouter initialEntries={['/drucken?kabel=1']}><PrintPage /></MemoryRouter>), c = v.container;
    expect(c.querySelector('[data-tube-wait]')).toBeTruthy();
    expect(c.querySelector('[data-tube-sketch]')).toBeTruthy();
    fireEvent.change(v.getByLabelText('Außendurchmesser in mm'), { target: { value: '9' } });
    expect([...c.querySelectorAll('[data-tube]')].map((b) => b.getAttribute('data-tube'))).toEqual(['HSe-241', 'HSe-251']);
    expect(c.querySelector('[data-tube-two]')).toBeTruthy();
    expect(c.querySelector('[data-print-example]')).toBeTruthy();
    fireEvent.change(v.getByLabelText('Bezeichnung'), { target: { value: 'W7 Herd' } });
    expect(c.querySelector('[data-print-example]')).toBeNull();
    expect(c.querySelector('.label-stage')!.textContent).toContain('W7 Herd');
    expect(c.querySelector('[data-tube-sketch]')!.textContent).toContain('17,7 mm');
    // dünnes Kabel: eine Zeile; zu dünn: Hinweis statt Schlauch
    fireEvent.change(v.getByLabelText('Außendurchmesser in mm'), { target: { value: '2' } });
    expect(c.querySelector('[data-tube-oneline]')).toBeTruthy();
    fireEvent.change(v.getByLabelText('Außendurchmesser in mm'), { target: { value: '1' } });
    expect(c.querySelector('[data-tube-none]')!.textContent).toContain('zu groß');
    // Umfang statt Durchmesser
    fireEvent.click(c.querySelector('[data-tube-by="umfang"]')!);
    fireEvent.change(v.getByLabelText('Umfang in mm'), { target: { value: '28,3' } });
    expect(c.querySelector('[data-tube-dia]')!.textContent).toContain('Ø 9 mm');
  });
});
