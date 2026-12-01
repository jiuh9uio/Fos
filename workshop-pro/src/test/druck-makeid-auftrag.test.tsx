import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { emptyProfile, printerStore, profileError } from '../print/printers';
import { execute, jobStore, setRaster, type PrintApi, type PrintJob } from '../print/queue';
import { toBlackWhite } from '../print/raster';

const P = () => emptyProfile({ name: 'MakeID E1', adapter: 'makeid', deviceName: 'MakeID E1', hasDrive: '0', dpi: 203 });
const job = (n = 1): PrintJob => ({ id: 'j1', title: 't', profileId: 'x', printerName: 'x', docs: Array.from({ length: n }, () => ({ w: 62, h: 29, elements: [] })), copies: 3, status: 'laeuft', message: '', notes: [], created: '', finished: '' });
beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); setRaster(async (_d, dots) => `data:image/png;base64,AAAA${dots}`); });
afterEach(() => { cleanup(); setRaster(null); (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = undefined; });

describe('MakeID – Auftrag und Oberfläche', () => {
  it('Schwarz-Weiß: Grau wird eindeutig schwarz oder weiß, Durchsichtiges weiß', () => {
    const px = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 100, 100, 100, 255, 200, 200, 200, 255, 0, 0, 0, 0]);
    toBlackWhite(px);
    expect([px[0], px[4], px[8], px[12], px[16]]).toEqual([0, 255, 0, 255, 255]);
    expect(px[19]).toBe(255);
  });

  it('Auftrag: Etikett als Bild in Druckpunkten (8 je mm bei 203 dpi), genau eine Übergabe', async () => {
    const makeid = vi.fn(async () => ({ state: 'uebergeben', done: 2, total: 2 }));
    const r = await execute(job(2), P(), { makeid } as unknown as PrintApi);
    expect(r.status).toBe('uebergeben');
    expect(makeid).toHaveBeenCalledTimes(1);
    const arg = (makeid.mock.calls[0] as unknown as [{ what: string; printer: string; hasDrive: string; copies: number; labels: { w: number; h: number; png: string }[] }])[0];
    expect(arg).toMatchObject({ what: 'print', printer: 'MakeID E1', hasDrive: '0', copies: 3 });
    expect(arg.labels).toEqual([{ w: 496, h: 232, png: 'data:image/png;base64,AAAA8' }, { w: 496, h: 232, png: 'data:image/png;base64,AAAA8' }]);
  });

  it('Auftrag: Dienst aus → nichts gesendet; teilweise → gestört mit Zahl; Bildfehler → nichts gesendet', async () => {
    const off = await execute(job(), P(), { makeid: async () => ({ state: 'nicht-verbunden', error: 'Der MakeID-Druckdienst läuft nicht.' }) } as unknown as PrintApi);
    expect(off.status).toBe('fehler'); expect(off.message).toContain('nichts gesendet');
    const part = await execute(job(25), P(), { makeid: async () => ({ state: 'teilweise', done: 20, total: 25, error: 'Druckdaten nicht lesbar' }) } as unknown as PrintApi);
    expect(part.status).toBe('gestoert'); expect(part.message).toContain('20 von 25');
    setRaster(async () => { throw new Error('kaputt'); });
    const makeid = vi.fn();
    const bad = await execute(job(), P(), { makeid } as unknown as PrintApi);
    expect(bad.status).toBe('fehler'); expect(makeid).not.toHaveBeenCalled();
  });

  it('Profil ohne Druckernamen vom Dienst ist unvollständig', () => {
    expect(profileError({ ...P(), deviceName: '' })).toContain('MakeID-Dienst');
    expect(profileError(P())).toBeNull();
  });

  it('Oberfläche: Dienst abfragen, Drucker übernehmen, Vorschau vom Dienst zeigen', async () => {
    const makeid = vi.fn(async (o: { what: string }) => (o.what === 'list' ? { state: 'ok', printers: [{ printer: 'MakeID E1', dots: 8, hasDrive: '0', usbId: 'E1X1' }] } : { state: 'ok', image: 'data:image/png;base64,QUJD' }));
    (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = { print: { makeid }, listPrinters: async () => [] };
    const { container } = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-makeid-ask]')!);
    await waitFor(() => expect(container.querySelector('[data-makeid-list]')).toBeTruthy());
    expect(container.textContent).toContain('8 Punkte je mm');
    fireEvent.click(container.querySelector('[data-makeid-list] button')!);
    fireEvent.click(container.querySelector('[data-save-printer]')!);
    const p = printerStore.get().profiles[0];
    expect(p).toMatchObject({ adapter: 'makeid', deviceName: 'MakeID E1', hasDrive: '0', dpi: 203 });
    fireEvent.click(container.querySelector('[data-service-preview]')!);
    await waitFor(() => expect(container.querySelector('[data-service-shot]')).toBeTruthy());
    expect(makeid).toHaveBeenLastCalledWith(expect.objectContaining({ what: 'preview', printer: 'MakeID E1' }));
  });
});
