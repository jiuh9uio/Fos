import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { libraryTemplate, squeezeOf } from '../print/library';
import { resolve, textWidthMm, type TextEl } from '../print/model';
import { screwFields, presetOf } from '../print/screwPresets';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const texts = (id: string, len: number, data: Record<string, string>) => resolve(libraryTemplate(id, { bandLen: len })!.doc, data).elements.filter((e): e is TextEl => e.type === 'text');

describe('Kleinteilmagazin: Mini-Etikett', () => {
  it('12-mm-Band: drei Zeilen, feste Länge, zu langer Text wird kleiner statt gequetscht', () => {
    const data = { text: '4 × 40', zeile2: 'Spanplattenschraube Senkkopf', zeile3: 'TX20' };
    const t = texts('lib-magazin-band12', 30, data);
    expect(t).toHaveLength(3);
    const doc = resolve(libraryTemplate('lib-magazin-band12', { bandLen: 30 })!.doc, data);
    expect(doc.w).toBe(30);
    expect(squeezeOf(doc)).toBe(1);
    const long = t.find((x) => x.text.startsWith('Spanplatten'))!;
    expect(textWidthMm(long.text, long.size, long.bold)).toBeLessThanOrEqual(long.w! + 0.01);
    // alles bleibt im Band
    for (const e of t) expect(e.y + e.size * 0.3528).toBeLessThanOrEqual(12);
  });
  it('24 mm: dieselben Angaben größer', () => {
    const data = { text: '4 × 40', zeile2: 'Spanplattenschraube', zeile3: 'TX20' };
    const s12 = texts('lib-magazin-band12', 35, data)[0].size, s24 = texts('lib-magazin-band24', 35, data)[0].size;
    expect(s24).toBeGreaterThan(s12);
  });
  it('Schrauben-Auswahl füllt das Mini-Etikett (drei Zeilen auf 12 mm)', () => {
    const f = screwFields('magazin', presetOf('spanplatte')!, [{ d: 4, l: 40 }], 'Senkkopf', { id: 'TX', n: 20 }, { show: ['art', 'antrieb'], lines: 3 });
    expect([f.text, f.zeile2, f.zeile3]).toEqual(['4 × 40', 'Spanplattenschraube Senkkopf', 'TX20']);
  });
  it('Bibliothek: Breite des Schildfelds eintragen setzt die Länge', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Bibliothek durchsuchen'), { target: { value: 'Kleinteilmagazin' } });
    fireEvent.click(v.container.querySelector('[data-lib-design="magazin"] [data-lib-edit]')!);
    const ed = () => v.container.querySelector('[data-lib-editor]')!;
    expect(ed().querySelector('[data-lib-mini]')).toBeTruthy();
    fireEvent.change(v.getByLabelText('Breite des Schildfelds'), { target: { value: '28' } });
    expect(ed().querySelector('[data-lib-mini]')!.textContent).toContain('Schildfeld');
    expect((v.getByLabelText('Breite des Schildfelds') as HTMLInputElement).value).toBe('28');
  });
});
