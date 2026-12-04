import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { addFloor, roomsViewStore, DEFAULT_FLOORS, floorStore, groupByFloor, moveFloor, removeFloor, renameFloor } from '../store/floors';
import { addRoom, roomStore } from '../store/rooms';
import RoomsPage from '../modules/RoomsPage';

afterEach(() => { cleanup(); localStorage.clear(); floorStore.set(DEFAULT_FLOORS.map((f) => ({ ...f }))); roomStore.set([]); roomsViewStore.set({ view: 'gebaeude', floorId: '' }); });

describe('Etagen', () => {
  it('Vorschlag: Keller bis 4. OG mit Nutzung', () => {
    expect(floorStore.get().map((f) => f.name)).toEqual(['Keller', 'Erdgeschoss', '1. OG', '2. OG', '3. OG', '4. OG']);
    expect(floorStore.get()[1].use).toContain('Restaurant');
  });
  it('Räume nach Etage gruppiert, Haus-Reihenfolge, Unbekanntes am Ende', () => {
    addRoom('Zimmer 102', '1. OG'); addRoom('Zimmer 101', '1. OG'); addRoom('Foyer', 'Erdgeschoss'); addRoom('Garten', 'Außen');
    const g = groupByFloor(roomStore.get(), floorStore.get()).filter((x) => x.rooms.length);
    expect(g.map((x) => [x.area, x.rooms.map((r) => r.name)])).toEqual([['Erdgeschoss', ['Foyer']], ['1. OG', ['Zimmer 101', 'Zimmer 102']], ['Außen', ['Garten']]]);
  });
  it('Umbenennen nimmt die Räume mit; Löschen nur ohne Räume; Verschieben', () => {
    addRoom('Wohnung links', '3. OG');
    const og3 = floorStore.get().find((f) => f.name === '3. OG')!;
    expect(renameFloor(og3.id, '3. OG – Mieter')).toBe(true);
    expect(roomStore.get()[0].area).toBe('3. OG – Mieter');
    expect(removeFloor(og3.id)).toBe(false);
    const dg = addFloor('Dachgeschoss');
    expect(() => addFloor('dachgeschoss')).toThrow();
    moveFloor(dg.id, -1);
    expect(floorStore.get().map((f) => f.name).slice(-2)).toEqual(['Dachgeschoss', '4. OG']);
    expect(removeFloor(dg.id)).toBe(true);
  });
  it('Raumseite zeigt Etagen mit Nutzung und Link zum Grundriss', () => {
    addRoom('Zimmer 201', '2. OG');
    const { container } = render(<MemoryRouter><RoomsPage /></MemoryRouter>);
    act(() => { (container.querySelector('[data-rooms-view="karten"]') as HTMLButtonElement).click(); }); // Kartenansicht (Standard ist die Gebäudeansicht)
    const og2 = container.querySelector('[data-floor="2. OG"]')!;
    expect(og2.textContent).toContain('Zimmer 201');
    expect(og2.textContent).toContain('Hotelzimmer');
    expect(og2.querySelector('a[href*="/grundriss?etage="]')).toBeTruthy();
    expect(container.querySelector('[data-floor="Keller"]')!.textContent).toContain('Noch keine Räume');
    act(() => {});
  });
});
