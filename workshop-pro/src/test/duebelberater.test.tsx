import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { planFixings, objectFromPreset, planObject } from '../calc/fixingPlan';
import { WALLS } from '../data/fischerAnchors';
import { FIX_PRESETS as SHARED } from '../data/fixPresets';
import { ADVISOR_LIST_TITLE, AnchorAdvisor } from '../modules/AnchorAdvisor';
import { AnchorsTab } from '../modules/AnchorsTab';
import { FIX_PRESETS } from '../modules/FixingAdvisor';
import ShoppingPage from '../modules/ShoppingPage';
import { shoppingStore } from '../store/shopping';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); });

const total = (c: HTMLElement) => Number(c.querySelector('[data-fx-total]')!.textContent!.match(/\d+/)![0]);

describe('Dübel-Berater (Oberfläche)', () => {
  it('Wand wählen → Beispiel → Vorschläge mit Skizze → Einkleben → Datenblattwert prüfen', () => {
    const { container, getByRole, getByText, getByLabelText } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    expect(container.querySelectorAll('.pick')).toHaveLength(WALLS.length);
    fireEvent.click(getByRole('button', { name: 'Hohlstein / Lochziegel' }));
    fireEvent.click(getByRole('button', { name: 'Hängeschrank' }));
    expect(getByText('Dübelarten für deine Wand')).toBeTruthy();
    expect(container.querySelector('[data-product="duopower"]')).not.toBeNull();
    expect(container.querySelector('[data-product="sx-plus"]')).toBeNull();
    expect(container.querySelectorAll('.anchor-detail [data-mark]').length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector('[data-lever3d]')).not.toBeNull();
    expect(container.textContent).toContain('Oben zieht es aus der Wand');
    // Anzahl kommt aus den Maßen; mit weniger Dübeln steigt die Last je Punkt → Einkleben wird angeboten
    expect(container.textContent).toContain('Vorschlag aus den Maßen');
    fireEvent.click(getByRole('button', { name: 'Weniger Dübel' }));
    fireEvent.click(getByRole('button', { name: 'Weniger Dübel' }));
    expect(container.textContent).toContain('Eigene Wahl');
    fireEvent.click(container.querySelector('[data-product="fis-sieb"]')!);
    expect(getByText('So wird eingeklebt')).toBeTruthy();
    expect(container.querySelector('[data-box="moertel"]')).not.toBeNull();
    fireEvent.click(container.querySelector('[data-product="duopower"]')!);
    expect(getByText('Größe, Bohrer und Schraube')).toBeTruthy();
    fireEvent.click(getByRole('button', { name: '10 × 50' }));
    expect(container.textContent).toContain('Ø 10 mm');
    expect(container.textContent).toContain('mindestens 60 mm tief');
    const input = getByLabelText(/Empfohlene Last laut Datenblatt/) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '0,8' } });
    expect(container.textContent).toMatch(/Passt: Du nutzt \d+ % der empfohlenen Last/);
    fireEvent.change(input, { target: { value: '0,05' } });
    expect(container.textContent).toContain('Zu viel');
  }, 30_000);

  it('Ausladung ändern verändert den Zug; „Ganz vorn“ verdoppelt ihn', () => {
    const { container, getByRole } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Beton' }));
    fireEvent.click(getByRole('button', { name: 'Wandregal' }));
    const zug = () => container.querySelector('[data-lever3d]')!.textContent!.match(/Oben zieht es aus der Wand: ([\d,]+) kg/)![1];
    const before = zug();
    fireEvent.click(getByRole('button', { name: 'Ganz vorn' }));
    expect(parseFloat(zug().replace(',', '.'))).toBeCloseTo(2 * parseFloat(before.replace(',', '.')), 0);
    fireEvent.click(getByRole('button', { name: 'Hängt an der Decke' }));
    expect(container.querySelector('[data-lever3d]')).toBeNull();
    expect(container.textContent).toContain('Über Kopf');
  });

  it('Holz: Schraube direkt, kein Datenblatt-Schritt', () => {
    const { container, getByRole } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Holz' }));
    expect(container.querySelector('[data-product="holzschraube"]')).not.toBeNull();
    expect(container.textContent).not.toContain('Trägt der Dübel das?');
    expect(container.querySelector('[data-box="duebel"]')).toBeNull();
  });

  it('Dübelanzahl wird aus der Größe vorgeschlagen und lässt sich mit −/+ ändern', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Beton' }));
    fireEvent.click(container.querySelector('[data-fx="kanal"]')!);
    const kanal = FIX_PRESETS.find((p) => p.id === 'kanal')!;
    const expected = planFixings({ mount: kanal.mount, B: kanal.B, H: kanal.H, T: 0, weight: kanal.weight, wall: 'beton', front: false }).total;
    expect(total(container)).toBe(expected);
    expect(container.querySelectorAll('[data-dot]').length).toBe(expected);
    // schmaler → weniger Punkte
    fireEvent.change(getByLabelText('Breite'), { target: { value: '400' } });
    expect(total(container)).toBeLessThan(expected);
    const narrow = total(container);
    fireEvent.click(getByRole('button', { name: 'Mehr Dübel' }));
    expect(total(container)).toBe(narrow + 1);
    fireEvent.click(getByRole('button', { name: 'Vorschlag' }));
    expect(total(container)).toBe(narrow);
  });

  it('eine Bohrloch-/Schraubenrechnung mit wählbarer Schraubendicke; Produkt kommt auf den Einkaufszettel', () => {
    const { container, getByRole } = render(<MemoryRouter><AnchorsTab /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Beton' }));
    fireEvent.click(container.querySelector('[data-product="duopower"]')!);
    expect(container.textContent).not.toContain('Bohrloch und Schraubenlänge beim Kunststoffdübel'); // alte Doppelkarte ist weg
    expect(container.textContent).toContain('Größe, Bohrer und Schraube');
    // 8 × 40, Anbauteil 19 mm: Schraube 6 mm (vorausgewählt) → mindestens 65 mm; 5 mm gewählt → 64 mm
    expect(container.textContent).toContain('mindestens 65 mm');
    fireEvent.click(container.querySelector('[data-screw="5"]')!);
    expect(container.textContent).toContain('mindestens 64 mm');
    expect(container.textContent).toContain('Länge 70 mm');
    const n = total(container);
    fireEvent.click(container.querySelector('[data-shop="duopower"]')!);
    const l = shoppingStore.get().find((x) => x.title === ADVISOR_LIST_TITLE)!;
    expect(l).toBeTruthy();
    expect(l.items[0]).toMatchObject({ qty: n, unit: 'Stück' });
    expect(l.items[0].name).toMatch(/^fischer DuoPower 8 × 40 mm/);
    expect(l.items[1].name).toBe('Schraube Ø 5 × 70 mm');
    expect(container.querySelector('[data-shopped]')).not.toBeNull();
  });

  it('Nachschlagen nach Wandart nutzt dieselben Wandarten wie der Berater', () => {
    const { container } = render(<MemoryRouter><AnchorsTab /></MemoryRouter>);
    expect(container.textContent).not.toContain('Alle Dübelarten nach Untergrund');
    const ref = container.querySelector('details[data-anchor-ref]')!;
    expect(ref).not.toBeNull();
    expect([...ref.querySelectorAll('[data-ref-wall]')].map((r) => r.getAttribute('data-ref-wall'))).toEqual(WALLS.map((w) => w.id));
    expect(ref.querySelector('[data-ref-wall="lochstein"]')!.textContent).toContain('Injektionsmörtel');
  });
});

describe('gemeinsame Beispiele', () => {
  it('Dübel-Berater und Befestigungsberater nutzen dieselbe Liste', () => {
    expect(FIX_PRESETS).toBe(SHARED);
    const detailed = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    fireEvent.click(detailed.getByRole('button', { name: 'Beton' }));
    const a = [...detailed.container.querySelectorAll('[data-fx]')].map((b) => b.getAttribute('data-fx'));
    cleanup();
    const compact = render(<MemoryRouter initialEntries={['/einkauf']}><ShoppingPage /></MemoryRouter>);
    fireEvent.click(compact.container.querySelector('[data-fixing]')!);
    const b = [...compact.container.querySelectorAll('[data-fx]')].map((x) => x.getAttribute('data-fx'));
    expect(a).toEqual(b);
    expect(a).toEqual([...SHARED.map((p) => p.id), 'eigen']);
  });
  it('gleiche Eingaben → gleicher Plan in beiden Ansichten (eine Rechnung)', () => {
    const o = objectFromPreset(SHARED.find((p) => p.id === 'schrank')!);
    const r = planObject(o, 'beton');
    expect(r.estimate).not.toBeNull();
    expect(r.plan!.total).toBe(planFixings({ mount: 'ragt', B: o.B, H: o.H, T: o.T, weight: r.kg, wall: 'beton', front: false }).total);
    expect(planObject({ ...o, custom: 0 }, 'beton').planError).toMatch(/ganze Zahl/);
    expect(planObject({ ...o, thickness: 0 }, 'beton').error).toMatch(/Materialstärke/);
  });
});
