import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FISCHER } from '../data/fischerAnchors';
import { catalogFor } from '../modules/FixingAdvisor';
import ShoppingPage from '../modules/ShoppingPage';
import { createShopList, shoppingStore } from '../store/shopping';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); });

describe('Befestigung beraten im Einkaufszettel', () => {
  it('fischer-Empfehlungen finden ihren Artikel in der Datenbank', () => {
    const fischer = FISCHER.filter((p) => p.name.startsWith('fischer'));
    const found = fischer.filter((p) => catalogFor(p));
    expect(found.length / fischer.length).toBeGreaterThan(0.75);
    expect(catalogFor(FISCHER.find((p) => p.id === 'duopower')!)?.name).toBe('fischer DuoPower');
    expect(catalogFor(FISCHER.find((p) => p.id === 'duotec')!)?.name).toBe('fischer DuoTec');
  });

  it('Spiegel an Gipskarton → Empfehlung → Größe wählen → auf der Liste', () => {
    createShopList('Baumarkt');
    const { container } = render(<MemoryRouter initialEntries={[`/einkauf?liste=${shoppingStore.get()[0].id}`]}><ShoppingPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-fixing]')!);
    fireEvent.click(container.querySelector('[data-fx="spiegel"]')!);
    fireEvent.click(container.querySelector('[data-wall="gipskarton"]')!);
    const recs = [...container.querySelectorAll('[data-rec]')].map((r) => r.getAttribute('data-rec'));
    expect(recs).toContain('duopower');
    expect(recs).not.toContain('sx-plus'); // Spreizdübel nicht in Hohlraumwand
    fireEvent.click(within(container.querySelector('[data-rec="duopower"]') as HTMLElement).getByRole('button'));
    fireEvent.click(within(container.querySelector('.sl-pick') as HTMLElement).getByRole('button', { name: /Auf die Liste/ }));
    expect(shoppingStore.get()[0].items[0].name).toMatch(/^fischer DuoPower/);
    expect(container.querySelector('[data-dept="Schrauben, Dübel & Beschläge"]')).not.toBeNull();
  });

  it('Hängeschrank an Beton: Hebelwirkung wird berücksichtigt, Warnhinweise erscheinen bei Bedarf', () => {
    createShopList('Baumarkt');
    const { container } = render(<MemoryRouter initialEntries={[`/einkauf?liste=${shoppingStore.get()[0].id}`]}><ShoppingPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-fixing]')!);
    fireEvent.click(container.querySelector('[data-fx="schrank"]')!);
    fireEvent.click(container.querySelector('[data-wall="beton"]')!);
    expect(container.querySelectorAll('[data-rec]').length).toBeGreaterThan(0);
    expect(container.textContent).toMatch(/Last je Punkt etwa/);
  });
});
