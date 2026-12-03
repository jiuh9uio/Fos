// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import RoomsPage from '../modules/RoomsPage';
import PrintPage from '../modules/PrintPage';
import { MODULES } from '../modules/registry';
import { LIBRARY } from '../print/library';
import { resolve } from '../print/model';
import { printerStore } from '../print/printers';
import { quickLabelPath } from '../print/quickLabel';
import { records } from '../print/sources';
import { identOf, resolveScan, roomUrl } from '../store/ident';
import { addRoom, addRoomTask, roomStore } from '../store/rooms';

const reset = () => { localStorage.clear(); roomStore.set(() => []); printerStore.set(() => ({ profiles: [], defaults: {} })); };
beforeEach(reset);
afterEach(() => { cleanup(); window.location.hash = ''; });

describe('Raum-QR-Code', () => {
  it('Scan zeigt Zustand und offene Mängel und öffnet den Raum', () => {
    const r = addRoom('Zimmer 204', '2. OG');
    addRoomTask(r.id, 'Silikonfuge Dusche erneuern');
    addRoomTask(r.id, 'Steckdose lose', 'dringend');
    const hit = resolveScan(identOf('raum', r.id));
    expect(hit).toMatchObject({ kind: 'raum', title: 'Zimmer 204', path: `/raeume?id=${r.id}` });
    const d = 'details' in hit ? Object.fromEntries(hit.details ?? []) : {};
    expect(d['Offene Mängel']).toBe('2 (dringend dabei)');
    expect(d['Mangel 1']).toBe('Steckdose lose – dringend');
    // Internetadresse (Handy-Kamera) führt ebenso zum Raum
    expect(resolveScan(roomUrl(r.id, 'https://example.org/werkstatt'))).toMatchObject({ kind: 'raum', path: `/raeume?id=${r.id}` });
    expect(roomUrl(r.id, 'https://example.org/werkstatt')).toBe(`https://example.org/werkstatt/#/raeume?id=${r.id}`);
  });

  it('Bibliothek: Raum-Etikett mit QR-Code enthält die Kennung', () => {
    const r = addRoom('Küche', 'EG', 'Küche');
    const t = LIBRARY.find((x) => x.id === 'lib-raum-qr-e62x29')!;
    const rec = records('raum').find((x) => x.id === r.id)!;
    const doc = resolve(t.doc, rec.data);
    expect(doc.elements.find((e) => e.type === 'qr')).toMatchObject({ data: identOf('raum', r.id) });
    expect(doc.elements.some((e) => e.type === 'text' && e.text === 'Küche')).toBe(true);
    expect(quickLabelPath('raum', [r.id], { profiles: [], defaults: {} })).toBe(`/drucken?vorlage=lib-raum-qr-e62x29&satz=${r.id}`);
  });

  it('Raumseite: QR-Code sehen und Etikett drucken; Übersicht druckt alle', async () => {
    const a = addRoom('Zimmer 101', '1. OG'), b = addRoom('Zimmer 102', '1. OG');
    const one = render(<MemoryRouter initialEntries={[`/raeume?id=${a.id}`]}><RoomsPage /></MemoryRouter>);
    expect(one.container.querySelector(`[data-room-qr="${a.id}"] svg`)).toBeTruthy();
    expect(one.container.querySelector('[data-room-qr-print]')?.getAttribute('href')).toBe(`/drucken?vorlage=lib-raum-qr-e62x29&satz=${a.id}`);
    one.unmount();
    const all = render(<MemoryRouter initialEntries={['/raeume']}><RoomsPage /></MemoryRouter>);
    expect(all.container.querySelector('[data-rooms-qr-all]')?.getAttribute('href')).toBe(`/drucken?vorlage=lib-raum-qr-e62x29&saetze=${a.id},${b.id}`);
    all.unmount();
    const print = render(<MemoryRouter initialEntries={[`/drucken?vorlage=lib-raum-qr-e62x29&saetze=${a.id},${b.id}`]}><PrintPage /></MemoryRouter>);
    await waitFor(() => expect(print.container.querySelector('[data-label-preview]')?.innerHTML).toContain('Zimmer 101'));
  });
});

describe('Inventar und Maschinen zusammengelegt', () => {
  it('kein eigener Menüpunkt mehr; alte Adresse öffnet den Reiter im Inventar', async () => {
    expect(MODULES.some((m) => m.path === '/geraete')).toBe(false);
    window.location.hash = '#/geraete';
    const a = render(<App />);
    await waitFor(() => expect(window.location.hash).toBe('#/inventar?reiter=maschinen'), { timeout: 5000 });
    await waitFor(() => expect(a.container.textContent).toContain('Maschinenliste'), { timeout: 5000 });
    fireEvent.click(a.getByRole('tab', { name: /^Werkzeuge/ }));
    expect(a.container.textContent).not.toContain('Maschinenliste');
  });
});

describe('Elektroprüfung im Modul Elektro', () => {
  it('kein eigener Menüpunkt; alte Adresse mit Protokoll öffnet es im Reiter', async () => {
    expect(MODULES.some((m) => m.path === '/pruefung')).toBe(false);
    window.location.hash = '#/pruefung?id=gibtsnicht';
    const a = render(<App />);
    await waitFor(() => expect(window.location.hash).toBe('#/elektro?id=gibtsnicht&reiter=pruefung'), { timeout: 5000 });
    await waitFor(() => expect(a.container.querySelector('input[aria-label="Bezeichnung des neuen Protokolls"]')).toBeTruthy(), { timeout: 5000 });
  });
});
