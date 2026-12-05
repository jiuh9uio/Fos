// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { buildImport, guessMapping } from '../calc/inventoryImport';
import { addAsset, assetStore } from '../store/assets';
import { DATA_AREAS } from '../store/dataAreas';
import { DataControl } from '../ui/DataControl';

vi.mock('../store/snapshots', () => ({ safeSnapshot: vi.fn(async () => true) }));
import { safeSnapshot } from '../store/snapshots';

beforeEach(() => { localStorage.clear(); assetStore.set({ sites: [], assets: [], counters: {} }); vi.mocked(safeSnapshot).mockClear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Daten aufräumen', () => {
  it('leert nur die gewählte Geräteart; Kennungen werden danach nicht neu vergeben', () => {
    addAsset('werkzeug', 'Säge'); addAsset('werkzeug', 'Fräse'); addAsset('messgeraet', 'Multimeter');
    const tools = DATA_AREAS.find((a) => a.id === 'werkzeug')!;
    expect(tools.count()).toBe(2);
    tools.clear();
    expect(assetStore.get().assets.map((a) => a.name)).toEqual(['Multimeter']);
    expect(addAsset('werkzeug', 'Hobel').code).toBe('W-0003');
  });
  it('Oberfläche: fragt nach, legt vorher einen Sicherungsstand an, löscht erst dann', async () => {
    addAsset('werkzeug', 'Säge');
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const v = render(<MemoryRouter><DataControl /></MemoryRouter>);
    const btn = v.container.querySelector('[data-area-clear="werkzeug"]') as HTMLButtonElement;
    expect((v.container.querySelector('[data-area-clear="messgeraet"]') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(btn);
    expect(assetStore.get().assets.length).toBe(1);
    expect(safeSnapshot).not.toHaveBeenCalled();
    ask.mockReturnValue(true);
    fireEvent.click(btn);
    await waitFor(() => expect(assetStore.get().assets.length).toBe(0));
    expect(safeSnapshot).toHaveBeenCalledTimes(1);
    expect(v.container.querySelector('[data-area-msg]')!.textContent).toContain('1 Eintrag');
  });
  it('ohne Sicherungsstand wird ein zweites Mal gefragt; Nein lässt alles stehen', async () => {
    addAsset('werkzeug', 'Säge');
    vi.mocked(safeSnapshot).mockResolvedValueOnce(false);
    const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(true).mockReturnValueOnce(false);
    const v = render(<MemoryRouter><DataControl /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-area-clear="werkzeug"]')!);
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
    expect(assetStore.get().assets.length).toBe(1);
  });
});

describe('Listen-Import: Spalte „Kategorie“', () => {
  const head = ['Bezeichnung', 'Hersteller', 'Seriennummer', 'Kategorie'];
  it('eine Kategorie des Programms wird übernommen; Unbekanntes bleibt Notiz', () => {
    const rows = [head, ['Muster Stichsäge X1', 'Muster', '1', 'elektrowerkzeug'], ['Muster Akku-Säge X2', 'Muster', '2', 'Maschine'], ['Muster Akku 18 V 4,0 Ah', 'Muster', '3', 'Akku'], ['Muster Ding', 'Muster', '4', 'Gartengerät']];
    const r = buildImport(rows, 0, guessMapping(head), [], 'werkzeug');
    expect(r.map((x) => x.extra.category)).toEqual(['Elektrowerkzeug', 'Maschine', 'Akku', 'Sonstiges']);
    expect(r[1].extra.power).toBe('akku');
    expect([r[2].extra.voltage, r[2].extra.capacityAh]).toEqual([18, 4]);
    expect(r[0].extra.notes).toBeUndefined();
    expect(r[3].extra.notes).toContain('Kategorie laut Liste: Gartengerät');
  });
  it('gilt auch für Messgeräte', () => {
    const r = buildImport([head, ['Muster Prüfer', 'Muster', '9', 'Multimeter']], 0, guessMapping(head), [], 'messgeraet');
    expect(r[0].extra.category).toBe('Multimeter');
  });
});
