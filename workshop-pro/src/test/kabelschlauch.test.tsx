import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { CABLE_TYPES, diaFromGirth, FLEX_TAPES, TUBES, tubesFor, tubesForRange } from '../print/cableTube';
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
  it('Kabelliste: Bereiche plausibel; Vorschlag deckt den ganzen Bereich', () => {
    for (const t of CABLE_TYPES) for (const x of t.sizes) { expect(x.lo).toBeGreaterThan(0); expect(x.hi).toBeGreaterThanOrEqual(x.lo); expect(x.src).toBeTruthy(); }
    expect(tubesForRange(8.2, 9).map((t) => t.code)).toEqual(['HSe-241', 'HSe-251']);
    expect(tubesForRange(11, 12).map((t) => t.code)).toEqual(['HSe-251']);
    expect(tubesForRange(14.5, 14.5)).toEqual([]);
    expect(tubesForRange(5, 6)).toEqual(['HSe-231'].map((c) => TUBES.find((t) => t.code === c)));
    for (const f of FLEX_TAPES) expect(BUILTIN_CONSUMABLES.find((c) => c.code === f.code)?.widthMm).toBe(f.mm);
  });
  it('Seite: Kabel wählen → Vorschlag Schlauch mit Kassette → Text; Start über die Übersicht', () => {
    const s = render(<MemoryRouter initialEntries={['/drucken']}><PrintPage /></MemoryRouter>);
    expect(s.container.querySelector('[data-tube-start]')!.getAttribute('href')).toContain('kabel=1');
    cleanup();
    const v = render(<MemoryRouter initialEntries={['/drucken?kabel=1']}><PrintPage /></MemoryRouter>), c = v.container;
    expect(c.querySelector('[data-cable-how]')).toBeNull();
    fireEvent.click(c.querySelector('[data-cable-type="nym"]')!);
    fireEvent.click(c.querySelector('[data-cable-size="3×1,5"]')!);
    expect(c.querySelector('[data-cable-dia]')!.textContent).toContain('8,2–9 mm');
    expect(c.querySelector('[data-cable-dia]')!.textContent).toContain('Richtwert');
    expect(c.querySelector('[data-tube-sketch]')).toBeTruthy();
    expect(c.querySelector('[data-cable-advice]')!.textContent).toContain('HSe-241');
    expect([...c.querySelectorAll('[data-tube]')].map((b) => b.getAttribute('data-tube'))).toEqual(['HSe-241', 'HSe-251']);
    // zweite Zeile ist mit der Kabelart vorbelegt; Beispiel bis zur Eingabe
    expect((v.getByLabelText('Zweite Zeile') as HTMLInputElement).value).toBe('NYM-J 3×1,5');
    expect(c.querySelector('[data-print-example]')).toBeTruthy();
    fireEvent.change(v.getByLabelText('Bezeichnung'), { target: { value: 'W7 Herd' } });
    expect(c.querySelector('[data-print-example]')).toBeNull();
    expect(c.querySelector('.label-stage')!.textContent).toContain('W7 Herd');
    expect(c.querySelector('.label-stage')!.textContent).toContain('NYM-J 3×1,5');
    expect(c.querySelector('[data-cable-need]')!.textContent).toContain('HSe-241');
    // Band als Fahne: flexible Kassette als Vorschlag
    fireEvent.click(c.querySelector('[data-cable-how-band]')!);
    expect(c.querySelector('[data-cable-advice]')!.textContent).toContain('TZe-FX231');
    fireEvent.click(c.querySelector('[data-band="18"]')!);
    expect(c.querySelector('[data-cable-need]')!.textContent).toContain('TZe-FX241');
    // zu dickes Kabel: kein Schlauch, Band wird genommen
    fireEvent.click(c.querySelector('[data-cable-size="5×10"]')!);
    expect(c.querySelector('[data-tube-none]')!.textContent).toContain('zu klein');
    expect((c.querySelector('[data-cable-how-tube]') as HTMLButtonElement).disabled).toBe(true);
    expect(c.querySelector('[data-cable-advice]')!.textContent).toContain('TZe-FX');
  });
  it('Anderes Kabel: selbst messen (Durchmesser oder Umfang); gemessen geht vor dem Richtwert', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?kabel=1']}><PrintPage /></MemoryRouter>), c = v.container;
    fireEvent.click(c.querySelector('[data-cable-type="mess"]')!);
    fireEvent.change(v.getByLabelText('Außendurchmesser in mm'), { target: { value: '2' } });
    expect([...c.querySelectorAll('[data-tube]')].map((b) => b.getAttribute('data-tube'))).toEqual(['HSe-211']);
    expect(c.querySelector('[data-tube-oneline]')).toBeTruthy();
    fireEvent.change(v.getByLabelText('Außendurchmesser in mm'), { target: { value: '1' } });
    expect(c.querySelector('[data-tube-none]')!.textContent).toContain('zu groß');
    fireEvent.click(c.querySelector('[data-tube-by="umfang"]')!);
    fireEvent.change(v.getByLabelText('Umfang in mm'), { target: { value: '28,3' } });
    expect(c.querySelector('[data-tube-dia]')!.textContent).toContain('Ø 9 mm');
    // NYM 5×2,5 (Richtwert 11–12 → nur 23,6 mm); gemessen 10 mm → auch 17,7 mm passt
    fireEvent.click(c.querySelector('[data-cable-type="nym"]')!); fireEvent.click(c.querySelector('[data-cable-size="5×2,5"]')!);
    expect([...c.querySelectorAll('[data-tube]')].map((b) => b.getAttribute('data-tube'))).toEqual(['HSe-251']);
    fireEvent.click(c.querySelector('[data-tube-by="dia"]')!);
    fireEvent.change(v.getByLabelText('Außendurchmesser in mm'), { target: { value: '10' } });
    expect([...c.querySelectorAll('[data-tube]')].map((b) => b.getAttribute('data-tube'))).toEqual(['HSe-241', 'HSe-251']);
  });
});
