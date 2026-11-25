import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { estimateWeight, planFixings, densityOf } from '../calc/fixingPlan';
import ShoppingPage from '../modules/ShoppingPage';
import { shoppingStore } from '../store/shopping';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); });

describe('Gewicht aus den Maßen', () => {
  it('Spiegel 80 × 60 cm, 5 mm Glas ≈ 6 kg', () => {
    const r = estimateWeight({ kind: 'spiegel', B: 800, H: 600, T: 0, material: 'glas', thickness: 5, shelves: 0, content: 0, doors: false });
    expect(r.total).toBeCloseTo(0.8 * 0.6 * 0.005 * 2500, 5);
  });
  it('Hängeschrank: Korpus aus Bauteilen plus Inhalt', () => {
    const base = { kind: 'korpus' as const, B: 800, H: 600, T: 350, material: 'span' as const, thickness: 16, shelves: 1, content: 0, doors: false };
    const a = estimateWeight(base), b = estimateWeight({ ...base, content: 20 }), c = estimateWeight({ ...base, doors: true });
    expect(a.total).toBeGreaterThan(8); expect(a.total).toBeLessThan(20);
    expect(b.total - a.total).toBeCloseTo(20, 6);
    expect(c.total - a.total).toBeCloseTo(0.8 * 0.6 * 0.016 * densityOf('span'), 6);
  });
});

describe('Dübel-Vorschlag mit Hebel', () => {
  it('breite Leiste bekommt Punkte höchstens 60 cm auseinander', () => {
    const p = planFixings({ mount: 'flach', B: 2000, H: 40, T: 0, weight: 1, wall: 'beton', front: false });
    expect(p.spacing).toBeLessThanOrEqual(600);
    expect(p.xs[0]).toBeGreaterThan(0); expect(p.xs[p.xs.length - 1]).toBeLessThan(2000);
  });
  it('mehr Ausladung → mehr Zug → mehr Dübel', () => {
    const flat = planFixings({ mount: 'ragt', B: 800, H: 200, T: 100, weight: 40, wall: 'gipskarton', front: false });
    const deep = planFixings({ mount: 'ragt', B: 800, H: 200, T: 400, weight: 40, wall: 'gipskarton', front: false });
    expect(deep.advice.leverFactor).toBeGreaterThan(flat.advice.leverFactor);
    expect(deep.total).toBeGreaterThanOrEqual(flat.total);
    expect(deep.advice.leverFactor).toBeCloseTo(200 / 150, 6);
  });
  it('höherer Schrank verteilt den Hebel → kleiner Zug je Punkt', () => {
    const low = planFixings({ mount: 'ragt', B: 600, H: 300, T: 350, weight: 30, wall: 'beton', front: false, top: 2 });
    const high = planFixings({ mount: 'ragt', B: 600, H: 900, T: 350, weight: 30, wall: 'beton', front: false, top: 2 });
    expect(high.advice.tension).toBeLessThan(low.advice.tension);
    expect(high.arm).toBe(850);
  });
  it('Vorschlag erhöht die Anzahl, bis die Klasse der Wand erreicht ist', () => {
    const p = planFixings({ mount: 'ragt', B: 1200, H: 400, T: 300, weight: 40, wall: 'gipskarton', front: false });
    expect(p.reachedTarget).toBe(true);
    expect(p.advice.perPoint).toBeLessThanOrEqual(100);
    expect(p.bottom).toBe(p.top);
  });
  it('eigene Anzahl wird übernommen; ungültige abgelehnt', () => {
    expect(planFixings({ mount: 'flach', B: 800, H: 600, T: 0, weight: 10, wall: 'beton', front: false, top: 4 }).total).toBe(4);
    expect(() => planFixings({ mount: 'flach', B: 800, H: 600, T: 0, weight: 10, wall: 'beton', front: false, top: 0 })).toThrow();
    expect(() => planFixings({ mount: 'ragt', B: 800, H: 600, T: 0, weight: 10, wall: 'beton', front: false })).toThrow(/absteht/);
  });
});

describe('Berater-Fenster mit Maßen', () => {
  it('Hängeschrank: Gewicht geschätzt, Dübelanzahl, Skizze mit Hebel, Zug sichtbar', () => {
    const { container, getByLabelText, getByRole } = render(<MemoryRouter initialEntries={['/einkauf']}><ShoppingPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-fixing]')!);
    fireEvent.click(container.querySelector('[data-fx="schrank"]')!);
    expect(container.querySelector('[data-fx-weight]')?.textContent).toMatch(/Geschätzt \d/);
    fireEvent.click(container.querySelector('[data-wall="gipskarton"]')!);
    const total = () => Number(container.querySelector('[data-fx-total]')!.textContent!.match(/\d+/)![0]);
    expect(total()).toBeGreaterThanOrEqual(4);
    expect(container.querySelector('[data-fx-side]')).not.toBeNull();
    expect(container.querySelector('[data-fx-pull]')).not.toBeNull();
    expect(container.querySelectorAll('[data-dot]').length).toBe(total());
    const before = total();
    fireEvent.click(getByRole('button', { name: 'Mehr Dübel' }));
    expect(total()).toBeGreaterThan(before);
    expect(container.textContent).toMatch(/Eigene Wahl/);
    // Gewicht direkt eingeben
    fireEvent.click(container.querySelector('[data-direct]')!);
    expect(getByLabelText('Gewicht')).toBeTruthy();
  });
});
