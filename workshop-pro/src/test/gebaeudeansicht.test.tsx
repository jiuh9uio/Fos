// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import RoomsPage from '../modules/RoomsPage';
import { DEFAULT_FLOORS, floorStore, roomsViewStore } from '../store/floors';
import { addRoom, addRoomTask, roomStore, updateRoom } from '../store/rooms';
import { addAsset, addLog, assetStore, setAssetRoom } from '../store/assets';
import { setFloorRooms, sketchStore } from '../store/sketches';
import { rectRoom } from '../calc/sketch';

function Where() { const l = useLocation(); return <p data-where>{l.pathname}{l.search}</p>; }
const app = () => render(<MemoryRouter initialEntries={['/raeume']}><Routes><Route path="/raeume" element={<><RoomsPage /><Where /></>} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
afterEach(() => { cleanup(); roomStore.set([]); floorStore.set(DEFAULT_FLOORS.map((f) => ({ ...f }))); sketchStore.set({}); assetStore.set({ sites: [], assets: [], counters: {} }); roomsViewStore.set({ view: 'gebaeude', floorId: '' }); localStorage.clear(); });

describe('Gebäudeansicht', () => {
  it('Geschosse übereinander (oben = oberstes), mit Kennzahlen aus Räumen und Inventar', () => {
    const z = addRoom('Zimmer 101', '1. OG'), h = addRoom('Heizraum', 'Keller', 'Technik / Lager');
    addRoomTask(z.id, 'Lampe defekt', 'dringend');
    const a = addAsset('anlage', 'Heizkessel'); setAssetRoom(a.id, h.id);
    addLog(a.id, { date: '2026-12-01', type: 'stoerung', text: 'Brenner startet nicht', cost: 0, open: true } as never);
    const v = app();
    const rows = [...v.container.querySelectorAll('[data-building-floor]')];
    expect(rows.map((r) => r.querySelector('strong')!.textContent)).toEqual(['4. OG', '3. OG', '2. OG', '1. OG', 'Erdgeschoss', 'Keller']);
    const og1 = v.container.querySelector('[data-building-floor="et-1"]')!, kg = v.container.querySelector('[data-building-floor="et-kg"]')!;
    expect(og1.textContent).toContain('1 Raum'); expect(og1.textContent).toContain('1 Aufgabe'); expect(og1.className).toContain('schlecht');
    expect(kg.textContent).toContain('1 Störung');
    expect(v.container.querySelector('[data-building-floor="et-4"]')!.className).toContain('leer');
  });
  it('Geschoss wählen zeigt Grundriss; Raum im Grundriss öffnet die Raumakte; nicht gezeichnete Räume als Karten', () => {
    const z = addRoom('Zimmer 101', '1. OG'); addRoom('Zimmer 102', '1. OG'); updateRoom(z.id, { status: 'mangel' });
    setFloorRooms('et-1', [{ id: 's1', name: 'Zi 101', roomId: z.id, pts: rectRoom(0, 0, 4000, 3000), height: 2500 }, { id: 's2', name: 'Flur', pts: rectRoom(4000, 0, 1500, 3000), height: 2500 }]);
    const v = app();
    fireEvent.click(v.container.querySelector('[data-building-floor="et-1"]')!);
    const map = v.container.querySelector('[data-floor-map="et-1"]')!;
    const r = map.querySelector(`[data-map-room="${z.id}"]`)!;
    expect(r.getAttribute('class')).toContain('schlecht');
    expect(r.textContent).toContain('Zimmer 101'); expect(r.textContent).toContain('12 m²');
    expect(map.querySelector('[data-map-room=""]')!.getAttribute('class')).toContain('frei');
    expect(v.container.querySelector('[data-floor-panel] [data-room-tile="Zimmer 102"]')).not.toBeNull();
    expect(v.container.querySelector('[data-floor-panel] [data-room-tile="Zimmer 101"]')).toBeNull();
    fireEvent.click(r);
    expect(v.container.querySelector('[data-where]')!.textContent).toBe(`/raeume?id=${z.id}`);
  });
  it('Umschalten auf Karten und Liste (mit Suche); Wahl bleibt gemerkt', () => {
    addRoom('Zimmer 101', '1. OG'); addRoom('Heizraum', 'Keller');
    const v = app();
    fireEvent.click(v.container.querySelector('[data-rooms-view="karten"]')!);
    expect(v.container.querySelector('[data-building]')).toBeNull();
    expect(v.container.querySelectorAll('[data-room-tile]').length).toBe(2);
    fireEvent.click(v.container.querySelector('[data-rooms-view="liste"]')!);
    fireEvent.change(v.getByLabelText('Raum suchen'), { target: { value: 'heiz' } });
    expect([...v.container.querySelectorAll('[data-room-table] tbody tr')].map((t) => t.querySelector('td')!.textContent)).toEqual(['Heizraum']);
    expect(JSON.parse(localStorage.getItem('wp.roomsView')!).view).toBe('liste');
  });
});
