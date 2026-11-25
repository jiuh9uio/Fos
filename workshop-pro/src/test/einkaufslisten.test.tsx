import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ShoppingPage from '../modules/ShoppingPage';
import ProjectsPage from '../modules/ProjectsPage';
import { createProject, projectStore } from '../store/projects';
import { settingsStore } from '../store/settings';
import { addListItem, createShopList, putOnShoppingList, setListItemQty, shoppingStore } from '../store/shopping';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); projectStore.set([]); settingsStore.set((s) => ({ ...s, activeProjectId: null })); });

describe('Einkaufslisten: frei und je Projekt', () => {
  it('freie Liste: gleiche Artikel werden zusammengezählt, Menge 0 entfernt', () => {
    const l = createShopList('Einkauf vom 25.11. – OBI', { store: 'OBI' });
    addListItem(l.id, { name: 'Silikon Sanitär weiß', qty: 2, unit: 'Kartusche', group: 'Dämmung & Dichtung' });
    addListItem(l.id, { name: 'silikon sanitär weiß', qty: 1, unit: 'Kartusche' });
    let items = shoppingStore.get()[0].items;
    expect(items).toHaveLength(1);
    expect(items[0].qty).toBe(3);
    setListItemQty(l.id, items[0].key, 0);
    items = shoppingStore.get()[0].items;
    expect(items).toHaveLength(0);
    expect(shoppingStore.get()[0]).toMatchObject({ store: 'OBI', projectId: null, source: 'Eigene Liste' });
  });

  it('Listen aus den Rechnern landen beim aktiven Projekt', () => {
    const p = createProject('Zimmer 104');
    const l = putOnShoppingList('Wand 1', 'Trockenbau', [{ key: 'a', group: '', name: 'CW-Profil 50', qty: 4, unit: 'Stück', detail: '' }]);
    expect(l.projectId).toBe(p.id);
  });

  it('Oberfläche: Liste mit Markt anlegen, „sil“ eintippen, Vorschlag mit Ausführung übernehmen, abhaken', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/einkauf']}><ShoppingPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'OBI' }));
    fireEvent.click(container.querySelector('[data-new-list]')!);
    const list = shoppingStore.get()[0];
    expect(list.title).toMatch(/^Einkauf vom \d\d\.\d\d\. – OBI$/);
    fireEvent.change(getByLabelText('Artikel suchen'), { target: { value: 'sil' } });
    const first = container.querySelector('[data-hit]') as HTMLButtonElement;
    expect(first.textContent).toMatch(/Silikon/);
    fireEvent.click(first);
    const pick = container.querySelector('.sl-pick') as HTMLElement;
    const sizeBtn = within(pick).queryAllByRole('button').find((b) => b.getAttribute('aria-pressed') === 'false' && b.textContent !== 'egal');
    if (sizeBtn) fireEvent.click(sizeBtn);
    fireEvent.click(within(pick).getByRole('button', { name: /mehr/ }));
    fireEvent.click(within(pick).getByRole('button', { name: /Auf die Liste/ }));
    const it0 = shoppingStore.get()[0].items[0];
    expect(it0.name).toMatch(/^Silikon/);
    expect(it0.qty).toBe(2);
    expect(container.querySelector('[data-dept="Dämmung & Dichtung"]')).not.toBeNull();
    fireEvent.click(getByLabelText(`${it0.name} im Wagen`));
    expect(shoppingStore.get()[0].checked).toContain(it0.key);
  });

  it('eingetippte Größe wird vorgewählt: „dübel 8“ → 8 mm', () => {
    createShopList('Baumarkt');
    const { container, getByLabelText } = render(<MemoryRouter initialEntries={[`/einkauf?liste=${shoppingStore.get()[0].id}`]}><ShoppingPage /></MemoryRouter>);
    fireEvent.change(getByLabelText('Artikel suchen'), { target: { value: 'dübel 8' } });
    fireEvent.click(container.querySelector('[data-hit]')!);
    const on = container.querySelector('.sl-pick [aria-pressed="true"]');
    expect(on?.textContent).toMatch(/(^|\D)8(\D|$)/);
  });

  it('Stöbern: Abteilung Elektro → Artikel antippen', () => {
    createShopList('Baumarkt');
    const { container, getByRole } = render(<MemoryRouter initialEntries={[`/einkauf?liste=${shoppingStore.get()[0].id}`]}><ShoppingPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Stöbern/ }));
    fireEvent.click(getByRole('button', { name: 'Elektro' }));
    const items = container.querySelectorAll('[data-item]');
    expect(items.length).toBeGreaterThan(20);
    fireEvent.click(items[0]);
    const after = shoppingStore.get()[0].items.length + (container.querySelector('.sl-pick') ? 1 : 0);
    expect(after).toBeGreaterThan(0);
  });

  it('im Projekt: „Neue Einkaufsliste“ legt eine Liste zum Projekt an und öffnet sie', () => {
    const p = createProject('Lobby streichen');
    function Where() { const l = useLocation(); return <span data-where>{l.pathname}{l.search}</span>; }
    const { container } = render(<MemoryRouter initialEntries={[`/projekte?id=${p.id}`]}><Routes><Route path="/projekte" element={<ProjectsPage />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-project-list]')!);
    const l = shoppingStore.get()[0];
    expect(l.projectId).toBe(p.id);
    expect(l.title).toMatch(/^Lobby streichen – Einkauf vom/);
    expect(container.querySelector('[data-where]')!.textContent).toBe(`/einkauf?liste=${l.id}`);
  });
});
