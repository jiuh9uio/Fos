import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { checkOnline, fitFor, needText, printable } from '../print/compat';
import { LIBRARY } from '../print/library';
import { emptyProfile, printerStore } from '../print/printers';
import { jobStore } from '../print/queue';

const lib = (id: string) => { const t = LIBRARY.find((x) => x.id === `lib-${id}`); if (!t) throw new Error(id); return t; };
const PT = (x = {}) => emptyProfile({ id: 'pt', name: 'P-touch', adapter: 'ptouch-win', deviceName: 'Brother PT-E560BT', model: 'PT-E560BT', ptTape: 12, dpi: 180, ...x });
const MK = (x = {}) => emptyProfile({ id: 'mk', name: 'MakeID', adapter: 'makeid', deviceName: 'EP71', dpi: 300, media: { w: 100, h: 50, continuous: false } as never, ...x });
const setDesktop = (v: unknown) => { (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = v; };
beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); });
afterEach(() => { cleanup(); setDesktop(undefined); });

describe('Bibliothek – welches Material, welcher Drucker', () => {
  it('Materialangabe: Band mit TZe-Beispiel, Etikett mit Maßen', () => {
    expect(needText(lib('schraube-band12').doc)).toBe('TZe-Band 12 mm (z. B. TZe-231) oder Endlosrolle 12 mm');
    expect(needText(lib('schraube-e100x50').doc)).toBe('Etikett 100 × 50 mm');
  });
  it('P-touch: passendes Band = passt, anderes Band = Material, gestanzte Etiketten = nein', () => {
    expect(fitFor(lib('schraube-band12').doc, PT()).fit).toBe('passt');
    const m = fitFor(lib('schraube-band24').doc, PT());
    expect(m.fit).toBe('material'); expect(m.why).toContain('24 mm');
    expect(fitFor(lib('schraube-e50x25').doc, PT()).fit).toBe('nein');
  });
  it('Brother QL: eingelegte Rolle entscheidet', () => {
    const ql = emptyProfile({ adapter: 'brother-tcp', host: '1.2.3.4', model: 'QL-820NWB', qlLabel: '62x29', dpi: 300 });
    expect(fitFor(lib('schraube-e62x29').doc, ql).fit).toBe('passt');
    expect(fitFor(lib('schraube-e100x50').doc, ql).fit).not.toBe('passt');
    expect(fitFor(lib('schraube-e62x29').doc, { ...ql, model: '' }).fit).toBe('nein');
  });
  it('MakeID und andere: Material laut Profil, auch gedreht; PDF passt immer', () => {
    expect(fitFor(lib('schraube-e100x50').doc, MK()).fit).toBe('passt');
    expect(fitFor(lib('schraube-e100x50').doc, MK({ media: { w: 50, h: 100, continuous: false } })).fit).toBe('passt');
    expect(fitFor(lib('schraube-e50x25').doc, MK()).fit).toBe('material');
    expect(fitFor(lib('schraube-band12').doc, emptyProfile({ adapter: 'pdf' })).fit).toBe('passt');
  });
  it('druckbar nur bei passendem Material und nicht nachweislich getrennt', () => {
    expect(printable('passt', 'ja')).toBe(true);
    expect(printable('passt', 'unbekannt')).toBe(true);
    expect(printable('passt', 'nein')).toBe(false);
    expect(printable('material', 'ja')).toBe(false);
  });
  it('Verbindung prüfen: Windows-Liste mit Offline-Bit, MakeID-Dienstliste, Netzwerk-Abfrage, Bluetooth unbekannt', async () => {
    const profiles = [
      PT({ id: 'a' }), PT({ id: 'b', deviceName: 'Weg' }), PT({ id: 'c', deviceName: 'Offline' }),
      MK({ id: 'd' }), MK({ id: 'e', deviceName: 'EP53' }),
      emptyProfile({ id: 'f', adapter: 'zpl-tcp', host: '1.1.1.1' }), emptyProfile({ id: 'g', adapter: 'brother-tcp', host: '2.2.2.2' }),
      emptyProfile({ id: 'h', adapter: 'ptouch-serial', serial: 'COM5' }), emptyProfile({ id: 'i', adapter: 'pdf' }),
    ];
    const asked: string[] = [];
    const r = await checkOnline(profiles, [{ name: 'Brother PT-E560BT', status: 0 }, { name: 'Offline', status: 0x80 }], {
      makeid: async () => ({ state: 'ok', printers: [{ printer: 'EP71' }] }),
      ask: async (o) => { asked.push(o.what); return { state: o.host === '1.1.1.1' ? 'ok' : 'nicht-verbunden' }; },
    });
    expect(r).toEqual({ a: 'ja', b: 'nein', c: 'nein', d: 'ja', e: 'nein', f: 'ja', g: 'nein', h: 'unbekannt', i: 'ja' });
    expect(asked).toEqual(['zpl-status', 'brother-status']);
    expect(await checkOnline([PT()], null, undefined)).toEqual({ pt: 'unbekannt' });
  });
});

describe('Bibliothek – Oberfläche', () => {
  const open = () => render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
  it('ohne Drucker: Hinweis, Drucken ist ausgegraut', () => {
    const v = open();
    expect(v.getByText(/Noch kein Drucker eingerichtet/)).toBeTruthy();
    const btns = v.container.querySelectorAll('[data-lib-print]');
    expect(btns.length).toBe(24);
    btns.forEach((b) => expect((b as HTMLButtonElement).disabled).toBe(true));
  });
  it('P-touch mit 12-mm-Band verbunden: passende Band-Vorlage grün und druckbar, 24 mm ausgegraut', async () => {
    printerStore.set(() => ({ profiles: [PT()], defaults: {} }));
    setDesktop({ listPrinters: async () => [{ name: 'Brother PT-E560BT', status: 0 }], print: {} });
    const v = open();
    fireEvent.change(v.getByLabelText('Bibliothek durchsuchen'), { target: { value: 'Schrauben, Muttern' } });
    await waitFor(() => expect(v.container.querySelector('[data-lib-printers] .lib-dot.ja')).toBeTruthy());
    const card12 = v.container.querySelector('[data-lib="lib-schraube-band12"]')!, card24 = v.container.querySelector('[data-lib="lib-schraube-band24"]')!;
    expect(card12.querySelector('.lib-fit .lib-dot.ja')).toBeTruthy();
    const go = card12.querySelector('[data-lib-print]') as HTMLAnchorElement;
    expect(go.tagName).toBe('A'); expect(go.getAttribute('href')).toContain('vorlage=lib-schraube-band12'); expect(go.getAttribute('href')).toContain('drucker=pt');
    expect((card24.querySelector('[data-lib-print]') as HTMLButtonElement).disabled).toBe(true);
    expect(card24.textContent).toContain('Braucht Band 24 mm (eingelegt: 12 mm)');
  });
  it('Drucker nicht erreichbar: alles ausgegraut, auch bei passendem Band', async () => {
    printerStore.set(() => ({ profiles: [PT()], defaults: {} }));
    setDesktop({ listPrinters: async () => [], print: {} });
    const v = open();
    await waitFor(() => expect(v.container.querySelector('[data-lib-printers] .lib-dot.nein')).toBeTruthy());
    fireEvent.change(v.getByLabelText('Bibliothek durchsuchen'), { target: { value: 'Schrauben, Muttern' } });
    expect((v.container.querySelector('[data-lib="lib-schraube-band12"] [data-lib-print]') as HTMLButtonElement).disabled).toBe(true);
  });
  it('Bibliotheks-Vorlage öffnet im Schnelldruck mit Feldbeschriftungen und gewähltem Drucker', () => {
    printerStore.set(() => ({ profiles: [MK(), PT()], defaults: {} }));
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-band12&drucker=pt']}><PrintPage /></MemoryRouter>);
    expect(v.getByText('Größe, z. B. M6 × 20')).toBeTruthy();
    expect((v.getByLabelText('Drucker') as HTMLSelectElement).value).toBe('pt');
    expect(v.container.querySelector('[data-print-fit]')).toBeNull();
    fireEvent.change(v.getByLabelText('Drucker'), { target: { value: 'mk' } });
    expect(v.container.querySelector('[data-print-fit="material"]')).toBeTruthy();
  });
});
