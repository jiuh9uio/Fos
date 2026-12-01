import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Devices } from '../modules/InternetPage';
import type { NetDevice, NetScan } from '../store/net';

const w = window as unknown as { workshopDesktop?: unknown };
afterEach(() => { cleanup(); delete w.workshopDesktop; localStorage.clear(); vi.restoreAllMocks(); });
const dev = (p: Partial<NetDevice>): NetDevice => ({ ip: '', mac: '', hostname: '', online: true, self: false, randomMac: false, gateway: false, blocked: false, box: null, ...p });
const scan: NetScan = { scannedAt: '2026-12-01T10:00:00Z', networks: ['192.168.178.0/24'], note: null, boxNote: null, gateway: '192.168.178.1', canBlock: true, devices: [
  dev({ ip: '192.168.178.1', mac: 'aa:aa:aa:00:00:01', hostname: 'fritz.box', gateway: true }),
  dev({ ip: '192.168.178.20', mac: 'aa:aa:aa:00:00:02', hostname: 'werkstatt-pc', self: true }),
  dev({ ip: '192.168.178.31', mac: 'aa:aa:aa:00:00:03', hostname: 'HP-LaserJet-M404', box: { name: 'HP-LaserJet-M404', link: 'LAN', guest: false, speedMbit: 1000 } }),
  dev({ ip: '192.168.178.77', mac: '9e:11:22:33:44:55', hostname: '', randomMac: true, box: { name: 'Galaxy-A54', link: 'WLAN', guest: false, speedMbit: 433 } }),
  dev({ ip: '192.168.179.12', mac: 'aa:aa:aa:00:00:05', hostname: 'iPhone-von-Gast', box: { name: 'iPhone-von-Gast', link: 'WLAN', guest: true, speedMbit: 300 } }),
] };

describe('Hausnetz aufräumen', () => {
  it('Filter „noch nicht benannt“, Sperren mit Rückfrage, Freigeben; Router und eigener Rechner haben keinen Sperr-Knopf', async () => {
    const calls: [string, boolean][] = [];
    w.workshopDesktop = { net: { scan: async () => ({ value: scan }), fritzBlock: async (ip: string, block: boolean) => { calls.push([ip, block]); return { value: { ip, blocked: block, access: block ? 'denied' : 'granted' } }; } } };
    const { container, getByRole } = render(<MemoryRouter><Devices /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Geräte suchen/ }));
    await waitFor(() => expect(container.querySelectorAll('[data-device]').length).toBe(5));
    expect(container.querySelector('[data-device="aa:aa:aa:00:00:01"] [data-block]')).toBeNull();
    expect(container.querySelector('[data-device="aa:aa:aa:00:00:02"] [data-block]')).toBeNull();
    expect(container.querySelector('[data-device="aa:aa:aa:00:00:03"] [data-guess-reason]')!.textContent).toMatch(/Name enthält/);
    fireEvent.click(getByRole('tab', { name: /Noch nicht benannt \(3\)/ }));
    expect(container.querySelectorAll('[data-device]').length).toBe(3);

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(container.querySelector('[data-block="9e:11:22:33:44:55"]')!);
    expect(confirm.mock.calls[0][0]).toMatch(/Galaxy-A54.*192\.168\.178\.77[\s\S]*WLAN-Kennwort/);
    expect(calls).toEqual([]); // abgebrochen → nichts gesendet
    confirm.mockReturnValue(true);
    fireEvent.click(container.querySelector('[data-block="9e:11:22:33:44:55"]')!);
    await waitFor(() => expect(container.querySelector('[data-unblock="9e:11:22:33:44:55"]')).not.toBeNull());
    expect(calls).toEqual([['192.168.178.77', true]]);
    fireEvent.click(getByRole('tab', { name: /Gesperrt \(1\)/ }));
    expect(container.querySelectorAll('[data-device]').length).toBe(1);
    fireEvent.click(container.querySelector('[data-unblock]')!);
    await waitFor(() => expect(calls).toEqual([['192.168.178.77', true], ['192.168.178.77', false]]));
    fireEvent.click(getByRole('tab', { name: /Gastnetz \(1\)/ }));
    expect(container.querySelector('[data-device]')!.textContent).toContain('iPhone-von-Gast');
    expect(container.querySelector('[data-net-cleanup]')!.textContent).toMatch(/WLAN-Kennwort ändern/);
  });
  it('ohne verbundene FRITZ!Box: kein Sperr-Knopf, aber Hinweis', async () => {
    w.workshopDesktop = { net: { scan: async () => ({ value: { ...scan, canBlock: false } }) } };
    const { container, getByRole } = render(<MemoryRouter><Devices /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Geräte suchen/ }));
    await waitFor(() => expect(container.querySelectorAll('[data-device]').length).toBe(5));
    expect(container.querySelector('[data-block]')).toBeNull();
    expect(container.textContent).toContain('Sperren einzelner Geräte geht über die FRITZ!Box');
  });
});
