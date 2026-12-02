import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import PrintPage from '../modules/PrintPage';

afterEach(() => { cleanup(); vi.useRealTimers(); (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = undefined; });

describe('MakeID-Druckdienst einrichten', () => {
  it('Prüfwerte des mitgelieferten Installers stimmen mit der geladenen Datei überein (wenn vorhanden)', () => {
    const { SERVER } = createRequire(import.meta.url)('../../electron/makeid-core.cjs') as { SERVER: { version: string; sha256: string; size: number } };
    expect(SERVER.sha256).toMatch(/^[0-9a-f]{64}$/);
    const f = 'vendor/makeid/label-print-server.exe';
    if (existsSync(f)) { const b = readFileSync(f); expect(b.length).toBe(SERVER.size); expect(createHash('sha256').update(b).digest('hex')).toBe(SERVER.sha256); }
  });
  it('Knopf startet den Installer, danach wartet FacilityOS auf den Dienst und zeigt die Drucker', async () => {
    vi.useFakeTimers();
    let up = false;
    const makeidSetup = vi.fn(async (what: string) => (what === 'info' ? { bundled: true, version: '2.4.1', windows: true } : (up = true, { started: true })));
    const makeid = vi.fn(async () => (up ? { state: 'ok', printers: [{ printer: 'MakeID E1', dots: 8, hasDrive: '0', usbId: '' }] } : { state: 'nicht-verbunden', error: 'Der MakeID-Druckdienst läuft nicht.' }));
    (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { print: { makeidSetup, makeid }, listPrinters: async () => [] };
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(v.container.querySelector('[data-makeid-setup]')!.textContent).toContain('Version 2.4.1');
    fireEvent.click(v.container.querySelector('[data-run-makeid-setup]')!);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(makeidSetup).toHaveBeenCalledWith('run');
    expect(v.container.textContent).toContain('FacilityOS wartet, bis der Druckdienst antwortet');
    await act(async () => { await vi.advanceTimersByTimeAsync(4100); });
    expect(v.container.querySelector('[data-makeid-list]')!.textContent).toContain('MakeID E1');
  });
  it('ohne mitgelieferten Installer (z. B. im Browser) kein Einrichtungs-Knopf', async () => {
    (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { print: { makeidSetup: async () => ({ bundled: false, windows: true }), makeid: vi.fn() }, listPrinters: async () => [] };
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(v.container.querySelector('[data-makeid-setup]')).toBeNull();
  });
  it('Dienst installiert, Laufzeit fehlt: Hinweis auf VCRUNTIME140 und Knopf „Laufzeit installieren und starten“', async () => {
    vi.useFakeTimers();
    let up = false;
    const makeidSetup = vi.fn(async (what: string) => (what === 'info' ? { bundled: true, version: '2.4.1', windows: true, installed: true, runtimeOk: up, runtimeBundled: true } : (up = true, { started: true })));
    const makeid = vi.fn(async () => (up ? { state: 'ok', printers: [] } : { state: 'nicht-verbunden', error: 'Der MakeID-Druckdienst läuft nicht.' }));
    (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { print: { makeidSetup, makeid }, listPrinters: async () => [] };
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(v.container.querySelector('[data-runtime-missing]')!.textContent).toContain('VCRUNTIME140.dll');
    fireEvent.click(v.container.querySelector('[data-run-runtime]')!);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(makeidSetup).toHaveBeenCalledWith('runtime');
    await act(async () => { await vi.advanceTimersByTimeAsync(4100); });
    expect(v.container.textContent).toContain('Der Druckdienst läuft');
  });
});
