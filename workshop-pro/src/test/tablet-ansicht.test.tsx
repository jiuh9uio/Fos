import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TabletHome } from '../ui/TabletHome';
import { applyTouch, settingsStore, updateSettings } from '../store/settings';
import { addRoom, addRoomTask } from '../store/rooms';

const w = window as unknown as { workshopDesktop?: unknown };
beforeEach(() => { localStorage.clear(); updateSettings({ touch: false }); applyTouch(false); });
afterEach(() => { cleanup(); delete w.workshopDesktop; vi.restoreAllMocks(); });
const view = () => render(<MemoryRouter><TabletHome /></MemoryRouter>);

describe('Große Ansicht fürs Tablet', () => {
  it('aus: nur ein Einschalt-Knopf; einschalten setzt die Einstellung und das Attribut', () => {
    const v = view();
    expect(v.container.querySelector('[data-tablet-home]')).toBeNull();
    fireEvent.click(v.container.querySelector('[data-touch-on]')!);
    expect(settingsStore.get().touch).toBe(true);
    expect(document.documentElement.hasAttribute('data-touch')).toBe(true);
    expect(v.container.querySelector('[data-tablet-home]')).not.toBeNull();
    fireEvent.click(v.container.querySelector('[data-touch-off]')!);
    expect(document.documentElement.hasAttribute('data-touch')).toBe(false);
  });
  it('an: Kacheln mit Zählern; ohne Windows-Programm keine FRITZ!Box-Kachel', () => {
    const room = addRoom('Zimmer 1'); addRoomTask(room.id, 'Wasserhahn tropft', 'normal');
    updateSettings({ touch: true });
    const v = view();
    const tiles = [...v.container.querySelectorAll('[data-tile]')].map((t) => t.getAttribute('data-tile'));
    expect(tiles).toEqual(['rundgang', 'maengel', 'zaehler', 'scan', 'kuehl', 'drucken']);
    expect(v.container.querySelector('[data-tile="maengel"]')!.textContent).toContain('1 offen');
  });
  it('FRITZ!Box-Kachel fehlt, solange die Verbindung zur Box nicht eingerichtet ist', async () => {
    w.workshopDesktop = { net: { fritzAction: vi.fn(), fritzGet: async () => ({ value: { enabled: false, hasPassword: false } }) } };
    updateSettings({ touch: true });
    const v = view();
    await new Promise((r) => setTimeout(r, 30));
    expect(v.container.querySelector('[data-tile="fritz"]')).toBeNull();
  });
  it('FRITZ!Box neu starten: nur nach Rückfrage; Erfolg und Fehler werden ehrlich gezeigt', async () => {
    const fritzAction = vi.fn().mockResolvedValueOnce({ value: { ok: true } }).mockResolvedValueOnce({ error: 'Anmeldung an der FRITZ!Box fehlgeschlagen.' });
    w.workshopDesktop = { net: { fritzAction, fritzGet: async () => ({ value: { enabled: true, hasPassword: true } }) } };
    updateSettings({ touch: true });
    const v = view();
    await waitFor(() => expect(v.container.querySelector('[data-tile="fritz"]')).not.toBeNull());
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(v.container.querySelector('[data-tile="fritz"]')!);
    expect(confirm).toHaveBeenCalledTimes(1); expect(fritzAction).not.toHaveBeenCalled(); // abgebrochen → nichts gesendet
    confirm.mockReturnValue(true);
    fireEvent.click(v.container.querySelector('[data-tile="fritz"]')!);
    await waitFor(() => expect(v.container.querySelector('[data-tablet-msg]')!.textContent).toContain('Neustart ausgelöst'));
    expect(fritzAction).toHaveBeenCalledWith('reboot');
    fireEvent.click(v.container.querySelector('[data-tile="fritz"]')!);
    await waitFor(() => expect(v.container.querySelector('[data-tablet-msg]')!.textContent).toContain('fehlgeschlagen'));
  });
});
