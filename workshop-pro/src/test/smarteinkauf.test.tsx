import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AUSBAU_CALCS } from '../calc/technik';
import { TROCKENBAU_CALCS } from '../calc/trades/bau';
import ShoppingPage from '../modules/ShoppingPage';
import { TECH_SETS } from '../modules/TechnikPage';
import { BAU_TABS } from '../modules/TradePage';
import { putOnShoppingList, shoppingStore, smartStore } from '../store/shopping';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); smartStore.set((s) => ({ ...s, extras: [], checked: [], prices: {}, useStock: true, reorder: true })); });
const item = (name: string, qty: number, unit = 'Stück') => ({ key: name, group: 'Befestigung', name, qty, unit, detail: '' });

describe('Smarter Einkauf (Oberfläche)', () => {
  it('führt Listen zusammen, nimmt Schnelleingaben, rechnet mit gemerkten Preisen und schließt ab', () => {
    putOnShoppingList('Wand 1', 'Trockenbau', [item('Schnellbauschrauben 3,5 × 25 mm', 242), item('Gipskartonplatte 12,5 mm', 6, 'Platten')]);
    putOnShoppingList('Decke 1', 'Trockenbau', [item('Schnellbauschrauben 3.5 x 25 mm', 300)]);
    const { container, getByLabelText, getByRole } = render(<MemoryRouter><ShoppingPage /></MemoryRouter>);
    fireEvent.click(getByRole('tab', { name: 'Alles zusammen' }));
    expect(container.querySelectorAll('[data-row]')).toHaveLength(2);
    expect(container.textContent).toContain('1 doppelte Positionen zusammengeführt');
    expect(container.textContent).toContain('zusammengeführt aus');
    expect(container.textContent).toContain('542');
    fireEvent.change(getByLabelText('Position hinzufügen'), { target: { value: '2 Rollen Malerkrepp' } });
    fireEvent.click(getByRole('button', { name: 'Dazu' }));
    expect(container.querySelectorAll('[data-row]')).toHaveLength(3);
    expect([...container.querySelectorAll('[data-dept]')].map((d) => d.getAttribute('data-dept'))).toEqual(['Platten & Holz', 'Schrauben, Dübel & Beschläge', 'Farbe, Putz & Spachtel']);
    fireEvent.change(getByLabelText('Preis Malerkrepp'), { target: { value: '3,5' } });
    fireEvent.blur(getByLabelText('Preis Malerkrepp'));
    expect(Object.values(smartStore.get().prices)).toEqual([3.5]);
    expect(container.textContent).toContain('7,00 €');
    for (const cb of container.querySelectorAll<HTMLInputElement>('[data-row] input[type="checkbox"]')) fireEvent.click(cb);
    expect(container.textContent).toContain('Alles im Wagen');
    expect(getByLabelText('Malerkrepp im Markt suchen').getAttribute('href')).toContain('site%3Aobi.de');
  });
});

describe('Überschneidungen zusammengeführt', () => {
  it('erweitertes Vorhaben ersetzt seine frühere Liste, statt doppelt zu zählen', () => {
    putOnShoppingList('Trockenbau: Wand 1', 'Trockenbau', [item('Gipsplatte', 9)]);
    putOnShoppingList('Trockenbau: Wand 1, Decke 1', 'Trockenbau', [item('Gipsplatte', 27)]);
    expect(shoppingStore.get().map((l) => l.title)).toEqual(['Trockenbau: Wand 1, Decke 1']);
    putOnShoppingList('Trockenbau: Wand 10', 'Trockenbau', [item('Gipsplatte', 4)]);
    expect(shoppingStore.get()).toHaveLength(2);
  });

  it('Ausbau-Rechner stehen nur noch unter Bau & Ausbau, Trockenbau-Schnellrechner nur noch im Trockenbau-Modul', () => {
    const tech = Object.values(TECH_SETS).flat().map((c) => c.id), bau = BAU_TABS.flatMap((t) => t.calcs).map((c) => c.id);
    for (const c of AUSBAU_CALCS) { expect(tech, c.id).not.toContain(c.id); expect(bau, c.id).toContain(c.id); }
    for (const c of TROCKENBAU_CALCS) expect(bau, c.id).not.toContain(c.id);
    expect(BAU_TABS.some((t) => t.id === 'trockenbau')).toBe(false);
    expect(new Set(bau).size).toBe(bau.length);
  });
});
