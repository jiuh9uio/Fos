import { describe, expect, it } from 'vitest';
import { bandLines, FORMATS } from '../print/library';
import { packScrewLines, rowsOf, SCREW_PRESETS, screwFields, type ScrewPart } from '../print/screwPresets';

const P = (text: string, id: ScrewPart, short = text) => ({ id, text, short });

describe('Schrauben-Etikett – was draufsteht', () => {
  it('Zeilen je Format', () => {
    expect(bandLines(FORMATS.band6)).toBe(1); expect(bandLines(FORMATS.band9)).toBe(2); expect(bandLines(FORMATS.band12)).toBe(2);
    expect(bandLines(FORMATS.band18)).toBe(3); expect(bandLines(FORMATS.band24)).toBe(3); expect(bandLines(FORMATS.e50x25)).toBe(3);
  });
  it('reicht der Platz, bekommt jede Angabe ihre Zeile', () => {
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb')], 3)).toEqual(['4 × 40', 'Spanplattenschraube', 'TX20']);
    expect(packScrewLines('4 × 40', [P('TX20', 'antrieb')], 2)).toEqual(['4 × 40', 'TX20']);
    expect(packScrewLines('4 × 40', [], 1)).toEqual(['4 × 40']);
  });
  it('reicht er nicht, rückt der Antrieb neben die Größe – nichts fällt weg', () => {
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb')], 2)).toEqual(['4 × 40 · TX20', 'Spanplattenschraube']);
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb')], 1)).toEqual(['4 × 40 · TX20 · Spanplattenschraube']);
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb'), P('Hartholz Ø 2,5–3 mm', 'vorbohren', 'Ø 2,5')], 3)).toEqual(['4 × 40 · TX20', 'Spanplattenschraube', 'Ø 2,5']);
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb'), P('lang', 'vorbohren', 'Ø 2,5')], 2)).toEqual(['4 × 40 · TX20', 'Spanplattenschraube · Ø 2,5']);
    expect(packScrewLines('4 × 40', [P('', 'antrieb'), P('Spanplattenschraube', 'art')], 2)).toEqual(['4 × 40', 'Spanplattenschraube']);
  });
  it('Felder der Vorlage: ohne Angabe wie bisher; mit Auswahl nach Zeilenzahl', () => {
    const p = SCREW_PRESETS.find((x) => x.tool && rowsOf(x).length > 0)!;
    const s = rowsOf(p)[0].sizes[0];
    const old = screwFields('schraube', p, [s]);
    expect(screwFields('schraube', p, [s], '', undefined, { show: ['art', 'antrieb'], lines: 3 })).toEqual(old);
    const two = screwFields('schraube', p, [s], '', undefined, { show: ['art', 'antrieb'], lines: 2 });
    expect(two.zeile3).toBe('');
    if (old.zeile3) { expect(two.text.startsWith(`${old.text} · `)).toBe(true); expect(two.zeile2).toBe(old.zeile2); }
    const only = screwFields('schraube', p, [s], '', undefined, { show: ['antrieb'], lines: 2 });
    expect(only).toEqual({ text: old.text, zeile2: old.zeile3, zeile3: '' });
    expect(screwFields('schraube', p, [s], '', undefined, { show: [], lines: 3 })).toEqual({ text: old.text, zeile2: '', zeile3: '' });
  });
});

import { afterEach } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BATCH_MAX, DESIGN_PARTS, toggleSize } from '../print/screwPresets';
import PrintPage from '../modules/PrintPage';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('Schrauben – Angaben je Vorlage und Sammeldruck', () => {
  it('jede Schrauben-Vorlage ohne Tabelle hat wählbare Angaben; Vorgabe ist Teil der Auswahl', () => {
    expect(Object.keys(DESIGN_PARTS).sort()).toEqual(['duebel', 'magazin', 'schraube', 'schraube-qr', 'sortiment']);
    for (const d of Object.values(DESIGN_PARTS)) for (const id of d.on) expect(d.parts).toContain(id);
  });
  it('Dübel und Sortiment: Angaben abwählbar, Vorgabe wie bisher', () => {
    const anchor = SCREW_PRESETS.find((x) => x.drill === 'kunststoff')!, s = rowsOf(anchor)[0].sizes[0];
    const old = screwFields('duebel', anchor, [s]);
    expect(screwFields('duebel', anchor, [s], '', undefined, { show: ['art', 'vorbohren'], lines: 3 })).toEqual(old);
    expect(screwFields('duebel', anchor, [s], '', undefined, { show: ['vorbohren'], lines: 3 })).toEqual({ text: old.text, zeile2: old.zeile3, zeile3: '' });
    const p = SCREW_PRESETS.find((x) => x.tool && rowsOf(x).some((r) => r.sizes.some((y) => y.l !== undefined)))!;
    const two = rowsOf(p)[0].sizes.slice(0, 2);
    const so = screwFields('sortiment', p, two);
    expect(screwFields('sortiment', p, two, '', undefined, { show: ['laengen'], lines: 3 })).toEqual(so);
    const withTool = screwFields('sortiment', p, two, '', undefined, { show: ['laengen', 'antrieb'], lines: 3 });
    expect(withTool.zeile2).toBe(so.zeile2); expect(withTool.zeile3).toBeTruthy();
  });
  it('mehrere Größen antippen: jede bleibt gewählt, höchstens 60', () => {
    const a = { d: 4, l: 30 }, b = { d: 4, l: 40 };
    expect(toggleSize('eine', [a], b)).toEqual([b]);
    expect(toggleSize('eine', [a], b, true)).toEqual([a, b]);
    expect(toggleSize('eine', [a, b], a, true)).toEqual([b]);
    const full = Array.from({ length: BATCH_MAX }, (_, i) => ({ d: 4, l: 10 + i }));
    expect(toggleSize('eine', full, { d: 5, l: 50 }, true)).toHaveLength(BATCH_MAX);
  });
  it('Bibliothek: drei Längen antippen ergibt drei Etiketten in einem Auftrag; zurück auf „Ein Etikett“', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    const card = [...v.container.querySelectorAll('[data-lib-design="schraube"]')][0];
    fireEvent.click(card.querySelector('[data-lib-edit]')!);
    const ed = () => v.container.querySelector('[data-lib-editor]')!;
    fireEvent.click(ed().querySelector('[data-screw-area="Holz"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="spanplatte"]')!);
    fireEvent.click(ed().querySelector('[data-screw-head="Senkkopf"]')!);
    fireEvent.click(ed().querySelector('[data-screw-multi-on]')!);
    fireEvent.click(ed().querySelector('[data-screw-dia="Ø 4"]')!);
    for (const s of ['4x30', '4x40', '4x50']) fireEvent.click(ed().querySelector(`[data-screw-size="${s}"]`)!);
    expect(ed().querySelector('[data-lib-batch]')!.textContent).toContain('3 Etiketten');
    const items = [...ed().querySelectorAll('[data-lib-batch-item]')].map((x) => x.textContent);
    expect(items).toHaveLength(3);
    expect(items[0]).toContain('4 × 30'); expect(items[1]).toContain('4 × 40'); expect(items[2]).toContain('4 × 50');
    for (const t of items) { expect(t).toContain('Senkkopf'); expect(t).not.toMatch(/Beispiel|M6 × 20/); }
    fireEvent.click(ed().querySelector('[data-screw-multi-off]')!);
    expect(ed().querySelector('[data-lib-batch]')).toBeNull();
  });
  it('Etikett drucken: mehrere Längen ergeben einen Auftrag mit je einem Etikett', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-band12']}><PrintPage /></MemoryRouter>);
    const c = v.container;
    fireEvent.click(c.querySelector('[data-screw-area="Holz"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="spanplatte"]')!);
    fireEvent.click(c.querySelector('[data-screw-head="Senkkopf"]')!);
    fireEvent.click(c.querySelector('[data-screw-multi-on]')!);
    fireEvent.click(c.querySelector('[data-screw-dia="Ø 4"]')!);
    for (const s of ['4x30', '4x40']) fireEvent.click(c.querySelector(`[data-screw-size="${s}"]`)!);
    const items = [...c.querySelectorAll('[data-print-batch-item]')].map((x) => x.textContent);
    expect(items).toHaveLength(2);
    expect(items[0]).toContain('4 × 30'); expect(items[1]).toContain('4 × 40');
    expect(c.querySelector('[data-print-batch]')!.textContent).toContain('2 Etiketten');
  });
  it('Sammeldruck: Bit-Größe je Durchmesser anpassbar (Ø 4 TX20, Ø 5 TX25)', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-band12']}><PrintPage /></MemoryRouter>);
    const c = v.container;
    fireEvent.click(c.querySelector('[data-screw-area="Holz"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="spanplatte"]')!);
    fireEvent.click(c.querySelector('[data-screw-head="Senkkopf"]')!);
    fireEvent.click(c.querySelector('[data-screw-drive="TX"]')!); fireEvent.click(c.querySelector('[data-screw-bit="20"]')!);
    fireEvent.click(c.querySelector('[data-screw-multi-on]')!);
    fireEvent.click(c.querySelector('[data-screw-dia="Ø 4"]')!); fireEvent.click(c.querySelector('[data-screw-size="4x40"]')!);
    fireEvent.click(c.querySelector('[data-screw-dia="Ø 5"]')!); fireEvent.click(c.querySelector('[data-screw-size="5x50"]')!);
    const texts = () => [...c.querySelectorAll('[data-print-batch-item]')].map((x) => x.textContent ?? '');
    expect(texts()[0]).toContain('TX20'); expect(texts()[1]).toContain('TX20');
    fireEvent.click(c.querySelector('[data-screw-bit-row="Ø 5"] [data-screw-bit-for="25"]')!);
    expect(texts()[0]).toContain('TX20'); expect(texts()[1]).toContain('TX25'); expect(texts()[1]).not.toContain('TX20');
  });
});
