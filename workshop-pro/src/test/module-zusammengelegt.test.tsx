// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import PlanPage from '../modules/PlanPage';
import { MODULES, TASKS } from '../modules/registry';
import { addAsset, addTask, assetStore, updateTask } from '../store/assets';
import { addArticle, stockStore } from '../store/stock';

beforeEach(() => { localStorage.clear(); assetStore.set((db) => ({ ...db, assets: [] })); stockStore.set(() => ({ articles: [], movements: [], counter: 0 })); });
afterEach(() => { cleanup(); window.location.hash = ''; });

describe('Module zusammengelegt (0.156)', () => {
  it('keine eigenen Menüpunkte mehr für Elektroprüfung, Normen und Lager; keine Ziele dorthin', () => {
    for (const p of ['/pruefung', '/normen', '/lager']) expect(MODULES.some((m) => m.path === p)).toBe(false);
    const ids = new Set(MODULES.map((m) => m.id));
    for (const t of TASKS) for (const g of t.goals) expect(ids.has(g.module)).toBe(true);
    expect(MODULES.find((m) => m.id === 'inventar')!.title).toBe('Werkstatt & Lager');
  });
  it('Normen: alte Adresse öffnet „Nachschlagen“ im Reiter Normen; Tabellen sind ein Reiter daneben', async () => {
    window.location.hash = '#/normen';
    const a = render(<App />);
    await waitFor(() => expect(window.location.hash).toBe('#/nachschlagen?reiter=normen'), { timeout: 5000 });
    await waitFor(() => expect(a.container.textContent).toContain('ISO 4762'), { timeout: 5000 });
    fireEvent.click(a.getByRole('tab', { name: 'Tabellen' }));
    expect(a.container.textContent).toContain('Sägeblatt-Zahnformen');
    fireEvent.click(a.getByRole('tab', { name: 'Eigene Werte' }));
    expect(a.container.textContent).toContain('Eigene Werte-Datenbank');
  });
  it('Lager: alter Link mit Artikel öffnet „Werkstatt & Lager“ im Reiter Material & Lager', async () => {
    const art = addArticle('Dübel 8 × 40');
    window.location.hash = `#/lager?artikel=${art.id}`;
    const a = render(<App />);
    await waitFor(() => expect(window.location.hash).toBe(`#/inventar?artikel=${art.id}&reiter=lager`), { timeout: 5000 });
    await waitFor(() => expect(a.container.textContent).toContain('Dübel 8 × 40'), { timeout: 5000 });
    expect(a.getByRole('tab', { name: /^Material & Lager/ }).getAttribute('aria-selected')).toBe('true');
  });
  it('Hausmeister-Plan zeigt fällige Wartungen der Geräte und führt zum Gerät', () => {
    const g = addAsset('anlage', 'Heizung Keller');
    addTask(g.id, 'Wartung Brenner', 365);
    const t = assetStore.get().assets[0].tasks[0];
    updateTask(g.id, t.id, { lastDone: '2020-01-01' });
    const v = render(<MemoryRouter initialEntries={['/plan?ansicht=heute']}><PlanPage /></MemoryRouter>);
    const box = v.container.querySelector('[data-plan-maintenance]')!;
    expect(box.textContent).toMatch(/Wartung Brenner.*Heizung Keller/);
    expect(box.textContent).toContain('überfällig');
    expect(box.querySelector('a')!.getAttribute('href')).toBe(`/inventar?id=${g.id}`);
  });
});
