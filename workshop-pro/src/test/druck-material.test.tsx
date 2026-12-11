import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { addCustom, allConsumables, applyConsumable, BUILTIN_CONSUMABLES, consumableOf, consumableStore, forDevice, jobUsage, remaining, resetUsage, setStock, unitCost } from '../print/consumables';
import { DEVICES, deviceOf } from '../print/devices';
import { emptyProfile, printerStore } from '../print/printers';
import { execute, jobStore, runQueue, setFileSaver, setRaster, type PrintApi, type PrintJob } from '../print/queue';
import { dotsPerMm, pngWithDpi } from '../print/raster';
import { shoppingStore } from '../store/shopping';

beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); consumableStore.set(() => ({ stock: {}, custom: [], usage: {} })); shoppingStore.set(() => []); });
afterEach(() => { cleanup(); setRaster(null); setFileSaver(null); });
const c = (id: string) => consumableOf(id)!;

describe('Geräteprofile', () => {
  it('drei Geräte mit belegten Grundwerten und Quellen', () => {
    expect(DEVICES.map((d) => [d.id, d.dpi, d.maxPrintMm, d.integration])).toEqual([['pt-e560bt', 180, 18, 'direkt'], ['makeid-d50', 300, 48, 'treiber'], ['makeid-ep71', 300, 105.6, 'export']]);
    for (const d of DEVICES) { expect(d.facts.length).toBeGreaterThan(0); for (const f of d.facts) expect(f.source.length).toBeGreaterThan(5); }
    expect(deviceOf('makeid-ep71')!.adapters).toEqual(['pdf', 'png']);
  });
});

describe('Verbrauchsmaterial', () => {
  it('Brother-Codes ergeben die richtige Breite (auch zweistellige und Sondercodes)', () => {
    expect([c('brother-tze-231').widthMm, c('brother-tze-b31').widthMm, c('brother-tze-se4').widthMm, c('brother-tze-m931').widthMm, c('brother-tze-fx251').widthMm, c('brother-tze-n201').widthMm, c('brother-hse-211').widthMm]).toEqual([12, 12, 18, 12, 24, 3.5, 5.8]);
    expect(BUILTIN_CONSUMABLES.every((x) => x.widthMm > 0 && x.printers.length > 0 && x.source)).toBe(true);
    expect(new Set(BUILTIN_CONSUMABLES.map((x) => x.id)).size).toBe(BUILTIN_CONSUMABLES.length);
    // nur bis 24 mm für den PT-E560BT
    expect(forDevice('pt-e560bt').every((x) => x.widthMm <= 24)).toBe(true);
    expect(forDevice('makeid-d50').length).toBeGreaterThan(5); expect(forDevice('makeid-ep71').length).toBeGreaterThan(3);
    expect(c('makeid-zp50-20-456').verified).toBe('haendler');
  });
  it('Kosten je Etikett bzw. Meter', () => {
    expect(unitCost(c('makeid-zp50-20-456'), 17)).toEqual({ perLabel: 0.05 });
    expect(unitCost(c('brother-tze-231'), 20)).toEqual({ perMeter: 2.5 });
    expect(unitCost(c('brother-tze-231'), null)).toEqual({});
  });
  it('Verbrauch: Band zählt Länge, Etiketten zählen Stück; Rest als Schätzung; neue Kassette setzt zurück', () => {
    expect(jobUsage([{ w: 60, h: 12, continuous: true, elements: [] }, { w: 40, h: 12, continuous: true, elements: [] }], 2)).toEqual({ labels: 4, mm: 200 });
    expect(jobUsage([{ w: 50, h: 20, elements: [] }], 3)).toEqual({ labels: 3, mm: 0 });
    expect(remaining(c('brother-tze-231'), { mm: 2000, labels: 10, since: '' })!.text).toBe('ca. 6 von 8 m');
    expect(remaining(c('makeid-zp50-20-456'), { mm: 0, labels: 40, since: '' })!.text).toBe('ca. 300 von 340 Etiketten');
    resetUsage('x'); expect(consumableStore.get().usage.x.mm).toBe(0);
  });
  it('eigenes Material wird nie als Herstellerprodukt geführt', () => {
    const n = addCustom({ maker: 'Fremd', code: 'X1', printers: ['makeid-d50'], kind: 'etikett', widthMm: 40, heightMm: 20, count: 200, material: 'Papier', color: 'weiß', ink: 'schwarz' });
    expect(n.verified).toBe('eigen');
    consumableStore.set((db) => ({ ...db, custom: db.custom.map((x) => ({ ...x, verified: 'hersteller' as const })) }));
    // beim Laden wird es wieder „eigen“
    const raw = JSON.parse(localStorage.getItem('wp.verbrauch')!);
    expect(raw.custom[0].verified).toBe('hersteller');
    expect(allConsumables().some((x) => x.code === 'X1')).toBe(true);
  });
  it('Kassette ins Profil: Band setzt Bandbreite, Stanzetikett setzt Maße', () => {
    const p = emptyProfile({ adapter: 'ptouch-win' });
    expect(applyConsumable(p, c('brother-hse-221'), 180)).toMatchObject({ consumable: 'brother-hse-221', ptTape: 8.8, media: { h: 8.8, continuous: true } });
    expect(applyConsumable(emptyProfile(), c('makeid-zp50-20-456'), 300)).toMatchObject({ dpi: 300, media: { w: 50, h: 20, continuous: false } });
  });
});

describe('Auftrag: Verbrauch und PNG', () => {
  it('erfolgreicher Druck zählt Verbrauch der eingelegten Kassette, Fehlschlag nicht', async () => {
    const p = emptyProfile({ id: 'w', adapter: 'windows', deviceName: 'X', consumable: 'makeid-zp50-20-456' });
    printerStore.set(() => ({ profiles: [p], defaults: {} }));
    const job = (id: string): PrintJob => ({ id, title: 't', profileId: 'w', printerName: '', docs: [{ w: 50, h: 20, elements: [] }], copies: 2, status: 'wartend', message: '', notes: [], created: '', finished: '' });
    jobStore.set(() => [job('a')]);
    await runQueue({ html: async () => ({ state: 'uebergeben' }) } as unknown as PrintApi);
    expect(consumableStore.get().usage['makeid-zp50-20-456'].labels).toBe(2);
    jobStore.set(() => [job('b')]);
    await runQueue({ html: async () => ({ state: 'nicht-verbunden' }) } as unknown as PrintApi);
    expect(consumableStore.get().usage['makeid-zp50-20-456'].labels).toBe(2);
  });
  it('PNG: Bild je Etikett bei Profil-dpi, mit Auflösung in der Datei; geht ohne Windows-Programm', async () => {
    const saved: [string, string][] = [];
    setFileSaver(async (n, d) => { saved.push([n, d]); });
    const dots: number[] = [];
    setRaster(async (_d, k) => { dots.push(k); return TINY; });
    const r = await execute({ id: 'j', title: 'Schild A/B', profileId: '', printerName: '', docs: [{ w: 100, h: 50, elements: [] }, { w: 100, h: 50, elements: [] }], copies: 3, status: 'laeuft', message: '', notes: [], created: '', finished: '' }, emptyProfile({ adapter: 'png', dpi: 300 }), undefined);
    expect(r.status).toBe('gespeichert'); expect(r.message).toContain('Kopienzahl (3)');
    expect(saved.map((s) => s[0])).toEqual(['Schild A-B-01.png', 'Schild A-B-02.png']);
    expect(dots[0]).toBeCloseTo(300 / 25.4, 6);
    const bytes = Uint8Array.from(atob(saved[0][1].split(',')[1]), (x) => x.charCodeAt(0));
    const i = [...bytes].findIndex((_, k) => String.fromCharCode(...bytes.subarray(k, k + 4)) === 'pHYs');
    const dv = new DataView(bytes.buffer, i + 4);
    expect([dv.getUint32(0), dv.getUint32(4), dv.getUint8(8)]).toEqual([11811, 11811, 1]);
  });
  it('pngWithDpi: ersetzt vorhandene Auflösung, lässt Nicht-PNG unverändert', () => {
    const once = pngWithDpi(TINY, 203), twice = pngWithDpi(once, 300);
    const count = (u: string) => (atob(u.split(',')[1]).match(/pHYs/g) ?? []).length;
    expect([count(once), count(twice)]).toEqual([1, 1]);
    expect(pngWithDpi('data:image/jpeg;base64,AAAA', 300)).toBe('data:image/jpeg;base64,AAAA');
    expect(dotsPerMm(300)).toBeCloseTo(11.811, 3);
  });
});

describe('Oberfläche Material & Geräte', () => {
  it('Geräte, Material mit Bestand und Kosten, Mindestbestand auf den Einkaufszettel, Gerät einrichten', () => {
    setStock('brother-tze-231', { qty: 1, minQty: 3, price: 20 });
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=material']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelectorAll('[data-device]').length).toBe(3);
    expect(v.container.querySelector('[data-device="makeid-ep71"]')!.textContent).toContain('nur Export');
    const row = v.container.querySelector('[data-consumable="brother-tze-231"]')!;
    expect(row.textContent).toMatch(/2,50\s€ \/ m/);
    expect(v.container.querySelector('[data-low-stock]')!.textContent).toContain('TZe-231 (1 von 3)');
    fireEvent.click(v.getByText('Auf den Einkaufszettel'));
    expect(shoppingStore.get()[0].items[0]).toMatchObject({ name: 'Brother TZe-231', qty: 2, price: 20 });
    fireEvent.change(v.getByLabelText('Gerät'), { target: { value: 'makeid-ep71' } });
    expect(v.container.querySelectorAll('[data-consumable]').length).toBe(forDevice('makeid-ep71').length);
    fireEvent.click(v.container.querySelector('[data-setup-device="makeid-ep71"]')!);
    expect(printerStore.get().profiles[0]).toMatchObject({ adapter: 'png', device: 'makeid-ep71', dpi: 300 });
  });
  it('eigenes Material anlegen', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=material']}><PrintPage /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-add-material]')!);
    fireEvent.change(v.getByLabelText('Artikelnummer'), { target: { value: 'Rolle 40×30' } });
    fireEvent.click(v.container.querySelector('[data-save-material]')!);
    expect(consumableStore.get().custom[0]).toMatchObject({ code: 'Rolle 40×30', verified: 'eigen', printers: ['makeid-d50'] });
    vi.restoreAllMocks();
  });
});

// 1×1-PNG (gültig, mit IHDR/IDAT/IEND)
const TINY = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('Druckereinrichtung mit Materialliste', () => {
  it('Gerät wählen → passende Kassetten; Kassette setzt Band; Handänderung löst die Verknüpfung', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-new-printer]')!);
    fireEvent.change(v.getByLabelText('Name des Druckers'), { target: { value: 'P-touch' } });
    fireEvent.change(v.getByLabelText('Ansteuerung'), { target: { value: 'ptouch-win' } });
    fireEvent.change(v.getByLabelText('Gerät'), { target: { value: 'pt-e560bt' } });
    const opts = [...(v.getByLabelText('Kassette') as HTMLSelectElement).options].map((o) => o.value);
    expect(opts).toContain('brother-tze-631'); expect(opts).toContain('brother-hse-211'); expect(opts).not.toContain('makeid-zp50-20-456');
    fireEvent.change(v.getByLabelText('Kassette'), { target: { value: 'brother-tze-fx641' } });
    expect((v.getByLabelText('Eingelegtes Band') as HTMLSelectElement).value).toBe('18');
    fireEvent.change(v.getByLabelText('Eingelegtes Band'), { target: { value: '12' } });
    expect((v.getByLabelText('Kassette') as HTMLSelectElement).value).toBe('');
  });
});

describe('Schnelldruck: Prüfung vor dem Druck', () => {
  it('falsches Band am P-touch → Fehler, Drucken gesperrt; passendes Band → „Keine Probleme gefunden“', async () => {
    printerStore.set(() => ({ profiles: [emptyProfile({ id: 'pt', name: 'P-touch', adapter: 'ptouch-win', deviceName: 'PT', model: 'PT-E560BT', ptTape: 12, device: 'pt-e560bt' })], defaults: {} }));
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-band24&drucker=pt&feld.text=M8']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-print-check]')!.textContent).toContain('Braucht Band 24 mm');
    expect((v.container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const w = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-band12&drucker=pt&feld.text=M8']}><PrintPage /></MemoryRouter>);
    expect(w.container.querySelector('[data-print-check]')!.textContent).toContain('Keine Probleme gefunden');
    expect((w.container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(false);
  });
  it('Windows-Drucker nicht in der Liste → nicht erreichbar, Drucken gesperrt', async () => {
    (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = { listPrinters: async () => [], print: {} };
    printerStore.set(() => ({ profiles: [emptyProfile({ id: 'w', name: 'Büro', adapter: 'windows', deviceName: 'Weg', media: { w: 62, h: 29, continuous: false, gap: 2, material: '', ribbon: '' } })], defaults: {} }));
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-e62x29&drucker=w&feld.text=M8']}><PrintPage /></MemoryRouter>);
    await waitFor(() => expect(v.container.querySelector('[data-print-check]')!.textContent).toContain('nicht erreichbar'));
    expect((v.container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(true);
    (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = undefined;
  });
});
