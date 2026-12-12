import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InternetPage from '../modules/InternetPage';
import { netStore, type FritzWlanNet, type SmartDevice } from '../store/net';
import { smartState, smartValues, wlanKind } from '../calc/net/fritzExtra';

const w = window as unknown as { workshopDesktop?: unknown };
afterEach(() => { cleanup(); delete w.workshopDesktop; localStorage.clear(); vi.restoreAllMocks(); });
const dev = (o: Partial<SmartDevice>): SmartDevice => ({ ain: '11657 0240192', name: 'Kühlschrank Bar', product: 'FRITZ!Smart Energy 200', maker: 'AVM', present: true, switchable: true, on: true, locked: false, auto: false, powerW: 82.34, energyKwh: 12.345, tempC: 21.5, ...o });
const base = { status: async () => ({ value: { online: true, ms: 10, checkedAt: new Date().toISOString(), addresses: [], error: null } }), outages: async () => ({ value: { monitoring: true, outages: [] } }), fritzGet: async () => ({ value: { enabled: true, host: '192.168.178.1', port: 49000, user: 'hm', hasPassword: true, auto: false, autoAfterMin: 5 } }) };

describe('Anzeige-Helfer', () => {
  it('Messwerte und Zustand in Worten, nur gültige Werte', () => {
    expect(smartValues(dev({}))).toEqual(['82,3 W gerade', '12,35 kWh bisher', '21,5 °C']);
    expect(smartValues(dev({ powerW: null, energyKwh: null, tempC: null }))).toEqual([]);
    expect(smartState(dev({ on: false })).text).toBe('aus');
    expect(smartState(dev({ present: false })).text).toBe('nicht verbunden');
    expect(smartState(dev({ switchable: false })).text).toBe('Messgerät / Sensor');
    const n: FritzWlanNet = { index: 1, ssid: 'Haus', enabled: true, status: 'Up', channel: 36, standard: 'ax', guest: false, clients: 2 };
    expect(wlanKind(n)).toBe('Heimnetz 5 GHz');
    expect(wlanKind({ ...n, guest: true })).toBe('Gastnetz');
  });
});

describe('Steckdosen & Smart Home', () => {
  it('liest Geräte, schaltet aus erst nach Rückfrage und zeigt den neuen Zustand', async () => {
    const fritzSwitch = vi.fn(async (ain: string, on: boolean) => ({ value: dev({ ain, on, powerW: on ? 82.34 : 0 }) }));
    w.workshopDesktop = { net: { ...base, fritzSmart: async () => ({ value: { devices: [dev({}), dev({ ain: '2', name: 'Heizlüfter', present: false, on: false })], readAt: new Date().toISOString() } }), fritzSwitch } };
    const { container, findByText } = render(<MemoryRouter initialEntries={['/internet?tab=smarthome']}><InternetPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-smart-read]')!);
    await findByText('Kühlschrank Bar');
    expect(container.querySelector('[data-smart="11657 0240192"] [data-smart-values]')!.textContent).toBe('82,3 W gerade · 12,35 kWh bisher · 21,5 °C');
    expect(container.querySelector('[data-smart="2"] button')).toBeNull();
    const conf = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    fireEvent.click(container.querySelector('[data-smart-off="11657 0240192"]')!);
    expect(conf).toHaveBeenCalled();
    expect(fritzSwitch).not.toHaveBeenCalled();
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    fireEvent.click(container.querySelector('[data-smart-off="11657 0240192"]')!);
    await waitFor(() => expect(container.querySelector('[data-smart="11657 0240192"] [data-smart-state]')!.textContent).toBe('aus'));
    expect(fritzSwitch).toHaveBeenCalledWith('11657 0240192', false);
    fireEvent.click(container.querySelector('[data-smart-on="11657 0240192"]')!);
    await waitFor(() => expect(fritzSwitch).toHaveBeenLastCalledWith('11657 0240192', true));
    expect(container.querySelector('[data-box-only]')!.textContent).toContain('DNS-Filterlisten');
  });
});

describe('WLAN der FRITZ!Box im Reiter Gäste-WLAN', () => {
  it('zeigt die Netze, schaltet das Gastnetz und übernimmt Name und Passwort in den Aushang', async () => {
    let guestOn = false;
    const nets = (): FritzWlanNet[] => [{ index: 1, ssid: 'Haus', enabled: true, status: 'Up', channel: 6, standard: 'ax', guest: false, clients: 7 }, { index: 3, ssid: 'Gäste', enabled: guestOn, status: guestOn ? 'Up' : 'Disabled', channel: 6, standard: 'ax', guest: true, clients: 0 }];
    const fritzGuest = vi.fn(async (on: boolean) => { guestOn = on; return { value: { nets: nets() } }; });
    w.workshopDesktop = { net: { ...base, fritzWlan: async () => ({ value: { nets: nets() } }), fritzGuest, fritzGuestKey: async () => ({ value: { ssid: 'Gäste', password: 'Willkommen2026', open: false } }) } };
    const { container, findByText } = render(<MemoryRouter initialEntries={['/internet?tab=wlan']}><InternetPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-wlan-read]')!);
    await findByText('Heimnetz 2,4 GHz');
    expect(container.querySelectorAll('[data-wlan-net]')).toHaveLength(2);
    fireEvent.click(container.querySelector('[data-guest-toggle]')!);
    await findByText('Das Gast-WLAN ist an.');
    expect(fritzGuest).toHaveBeenCalledWith(true);
    expect(container.querySelector('[data-guest-toggle]')!.textContent).toBe('Gast-WLAN ausschalten');
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    fireEvent.click(container.querySelector('[data-guest-toggle]')!);
    expect(fritzGuest).toHaveBeenCalledTimes(1);
    fireEvent.click(container.querySelector('[data-guest-take]')!);
    await waitFor(() => expect(netStore.get().wifi).toMatchObject({ ssid: 'Gäste', password: 'Willkommen2026', open: false }));
    expect(container.querySelector('[data-wifi-poster]')!.textContent).toContain('Willkommen2026');
  });
});

describe('Geräte im Netz: Aufwecken', () => {
  it('nicht erreichbare, benannte Geräte bekommen „Aufwecken“; Meldung sagt nur „gesendet“', async () => {
    const { Devices } = await import('../modules/InternetPage');
    netStore.set({ names: { 'aa:bb:cc:dd:ee:01': { name: 'Kassenrechner', kind: '' } }, rules: [], wifi: netStore.get().wifi });
    const fritzWake = vi.fn(async (mac: string) => ({ value: { sent: true, mac } }));
    w.workshopDesktop = { net: { ...base, fritzWake, scan: async () => ({ value: { scannedAt: new Date().toISOString(), networks: ['192.168.178.0/24'], devices: [], note: null, boxNote: null, gateway: '192.168.178.1', canBlock: true } }) } };
    const { container, findByText } = render(<MemoryRouter><Devices /></MemoryRouter>);
    fireEvent.click(await findByText('Geräte suchen'));
    await waitFor(() => expect(container.querySelector('[data-wake="aa:bb:cc:dd:ee:01"]')).not.toBeNull());
    fireEvent.click(container.querySelector('[data-wake="aa:bb:cc:dd:ee:01"]')!);
    await findByText(/Weckruf an „Kassenrechner“ gesendet/);
    expect(fritzWake).toHaveBeenCalledWith('aa:bb:cc:dd:ee:01');
  });
});
