import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InspectionPage from '../modules/InspectionPage';
import { circuitVerdict, DEFAULT_LIMITS, guideSteps } from '../calc/inspection';
import { addInspection, inspectionStore, newCircuit } from '../store/inspections';

afterEach(() => { cleanup(); localStorage.clear(); inspectionStore.set([]); });
const type = (el: Element, v: string) => { fireEvent.change(el, { target: { value: v } }); fireEvent.blur(el); };

describe('Messprotokoll: geführte Prüfung', () => {
  it('Reihenfolge: erst spannungsfrei, dann unter Spannung; RCD-Schritt nur mit RCD', () => {
    const c = newCircuit('SK 1');
    const s = guideSteps(c, DEFAULT_LIMITS);
    expect(s.map((x) => x.key)).toEqual(['rpe', 'riso', 'spannung', 'zs', 'rcd', 'funktion']);
    expect(s.slice(0, 2).every((x) => !x.live) && s.slice(2).every((x) => x.live)).toBe(true);
    expect(guideSteps({ ...c, rcdRated: NaN }, DEFAULT_LIMITS).some((x) => x.key === 'rcd')).toBe(false);
    expect(guideSteps(c, DEFAULT_LIMITS, true).find((x) => x.key === 'rcd')!.rows.some((r) => r.key === 'ra')).toBe(true);
  });
  it('Gesamtergebnis: offen → i. O. erst mit allen Pflichtschritten, ein Ausreißer → n. i. O.', () => {
    const c = { ...newCircuit('SK 1'), rpe: 0.3, riso: 200, zs: 0.8 };
    expect(circuitVerdict(c, DEFAULT_LIMITS).verdict).toBe('offen');
    const full = { ...c, polarity: 'io' as const, rcdButton: 'io' as const, rcdTime: 25, rcdCurrent: 22, funktion: 'io' as const };
    expect(circuitVerdict(full, DEFAULT_LIMITS).verdict).toBe('io');
    const bad = circuitVerdict({ ...full, zs: 3 }, DEFAULT_LIMITS);
    expect(bad.verdict).toBe('nio');
    expect(bad.fail).toEqual(['Schleifenimpedanz']);
  });
  it('Oberfläche: „Messung starten“ führt durch Messung 1 von 6, Messwert landet im Protokoll, Vorschlag fürs Gesamturteil', () => {
    const p = addInspection('UV Test');
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={[`/elektro?reiter=pruefung&id=${p.id}`]}><InspectionPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-guided-start]')!);
    fireEvent.click(container.querySelector('[data-wizard-start]')!);
    expect(container.querySelector('[data-wizard-count]')!.textContent).toBe('Messung 1 von 6');
    expect(container.querySelector('[data-measure-art="rpe"]')).not.toBeNull();
    expect(container.textContent).toContain('Niederohm-Messgerät');
    const next = () => fireEvent.click(container.querySelector('[data-wizard-next]')!);
    next(); next();
    fireEvent.change(getByLabelText('Polarität / Drehfeld Stromkreis 1'), { target: { value: 'io' } });
    expect(inspectionStore.get()[0].circuits[0].polarity).toBe('io');
    next();
    expect(container.querySelector('[data-wizard-count]')!.textContent).toBe('Messung 4 von 6');
    type(getByLabelText('Schleifenimpedanz geführt Stromkreis 1'), '3');
    expect(inspectionStore.get()[0].circuits[0].zs).toBe(3);
    expect(container.querySelector('[data-check="zs"] [data-io]')!.getAttribute('data-io')).toBe('nio');
    next(); next();
    fireEvent.click(container.querySelector('[data-wizard-done]')!);
    expect(container.querySelector('[data-wizard="start"]')!.textContent).toMatch(/Messung fortsetzen/);
    fireEvent.click(getByRole('button', { name: /Vorschlag „mit Mängeln“ übernehmen/ }));
    expect(inspectionStore.get()[0].result).toBe('mit');
  });
});
