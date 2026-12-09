// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { COMMON_WOOD_SCREW_D, COMMON_WOOD_SCREW_L, METRIC_ROWS } from '../data/screwData';
import { LIBRARY } from '../print/library';
import { resolve } from '../print/model';
import { SCREW_PRESETS, rowsOf, screwFields, sizesOf, toggleSize } from '../print/screwPresets';
import { problems } from './labelOverlap';

afterEach(cleanup);
const P = (id: string) => SCREW_PRESETS.find((p) => p.id === id)!;

/** Größe wählen wie am Bildschirm: Durchmesser antippen, dann die Länge aus der Liste */
function pickSize(root: Element, size: string) {
  const d = size.split('x')[0].replace('.', ',');
  const dia = [...root.querySelectorAll('[data-screw-dia]')].find((b) => [`Ø ${d}`, `M${d}`, `ST ${d}`].includes(b.getAttribute('data-screw-dia')!) && b.getAttribute('aria-pressed') !== 'true');
  if (dia) fireEvent.click(dia);
  fireEvent.click(root.querySelector(`[data-screw-size="${size}"]`)!);
}

describe('Schrauben-Vorauswahl', () => {
  it('Werte stammen aus dem Schrauben-Nachschlagewerk', () => {
    expect(sizesOf(P('spanplatte')).d).toEqual(COMMON_WOOD_SCREW_D);
    expect(sizesOf(P('spanplatte')).l).toEqual(expect.arrayContaining(COMMON_WOOD_SCREW_L));
    for (const d of sizesOf(P('zylinder')).d) expect(METRIC_ROWS.some((r) => r.d === d)).toBe(true);
    expect(screwFields('schraube', P('zylinder'), [{ d: 6, l: 20 }])).toEqual({ text: 'M6 × 20', zeile2: 'Zylinderkopfschraube ISO 4762', zeile3: 'Innensechskant SW 5' });
    expect(screwFields('schraube', P('sechskant'), [{ d: 10, l: 40 }]).zeile3).toBe('SW 16 (DIN: 17)');
    expect(screwFields('schraube', P('spanplatte'), [])).toMatchObject({ text: 'Spanplattenschraube' });
    expect(screwFields('schraube', P('spanplatte'), [{ d: 4.5, l: 40 }])).toMatchObject({ text: '4,5 × 40', zeile2: 'Spanplattenschraube', zeile3: '' });
    expect(screwFields('schraube', P('spanplatte'), [{ d: 4.5, l: 40 }], 'Tellerkopf').zeile2).toBe('Spanplattenschraube Tellerkopf');
    expect(screwFields('schrauben-tabelle', P('spanplatte'), [{ d: 4, l: 40 }]).z1b).toBe('');
  });
  it('Sortiment: Längen eines Durchmessers; Tabelle: bis 8 Zeilen', () => {
    let s = toggleSize('laengen', [], { d: 4, l: 30 });
    s = toggleSize('laengen', s, { d: 4, l: 50 }); s = toggleSize('laengen', s, { d: 4, l: 40 });
    expect(screwFields('sortiment', P('spanplatte'), s)).toEqual({ text: 'Spanplattenschraube 4 mm', zeile2: 'Längen 30, 40, 50 mm' });
    expect(toggleSize('laengen', s, { d: 5, l: 60 })).toEqual([{ d: 5, l: 60 }]);
    let t: { d: number; l?: number }[] = [];
    for (const l of [10, 12, 16, 20, 25, 30, 35, 40, 45]) t = toggleSize('tabelle', t, { d: 6, l });
    expect(t).toHaveLength(8);
    const f = screwFields('schrauben-tabelle', P('zylinder'), t);
    expect([f.z1a, f.z1b, f.z1c]).toEqual(['M6 × 10', 'Zylinderkopf', 'Innen-SW 5']);
  });
  it('gefüllte Schrauben-Etiketten überschneiden sich nicht (alle Arten, größte Größe)', () => {
    const bad: string[] = [];
    for (const t of LIBRARY.filter((x) => /^lib-(schraube|schraube-qr|duebel|sortiment|sortiment-tabelle|schrauben-tabelle)-/.test(x.id))) {
      const design = t.id.replace(/^lib-/, '').replace(/-(band\d+|e\d+x\d+)$/, '');
      for (const p of SCREW_PRESETS) {
        const rows = rowsOf(p);
        if (!rows.length) continue;
        const last = rows[rows.length - 1].sizes;
        const sel = design === 'schrauben-tabelle' ? rows.slice(0, 8).map((r) => r.sizes[r.sizes.length - 1]) : design === 'sortiment' ? last : [last[last.length - 1]];
        for (const x of problems(resolve(t.doc, screwFields(design, p, sel, p.heads?.[0] ?? '', p.drives[0] === 'TX' ? { id: 'TX', n: 40 } : undefined)))) bad.push(`${t.id} ${p.id}: ${x}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('Oberfläche: Art antippen, Größe antippen – Etikett zeigt beides', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-e62x29']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-screw-type]')).toBeNull(); // Kopf/Norm erst nach der Art
    fireEvent.click(v.container.querySelector('[data-screw-area="Metall & Maschinenbau"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="maschine"]')!);
    expect([...v.container.querySelectorAll('[data-screw-type]')].map((b) => b.getAttribute('data-screw-type')).slice(0, 3)).toEqual(['zylinder', 'zylinder-niedrig', 'sechskant']);
    expect(v.container.querySelector('[data-screw-sizes]')).toBeNull();
    fireEvent.click(v.container.querySelector('[data-screw-type="zylinder"]')!);
    expect((v.container.querySelector('input[aria-label="Text"]') as HTMLInputElement).value).toBe('Zylinderkopfschraube');
    pickSize(v.container, '6x20');
    expect((v.container.querySelector('input[aria-label="Text"]') as HTMLInputElement).value).toBe('M6 × 20');
    expect((v.container.querySelector('input[aria-label="zeile2"]') as HTMLInputElement).value).toBe('Zylinderkopfschraube ISO 4762');
    const prev = v.container.querySelector('[data-label-preview]')!.innerHTML;
    expect(prev).toContain('M6 × 20'); expect(prev).toContain('Zylinderkopfschraube ISO 4762');
    expect(v.container.querySelector('[data-print-example]')).toBeNull();
    // selbst Eingetipptes bleibt stehen, auch beim Wechsel der Größe
    fireEvent.change(v.container.querySelector('input[aria-label="zeile3"]')!, { target: { value: '8.8 verzinkt' } });
    pickSize(v.container, '8x30');
    expect((v.container.querySelector('input[aria-label="Text"]') as HTMLInputElement).value).toBe('M8 × 30');
    expect((v.container.querySelector('input[aria-label="zeile3"]') as HTMLInputElement).value).toBe('8.8 verzinkt');
  });
  it('Tabellen-Vorlage: mehrere Größen werden Zeilen', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schrauben-tabelle-e100x50']}><PrintPage /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-screw-area="Holz"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="spanplatte"]')!);
    expect(v.container.querySelector('[data-screw-type]')).toBeNull(); // nur eine Art – direkt weiter zum Kopf
    // Holzschrauben haben andere Größen als Gewindeschrauben
    expect(v.container.querySelector('[data-screw-dia]')!.textContent).toMatch(/^Ø /);
    fireEvent.click(v.container.querySelector('[data-screw-head="Senkkopf"]')!);
    pickSize(v.container, '4x40');
    pickSize(v.container, '5x60');
    expect([...v.container.querySelectorAll('[data-screw-chip]')].map((c) => c.getAttribute('data-screw-chip'))).toEqual(['4 × 40', '5 × 60']);
    const prev = v.container.querySelector('[data-label-preview]')!.innerHTML;
    expect(prev).toContain('4 × 40'); expect(prev).toContain('5 × 60'); expect(prev).toContain('Senkkopf');
  });
  it('Bibliothek: eine Karte „Schrauben, Muttern, Scheiben“, darin Art → Norm → Größe, Band danach wählbar', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Bibliothek durchsuchen'), { target: { value: 'Schrauben, Muttern' } });
    const cards = v.container.querySelectorAll('[data-lib-grid] [data-lib-design="schraube"]');
    expect(cards).toHaveLength(1);
    expect([...cards[0].querySelectorAll('[data-lib-size]')].map((x) => x.textContent)).toContain('Band 18 mm');
    fireEvent.click(cards[0].querySelector('[data-lib-edit]')!);
    const ed = () => v.container.querySelector('[data-lib-editor]')!;
    fireEvent.click(ed().querySelector('[data-screw-area="Metall & Maschinenbau"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="maschine"]')!);
    fireEvent.click(ed().querySelector('[data-screw-type="sechskant"]')!);
    pickSize(ed(), '8x30');
    // 12-mm-Band hat nur zwei Zeilen: der Schlüssel rückt neben die Größe, statt wegzufallen
    expect((v.getByLabelText('Text') as HTMLInputElement).value).toBe('M8 × 30 · SW 13');
    expect(ed().querySelector('[data-screw-parts-note]')!.textContent).toContain('neben der Größe');
    fireEvent.click(ed().querySelector('[data-lib-format="lib-schraube-band18"]')!);
    expect(ed().getAttribute('data-lib')).toBe('lib-schraube-band18');
    expect((v.getByLabelText('Text') as HTMLInputElement).value).toBe('M8 × 30');
    expect(ed().querySelector('[data-screw-summary]')!.textContent).toContain('Sechskantschraube');
    expect(ed().querySelector('[data-label-preview]')!.textContent).toContain('Sechskantschraube ISO 4017');
  });
});
