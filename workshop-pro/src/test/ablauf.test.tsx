import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createGuidedProject, projectStore, useProjects } from '../store/projects';
import { addRoom, roomStore } from '../store/rooms';
import { sketchStore } from '../store/sketches';
import { putOnShoppingList, shoppingStore } from '../store/shopping';
import { stockStore } from '../store/stock';
import { ProjectDetail } from '../modules/ProjectDetail';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); roomStore.set([]); sketchStore.set({}); shoppingStore.set([]); stockStore.set({ articles: [], movements: [], counter: 0 }); });

describe('Ablauf im Projekt: vom Laser bis zu den Kosten', () => {
  it('zeigt die sechs Schritte mit Stand; Einkauf zieht das Lager ab, Kosten = Material + Arbeit', () => {
    const h = addRoom('Wohnung 4.1', '4. OG', 'Wohnung');
    sketchStore.set({ 'et-4': { rooms: [{ id: 's', name: 'Wohnung 4.1', roomId: h.id, pts: [{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 5000, y: 4000 }, { x: 0, y: 4000 }], height: 2600 }] } });
    const p = createGuidedProject('Wohnung 4.1: Boden', { kind: 'raum', works: ['boden'] }, { hotelRoomId: h.id, room: { plan: { rooms: [{ id: 'r', name: 'W', x: 0, y: 0, w: 5000, h: 4000 }], cutouts: [] }, height: 2600, openings: [] } });
    // Material aus dem Bodenrechner (Projekt ist aktiv) und etwas davon im Lager
    putOnShoppingList('Laminat 20 m²', 'Boden', [
      { key: 'a', name: 'Laminat', qty: 10, unit: 'Paket', group: 'Belag', detail: '', price: 30 },
      { key: 'b', name: 'Sockelleiste', qty: 8, unit: 'Stück', group: 'Leisten', detail: '', price: 5 },
    ]);
    stockStore.set({ articles: [{ id: 'x', number: '1', name: 'Sockelleiste', category: '', location: '', unit: 'Stück', qty: 8, minQty: 0, price: 5, supplier: '', notes: '' }], movements: [], counter: 1 });
    projectStore.set((all) => all.map((x) => (x.id === p.id ? { ...x, estHours: 6, hourRate: 50 } : x)));
    const { container, getByRole } = render(<MemoryRouter><ProjectDetail p={projectStore.get().find((x) => x.id === p.id)!} onBack={() => {}} /></MemoryRouter>);
    const state = (id: string) => container.querySelector(`[data-flow-step="${id}"]`)!.getAttribute('data-state');
    expect(['aufmass', 'raum', 'w-boden', 'zuschnitt', 'einkauf', 'kosten'].map(state)).toEqual(['fertig', 'fertig', 'fertig', 'fertig', 'fertig', 'fertig']);
    expect(container.querySelector('[data-flow-step="aufmass"]')!.textContent).toContain('20 m²');
    expect(container.querySelector('[data-flow-step="einkauf"]')!.textContent).toContain('2 Positionen, 1 aus dem Lager');
    // 10 Pakete × 30 € (Sockelleisten kommen aus dem Lager) + 6 h × 50 €
    expect(container.querySelector('[data-flow-step="kosten"]')!.textContent).toContain('600,00 €');
    fireEvent.click(container.querySelector('[data-flow-step="kosten"] button')!);
    expect(container.querySelector('.planned-cost')!.textContent).toContain('40,00');
    expect(getByRole('tab', { name: /Kosten/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('eigene Kostenpositionen (Entsorgung, Container) zählen in die Projektkosten und überstehen das Speichern', () => {
    const p = createGuidedProject('Bad', { kind: 'raum', works: ['boden'] });
    projectStore.set((all) => all.map((x) => (x.id === p.id ? { ...x, estHours: 2, hourRate: 50 } : x)));
    function Live() { const all = useProjects(); const cur = all.find((x) => x.id === p.id)!; return <ProjectDetail p={cur} onBack={() => {}} />; }
    const { container, getByRole } = render(<MemoryRouter><Live /></MemoryRouter>);
    fireEvent.click(getByRole('tab', { name: /Kosten/ }));
    fireEvent.click(container.querySelector('[data-extra-add]')!);
    const row = container.querySelector('[data-extra-cost]')!;
    fireEvent.change(row.querySelector('input[type="text"]')!, { target: { value: 'Container' } });
    const amount = row.querySelector('input[aria-label="Betrag"]') as HTMLInputElement;
    fireEvent.change(amount, { target: { value: '250' } });
    fireEvent.blur(amount);
    const saved = projectStore.get().find((x) => x.id === p.id)!.extraCosts!;
    expect(saved).toEqual([expect.objectContaining({ text: 'Container', amount: 250 })]);
    expect(container.querySelector('.planned-cost')!.textContent).toContain('350,00');
    expect(container.querySelector('.planned-cost')!.textContent).toContain('Sonstiges');
    fireEvent.click(container.querySelector('[data-extra-del]')!);
    expect(projectStore.get().find((x) => x.id === p.id)!.extraCosts).toEqual([]);
  });
});
