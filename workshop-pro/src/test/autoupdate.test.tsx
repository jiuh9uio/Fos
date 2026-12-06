import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { updateSettings } from '../store/settings';

afterEach(() => { cleanup(); localStorage.clear(); vi.resetModules(); vi.useRealTimers(); delete (window as unknown as { workshopDesktop?: unknown }).workshopDesktop; });

async function mount(result: { status: string; version?: string; message?: string }) {
  const checkUpdate = vi.fn().mockResolvedValue(result), applyUpdate = vi.fn().mockResolvedValue(true);
  (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { checkUpdate, applyUpdate, updateInfo: vi.fn().mockResolvedValue(null), resetUpdate: vi.fn() };
  updateSettings({ autoUpdate: true, updateUrl: 'https://example.org/app/' });
  const mod = await import('../ui/DesktopUpdate');
  mod.UPDATE_FLAGS.online = true;
  const view = render(<MemoryRouter><mod.UpdateBanner /></MemoryRouter>);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  return { checkUpdate, applyUpdate, view, mod };
}

describe('Automatisches Update (Oberfläche)', () => {
  it('neue Version direkt nach dem Start: wird ohne Nachfrage verwendet', async () => {
    const { checkUpdate, applyUpdate, mod } = await mount({ status: 'bereit', version: '9.9.9' });
    expect(checkUpdate).toHaveBeenCalledWith('https://example.org/app/', '');
    expect(applyUpdate).toHaveBeenCalledTimes(1);
    expect(mod.readUpdateStatus()).toMatchObject({ status: 'bereit', version: '9.9.9' });
  });

  it('Fehler (z. B. privates Repository): deutlicher Hinweis mit „Einrichten“ statt stillem Scheitern', async () => {
    const { applyUpdate, view, mod } = await mount({ status: 'fehler', message: 'Auf GitHub nicht gefunden' });
    expect(applyUpdate).not.toHaveBeenCalled();
    expect(view.container.textContent).toContain('Automatisches Update konnte nicht prüfen: Auf GitHub nicht gefunden');
    expect(view.getByRole('link', { name: 'Einrichten' }).getAttribute('href')).toBe('/einstellungen?zeige=update');
    expect(mod.readUpdateStatus()?.status).toBe('fehler');
  });

  it('aktuell: kein Hinweis; abgeschaltet: keine Prüfung', async () => {
    const a = await mount({ status: 'aktuell', version: '0.41.0' });
    expect(a.view.container.textContent).toBe('');
    cleanup(); vi.resetModules();
    const checkUpdate = vi.fn();
    (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { checkUpdate };
    updateSettings({ autoUpdate: false });
    const mod = await import('../ui/DesktopUpdate');
    render(<MemoryRouter><mod.UpdateBanner /></MemoryRouter>);
    expect(checkUpdate).not.toHaveBeenCalled();
  });
});
