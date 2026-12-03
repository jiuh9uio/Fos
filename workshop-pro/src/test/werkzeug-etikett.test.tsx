// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { EMPTY_ENTRY, entryAssets, entryProblem, inventoryNumbers, type ToolEntry } from '../calc/toolBatteries';
import { addAsset, assetByInventoryNo, assetStore, nextInventoryNo, updateAsset } from '../store/assets';
import { emptyProfile, printerStore } from '../print/printers';
import { quickLabelPath, quickTemplate } from '../print/quickLabel';
import { LIBRARY } from '../print/library';
import { identOf, resolveScan } from '../store/ident';
import { addArticle, stockStore } from '../store/stock';
import { records, SOURCE_FIELDS } from '../print/sources';
import { resolve } from '../print/model';

const entry = (p: Partial<ToolEntry>): ToolEntry => ({ ...EMPTY_ENTRY, ...p });
const reset = () => {
  localStorage.clear();
  assetStore.set(() => ({ sites: [], assets: [], counters: {} }));
  printerStore.set(() => ({ profiles: [], defaults: {} }));
};

describe('Inventarnummer, Garantie und QR-Etikett: Logik', () => {
  beforeEach(reset);

  it('nächste freie Inventarnummer behält führende Nullen und überspringt vergebene', () => {
    expect(nextInventoryNo([])).toBe('001');
    const a = addAsset('werkzeug', 'A', null, { inventoryNo: '016' });
    addAsset('werkzeug', 'B', null, { inventoryNo: '017' });
    addAsset('werkzeug', 'C', null, { inventoryNo: 'K-9' });
    const all = assetStore.get().assets;
    expect(nextInventoryNo(all)).toBe('018');
    expect(nextInventoryNo(all, '015')).toBe('018');
    expect(nextInventoryNo(all, 'K-9')).toBe('K-10');
    expect(assetByInventoryNo(all, ' 017 ')?.name).toBe('B');
    expect(assetByInventoryNo(all, '016', a.id)).toBeUndefined();
    expect(inventoryNumbers('016', 3, ['017'])).toEqual(['016', '018', '019']);
    expect(inventoryNumbers('', 2, [])).toEqual(['', '']);
  });

  it('Prüfung: vergebene Nummer, Datum und Garantie vor Kauf', () => {
    addAsset('werkzeug', 'Sauger', null, { inventoryNo: '017' });
    const all = assetStore.get().assets;
    const ok = entry({ brand: 'Festool', type: 'Absaugmobil', power: 'kabel' });
    expect(entryProblem({ ...ok, inventoryNo: '017' }, all)).toMatch(/017/);
    expect(entryProblem({ ...ok, inventoryNo: '018', purchaseDate: '2025-09-18', warrantyUntil: '2024-01-01' }, all)).toMatch(/Garantie/);
    expect(entryProblem({ ...ok, inventoryNo: '018', purchaseDate: '2025-09-18', warrantyUntil: '2028-09-17' }, all)).toBeNull();
  });

  it('mehrere Akkus bekommen fortlaufende Nummern, Kauf- und Garantiedaten', () => {
    const list = entryAssets(entry({ kind: 'akku', brand: 'Bosch', system: 'Bosch Professional 18 V', count: 2, inventoryNo: '020', purchaseDate: '2025-09-18', warrantyUntil: '2028-09-17' }), []);
    expect(list.map((x) => x.extra.inventoryNo)).toEqual(['020', '021']);
    expect(list[0].extra).toMatchObject({ purchaseDate: '2025-09-18', warrantyUntil: '2028-09-17' });
    expect(list[0].extra.warrantyNo).toBeUndefined();
  });

  it('Vorlage passt zum Standarddrucker: P-touch 24 mm → Band 24, sonst 62 × 29 mm', () => {
    expect(quickTemplate('inv')).toBe('lib-werkzeug-qr-e62x29');
    printerStore.set(() => ({ profiles: [emptyProfile({ id: 'pt', name: 'P-touch', adapter: 'ptouch-win', ptTape: 24 })], defaults: {} }));
    expect(quickTemplate('inv')).toBe('lib-werkzeug-qr-band24');
    expect(quickTemplate('art')).toBe('lib-artikel-qr-band24');
    expect(quickLabelPath('inv', ['a', 'b'])).toBe('/drucken?vorlage=lib-werkzeug-qr-band24&saetze=a,b');
    for (const id of ['lib-werkzeug-qr-e62x29', 'lib-artikel-qr-e62x29']) expect(LIBRARY.some((t) => t.id === id)).toBe(true);
  });

  it('Etikett zeigt die eigene Inventarnummer (nicht die fortlaufende Druck-Nummer) und den Scan-Inhalt', () => {
    const a = addAsset('werkzeug', 'Sauger', null, { inventoryNo: '017' });
    const b = addAsset('werkzeug', 'Hammer');
    const t = LIBRARY.find((x) => x.id === 'lib-werkzeug-qr-e62x29')!;
    const texts = (id: string) => {
      const doc = resolve(t.doc, records('inventar').find((r) => r.id === id)!.data, 4, 1);
      return { text: doc.elements.flatMap((e) => (e.type === 'text' ? [e.text] : [])), qr: doc.elements.flatMap((e) => (e.type === 'qr' ? [e.data] : [])) };
    };
    expect(texts(a.id).text).toContain('Nr. 017');
    expect(texts(a.id).qr).toEqual([identOf('inv', a.id)]);
    expect(texts(b.id).text).toContain(`Nr. ${b.code}`);
    // reservierte Platzhalter dürfen keine Datenfelder sein
    for (const f of Object.values(SOURCE_FIELDS).flat()) expect(['nr', 'datum']).not.toContain(f);
  });

  it('Scan des QR-Inhalts zeigt die Eckdaten des Werkzeugs', () => {
    const a = addAsset('werkzeug', 'Festool Absaugmobil', null, { category: 'Elektrowerkzeug', manufacturer: 'Festool', model: '10487030', serial: '123', inventoryNo: '017', purchaseDate: '2025-09-18', warrantyUntil: '2000-01-01', warrantyNo: '9811' });
    const hit = resolveScan(identOf('inv', a.id));
    if ('error' in hit) throw new Error(hit.error);
    expect(hit.path).toBe(`/inventar?id=${a.id}`);
    const d = Object.fromEntries(hit.details ?? []);
    expect(d).toMatchObject({ Inventarnummer: '017', 'Modell / Teilenummer': '10487030', Seriennummer: '123', Kaufdatum: '18.09.2025', Garantienummer: '9811' });
    expect(d['Garantie bis']).toBe('01.01.2000 (abgelaufen)');
    updateAsset(a.id, { inventoryNo: '' });
    const h2 = resolveScan(identOf('inv', a.id));
    expect('error' in h2 ? [] : (h2.details ?? []).map(([k]) => k)).not.toContain('Inventarnummer');
  });
});

describe('Inventarnummer, Garantie und QR-Etikett: Oberfläche', () => {
  beforeEach(reset);
  afterEach(() => { cleanup(); window.location.hash = ''; });

  it('Werkzeug mit Inventarnummer anlegen → „Etikett drucken“ öffnet das Druckmodul mit QR-Vorlage', async () => {
    window.location.hash = '#/inventar?neu=werkzeug';
    const a = render(<App />);
    const wiz = await waitFor(() => { const w = a.container.querySelector('[data-tool-wizard]'); expect(w).toBeTruthy(); return w!; }, { timeout: 5000 });
    fireEvent.change(a.getByPlaceholderText('z. B. Makita'), { target: { value: 'Bosch Professional' } });
    fireEvent.change(a.getByPlaceholderText('z. B. Akku-Bohrschrauber'), { target: { value: 'Staubsauger' } });
    fireEvent.click(wiz.querySelector('[data-power="kabel"]')!);
    fireEvent.click(wiz.querySelector('[data-next-inv]')!);
    expect((a.getByLabelText('Inventarnummer') as HTMLInputElement).value).toBe('001');
    fireEvent.change(a.getByLabelText('Inventarnummer'), { target: { value: '017' } });
    fireEvent.change(a.getByLabelText('Kaufdatum'), { target: { value: '2025-09-18' } });
    fireEvent.change(a.getByLabelText('Garantie bis'), { target: { value: '2028-09-17' } });
    fireEvent.click(wiz.querySelector('[data-entry-save]')!);
    await waitFor(() => expect(assetStore.get().assets).toHaveLength(1));
    const made = assetStore.get().assets[0];
    expect(made).toMatchObject({ inventoryNo: '017', purchaseDate: '2025-09-18', warrantyUntil: '2028-09-17', manufacturer: 'Bosch Professional' });
    // nächste Nummer steht schon drin
    expect((a.getByLabelText('Inventarnummer') as HTMLInputElement).value).toBe('018');
    fireEvent.click(await a.findByText('Etikett mit QR-Code drucken'));
    await waitFor(() => expect(window.location.hash).toBe(`#/drucken?vorlage=lib-werkzeug-qr-e62x29&satz=${made.id}`));
    await waitFor(() => expect(a.container.textContent).toContain('Nr. 017'), { timeout: 5000 });
    expect(a.container.textContent).not.toMatch(/\{\{/);
  });

  it('Lagerartikel: Knopf „Etikett mit QR-Code“ führt zur Artikel-Vorlage', async () => {
    const art = addArticle('Spax 4 × 40');
    stockStore.set((s) => ({ ...s, articles: s.articles.map((x) => (x.id === art.id ? { ...x, category: 'Schrauben' } : x)) }));
    window.location.hash = `#/lager?artikel=${art.id}`;
    const a = render(<App />);
    const btn = await waitFor(() => { const b = a.container.querySelector('[data-art-print-qr]'); expect(b).toBeTruthy(); return b!; }, { timeout: 5000 });
    fireEvent.click(btn);
    await waitFor(() => expect(window.location.hash).toBe(`#/drucken?vorlage=lib-artikel-qr-e62x29&satz=${art.id}`));
    await waitFor(() => expect(a.container.textContent).toContain('Spax 4 × 40'), { timeout: 5000 });
  });
});
