import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

afterEach(() => { cleanup(); localStorage.clear(); vi.resetModules(); delete (window as unknown as { workshopDesktop?: unknown }).workshopDesktop; });
const desk = (x: Record<string, unknown>) => { (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { checkUpdate: vi.fn().mockResolvedValue({ status: 'aktuell' }), applyUpdate: vi.fn(), updateInfo: vi.fn().mockResolvedValue(null), resetUpdate: vi.fn(), ...x }; };

describe('Update-Paket (Oberfläche)', () => {
  it('Einstellungen: Paket öffnen, Zusammenfassung, einspielen, neu laden', async () => {
    const applyUpdate = vi.fn();
    const updatePackageInstall = vi.fn().mockResolvedValue({ status: 'bereit', version: '0.118.0' });
    desk({ applyUpdate, updatePackageOpen: vi.fn().mockResolvedValue({ version: '0.118.0', current: '0.117.0', newer: true, files: 165, size: 2_100_000, name: 'FacilityOS-Update-0.118.0.fosupdate', shellNeu: true }), updatePackageInstall });
    const { PackagePanel } = await import('../ui/DesktopUpdate');
    const v = render(<PackagePanel />);
    fireEvent.click(v.container.querySelector('[data-open-package]')!);
    await waitFor(() => expect(v.container.querySelector('[data-package-info]')).toBeTruthy());
    expect(v.container.textContent).toContain('Version 0.118.0, 165 Dateien, 2,1 MB');
    expect(v.container.textContent).toContain('neue Programmdatei (.exe)');
    fireEvent.click(v.container.querySelector('[data-install-package]')!);
    await waitFor(() => expect(v.container.textContent).toContain('Version 0.118.0 ist eingespielt'));
    fireEvent.click(v.getByText('Jetzt neu laden'));
    expect(applyUpdate).toHaveBeenCalledTimes(1);
  });
  it('älteres Paket: kein Einspielen-Knopf; Fehler werden angezeigt', async () => {
    desk({ updatePackageOpen: vi.fn().mockResolvedValueOnce({ version: '0.100.0', current: '0.117.0', newer: false, files: 3, size: 100, name: 'alt.fosupdate' }).mockResolvedValueOnce({ error: 'Das ist keine gültige FacilityOS-Update-Datei (Kennung fehlt).' }), updatePackageInstall: vi.fn() });
    const { PackagePanel } = await import('../ui/DesktopUpdate');
    const v = render(<PackagePanel />);
    fireEvent.click(v.container.querySelector('[data-open-package]')!);
    await waitFor(() => expect(v.container.textContent).toContain('nicht neuer'));
    expect(v.container.querySelector('[data-install-package]')).toBeNull();
    fireEvent.click(v.container.querySelector('[data-open-package]')!);
    await waitFor(() => expect(v.container.textContent).toContain('Kennung fehlt'));
  });
  it('beim Start gefundenes Paket wird angeboten und auf Knopfdruck eingespielt', async () => {
    const applyUpdate = vi.fn();
    desk({ applyUpdate, updatePackageFind: vi.fn().mockResolvedValue({ version: '0.118.0', current: '0.117.0', newer: true, name: 'FacilityOS-Update-0.118.0.fosupdate', where: 'Downloads' }), updatePackageInstall: vi.fn().mockResolvedValue({ status: 'bereit', version: '0.118.0' }) });
    const { UpdateBanner } = await import('../ui/DesktopUpdate');
    const v = render(<MemoryRouter><UpdateBanner /></MemoryRouter>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(v.container.querySelector('[data-package-banner]')!.textContent).toContain('Version 0.118.0 gefunden (Downloads');
    fireEvent.click(v.getByText('Jetzt einspielen'));
    await waitFor(() => expect(applyUpdate).toHaveBeenCalledTimes(1));
  });
  it('Schalter online=false (nur Pakete): keine Online-Prüfung, keine Exe-Aktualisierung, Einstellungen zeigen nur das Paket', async () => {
    const checkUpdate = vi.fn().mockResolvedValue({ status: 'fehler', message: 'nicht erreichbar' }), shellUpdateCheck = vi.fn();
    desk({ checkUpdate, shellUpdateCheck, updateInfo: vi.fn().mockResolvedValue({ shell: '0.118.1', version: '0.118.1', source: 'programm' }), updatePackageOpen: vi.fn(), updatePackageInstall: vi.fn(), updatePackageFind: vi.fn().mockResolvedValue(null) });
    const { updateSettings } = await import('../store/settings');
    updateSettings({ autoUpdate: true, updateUrl: 'https://example.org/app/' });
    const mod = await import('../ui/DesktopUpdate');
    expect(mod.UPDATE_FLAGS.online).toBe(true); // seit 0.291 an; hier bewusst ausgeschaltet
    mod.UPDATE_FLAGS.online = false;
    const b = render(<MemoryRouter><mod.UpdateBanner /><mod.ShellUpdateBanner /></MemoryRouter>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(checkUpdate).not.toHaveBeenCalled(); expect(shellUpdateCheck).not.toHaveBeenCalled();
    expect(b.container.textContent).toBe('');
    cleanup();
    const c = render(<MemoryRouter><mod.UpdateCard /></MemoryRouter>);
    await waitFor(() => expect(c.container.textContent).toContain('App-Version 0.118.1'));
    expect(c.container.querySelector('[data-package-panel]')).toBeTruthy();
    expect(c.container.textContent).not.toContain('Jetzt nach Update suchen');
    expect(c.container.querySelector('[data-shell-update]:not([data-package-panel])')).toBeNull();
  });
});

describe('Programm-Update lädt im Hintergrund', () => {
  it('neue Version gefunden: wird gleich im Hintergrund geladen; danach „bereit“, ein Klick spielt ein', async () => {
    vi.useFakeTimers();
    let push: (s: unknown) => void = () => {};
    const shellUpdateCheck = vi.fn().mockResolvedValue({ available: true, supported: true, latest: '0.305.0', current: '0.304.0' });
    const shellUpdatePrepare = vi.fn().mockResolvedValue({ ok: true });
    const shellUpdateInstall = vi.fn().mockResolvedValue({ ok: true });
    desk({ shellUpdateCheck, shellUpdatePrepare, shellUpdateInstall, shellUpdateStatus: vi.fn().mockResolvedValue(null), onShellUpdateProgress: (f: (s: unknown) => void) => { push = f; } });
    const { ShellUpdateBanner } = await import('../ui/DesktopUpdate');
    const v = render(<MemoryRouter><ShellUpdateBanner /></MemoryRouter>);
    await act(async () => { await vi.advanceTimersByTimeAsync(16000); });
    expect(shellUpdateCheck).toHaveBeenCalledTimes(1);
    expect(shellUpdatePrepare).toHaveBeenCalledTimes(1); // ohne Klick: Laden beginnt von selbst
    expect(shellUpdateInstall).not.toHaveBeenCalled(); // Einspielen/Neustart erst auf Klick
    act(() => push({ installing: false, step: null, received: 0, total: null, attempt: 1, error: null, ready: '0.305.0' }));
    expect(v.container.querySelector('[data-shell-ready]')!.textContent).toContain('0.305.0 ist geladen und geprüft');
    vi.useRealTimers();
  });
});
