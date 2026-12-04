// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { ptouchProfile } from '../modules/print/PtouchSetup';
import { exampleData, withExamples } from '../print/examples';
import { FORMATS, LIBRARY, squeezeOf, tapeOfFormat } from '../print/library';
import { fieldsOf, resolve, type TableEl } from '../print/model';
import { printerStore } from '../print/printers';
import { safeMm } from '../print/ptouch';
import { jobStore, setBitRaster } from '../print/queue';
import { labelSvg } from '../print/renderSvg';
import { validateDoc } from '../print/validate';

type Desk = { workshopDesktop?: unknown };
beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); setBitRaster(async (_d, w, h) => new Uint8Array(w * h)); });
afterEach(() => { cleanup(); setBitRaster(null); (window as unknown as Desk).workshopDesktop = undefined; });

const tables = LIBRARY.filter((t) => /^lib-(schrauben|sortiment)-tabelle-/.test(t.id));
const tableOf = (t: (typeof LIBRARY)[number]) => t.doc.elements.find((e): e is TableEl => e.type === 'table')!;

describe('Schrauben-Tabellen in der Bibliothek', () => {
  it('beide Tabellen in allen Formaten, Tabelle liegt im Etikett bzw. im sicheren Bandbereich', () => {
    expect(tables.map((t) => t.id)).toEqual(expect.arrayContaining(['lib-sortiment-tabelle-e50x25', 'lib-sortiment-tabelle-band24', 'lib-schrauben-tabelle-e100x50', 'lib-schrauben-tabelle-e62x29', 'lib-schrauben-tabelle-band24']));
    for (const t of tables) {
      const tb = tableOf(t), h = tb.rows.length * tb.rowH;
      expect(tb.x + tb.w, t.id).toBeLessThanOrEqual(t.doc.w + 1e-6);
      expect(tb.y + h, t.id).toBeLessThanOrEqual(t.doc.h + 1e-6);
      expect(tb.rowH, t.id).toBeGreaterThanOrEqual(3.4);
      expect(tb.size, t.id).toBeGreaterThanOrEqual(6);
      const f = FORMATS[t.id.split('-').pop() as keyof typeof FORMATS];
      if (f.band) { const m = (f.h - safeMm(tapeOfFormat(f))) / 2; expect(tb.y, t.id).toBeGreaterThanOrEqual(m - 1e-6); expect(tb.y + h, t.id).toBeLessThanOrEqual(f.h - m + 1e-6); }
    }
  });

  it('Mehrere Größen: Kopfzeile Größe/Kopf/Bit/Vorbohren fett, darunter Zeilen zum Ausfüllen; große Formate mehr Zeilen', () => {
    const small = tableOf(LIBRARY.find((t) => t.id === 'lib-schrauben-tabelle-e62x29')!), big = tableOf(LIBRARY.find((t) => t.id === 'lib-schrauben-tabelle-e100x50')!);
    expect(small.rows[0]).toEqual(['Größe', 'Kopf', 'Bit', 'Vorbohren']);
    expect(small.head).toBe(true);
    expect(big.rows.length).toBeGreaterThan(small.rows.length);
    expect(small.rows[1]).toEqual(['{{z1a}}', '{{z1b}}', '{{z1c}}', '{{z1d}}']);
    expect(labelSvg(resolve(LIBRARY.find((t) => t.id === 'lib-schrauben-tabelle-e62x29')!.doc, {}))).toContain('font-weight="700">Größe');
  });

  it('jedes Feld hat Beschriftung und Beispiel; mit Beispielen wird nichts gestaucht; Druckprüfung ohne Fehler auf dem P-touch', () => {
    const pt24 = ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 24 });
    for (const t of tables) {
      for (const f of fieldsOf(t.doc)) expect(t.hints?.[f], `${t.id} ${f}`).toMatch(/, z\. B\. ./);
      const doc = resolve(t.doc, withExamples({}, exampleData(t)));
      expect(squeezeOf(doc), t.id).toBeLessThanOrEqual(1.2);
      expect(labelSvg(doc)).not.toContain('{{');
      if (t.id.endsWith('band24')) expect(validateDoc(doc, pt24).filter((i) => i.level === 'fehler'), t.id).toEqual([]);
    }
  });

  it('zu langer Zelleninhalt wird schmaler gesetzt statt in die Nachbarzelle zu laufen', () => {
    const t = LIBRARY.find((x) => x.id === 'lib-schrauben-tabelle-e62x29')!;
    const svg = labelSvg(resolve(t.doc, { z1b: 'Linsenkopf mit Flansch und Unterkopfrippen' }));
    expect(svg).toMatch(/textLength="[\d.]+" lengthAdjust="spacingAndGlyphs">Linsenkopf/);
    expect(squeezeOf(resolve(t.doc, { z1b: 'Linsenkopf mit Flansch und Unterkopfrippen' }))).toBeGreaterThan(1.15);
  });

  it('Bibliothek: Tabelle wird als Tabelle ausgefüllt, Eingetipptes erscheint in der Vorschau', async () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    fireEvent.change(await v.findByLabelText('Bibliothek durchsuchen', {}, { timeout: 5000 }), { target: { value: 'Schrauben-Tabelle' } });
    fireEvent.click((await v.findAllByRole('button', { name: /Schrauben-Tabelle.*beschriften/ }))[0]);
    const grid = await waitFor(() => { const g = v.container.querySelector('[data-lib-table]'); expect(g).toBeTruthy(); return g!; });
    expect(grid.textContent).toContain('Vorbohren');
    const first = grid.querySelector('input[placeholder="3,5 × 30"]') as HTMLInputElement;
    expect(first.getAttribute('aria-label')).toBe('Zeile 1 · Größe');
    fireEvent.change(first, { target: { value: '4,5 × 45' } });
    await waitFor(() => expect(v.container.querySelector('[data-lib-editor] .label-stage')!.innerHTML).toContain('4,5 × 45'));
  });
});

describe('P-touch-Einrichtungsassistent', () => {
  it('USB: findet den Drucker in Windows, legt das Profil an, druckt das Testetikett und speichert erst die Bestätigung des Nutzers', async () => {
    const rawWin = vi.fn(async () => ({ state: 'uebergeben' }));
    (window as unknown as Desk).workshopDesktop = { print: { rawWin }, listPrinters: async () => [{ name: 'HP LaserJet' }, { name: 'Brother PT-E560BT', driver: 'Brother PT-E560BT' }] };
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    fireEvent.click(await waitFor(() => { const b = v.container.querySelector('[data-way="usb"]'); expect(b).toBeTruthy(); return b!; }, { timeout: 5000 }));
    expect(v.container.querySelector('[data-ptouch-test]')!.hasAttribute('disabled')).toBe(true);
    fireEvent.click(v.container.querySelector('[data-find-usb]')!);
    await waitFor(() => expect(v.container.textContent).toContain('Gefunden: „Brother PT-E560BT“'));
    fireEvent.click(v.getByRole('button', { name: '18 mm' }));
    fireEvent.click(v.container.querySelector('[data-ptouch-test]')!);
    await waitFor(() => expect(rawWin).toHaveBeenCalledTimes(1));
    expect(printerStore.get().profiles[0]).toMatchObject({ adapter: 'ptouch-win', deviceName: 'Brother PT-E560BT', ptTape: 18, dpi: 180, device: 'pt-e560bt', media: expect.objectContaining({ h: 18, continuous: true }) });
    expect(printerStore.get().profiles[0].confirmedAt).toBeUndefined();
    // „übergeben“ ist kein Erfolg – erst die Antwort des Nutzers zählt
    await waitFor(() => expect(v.container.querySelector('[data-ptouch-ask]')).toBeTruthy());
    fireEvent.click(v.container.querySelector('[data-ptouch-yes]')!);
    expect(printerStore.get().profiles[0].confirmedAt).toMatch(/^\d{4}-\d\d-\d\d/);
    expect(printerStore.get().defaults.etikett).toBe(printerStore.get().profiles[0].id);
    await waitFor(() => expect(v.container.textContent).toContain('Testdruck bestätigt'));
  });

  it('„Nein“ beim Testetikett: keine Bestätigung, Hilfe wird gezeigt', async () => {
    (window as unknown as Desk).workshopDesktop = { print: { rawWin: async () => ({ state: 'uebergeben' }) }, listPrinters: async () => [{ name: 'Brother PT-E560BT' }] };
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    fireEvent.click(await waitFor(() => { const b = v.container.querySelector('[data-way="usb"]'); expect(b).toBeTruthy(); return b!; }, { timeout: 5000 }));
    fireEvent.click(v.container.querySelector('[data-find-usb]')!);
    await waitFor(() => expect(v.container.querySelector('[data-ptouch-test]')!.hasAttribute('disabled')).toBe(false));
    fireEvent.click(v.container.querySelector('[data-ptouch-test]')!);
    await waitFor(() => expect(v.container.querySelector('[data-ptouch-no]')).toBeTruthy());
    fireEvent.click(v.container.querySelector('[data-ptouch-no]')!);
    expect(printerStore.get().profiles[0].confirmedAt).toBeUndefined();
    expect(v.container.querySelector('[data-ptouch-help]')!.textContent).toMatch(/P-touch Editor/);
  });

  it('Bestätigung verfällt, wenn Anschluss oder Band im Profil geändert werden', async () => {
    const p = { ...ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 12 }), confirmedAt: '2026-12-01T10:00:00.000Z' };
    printerStore.set(() => ({ profiles: [p], defaults: { etikett: p.id } }));
    (window as unknown as Desk).workshopDesktop = { print: {}, listPrinters: async () => [{ name: 'Brother PT-E560BT' }] };
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    expect((await v.findByText(/Testetikett am 01\.12\.2026 als sauber bestätigt/, {}, { timeout: 5000 }))).toBeTruthy();
    fireEvent.click(v.getByRole('button', { name: `${p.name} bearbeiten` }));
    fireEvent.change(v.getByLabelText('Eingelegtes Band'), { target: { value: '24' } });
    fireEvent.click(v.container.querySelector('[data-save-printer]')!);
    expect(printerStore.get().profiles[0].confirmedAt).toBeUndefined();
  });

  it('ohne Windows-Programm: Ablauf sichtbar, Testdruck gesperrt', async () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    expect((await v.findAllByText(/Drucker anschließen geht nur im Windows-Programm/, {}, { timeout: 5000 })).length).toBe(1);
    fireEvent.click(v.container.querySelector('[data-way="usb"]')!);
    expect(v.container.querySelector('[data-ptouch-test]')!.hasAttribute('disabled')).toBe(true);
  });
});
