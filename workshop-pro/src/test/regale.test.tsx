// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { binLabels, binQrText, resizeBins, type Bin } from '../calc/shelves';
import { addDepot, addShelf, findBin, shelfStore, updateBin } from '../store/shelves';
import { addArticle, stockStore, updateArticle } from '../store/stock';
import { identOf, parseIdent, resolveScan } from '../store/ident';
import { records } from '../print/sources';
import { LIBRARY } from '../print/library';
import { quickLabelPath } from '../print/quickLabel';
import StockPage from '../modules/StockPage';
import { sizeText } from '../modules/ShelvesTab';
import { ptouchProfile } from '../modules/print/PtouchSetup';
import { resolve } from '../print/model';
import { emptyProfile } from '../print/printers';
import { validateDoc } from '../print/validate';

const reset = () => { shelfStore.set({ depots: [] }); stockStore.set({ articles: [], movements: [], counter: 0 }); localStorage.clear(); };
afterEach(() => { cleanup(); reset(); vi.restoreAllMocks(); });

describe('Fächer zählen und umbauen', () => {
  it('eine Ebene: 1 … N; mehrere Ebenen: A1 … (A = oben)', () => {
    expect(binLabels(1, 4)).toEqual(['1', '2', '3', '4']);
    expect(binLabels(2, 3)).toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
    expect(binLabels(0, 0)).toEqual(['1']);
    expect(binLabels(99, 99).length).toBe(26 * 40);
    expect(sizeText(1, 4)).toBe('4 Fächer: 1 … 4');
    expect(sizeText(3, 4)).toBe('3 Ebenen × 4 = 12 Fächer: A1 … C4');
    expect(sizeText(1, 1)).toBe('1 Fach: 1');
  });
  it('Größe ändern: gleiche Bezeichnung behält Inhalt und Kennung; wegfallende Fächer mit Inhalt werden gemeldet', () => {
    let n = 0;
    const bins: Bin[] = binLabels(1, 4).map((label) => ({ id: `f${label}`, label, contents: label === '4' ? 'Dübel' : label === '1' ? 'Spax' : '', note: '' }));
    const r = resizeBins(bins, 1, 2, () => `neu${++n}`);
    expect(r.bins.map((b) => b.id)).toEqual(['f1', 'f2']);
    expect(r.lost.map((b) => b.label)).toEqual(['4']);
    const g = resizeBins(bins, 1, 6, () => `neu${++n}`);
    expect(g.bins.map((b) => b.label)).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(g.bins[0]).toMatchObject({ id: 'f1', contents: 'Spax' });
    expect(g.lost).toEqual([]);
  });
});

describe('QR-Code des Fachs', () => {
  it('lesbarer Text in einer Zeile, gekürzt, Kennung am Ende', () => {
    const d = addDepot('Werkstatt'), s = addShelf(d.id, 'Regal Schrauben', 1, 3);
    updateBin(s.bins[0].id, { contents: 'Spax 4 × 40\nSpax 5 × 60\n\nUnterlegscheiben M6' });
    const { depot, shelf, bin } = findBin(s.bins[0].id)!;
    const t = binQrText(depot, shelf, bin, identOf('fach', bin.id));
    expect(t).not.toMatch(/[\r\n]/);
    expect(t.startsWith('Werkstatt › Regal Schrauben › Fach 1')).toBe(true);
    expect(t).toContain('Spax 4 × 40, Spax 5 × 60, Unterlegscheiben M6');
    expect(t.endsWith(`FOS:fach:${bin.id}`)).toBe(true);
    updateBin(bin.id, { contents: 'X'.repeat(500) });
    const long = binQrText(depot, shelf, findBin(bin.id)!.bin, identOf('fach', bin.id));
    expect(long.length).toBeLessThan(220);
    expect(long.endsWith(`FOS:fach:${bin.id}`)).toBe(true);
  });
  it('Scannen: ganzer QR-Text wird erkannt und zeigt den aktuellen Inhalt und Artikel im Fach', () => {
    const d = addDepot('Werkstatt'), s = addShelf(d.id, 'Regal Schrauben', 2, 2), bin = s.bins[1];
    updateBin(bin.id, { contents: 'Spax 4 × 40', note: 'Nachschub im Keller' });
    const a = addArticle('Spax 4 × 40 (Karton)');
    updateArticle(a.id, { binId: bin.id, unit: 'Pck.' });
    const qr = records('lager').find((r) => r.id === `fach:${bin.id}`)!.data.kennung;
    expect(parseIdent(qr)).toMatchObject({ kind: 'fach', value: bin.id });
    updateBin(bin.id, { contents: 'Spax 4 × 40\nSpax 4 × 50' }); // nach dem Druck geändert
    const hit = resolveScan(qr);
    if ('error' in hit) throw new Error(hit.error);
    expect(hit.title).toBe('Regal Schrauben · Fach A2');
    expect(hit.path).toBe(`/inventar?reiter=lager&tab=regale&fach=${bin.id}`);
    const txt = JSON.stringify(hit.details);
    expect(txt).toContain('Spax 4 × 50');
    expect(txt).toContain('Spax 4 × 40 (Karton)');
    expect(txt).toContain('Nachschub im Keller');
    expect(resolveScan('Werkstatt › X · FOS:fach:fach_gibtsnicht')).toHaveProperty('error');
  });
  it('Druck: Datensätze je Fach und Vorlage in allen Formaten', () => {
    const d = addDepot('Keller'), s = addShelf(d.id, 'Regal 1', 1, 2);
    updateBin(s.bins[0].id, { contents: 'Kabelbinder' });
    const r = records('lager').find((x) => x.id === `fach:${s.bins[0].id}`)!;
    expect(r.data).toMatchObject({ name: 'Fach 1', lagerplatz: 'Keller › Regal 1', inhalt: 'Kabelbinder' });
    for (const f of ['band24', 'e50x25', 'e62x29', 'e100x50']) expect(LIBRARY.some((t) => t.id === `lib-fach-qr-${f}`), f).toBe(true);
    expect(quickLabelPath('fach', s.bins.map((b) => `fach:${b.id}`))).toBe(`/drucken?vorlage=lib-fach-qr-band24&saetze=${s.bins.map((b) => encodeURIComponent(`fach:${b.id}`)).join(',')}`);
  });
});

function Where() { const l = useLocation(); return <p data-where>{l.pathname}{l.search}</p>; }
const app = (url: string) => render(<MemoryRouter initialEntries={[url]}><Routes><Route path="/inventar" element={<StockPage />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>);

describe('Reiter „Regale & Fächer“', () => {
  it('Lager anlegen → Regal mit Fächern → Inhalt eintragen → Etikett drucken', () => {
    const v = app('/inventar?reiter=lager&tab=regale');
    expect(v.container.textContent).toContain('So geht es');
    fireEvent.change(v.getByLabelText('Name des neuen Lagers'), { target: { value: 'Werkstatt' } });
    fireEvent.click(v.container.querySelector('[data-add-depot]')!);
    expect(shelfStore.get().depots.map((d) => d.name)).toEqual(['Werkstatt']);
    fireEvent.change(v.getByLabelText('Name des Regals'), { target: { value: 'Regal Schrauben' } });
    fireEvent.change(v.getByLabelText('Fächer'), { target: { value: '4' } });
    expect(v.container.querySelector('[data-new-shelf]')!.textContent).toContain('4 Fächer: 1 … 4');
    fireEvent.submit(v.container.querySelector('[data-new-shelf]')!);
    expect(v.container.querySelectorAll('[data-bin]').length).toBe(4);
    fireEvent.click(v.container.querySelector('[data-bin="2"]')!);
    fireEvent.change(v.getByLabelText('Inhalt Fach 2'), { target: { value: 'Spax 4 × 40\nSpax 5 × 60' } });
    expect(v.container.querySelector('[data-bin="2"]')!.textContent).toContain('Spax 4 × 40, Spax 5 × 60');
    const bin = shelfStore.get().depots[0].shelves[0].bins[1];
    fireEvent.click(v.container.querySelector('[data-bin-print]')!);
    expect(v.container.querySelector('[data-where]')!.textContent).toBe(`/drucken?vorlage=lib-fach-qr-band24&satz=${encodeURIComponent(`fach:${bin.id}`)}`);
  });
  it('Scan-Link öffnet das Fach; Artikel lässt sich dem Fach zuordnen', () => {
    const d = addDepot('Werkstatt'), s = addShelf(d.id, 'Regal A', 1, 3), a = addArticle('Holzdübel 8 mm');
    const v = app(`/inventar?reiter=lager&tab=regale&fach=${s.bins[2].id}`);
    expect(v.container.querySelector(`[data-bin-editor="${s.bins[2].id}"]`)).not.toBeNull();
    cleanup();
    const w = app(`/inventar?reiter=lager&artikel=${a.id}`);
    if (!w.queryByLabelText('Fach im Regal')) fireEvent.click(w.getByText('Holzdübel 8 mm'));
    fireEvent.change(w.getByLabelText('Fach im Regal'), { target: { value: s.bins[2].id } });
    expect(stockStore.get().articles[0]).toMatchObject({ binId: s.bins[2].id, location: 'Werkstatt › Regal A › Fach 3' });
  });
  it('Verkleinern mit Inhalt fragt nach', () => {
    const d = addDepot('Werkstatt'), s = addShelf(d.id, 'Regal A', 1, 3);
    updateBin(s.bins[2].id, { contents: 'Leim' });
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const v = app('/inventar?reiter=lager&tab=regale');
    fireEvent.click(v.getByText('Regal ändern'));
    fireEvent.change(v.getAllByLabelText('Fächer')[0], { target: { value: '2' } });
    fireEvent.click(v.getByText('Größe übernehmen'));
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('Fach 3'));
    expect(shelfStore.get().depots[0].shelves[0].bins.length).toBe(3);
  });
});

describe('Fach-Etikett: QR-Code bleibt druckbar', () => {
  it('mit langem Inhalt (QR wird dichter) keine Fehler bei 203 dpi und auf dem P-touch 24 mm', () => {
    const d = addDepot('Werkstatt Hauptgebäude'), s = addShelf(d.id, 'Schwerlastregal Schrauben links', 3, 10);
    updateBin(s.bins[0].id, { contents: Array.from({ length: 12 }, (_, i) => `Spanplattenschraube 4 × ${30 + i * 10}`).join('\n') });
    const rec = records('lager').find((x) => x.id === `fach:${s.bins[0].id}`)!;
    const label = emptyProfile({ dpi: 203 }), pt24 = ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 24 });
    const out: string[] = [];
    for (const t of LIBRARY.filter((x) => x.id.startsWith('lib-fach-qr-'))) {
      const doc = resolve(t.doc, rec.data);
      for (const i of validateDoc(doc, t.id.endsWith('band24') ? pt24 : label)) if (i.level === 'fehler') out.push(`${t.id}: ${i.text}`);
    }
    expect(out).toEqual([]);
  });
});
