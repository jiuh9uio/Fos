import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from '../modules/DashboardPage';
import DevicesPage from '../modules/DevicesPage';
import InventoryPage from '../modules/InventoryPage';
import RoomsPage from '../modules/RoomsPage';
import { addAsset, addLog, assetStore, assetsInRoom, setAssetRoom } from '../store/assets';
import { createAssetForMachine, linkMachine, machineStore, machinesOfAsset, normalizeMachines, unlinkAsset } from '../store/machines';
import { addRoom, addRoomTask, removeRoom, roomStore } from '../store/rooms';

const saw = { id: 'ma1', type: 'tauch', name: 'Tauchsäge TS 55', cutHeight: 55, ripWidth: NaN, maxCutLength: 1400, crossWidth: NaN, maxPiece: NaN, note: 'mit Schiene' } as const;
const reset = () => { localStorage.clear(); machineStore.set([]); assetStore.set({ sites: [], assets: [], counters: {} }); roomStore.set([]); };
afterEach(() => { cleanup(); reset(); });

describe('Werkstatt-Maschine ↔ Inventar', () => {
  it('Verknüpfung bleibt gespeichert, alte Daten ohne Verknüpfung bleiben gültig', async () => {
    machineStore.set([{ ...saw }]);
    const a = addAsset('werkzeug', 'Tauchsäge');
    linkMachine('ma1', a.id);
    const saved = JSON.parse(localStorage.getItem('wp.machines')!);
    expect(saved[0].assetId).toBe(a.id);
    // Sanitize: Verknüpfung bleibt, alte Einträge ohne assetId und leere Verknüpfungen bleiben bedienbar
    const norm = normalizeMachines([...saved, { ...saw, id: 'alt' }, { ...saw, id: 'leer', assetId: '' }, { id: 'kaputt' }]);
    expect(norm.map((m) => m.id)).toEqual(['ma1', 'alt', 'leer']);
    expect(norm[0].assetId).toBe(a.id);
    expect('assetId' in norm[1]).toBe(false);
    expect('assetId' in norm[2]).toBe(false);
    // Neu laden aus localStorage
    vi.resetModules();
    const fresh = await import('../store/machines');
    expect(fresh.machineStore.get()[0].assetId).toBe(a.id);
    expect(machinesOfAsset(machineStore.get(), a.id)).toHaveLength(1);
    linkMachine('ma1', null);
    expect(machineStore.get()[0].assetId).toBeUndefined();
  });

  it('„Im Inventar anlegen“ legt ein Werkzeug „Maschine“ an und verknüpft es; Inventar zeigt die Maschine', () => {
    machineStore.set([{ ...saw }]);
    const { getByRole, unmount } = render(<MemoryRouter><DevicesPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Im Inventar anlegen/ }));
    const asset = assetStore.get().assets[0];
    expect(asset).toMatchObject({ kind: 'werkzeug', category: 'Maschine', name: 'Tauchsäge TS 55' });
    expect(machineStore.get()[0].assetId).toBe(asset.id);
    const link = getByRole('link', { name: /W-0001 · Tauchsäge TS 55/ });
    expect(link.getAttribute('href')).toBe(`/inventar?id=${asset.id}`);
    unmount();
    const inv = render(<MemoryRouter initialEntries={[`/inventar?id=${asset.id}`]}><InventoryPage /></MemoryRouter>);
    expect(inv.container.querySelector('[data-asset-machines]')!.textContent).toContain('Tauchsäge TS 55');
    // Löschen im Inventar löst nur die Verknüpfung
    unlinkAsset(asset.id);
    expect(machineStore.get()[0].assetId).toBeUndefined();
  });

  it('Auswahl verknüpft mit vorhandenem Inventareintrag', () => {
    machineStore.set([{ ...saw }]);
    const a = addAsset('werkzeug', 'Alte Säge');
    const { getByLabelText } = render(<MemoryRouter><DevicesPage /></MemoryRouter>);
    fireEvent.change(getByLabelText(/Inventareintrag für Tauchsäge/), { target: { value: a.id } });
    expect(machineStore.get()[0].assetId).toBe(a.id);
    expect(createAssetForMachine('gibtsnicht')).toBeNull();
  });
});

describe('Gerät ↔ Raum', () => {
  it('roomId wird gespeichert, beim Laden behalten und beim Löschen des Raums entfernt', async () => {
    const r = addRoom('Zimmer 101', '1. OG');
    const a = addAsset('anlage', 'Klimagerät');
    setAssetRoom(a.id, r.id);
    expect(assetsInRoom(assetStore.get().assets, r.id)).toHaveLength(1);
    const raw = JSON.parse(localStorage.getItem('wp.assets')!);
    raw.assets.push({ ...raw.assets[0], id: 'alt', roomId: undefined }, { ...raw.assets[0], id: 'leer', roomId: '' });
    localStorage.setItem('wp.assets', JSON.stringify(raw));
    vi.resetModules();
    const fresh = await import('../store/assets');
    const loaded = fresh.assetStore.get().assets;
    expect(loaded.find((x) => x.id === a.id)!.roomId).toBe(r.id);
    expect('roomId' in loaded.find((x) => x.id === 'alt')!).toBe(false);
    expect('roomId' in loaded.find((x) => x.id === 'leer')!).toBe(false);
    removeRoom(r.id);
    expect(assetStore.get().assets[0].roomId).toBeUndefined();
  });

  it('Raumauswahl im Inventar setzt die Zuordnung', () => {
    const r = addRoom('Zimmer 102');
    const a = addAsset('anlage', 'Minibar');
    const { getByLabelText } = render(<MemoryRouter initialEntries={[`/inventar?id=${a.id}`]}><InventoryPage /></MemoryRouter>);
    fireEvent.change(getByLabelText('Raum'), { target: { value: r.id } });
    expect(assetStore.get().assets[0].roomId).toBe(r.id);
  });

  it('Raumansicht zeigt Geräte und deren offene Störungen, Mängelliste kennzeichnet sie mit „Gerät:“', () => {
    const r = addRoom('Zimmer 103');
    addRoomTask(r.id, 'Silikonfuge erneuern');
    const a = addAsset('anlage', 'Klimagerät');
    setAssetRoom(a.id, r.id);
    addLog(a.id, { date: '2026-11-20', type: 'stoerung', text: 'tropft', measurements: '', cost: 0, by: '', open: true });
    const other = addAsset('werkzeug', 'Bohrhammer');
    addLog(other.id, { date: '2026-11-21', type: 'stoerung', text: 'Kohlen verschlissen', measurements: '', cost: 0, by: '', open: true });

    const detail = render(<MemoryRouter initialEntries={[`/raeume?id=${r.id}`]}><RoomsPage /></MemoryRouter>);
    const card = detail.container.querySelector('.room-assets')!;
    expect(card.textContent).toContain('Klimagerät');
    expect(card.textContent).toContain('Gerät: Klimagerät');
    expect(card.textContent).toContain('tropft');
    expect(card.querySelector(`a[href="/inventar?id=${a.id}"]`)).not.toBeNull();
    detail.unmount();

    const list = render(<MemoryRouter initialEntries={['/raeume?ansicht=maengel']}><RoomsPage /></MemoryRouter>);
    const m = list.container.querySelector('.maengel-card')!;
    expect(m.querySelector('h2, h3')?.textContent ?? m.textContent).toContain('Offene Mängel (2)');
    expect(within(m as HTMLElement).getByText(/Gerät: Klimagerät/)).toBeTruthy();
    expect(m.textContent).toContain('Silikonfuge erneuern');
    // Gerät ohne Raum: nur als Hinweis mit Link ins Inventar
    expect(m.querySelector('[data-no-room-issues]')!.textContent).toContain('Gerät: Bohrhammer');
  });
});

describe('Startseite', () => {
  it('eine Zeile für alle offenen Mängel mit Aufteilung Räume / Geräte', () => {
    const r = addRoom('Zimmer 104');
    addRoomTask(r.id, 'Lampe defekt');
    addRoomTask(r.id, 'Tür klemmt');
    const a = addAsset('anlage', 'Pumpe');
    addLog(a.id, { date: '2026-11-20', type: 'stoerung', text: 'laut', measurements: '', cost: 0, by: '', open: true });
    const { container } = render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    const rows = container.querySelectorAll('[data-dash-defects]');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('3 offene Mängel (2 in Räumen, 1 an Geräten)');
    expect(rows[0].querySelector('a')!.getAttribute('href')).toBe('/raeume?ansicht=maengel');
    expect(container.textContent).not.toContain('Mangel / Störung');
    expect(container.textContent).not.toContain('offene Mängel in Räumen');
  });
});
