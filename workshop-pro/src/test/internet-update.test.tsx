import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InternetPage, { Devices } from '../modules/InternetPage';
import { outageReport, outageStats, weeklyOutage } from '../calc/net/outageStats';
import { setWifi } from '../store/net';
import type { NetScan } from '../store/net';

const w = window as unknown as { workshopDesktop?: unknown };
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); delete w.workshopDesktop; });
const NOW = new Date('2026-12-24T12:00:00').getTime();
const iso = (s: string) => new Date(s).toISOString();
const O = [
  { startedAt: iso('2026-12-23T10:00:00'), endedAt: iso('2026-12-23T10:30:00'), uncertain: false },
  { startedAt: iso('2026-12-10T08:00:00'), endedAt: iso('2026-12-10T09:30:00'), uncertain: true },
  { startedAt: iso('2026-10-01T08:00:00'), endedAt: iso('2026-10-01T09:00:00'), uncertain: false },
];

describe('Ausfallprotokoll: Auswertung', () => {
  it('Kennzahlen nur aus aufgezeichneten Ausfällen, Zeitraum begrenzt', () => {
    const s7 = outageStats(O, NOW, 7), s30 = outageStats(O, NOW, 30), s90 = outageStats(O, NOW, 90);
    expect([s7.count, Math.round(s7.totalMin)]).toEqual([1, 30]);
    expect([s30.count, Math.round(s30.totalMin), Math.round(s30.longestMin), s30.uncertain]).toEqual([2, 120, 90, 1]);
    expect(s90.count).toBe(3);
    expect(outageStats([], NOW, 30)).toMatchObject({ count: 0, totalMin: 0, availability: 100 });
  });
  it('laufender Ausfall zählt bis jetzt', () => {
    const s = outageStats([{ startedAt: iso('2026-12-24T11:00:00'), endedAt: null, uncertain: false }], NOW, 7);
    expect(s.running).toBe(true); expect(Math.round(s.totalMin)).toBe(60);
  });
  it('Wochenbalken: 8 Wochen, Minuten stimmen', () => {
    const wk = weeklyOutage(O, NOW, 8);
    expect(wk).toHaveLength(8);
    expect(Math.round(wk.reduce((a, x) => a + x.minutes, 0))).toBe(30 + 90);
  });
  it('Text für den Anbieter nennt Ausfälle, Ungenauigkeit und Messmethode – nichts erfunden', () => {
    const t = outageReport(O, NOW, 30);
    expect(t).toContain('2 Ausfälle'); expect(t).toContain('Ende ungenau'); expect(t).toContain('einmal pro Minute');
    expect(outageReport([], NOW, 30)).toContain('keine');
  });
});

describe('Internet-Seite', () => {
  it('Ausfallkarte zeigt Kennzahlen, Zeitraumwahl und Anbieter-Text; FRITZ!Box-Einrichtung ist unter „Für Fachleute“', async () => {
    const now = Date.now(), h = 3600_000;
    w.workshopDesktop = { net: {
      status: async () => ({ value: { online: true, ms: 20, checkedAt: new Date().toISOString(), addresses: [], error: null } }),
      outages: async () => ({ value: { outages: [{ id: 'a', startedAt: new Date(now - 5 * h).toISOString(), endedAt: new Date(now - 4 * h).toISOString(), uncertain: false }] } }),
      fritzGet: async () => ({ value: { enabled: false, host: 'fritz.box', port: 49000, user: '', hasPassword: false, auto: false, autoAfterMin: 5 } }),
    } };
    const v = render(<MemoryRouter><InternetPage /></MemoryRouter>);
    await waitFor(() => expect(v.container.querySelector('[data-outage-stats]')).toBeTruthy());
    expect(v.container.querySelector('[data-outage-stats]')!.textContent).toContain('1 Std. 0 Min.');
    fireEvent.click(v.container.querySelector('[data-outage-days="7"]')!);
    expect(v.container.querySelector('[data-outage-weeks]')!.children).toHaveLength(8);
    expect((v.getByLabelText('Auswertung für den Anbieter') as HTMLTextAreaElement).value).toContain('Aufgezeichnete Internetausfälle der letzten 7 Tage');
    expect(v.container.querySelector('[data-net-expert]')).toBeTruthy();
  });
  it('Gerät im Netz: Verwaltungs-QR führt zum Etikett mit http://IP', async () => {
    const scan: NetScan = { scannedAt: '2026-12-01T10:00:00Z', networks: ['192.168.178.0/24'], note: null, boxNote: null, gateway: '192.168.178.1', canBlock: false, devices: [
      { ip: '192.168.178.31', mac: 'aa:aa:aa:00:00:03', hostname: 'HP-LaserJet', online: true, self: false, randomMac: false, gateway: false, blocked: false, box: null },
      { ip: '192.168.178.20', mac: 'aa:aa:aa:00:00:02', hostname: 'pc', online: true, self: true, randomMac: false, gateway: false, blocked: false, box: null },
    ] };
    w.workshopDesktop = { net: { scan: async () => ({ value: scan }) } };
    const v = render(<MemoryRouter><Devices /></MemoryRouter>);
    fireEvent.click(v.getByRole('button', { name: /Geräte suchen/ }));
    await waitFor(() => expect(v.container.querySelector('[data-device-qr="aa:aa:aa:00:00:03"]')).toBeTruthy());
    const href = decodeURIComponent(v.container.querySelector('[data-device-qr="aa:aa:aa:00:00:03"]')!.getAttribute('href')!);
    expect(href).toContain('feld.text=http://192.168.178.31');
    expect(href).toContain('vorlage=lib-qr-frei-band18');
    expect(v.container.querySelector('[data-device-qr="aa:aa:aa:00:00:02"]')).toBeNull(); // eigener Rechner
  });
  it('Gäste-WLAN: Etikett mit WIFI-Code', async () => {
    setWifi({ ssid: 'Gast-Netz', password: 'Sommer2026!', note: '', open: false });
    w.workshopDesktop = { net: { status: async () => ({ value: { online: true, ms: 1, checkedAt: new Date().toISOString(), addresses: [], error: null } }), outages: async () => ({ value: { outages: [] } }), fritzGet: async () => ({ value: {} }) } };
    const v = render(<MemoryRouter initialEntries={['/internet?tab=wlan']}><InternetPage /></MemoryRouter>);
    await waitFor(() => expect(v.container.querySelector('[data-wifi-label]')).toBeTruthy());
    const href = decodeURIComponent(v.container.querySelector('[data-wifi-label]')!.getAttribute('href')!);
    expect(href).toContain('feld.text=WIFI:T:WPA;S:Gast-Netz;P:Sommer2026!;;');
    expect(href).toContain('band24');
  });
});

describe('WLAN-Etikett für ein Gerät (WiFi Direct)', () => {
  it('Eingabe → Etikett mit WIFI-Code, Name und Passwort; ohne Namen kein Knopf', async () => {
    w.workshopDesktop = { net: { status: async () => ({ value: { online: true, ms: 1, checkedAt: new Date().toISOString(), addresses: [], error: null } }), outages: async () => ({ value: { outages: [] } }), fritzGet: async () => ({ value: {} }) } };
    const v = render(<MemoryRouter initialEntries={['/internet?tab=wlan']}><InternetPage /></MemoryRouter>);
    await waitFor(() => expect(v.getByLabelText('WLAN-Name des Geräts')).toBeTruthy());
    expect(v.container.querySelector('[data-device-wifi-label]')).toBeNull();
    fireEvent.change(v.getByLabelText('WLAN-Name des Geräts'), { target: { value: 'DIRECT-5C-Drucker' } });
    fireEvent.change(v.getByLabelText('Passwort des Geräts'), { target: { value: '12345678' } });
    const href = decodeURIComponent(v.container.querySelector('[data-device-wifi-label]')!.getAttribute('href')!);
    expect(href).toContain('feld.text=WIFI:T:WPA;S:DIRECT-5C-Drucker;P:12345678;;');
    expect(href).toContain('feld.zeile2=Drucker WiFi Direct');
    fireEvent.change(v.getByLabelText('Passwort des Geräts'), { target: { value: 'kurz' } });
    expect(v.container.querySelector('[data-device-wifi-label]')).toBeNull(); // Passwort zu kurz
  });
});
