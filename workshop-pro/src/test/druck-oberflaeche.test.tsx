import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { PageHeader } from '../ui/components';
import { emptyProfile, printerStore, saveProfile } from '../print/printers';
import { jobStore } from '../print/queue';
import { templateStore } from '../print/templates';
import { assetStore } from '../store/assets';

type Desk = Record<string, unknown>;
const desk = (d: Desk | undefined) => { (window as unknown as { workshopDesktop?: Desk }).workshopDesktop = d; };
const show = (url = '/drucken') => render(<MemoryRouter initialEntries={[url]}><PrintPage /></MemoryRouter>);

beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); templateStore.set(() => []); });
afterEach(() => { cleanup(); desk(undefined); });

describe('Druckmodul – Oberfläche', () => {
  it('Schnelldruck: Vorlage wählen, Text eingeben, drucken – der Auftrag geht genau einmal an den Windows-Drucker', async () => {
    const html = vi.fn(async () => ({ state: 'uebergeben' }));
    desk({ print: { html } });
    saveProfile(emptyProfile({ name: 'Brother', adapter: 'windows', deviceName: 'Brother QL-820NWB' }));
    const { container } = show('/drucken?vorlage=std-frei'); // per Adresse noch erreichbar, als Kachel nur TZe-Band
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Hobelmaschine' } });
    expect(container.querySelector('[data-label-preview]')!.innerHTML).toContain('Hobelmaschine');
    fireEvent.click(container.querySelector('[data-print-go]')!);
    await waitFor(() => expect(container.querySelector('[data-print-status="uebergeben"]')).toBeTruthy());
    expect(html).toHaveBeenCalledTimes(1);
    const arg = (html.mock.calls[0] as unknown as [{ html: string; deviceName: string; widthMm: number; heightMm: number }])[0];
    expect(arg.deviceName).toBe('Brother QL-820NWB');
    expect([arg.widthMm, arg.heightMm]).toEqual([62, 29]);
    expect(arg.html).toContain('Hobelmaschine');
  });

  it('ohne Drucker gibt es keinen Druckknopf, sondern den Weg zur Einrichtung', () => {
    const { container } = show('/drucken?vorlage=std-frei');
    expect(container.querySelector('[data-print-go]')).toBeNull();
    expect(screen.getByText('Drucker einrichten')).toBeTruthy();
  });

  it('Prüfkennzeichnung: ohne dokumentierte Prüfung lässt sich nichts drucken', () => {
    saveProfile(emptyProfile({ name: 'PDF', adapter: 'pdf' }));
    assetStore.set((s) => ({ ...s, assets: [] }));
    const { container } = show('/drucken?vorlage=std-pruefung');
    expect(container.textContent).toContain('kein Gerät mit dokumentierter Prüfung');
    expect((container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('Editor: eingebaute Vorlage wird als eigene Kopie bearbeitet, Element verschoben und gespeichert', () => {
    const { container } = show('/drucken?reiter=editor');
    expect(container.querySelector('[data-editor-add]')).toBeNull(); // eingebaut = gesperrt
    fireEvent.click(container.querySelector('[data-copy-template]')!);
    expect(templateStore.get()).toHaveLength(1);
    expect(container.querySelector('[data-editor-add]')).toBeTruthy();
    const box = container.querySelector('[data-el-box]') as HTMLElement;
    fireEvent.pointerDown(box);
    fireEvent.change(screen.getByLabelText('Abstand von links'), { target: { value: '7,5' } });
    fireEvent.click(container.querySelector('[data-save-template]')!);
    const saved = templateStore.get()[0];
    expect(saved.doc.elements.some((e) => e.x === 7.5)).toBe(true);
    expect(saved.builtin).toBeFalsy();
  });

  it('Drucker: PDF-Ausgabe hinzufügen, als Standard setzen, Testdruck erzeugt einen Auftrag', async () => {
    const htmlPdf = vi.fn(async () => ({ state: 'gespeichert', path: 'C:/test.pdf' }));
    desk({ print: { htmlPdf }, listPrinters: async () => [{ name: 'ZDesigner ZD421', displayName: 'ZDesigner ZD421', vendor: 'Zebra' }] });
    const { container } = show('/drucken?reiter=drucker');
    await waitFor(() => expect(container.querySelector('[data-win-printers]')).toBeTruthy());
    expect(container.textContent).toContain('vermutlich Zebra');
    fireEvent.click(container.querySelector('[data-add-pdf]')!);
    expect(printerStore.get().profiles).toHaveLength(1);
    fireEvent.click(container.querySelector('[data-test-print]')!);
    await waitFor(() => expect(jobStore.get()[0]?.status).toBe('gespeichert'));
    expect(htmlPdf).toHaveBeenCalledTimes(1);
  });

  it('Kopfzeile: im Windows-Programm öffnet der Drucker-Knopf den Druckdialog und übergibt Papier und Ausrichtung', async () => {
    const page = vi.fn(async () => ({ state: 'uebergeben' }));
    desk({ print: { page, pagePdf: vi.fn() } });
    const { container } = render(<MemoryRouter><PageHeader moduleId="lager" title="Lager" /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-print-page]')!);
    const dlg = document.querySelector('[data-print-dialog]')!;
    fireEvent.change(dlg.querySelector('[aria-label="Papier"]')!, { target: { value: 'A3' } });
    fireEvent.change(dlg.querySelector('[aria-label="Ausrichtung"]')!, { target: { value: 'quer' } });
    fireEvent.click(dlg.querySelector('[data-print-run]')!);
    await waitFor(() => expect(document.querySelector('[data-print-result]')?.textContent).toContain('übergeben'));
    expect(page).toHaveBeenCalledWith(expect.objectContaining({ paper: 'A3', landscape: true, scale: 100 }));
  });

  it('Kopfzeile: im Browser bleibt der Druckdialog des Browsers', () => {
    const p = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { container } = render(<MemoryRouter><PageHeader moduleId="lager" title="Lager" /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-print-page]')!);
    expect(p).toHaveBeenCalled();
    expect(document.querySelector('[data-print-dialog]')).toBeNull();
    p.mockRestore();
  });
});
