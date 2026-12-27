import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InternetPage from '../modules/InternetPage';
import { SecurityTab } from '../modules/SecurityTab';
import { securityHistory } from '../store/securityHistory';

const w = window as unknown as { workshopDesktop?: unknown };
beforeEach(() => { localStorage.clear(); securityHistory.set({ runs: [] }); });
afterEach(() => { cleanup(); delete w.workshopDesktop; vi.restoreAllMocks(); });

const rawBox = { readAt: '2026-12-27T10:00:00.000Z', checks: [
  { id: 'update', state: 'gelesen', data: { available: true, version: '7.57' } },
  { id: 'anon', state: 'unbekannt', reason: 'Dem FRITZ!Box-Benutzer fehlt dafür ein Recht (System → FRITZ!Box-Benutzer).' },
  { id: 'upnp', state: 'gelesen', data: { enabled: false, mediaServer: false } },
] };
const portRes = { startedAt: 'a', finishedAt: '2026-12-27T10:05:00.000Z', cancelled: false, skipped: 1, cut: 0, ports: [{ port: 23, label: 'Telnet' }, { port: 80, label: 'Webseite (http)' }], devices: [{ ip: '192.168.178.20', name: 'Alte Kamera', gateway: false, open: [23, 80] }] };

describe('Sicherheit (Internet & Hausnetz)', () => {
  it('im Browser: nur Hinweis, nichts Aktives', () => {
    const v = render(<MemoryRouter><SecurityTab /></MemoryRouter>);
    expect(v.container.querySelector('[data-sec-box]')).toBeNull();
    expect(v.container.textContent).toContain('nur im Windows-Programm');
  });
  it('alte Exe ohne die neuen Funktionen: Hinweis statt Fehler', () => {
    w.workshopDesktop = { net: {} };
    const v = render(<MemoryRouter><SecurityTab /></MemoryRouter>);
    expect(v.container.textContent).toContain('zu alt');
    expect(v.container.querySelector('[data-sec-box]')).toBeNull();
  });
  it('Reiter ist per Adresse erreichbar (?tab=sicherheit)', () => {
    w.workshopDesktop = { net: { status: async () => ({ value: null }), outages: async () => ({ value: { monitoring: true, outages: [] } }), alert: async () => ({ value: null }) } };
    const v = render(<MemoryRouter initialEntries={['/internet?tab=sicherheit']}><InternetPage /></MemoryRouter>);
    expect(v.container.textContent).toContain('Das ist ein Check, kein Angriff');
  });
  it('Box-Prüfung: Farbe immer mit Wort, „nicht prüfbar“ statt grün, Zusammenfassung ohne „sicher“, Verlauf nur Zahlen', async () => {
    w.workshopDesktop = { net: { fritzSecurity: vi.fn().mockResolvedValue({ value: rawBox }) } };
    const v = render(<MemoryRouter><SecurityTab /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-sec-box]')!);
    await waitFor(() => expect(v.container.querySelector('[data-sec-summary]')).not.toBeNull());
    expect(v.container.querySelector('[data-sec-summary]')!.textContent).toBe('1 in Ordnung, 1 ansehen, 4 nicht prüfbar');
    const lv = (id: string) => v.container.querySelector(`[data-finding="${id}"]`)!;
    expect(lv('update').textContent).toContain('Ansehen'); expect(lv('update').textContent).toContain('Was tun?');
    expect(lv('anon').textContent).toContain('Nicht prüfbar'); expect(lv('anon').getAttribute('data-level')).toBe('unbekannt');
    expect(lv('myfritz').getAttribute('data-level')).toBe('unbekannt'); // nie gemeldet → nicht grün
    expect(securityHistory.get().runs).toHaveLength(1);
    expect(JSON.stringify(securityHistory.get())).not.toMatch(/192\.168|Kamera/);
  });
  it('Fehler der Box (z. B. falsches Kennwort) wird gezeigt, nicht verschluckt', async () => {
    w.workshopDesktop = { net: { fritzSecurity: vi.fn().mockResolvedValue({ error: 'Anmeldung an der FRITZ!Box abgelehnt.' }) } };
    const v = render(<MemoryRouter><SecurityTab /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-sec-box]')!);
    await waitFor(() => expect(v.container.textContent).toContain('Anmeldung an der FRITZ!Box abgelehnt.'));
  });
  it('Portprüfung braucht die Bestätigung „mein Netz“ und fragt dann mit true; Ergebnis mit „brauchst du das?“', async () => {
    const portCheck = vi.fn().mockResolvedValue({ value: portRes });
    w.workshopDesktop = { net: { portCheck, portCancel: vi.fn() } };
    const v = render(<MemoryRouter><SecurityTab /></MemoryRouter>);
    const btn = v.container.querySelector('[data-sec-ports]') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    fireEvent.click(btn); expect(portCheck).not.toHaveBeenCalled();
    fireEvent.click(v.container.querySelector('[data-sec-consent]')!);
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);
    await waitFor(() => expect(portCheck).toHaveBeenCalledWith(true));
    await waitFor(() => expect(v.container.querySelector('[data-finding="ip-192.168.178.20"]')).not.toBeNull());
    const f = v.container.querySelector('[data-finding="ip-192.168.178.20"]')!;
    expect(f.textContent).toContain('brauchst du den Dienst?'); expect(f.textContent).toContain('Ansehen');
    expect(v.container.textContent).toContain('1 übersprungen');
  });
  it('Webseiten-Check zeigt Fehler der Prüfung (z. B. Hausnetz-Adresse) und den Hinweis zu „von außen“', async () => {
    const siteCheck = vi.fn().mockResolvedValueOnce({ error: 'Das ist keine Adresse im öffentlichen Internet.' })
      .mockResolvedValueOnce({ value: { host: 'x.de', checkedAt: '2026-12-27T10:00:00Z', tls: { ok: true, error: '', validTo: null, daysLeft: 200, protocol: 'TLSv1.3' }, http: { status: 301, toHttps: true }, hsts: { present: true, maxAge: 31536000 } } });
    w.workshopDesktop = { net: { siteCheck } };
    const v = render(<MemoryRouter><SecurityTab /></MemoryRouter>);
    fireEvent.change(v.container.querySelector('[data-sec-host]')!, { target: { value: 'x.de' } });
    fireEvent.click(v.container.querySelector('[data-sec-site]')!);
    await waitFor(() => expect(v.container.textContent).toContain('keine Adresse im öffentlichen Internet'));
    fireEvent.click(v.container.querySelector('[data-sec-site]')!);
    await waitFor(() => expect(v.container.textContent).toContain('nicht beweisen'));
    expect(v.container.querySelector('[data-sec-summary]')!.textContent).toBe('3 in Ordnung, 0 ansehen, 0 nicht prüfbar');
  });
  it('Kennwort bewerten bleibt lokal; Bericht kopieren enthält Methode, Hinweis, „Was tun?“', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    w.workshopDesktop = { net: { fritzSecurity: vi.fn().mockResolvedValue({ value: rawBox }) } };
    const v = render(<MemoryRouter><SecurityTab /></MemoryRouter>);
    fireEvent.change(v.container.querySelector('[data-sec-pw]')!, { target: { value: '12345678' } });
    expect(v.container.querySelector('[data-sec-pw-result]')!.getAttribute('data-rating')).toBe('schwach');
    expect(v.container.querySelector('[data-sec-copy]')).toBeNull(); // noch keine Prüfung
    fireEvent.click(v.container.querySelector('[data-sec-box]')!);
    await waitFor(() => expect(v.container.querySelector('[data-sec-copy]')).not.toBeNull());
    fireEvent.click(v.container.querySelector('[data-sec-copy]')!);
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const t = writeText.mock.calls[0][0] as string;
    expect(t).toContain('Methode:'); expect(t).toContain('Was tun?'); expect(t).toContain('keine Freigabe'); expect(t).toContain('[ANSEHEN]');
    expect(t).not.toContain('12345678');
  });
});
