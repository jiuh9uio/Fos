// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { btDiagnose } from '../print/btDiagnose';
import { PtouchSetup } from '../modules/print/PtouchSetup';
import { printerStore } from '../print/printers';

type Desk = Record<string, unknown>;
const desk = (d: Desk | undefined) => { (window as unknown as { workshopDesktop?: Desk }).workshopDesktop = d; };
afterEach(() => { cleanup(); desk(undefined); localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); delete (navigator as unknown as { serial?: unknown }).serial; });

describe('Bluetooth-Diagnose (nur Auswertung dessen, was Windows meldet)', () => {
  it('Anschluss mit Druckernamen: reicht für Bluetooth; fehlender Windows-Drucker ist nur ein Hinweis', () => {
    const d = btDiagnose('PT-E560BT', [{ id: '1', name: 'PT-E560BT_8767 (94:DD:F8:A2:A4:CC)' }], []);
    expect(d.hasPort).toBe(true);
    expect(d.port).toBe('PT-E560BT_8767 (94:DD:F8:A2:A4:CC)');
    expect(d.lines.map((l) => l.level)).toEqual(['ok', 'info']);
    expect(d.lines[1].text).toContain('nicht (vollständig) installiert');
  });
  it('COM-Nummer wird herausgelesen; Windows-Drucker vorhanden', () => {
    const d = btDiagnose('PT-E560BT', [{ id: '1', name: 'Standardmäßige Seriell-über-Bluetooth-Verbindung (COM5)' }], [{ name: 'Brother PT-E560BT' }]);
    expect(d).toMatchObject({ hasPort: false, port: 'COM5', hasWinPrinter: true });
    expect(d.lines.map((l) => l.level)).toEqual(['info', 'ok']);
  });
  it('kein Anschluss: Warnung mit Verweis auf die Reparatur; ohne Windows-Programm klare Auskunft', () => {
    expect(btDiagnose('PT-E560BT', [{ id: '1', name: 'USB Serial (COM3)' }], null).lines[0]).toMatchObject({ level: 'warn' });
    expect(btDiagnose('PT-E560BT', null, null).lines[0].text).toContain('Windows-Programm');
  });
});

describe('Hilfe im Einrichtungsassistenten', () => {
  it('prüft, zeigt das Ergebnis, öffnet die Windows-Einstellungen und wechselt auf USB', async () => {
    const openSettings = vi.fn(async () => true);
    const ports = [{ id: 'a', name: 'PT-E560BT_8767 (94:DD:F8:A2:A4:CC)' }];
    desk({ listPrinters: async () => [], serialWant: async () => true, serialPorts: async () => ports, openSettings });
    (navigator as unknown as { serial: unknown }).serial = { requestPort: async () => { throw new Error('x'); } };
    const v = render(<PtouchSetup />);
    fireEvent.click(v.container.querySelector('[data-way="bt"]')!);
    const help = v.container.querySelector('[data-bt-help]')!;
    expect(help.textContent).toContain('FacilityOS kann keinen Treiber installieren');
    fireEvent.click(help.querySelector('[data-bt-diag]')!);
    await waitFor(() => expect(help.querySelector('[data-bt-diag-result]')!.textContent).toContain('PT-E560BT_8767'));
    expect((v.getByLabelText('COM-Anschluss') as HTMLSelectElement).value).toBe('PT-E560BT_8767 (94:DD:F8:A2:A4:CC)');
    fireEvent.click(help.querySelector('[data-open-bt]')!);
    expect(openSettings).toHaveBeenCalledWith('bluetooth');
    fireEvent.click(help.querySelector('[data-bt-to-usb]')!);
    expect(v.container.querySelector('[data-way="usb"]')!.getAttribute('aria-pressed')).toBe('true');
  });
  it('altes Windows-Programm ohne diese Funktion: keine Knöpfe ohne Wirkung', () => {
    desk({ listPrinters: async () => [] });
    const v = render(<PtouchSetup />);
    fireEvent.click(v.container.querySelector('[data-way="bt"]')!);
    expect(v.container.querySelector('[data-open-bt]')).toBeNull();
    expect(v.container.querySelector('[data-open-printers]')).toBeNull();
  });
});

describe('Weg „Über den Brother-Treiber“ (Bluetooth oder Kabel)', () => {
  it('sucht den Windows-Drucker von selbst und wählt den P-touch', async () => {
    desk({ listPrinters: async () => [{ name: 'Microsoft Print to PDF' }, { name: 'Brother PT-E560BT' }] });
    const v = render(<PtouchSetup />);
    const b = v.container.querySelector('[data-way="usb"]')!;
    expect(b.textContent).toContain('Bluetooth oder Kabel');
    fireEvent.click(b);
    await waitFor(() => expect((v.getByLabelText('Drucker in Windows') as HTMLSelectElement).value).toBe('Brother PT-E560BT'));
    expect(v.container.querySelector('[data-ptouch-test]')!.hasAttribute('disabled')).toBe(false);
  });
});
