import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DrillingPage from '../modules/DrillingPage';
import { coreDrill, suggestGear, targetFor } from '../calc/gearAdvisor';
import { rpmFromVc } from '../calc/drilling';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Gang-Berater (Rechnung)', () => {
  it('Soll-Drehzahl kommt aus vc-Richtwert und Durchmesser (Stahl, Ø 8: vc 20–30)', () => {
    const t = targetFor('bohren', 'stahl', 8)!;
    expect(t.rpmMin).toBeCloseTo(rpmFromVc(20, 8), 6);
    expect(t.rpmMax).toBeCloseTo(rpmFromVc(30, 8), 6);
    expect(t.rpmMin).toBeLessThan(t.rpmMid);
    expect(t.rpmMid).toBeLessThan(t.rpmMax);
  });
  it('größer = langsamer; Edelstahl langsamer als Stahl; Gewinde langsamer als Bohren', () => {
    expect(targetFor('bohren', 'stahl', 16)!.rpmMid).toBeLessThan(targetFor('bohren', 'stahl', 8)!.rpmMid);
    expect(targetFor('bohren', 'edelstahl', 8)!.rpmMid).toBeLessThan(targetFor('bohren', 'stahl', 8)!.rpmMid);
    expect(targetFor('gewinde', 'stahl', 8)!.rpmMid).toBeLessThan(targetFor('bohren', 'stahl', 8)!.rpmMid);
  });
  it('Gang: niedrigster Gang, der die Mitte erreicht; ohne Angaben kein erfundener Gang', () => {
    const t = targetFor('bohren', 'stahl', 8)!; // Mitte ≈ 1000 1/min
    expect(suggestGear([null, null, null, null], t).kind).toBe('keine-angaben');
    expect(suggestGear([400, 900, 1500, 2100], t)).toMatchObject({ gear: 3, gearMax: 1500 });
    expect(suggestGear([1500, 400, 2100, 900], t)).toMatchObject({ gear: 1, gearMax: 1500 }); // Reihenfolge der Eingabe egal
  });
  it('zu langsame Maschine und zu schneller kleinster Gang werden gemeldet', () => {
    const t = targetFor('bohren', 'stahl', 4)!;
    expect(suggestGear([300, 500], t).tooSlow).toBe(true);
    const g = targetFor('gewinde', 'stahl', 8)!; // wenige hundert 1/min
    expect(suggestGear([2000, 3000], g).tooFast).toBe(true);
  });
  it('Kernloch: Tabellenwert, sonst d − P', () => {
    expect(coreDrill(8, 1.25, 6.8)).toBe(6.8);
    expect(coreDrill(8, 1.25)).toBe(6.8);
  });
});

describe('Gang-Berater (Seite)', () => {
  const open = () => render(<MemoryRouter><DrillingPage /></MemoryRouter>);
  it('ohne eingetragene Gänge: Soll-Drehzahl und freundlicher Hinweis, kein erfundener Gang', () => {
    const v = open();
    expect(v.container.querySelector('[data-gear-none]')).toBeTruthy();
    expect(v.container.querySelector('[data-gear-advice]')!.textContent).toContain('Soll-Drehzahl');
    expect(v.container.querySelector('[data-gear-advice]')!.textContent).not.toMatch(/Vorschlag\s*Gang \d/);
  });
  it('Gänge eintragen → Gang wird vorgeschlagen und bleibt gespeichert', () => {
    const v = open();
    for (const [i, n] of [[1, 400], [2, 900], [3, 1500], [4, 2100]] as const) fireEvent.change(v.getByLabelText(`Gang ${i}`), { target: { value: String(n) } });
    expect(v.container.querySelector('[data-gear-advice]')!.textContent).toContain('Gang 3');
    cleanup();
    const w = open();
    expect((w.getByLabelText('Gang 3') as HTMLInputElement).value).toMatch(/1\.?500/);
  });
  it('Gewinde: Kernloch und Gewinde je mit Drehzahl, Warnung zum Abreißen', () => {
    const v = open();
    fireEvent.click(v.container.querySelector('[data-gear-job="gewinde"]')!);
    expect(v.container.querySelectorAll('[data-gear-advice]')).toHaveLength(2);
    expect(v.container.textContent).toContain('Kernloch bohren: Ø 6,8 mm');
    expect(v.container.textContent).toContain('Gewinde M8 schneiden');
    expect(v.container.textContent).toContain('reißen leicht ab');
  });
});
