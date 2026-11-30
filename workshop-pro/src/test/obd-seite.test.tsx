import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ObdPage from '../modules/ObdPage';
import type { SerialPortLike } from '../ui/obdLink';
import { garageStore } from '../store/garage';

afterEach(() => { cleanup(); localStorage.clear(); garageStore.set([]); vi.restoreAllMocks(); });

/** Nachgebauter ELM327 mit einem Golf dahinter: zwei gespeicherte Fehler, einer davon herstellerspezifisch. */
function car() {
  let ctrl: ReadableStreamDefaultController<Uint8Array> | null = null, cleared = false, header = '7DF';
  const asc = (t: string) => [...t].map((c) => c.charCodeAt(0).toString(16).toUpperCase()).join('');
  /** zwei UDS-Steuergeräte: Kombi (0x714) mit Codierung, Motor (0x7E0) ohne lesbare Codierung */
  const MODS: Record<string, Record<string, string>> = {
    '714': { F197: '62F197' + asc('Kombiinstrument'), F187: '62F187' + asc('5K0920870B'), F189: '62F189' + asc('0406'), F191: '62F191' + asc('5K0920870B'), '0600': '017\r0:62060001020304\r1:05060708090A0B\r2:0C0D0E0F101112' },
    '7E0': { F197: '62F197' + asc('Motorelektronik'), F187: '62F187' + asc('03C906016') },
  };
  const enc = new TextEncoder(), dec = new TextDecoder(), sent: string[] = [];
  const answer = (c: string): string => ({
    ATZ: 'ELM327 v1.5', ATE0: 'OK', ATL0: 'OK', ATS0: 'OK', ATH0: 'OK', ATSP0: 'OK', ATRV: '12.4V', ATDPN: 'A6', ATDP: 'AUTO, ISO 15765-4 (CAN 11/500)',
    '0100': '4100BE1FA813', '0120': '412080018001', '0140': '414040000001',
    '0902': '014\r0:490201575657\r1:5A5A5A314B5A36\r2:57313233343536',
    '0131': '41310028', '0130': '413002', '0121': '41210154', '01A6': '41A6000F4240', '0160': '416000000001', '0180': '418000000001', '01A0': '41A004000000',
    '020200': '42020004' + '20', '020C00': '420C0020D0', '020500': '4205005A',
    '0101': cleared ? '41010007E5E5' : '41018207E504', '03': cleared ? '4300' : '430204201234', '07': cleared ? '4700' : '47010171', '0A': '4A00', '04': '44',
    '010C': '410C0BB8', '0105': '41057B', '010D': '410D00', '0104': '410433', '010F': '410F3C', '0111': '411126', '010B': '410B20', '0110': '4110012C', '010E': '410E8A', '0106': '410680', '0107': '410784', '0142': '414230D4',
  } as Record<string, string>)[c] ?? 'NO DATA';
  const port: SerialPortLike = {
    readable: null, writable: null,
    async open() {
      port.readable = new ReadableStream<Uint8Array>({ start(c) { ctrl = c; } });
      port.writable = new WritableStream<Uint8Array>({ write(chunk) {
        const cmd = dec.decode(chunk).replace('\r', ''); sent.push(cmd); if (cmd === '04') cleared = true;
        if (/^ATSH/.test(cmd)) header = cmd.slice(4);
        const uds = /^22/.test(cmd) ? (MODS[header]?.[cmd.slice(2)] ?? (MODS[header] ? '7F2231' : 'NO DATA')) : null;
        ctrl!.enqueue(enc.encode((uds ?? (/^AT(SH|CRA|FCS|AT|ST)/.test(cmd) ? 'OK' : answer(cmd))) + '\r\r>'));
      } });
    },
    async close() { port.readable = null; port.writable = null; },
  };
  return { port, sent };
}

describe('Fahrzeug-Diagnose (OBD2)', () => {
  it('Code nachschlagen geht ohne Adapter', () => {
    const { container, getByLabelText, getByRole } = render(<MemoryRouter><ObdPage /></MemoryRouter>);
    fireEvent.click(getByRole('tab', { name: 'Fehlerspeicher' }));
    fireEvent.change(getByLabelText('Fehlercode'), { target: { value: 'p0171' } });
    expect(container.querySelector('[data-dtc="P0171"]')!.textContent).toMatch(/Gemisch zu mager.*Falschluft/);
    fireEvent.change(getByLabelText('Fehlercode'), { target: { value: 'P1234' } });
    expect(container.querySelector('[data-dtc="P1234"]')!.textContent).toMatch(/Herstellerspezifischer Code/);
  });
  it('verbinden → Gesundheits-Check, Fehlerspeicher mit Umgebungsdaten, Live-Daten, Abgas, Gebrauchtwagen, Garage, löschen', async () => {
    const { port, sent } = car();
    const { container, getByLabelText, getByRole } = render(<MemoryRouter><ObdPage port={port} /></MemoryRouter>);
    const tab = (name: RegExp) => fireEvent.click(getByRole('tab', { name }));
    fireEvent.click(container.querySelector('[data-obd-connect]')!);
    await waitFor(() => expect(container.querySelector('[data-obd-connected]')).not.toBeNull(), { timeout: 5000 });
    const head = container.querySelector('[data-obd-connected]')!.textContent!;
    expect(head).toContain('Volkswagen'); expect(head).toContain('WVWZZZ1KZ6W123456'); expect(head).toContain('12,4 V'); expect(head).toMatch(/AN.*2 Fehler/);
    expect((getByLabelText('Marke') as HTMLSelectElement).value).toBe('Volkswagen');
    expect(container.querySelector('[data-obd-level]')!.getAttribute('data-obd-level')).toBe('bad');
    expect(container.querySelector('[data-finding="dtc"]')!.textContent).toMatch(/2 gespeicherte Fehler.*P0420, P1234/);
    expect(container.querySelector('[data-finding="pending"]')!.textContent).toContain('P0171');
    expect(container.querySelector('[data-finding="ecus"]')!.textContent).toMatch(/1 Steuergerät antwortet/);

    // Bericht in der Garage ablegen
    fireEvent.click(container.querySelector('[data-obd-save]')!);
    expect(garageStore.get()[0]).toMatchObject({ vin: 'WVWZZZ1KZ6W123456', brand: 'Volkswagen' });
    expect(garageStore.get()[0].reports[0].snapshot.stored).toEqual(['P0420', 'P1234']);

    tab(/^Fehlerspeicher/);
    expect(container.querySelectorAll('[data-dtc]').length).toBe(3);
    expect(container.querySelector('[data-dtc="P0420"]')!.textContent).toMatch(/gespeichert.*Katalysator/);
    expect(container.querySelector('[data-dtc="P1234"] a')!.getAttribute('href')).toMatch(/P1234.*Volkswagen/);
    expect(container.querySelector('[data-obd-freeze]')!.textContent).toMatch(/P0420.*Motordrehzahl2\.100 1\/min/);

    tab(/Abgas/);
    expect(container.querySelector('[data-obd-emission]')!.getAttribute('data-obd-emission')).toBe('false');
    expect(container.querySelector('[data-obd-monitors]')!.textContent).toMatch(/7 von 8 bereit/);

    tab(/Gebrauchtwagen/);
    expect(container.querySelector('[data-finding="clear"]')!.getAttribute('data-level')).toBe('bad');
    fireEvent.change(getByLabelText('Kilometerstand laut Tacho'), { target: { value: '95000' } }); fireEvent.blur(getByLabelText('Kilometerstand laut Tacho'));
    expect(container.querySelector('[data-finding="odo"]')!.textContent).toMatch(/weicht um 5\.000 km ab/);

    tab(/Live/);
    fireEvent.click(container.querySelector('[data-obd-live]')!);
    await waitFor(() => expect(container.querySelector('[data-live="0C"]')!.textContent).toMatch(/750 1\/min/));
    expect(container.querySelector('[data-live="05"]')!.textContent).toMatch(/83 °C/);
    fireEvent.click(container.querySelector('[data-obd-live]')!);
    await waitFor(() => expect((container.querySelector('[data-obd-export]') as HTMLButtonElement).disabled).toBe(false));

    // Codierung sichern (nur lesen): zwei Steuergeräte, eines mit Codierung; danach wieder normales OBD2
    tab(/Codierung/);
    expect(container.textContent).toContain('Risikohinweis');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(container.querySelector('[data-obd-coding]')!);
    await waitFor(() => expect(container.querySelector('[data-obd-coding-result]')).not.toBeNull(), { timeout: 8000 });
    expect(container.querySelector('[data-module="714"]')!.textContent).toMatch(/Kombiinstrument.*5K0920870B.*0102030405060708090A0B0C0D0E0F101112/);
    expect(container.querySelector('[data-module="7E0"]')!.textContent).toMatch(/Motorelektronik.*nicht lesbar – Kennung nicht vorhanden/);
    expect(container.querySelectorAll('[data-module]').length).toBe(2);
    expect(sent.filter((c) => /^2E|^27|^10/.test(c))).toEqual([]); // nie schreiben, nie freischalten, keine Sitzung wechseln
    expect(sent.slice(-5)).toEqual(['ATFCSM0', 'ATCRA', 'ATSH7DF', 'ATAT1', 'ATST32']);
    expect(garageStore.get()[0].codings![0].modules[0]).toMatchObject({ tx: 0x7e0, coding: null });

    // Ändern: erst nach drei Bestätigungen testbar; im Nachbau läuft der Motor → Vorab-Test stoppt, Ändern bleibt gesperrt, nichts geschrieben
    fireEvent.click(container.querySelector('[data-vag-edit-start="714"]')!);
    expect(container.querySelector('[data-vag-write="714"]')!.textContent).toMatch(/Hohes Risiko/);
    expect((container.querySelector('[data-vag-tests]') as HTMLButtonElement).disabled).toBe(true);
    container.querySelectorAll('[data-vag-write] input[type="checkbox"]').forEach((c) => fireEvent.click(c));
    fireEvent.click(container.querySelector('[data-vag-tests]')!);
    await waitFor(() => expect(container.querySelector('[data-precheck="motor"]')).not.toBeNull(), { timeout: 5000 });
    expect(container.querySelector('[data-precheck="lesen"]')!.getAttribute('data-ok')).toBe('true');
    expect(container.querySelector('[data-precheck="motor"]')!.getAttribute('data-ok')).toBe('false');
    expect(container.querySelector('[data-precheck="sitzung"]')).toBeNull();
    expect(container.querySelector('[data-vag-edit]')).toBeNull();
    expect(sent.some((c) => /^2E|^10212E|^1003/.test(c))).toBe(false);
    await waitFor(() => expect(sent.at(-1)).toBe('ATST32'));

    tab(/^Garage/);
    expect(container.querySelector('[data-garage-codings]')!.textContent).toMatch(/1 Steuergeräte/);
    expect(container.querySelector('[data-report]')!.textContent).toMatch(/Codes: P0420, P1234, P0171.*Fehler vorhanden/);

    tab(/^Fehlerspeicher/);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(container.querySelector('[data-obd-clear]')!);
    await waitFor(() => expect(container.textContent).toContain('Keine Fehlercodes gespeichert.'));
    expect(sent).toContain('04');
  }, 40000);
});
