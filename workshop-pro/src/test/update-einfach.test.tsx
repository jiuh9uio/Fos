import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const desk = (o: Record<string, unknown>) => { (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { updateInfo: vi.fn().mockResolvedValue({ shell: '0.290.0', version: '0.290.0', source: 'programm' }), applyUpdate: vi.fn(), resetUpdate: vi.fn(), ...o }; };
beforeEach(() => { localStorage.clear(); vi.resetModules(); });
afterEach(() => { cleanup(); delete (window as unknown as { workshopDesktop?: unknown }).workshopDesktop; });

describe('Ein Knopf „Nach Updates suchen“', () => {
  const mount = async (o: Record<string, unknown>) => { desk(o); const mod = await import('../ui/DesktopUpdate'); const v = render(<MemoryRouter><mod.UpdateCard /></MemoryRouter>); await act(async () => { await Promise.resolve(); }); return v; };
  it('Online-Update ist eingeschaltet, der Knopf steht ganz oben', async () => {
    const v = await mount({ checkUpdate: vi.fn() });
    expect((await import('../ui/DesktopUpdate')).UPDATE_FLAGS.online).toBe(true);
    expect(v.container.querySelector('[data-easy-update]')).toBeTruthy();
    expect(v.container.querySelector('[data-update-advanced]')!.hasAttribute('open')).toBe(false);
  });
  it('aktuell: sagt es in einfachen Worten', async () => {
    const v = await mount({ checkUpdate: vi.fn().mockResolvedValue({ status: 'aktuell', version: '0.290.0' }), shellUpdateCheck: vi.fn().mockResolvedValue({ supported: true, available: false, current: '0.290.0', latest: '0.290.0' }) });
    fireEvent.click(v.container.querySelector('[data-easy-update]')!);
    await waitFor(() => expect(v.container.textContent).toContain('Alles auf dem neuesten Stand (Version 0.290.0)'));
  });
  it('neue Version: Knopf zum Neuladen, vorher Sicherung; Programmdatei wird separat angeboten', async () => {
    const applyUpdate = vi.fn(), shellUpdateInstall = vi.fn().mockResolvedValue({ ok: true });
    const v = await mount({ applyUpdate, shellUpdateInstall, checkUpdate: vi.fn().mockResolvedValue({ status: 'bereit', version: '0.291.0' }), shellUpdateCheck: vi.fn().mockResolvedValue({ supported: true, available: true, current: '0.290.0', latest: '0.291.0' }) });
    fireEvent.click(v.container.querySelector('[data-easy-update]')!);
    await waitFor(() => expect(v.container.querySelector('[data-easy-apply]')).toBeTruthy());
    expect(v.container.querySelector('[data-easy-shell]')).toBeTruthy();
    fireEvent.click(v.container.querySelector('[data-easy-apply]')!);
    await waitFor(() => expect(applyUpdate).toHaveBeenCalledTimes(1));
    fireEvent.click(v.container.querySelector('[data-easy-shell]')!);
    await waitFor(() => expect(shellUpdateInstall).toHaveBeenCalledTimes(1));
  });
  it('noch nichts im Update-Ordner: freundlicher Hinweis statt Fehler', async () => {
    const v = await mount({ checkUpdate: vi.fn().mockResolvedValue({ status: 'fehler', message: 'Im Update-Repository liegt noch nichts – bitte später erneut versuchen.' }) });
    fireEvent.click(v.container.querySelector('[data-easy-update]')!);
    await waitFor(() => expect(v.container.textContent).toContain('kein Fehler'));
    expect(v.container.textContent).not.toContain('Das Suchen hat nicht geklappt');
  });
  it('echter Fehler: verständlicher Satz', async () => {
    const v = await mount({ checkUpdate: vi.fn().mockResolvedValue({ status: 'fehler', message: 'keine Verbindung' }) });
    fireEvent.click(v.container.querySelector('[data-easy-update]')!);
    await waitFor(() => expect(v.container.textContent).toContain('Das Suchen hat nicht geklappt: keine Verbindung'));
  });
});
