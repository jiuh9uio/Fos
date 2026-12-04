// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { plusYears } from '../modules/print/DeviceLabel';
import { defaultDevFormat, DEV_EXAMPLE, devPrefStore, deviceLayout, linesFor, MIN_PT, normalizePrefs, type DevField } from '../print/deviceLabel';
import { resolve, type LabelDoc } from '../print/model';
import { emptyProfile, printerStore, saveProfile } from '../print/printers';
import { jobStore } from '../print/queue';
import { addAsset, assetStore, labelName } from '../store/assets';
import { assetUrl, identOf, resolveScan } from '../store/ident';

type Desk = Record<string, unknown>;
const desk = (d: Desk | undefined) => { (window as unknown as { workshopDesktop?: Desk }).workshopDesktop = d; };
const show = (url = '/drucken?geraet=neu') => render(<MemoryRouter initialEntries={[url]}><PrintPage /></MemoryRouter>);
const q = (c: HTMLElement, sel: string) => c.querySelector(sel) as HTMLElement;
const inp = (label: string) => document.body.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement;
const texts = (d: LabelDoc) => d.elements.flatMap((e) => (e.type === 'text' ? [e.text] : []));
const reset = () => {
  localStorage.clear();
  assetStore.set(() => ({ sites: [], assets: [], counters: {} }));
  printerStore.set(() => ({ profiles: [], defaults: {} }));
  jobStore.set(() => []);
  devPrefStore.set(() => normalizePrefs({}));
};
beforeEach(reset);
afterEach(() => { cleanup(); desk(undefined); });

const DATA = { ...DEV_EXAMPLE, name: 'Akku-Bohrschrauber', inventarnr: '017', code: 'W-0001', hersteller: 'Makita', modell: 'DDF484', seriennummer: '0012345', kaufdatum: '18.09.2025', garantie: '17.09.2028', standort: 'Regal 2', kategorie: 'Elektrowerkzeug', garantienr: '', qr: 'FOS:inv:ger_x' };

describe('Geräte-Etikett: Anordnung aus den gewählten Angaben', () => {
  it('nur gewählte und ausgefüllte Angaben; Hersteller und Modell in einer Zeile', () => {
    const l = deviceLayout(['name', 'inventarnr', 'hersteller', 'modell', 'garantienr'], DATA, 'e62x29', true);
    const d = resolve(l.template.doc, DATA);
    expect(texts(d)).toEqual(['Akku-Bohrschrauber', 'Nr. 017', 'Makita DDF484']);
    expect(l.empty).toEqual(['garantienr']);
    expect(l.dropped).toEqual([]);
    expect(d.elements.find((e) => e.type === 'qr')).toMatchObject({ data: 'FOS:inv:ger_x' });
    expect(texts(d).join(' ')).not.toMatch(/\{\{/);
  });
  it('Inventarnummer und Kennung nicht doppelt, wenn es keine eigene Nummer gibt', () => {
    const l = deviceLayout(['name', 'inventarnr', 'code'], { ...DATA, inventarnr: 'W-0001' }, 'e62x29', false);
    expect(texts(resolve(l.template.doc, DATA))).toEqual(['Akku-Bohrschrauber', 'Nr. W-0001']);
  });
  it('zu viele Angaben: kurze zusammenlegen, sonst weglassen und melden', () => {
    const all: DevField[] = ['name', 'inventarnr', 'hersteller', 'modell', 'seriennummer', 'kaufdatum', 'garantie', 'standort'];
    const l = deviceLayout(all, DATA, 'e62x29', false);
    expect(linesFor('e62x29')).toBe(4);
    expect(l.merged).toBe(true);
    expect(texts(resolve(l.template.doc, DATA))).toHaveLength(4);
    expect([...l.shown, ...l.dropped].sort()).toEqual([...all].sort());
    // mit QR-Code: nie stärker als 15 % gestaucht und nie kleiner als die Mindestschrift – sonst weglassen und melden
    const withQr = deviceLayout(all, DATA, 'e62x29', true);
    expect(withQr.squeeze).toBeLessThanOrEqual(1.15);
    expect([...withQr.shown, ...withQr.dropped].sort()).toEqual([...all].sort());
    for (const e of withQr.template.doc.elements) if (e.type === 'text') expect(e.size).toBeGreaterThanOrEqual(MIN_PT);
    // Kauf und Garantie kommen zusammen
    expect(texts(resolve(l.template.doc, DATA))).toContain('Kauf 18.09.2025 · Garantie bis 17.09.2028');
    // großes Etikett: alles einzeln
    const big = deviceLayout(all, DATA, 'e100x100', true);
    expect(big.merged).toBe(false);
    // Ruhezone: Text endet mindestens 4 Module vor dem QR-Code
    const qr = big.template.doc.elements.find((e) => e.type === 'qr')!;
    for (const e of big.template.doc.elements) if (e.type === 'text' && e.x < qr.x) expect(e.x + (e.w ?? 0)).toBeLessThanOrEqual(qr.x - (4 * (qr.type === 'qr' ? qr.size : 0)) / 25 + 0.01);
    expect(big.dropped).toEqual([]);
    // schmales Band: zwei Zeilen
    const band = deviceLayout(all, DATA, 'band12', false);
    expect(texts(resolve(band.template.doc, DATA)).length).toBeLessThanOrEqual(2);
    expect(band.dropped.length).toBeGreaterThan(0);
  });
  it('Band: Länge wächst mit dem Text, QR nur, wo er Platz hat', () => {
    const short = deviceLayout(['name'], { ...DATA, name: 'Säge' }, 'band24', true);
    const long = deviceLayout(['name', 'hersteller', 'modell'], { ...DATA, name: 'Akku-Kombihammer mit Absaugung' }, 'band24', true);
    expect(long.template.doc.w).toBeGreaterThan(short.template.doc.w);
    expect(long.squeeze).toBeLessThanOrEqual(1);
    expect(long.qrShown).toBe(true);
    expect(deviceLayout(['name'], DATA, 'band9', true)).toMatchObject({ qrWanted: true, qrShown: false });
  });
  it('eingetippte geschweifte Klammern lösen keine Platzhalter aus', () => {
    const l = deviceLayout(['name'], { ...DATA, name: 'Test {{code}}' }, 'e62x29', false);
    expect(texts(resolve(l.template.doc, DATA))[0]).not.toContain('W-0001');
  });
  it('Format passend zum P-touch, Garantie-Knöpfe, gemerkte Auswahl prüft Werte', () => {
    expect(defaultDevFormat({ profiles: [], defaults: {} })).toBe('e62x29');
    const pt = emptyProfile({ name: 'PT', adapter: 'ptouch-win', ptTape: 18 });
    expect(defaultDevFormat({ profiles: [pt], defaults: {} })).toBe('band18');
    expect(plusYears('2025-09-18', 3)).toBe('2028-09-18');
    expect(plusYears('2024-02-29', 1)).toBe('2025-02-28');
    expect(normalizePrefs({ fields: ['name', 'quatsch', 'name'], format: 'band99', qr: 'ja', qrMode: 'x' })).toEqual({ fields: ['name'], format: '', qr: true, qrMode: 'kennung' });
  });
  it('Web-Adresse im QR-Code führt beim Scannen ebenfalls zum Gerät', () => {
    const a = addAsset('werkzeug', 'Flex', null, { warrantyUntil: '2030-01-01' });
    const url = assetUrl(a.id, 'https://example.org/werkstatt');
    const hit = resolveScan(url);
    expect(hit).toMatchObject({ kind: 'inv', path: `/inventar?id=${a.id}` });
    expect(resolveScan(identOf('inv', a.id))).toMatchObject({ kind: 'inv' });
  });
});

describe('Geräte-Etikett: Oberfläche im Druckmodul', () => {
  it('Startseite des Druckens bietet „Neues Gerät anlegen“; leere Inventar-Vorlage verweist hierher statt ins Inventar', () => {
    const a = show('/drucken');
    expect(q(a.container, '[data-device-label-start]').getAttribute('href')).toContain('geraet=neu');
    cleanup();
    const b = show('/drucken?vorlage=lib-werkzeug-qr-e62x29');
    expect(q(b.container, '[data-device-label-new]')).toBeTruthy();
  });

  it('eintragen → Vorschau live → Angaben antippen → speichern und drucken → steht im Inventar, QR führt dorthin', async () => {
    const html = vi.fn(async () => ({ state: 'uebergeben' }));
    desk({ print: { html } });
    saveProfile(emptyProfile({ name: 'Brother', adapter: 'windows', deviceName: 'Brother QL-820NWB' }));
    const { container } = show();
    // leer: Beispiel, Drucken gesperrt
    expect(q(container, '[data-print-example]')).toBeTruthy();
    fireEvent.click(q(container, '[data-dl-kind="messgeraet"]'));
    expect((q(container, '[data-print-go]') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(q(container, '[data-dl-preset="normal"]'));
    fireEvent.change(inp('Bezeichnung'), { target: { value: 'Akku-Bohrschrauber' } });
    const preview = () => q(container, '[data-label-preview]').innerHTML;
    expect(preview()).toContain('Akku-Bohrschrauber');
    expect(preview()).toContain('Nr. M-0001'); // noch keine eigene Nummer: Kennung
    fireEvent.click(q(container, '[data-dl-next-no]'));
    fireEvent.change(inp('Hersteller'), { target: { value: 'Makita' } });
    fireEvent.change(inp('Modell'), { target: { value: 'DDF484' } });
    fireEvent.change(inp('Seriennummer'), { target: { value: 'SN-778' } });
    fireEvent.change(inp('Kaufdatum'), { target: { value: '2025-09-18' } });
    fireEvent.click(q(container, '[data-dl-years="3"]'));
    expect((inp('Garantie bis') as HTMLInputElement).value).toBe('2028-09-18');
    expect(preview()).toContain('Nr. 001');
    expect(preview()).toContain('Makita DDF484');
    expect(preview()).not.toContain('SN-778'); // „Normal“ ohne Seriennummer
    fireEvent.click(q(container, '[data-dl-field="seriennummer"]'));
    fireEvent.click(q(container, '[data-dl-field="garantie"]'));
    expect(preview()).toContain('SN SN-778');
    expect(preview()).toContain('Garantie bis 18.09.2028');
    expect(assetStore.get().assets).toHaveLength(0); // erst beim Speichern
    fireEvent.click(q(container, '[data-print-go]'));
    await waitFor(() => expect(container.querySelector('[data-print-status="uebergeben"]')).toBeTruthy());
    const saved = assetStore.get().assets;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ kind: 'messgeraet', name: 'Akku-Bohrschrauber', inventoryNo: '001', manufacturer: 'Makita', model: 'DDF484', serial: 'SN-778', purchaseDate: '2025-09-18', warrantyUntil: '2028-09-18' });
    expect(html).toHaveBeenCalledTimes(1);
    // gedruckt wird der QR-Code mit der echten Kennung des gespeicherten Geräts
    const doc = jobStore.get()[0].docs[0];
    expect(doc.elements.find((e) => e.type === 'qr')).toMatchObject({ data: identOf('inv', saved[0].id) });
    expect(q(container, '[data-dl-open]').getAttribute('href')).toBe(`/inventar?id=${saved[0].id}`);
    // Scannen zeigt Garantie und führt ins Inventar
    const hit = resolveScan(identOf('inv', saved[0].id));
    expect(hit).toMatchObject({ path: `/inventar?id=${saved[0].id}` });
    expect('details' in hit && hit.details?.some(([k, v]) => k === 'Garantie bis' && v.startsWith('18.09.2028'))).toBe(true);
    // noch einmal drucken legt kein zweites Gerät an; Änderungen gehen ins Inventar
    fireEvent.change(inp('Standort'), { target: { value: 'Regal 2' } });
    expect(assetStore.get().assets[0].location).toBe('Regal 2');
    fireEvent.click(q(container, '[data-print-go]'));
    await waitFor(() => expect(html).toHaveBeenCalledTimes(2));
    expect(assetStore.get().assets).toHaveLength(1);
    // nächstes Gerät: Nummer zählt hoch, Hersteller bleibt
    fireEvent.click(q(container, '[data-dl-next]'));
    expect((inp('Inventarnummer') as HTMLInputElement).value).toBe('002');
    expect((inp('Hersteller') as HTMLInputElement).value).toBe('Makita');
    expect((inp('Bezeichnung') as HTMLInputElement).value).toBe('');
  });

  it('ohne Bezeichnung oder mit vergebener Nummer wird nicht gespeichert', () => {
    addAsset('werkzeug', 'Alt', null, { inventoryNo: '017' });
    const { container } = show();
    fireEvent.click(q(container, '[data-dl-kind="anlage"]'));
    fireEvent.change(inp('Hersteller'), { target: { value: 'Bosch' } });
    fireEvent.click(q(container, '[data-dl-save]'));
    expect(q(container, '[data-dl-error]').textContent).toContain('Bezeichnung');
    fireEvent.change(inp('Bezeichnung'), { target: { value: 'Flex' } });
    fireEvent.change(inp('Inventarnummer'), { target: { value: '017' } });
    fireEvent.click(q(container, '[data-dl-save]'));
    expect(q(container, '[data-dl-error]').textContent).toContain('017');
    expect(assetStore.get().assets).toHaveLength(1);
    fireEvent.change(inp('Inventarnummer'), { target: { value: '018' } });
    fireEvent.click(q(container, '[data-dl-save]'));
    expect(assetStore.get().assets).toHaveLength(2);
    expect(q(container, '[data-dl-saved]')).toBeTruthy();
  });

  it('Werkzeug: derselbe Assistent wie in „Werkstatt & Lager“; danach Etikett mit Kurzname statt Hersteller und Modell', () => {
    const { container } = show();
    const wiz = q(container, '[data-tool-wizard]');
    expect(wiz).toBeTruthy();
    expect(container.querySelector('[data-dl-save]')).toBeNull();
    fireEvent.change(wiz.querySelector('input[placeholder="z. B. Makita"]')!, { target: { value: 'Bosch Professional' } });
    fireEvent.change(wiz.querySelector('input[placeholder="z. B. Akku-Bohrschrauber"]')!, { target: { value: 'Kantenfräse' } });
    fireEvent.change(wiz.querySelector('input[placeholder="z. B. DDF485"]')!, { target: { value: 'GKF 18V-8' } });
    fireEvent.click(wiz.querySelector('[data-power="akku"]')!);
    fireEvent.click(wiz.querySelector('[data-entry-save]')!);
    const made = assetStore.get().assets;
    expect(made).toHaveLength(1);
    expect(made[0].name).toContain('GKF 18V-8');
    expect(labelName(made[0])).toBe('Kantenfräse');
    expect(q(container, '[data-dl-saved]')).toBeTruthy();
    const html = q(container, '[data-label-preview]').innerHTML;
    expect(html).toContain('Kantenfräse');
    expect(html).not.toContain('GKF');
    expect(html).not.toContain('Bosch');
    // eigener Kurzname
    fireEvent.change(inp('Kurzname fürs Etikett'), { target: { value: 'Fräse klein' } });
    expect(q(container, '[data-label-preview]').innerHTML).toContain('Fräse klein');
    expect(assetStore.get().assets[0].labelName).toBe('Fräse klein');
  });

  it('vorhandenes Gerät wählen und mit eigenen Angaben drucken', () => {
    const a = addAsset('messgeraet', 'Multimeter', null, { manufacturer: 'Fluke', model: '87V', serial: '123' });
    const { container } = show('/drucken?geraet=vorhanden');
    fireEvent.click(q(container, `[data-dl-pick="${a.id}"]`));
    expect(q(container, '[data-dl-saved]')).toBeTruthy();
    fireEvent.click(q(container, '[data-dl-preset="kurz"]'));
    const html = q(container, '[data-label-preview]').innerHTML;
    expect(html).toContain('Multimeter');
    expect(html).not.toContain('Fluke');
    fireEvent.click(q(container, '[data-dl-preset="voll"]'));
    expect(q(container, '[data-label-preview]').innerHTML).toContain('SN 123');
  });
});
