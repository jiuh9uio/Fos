import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { SerialMonitor } from '../modules/SerialMonitor';
import type { SerialPortLike } from '../ui/obdLink';

afterEach(() => { cleanup(); });

/** Nachgebautes Gerät: sendet bei der richtigen Geschwindigkeit Klartext, sonst Zeichensalat; merkt sich Gesendetes. */
function device(rightBaud: number) {
  const enc = new TextEncoder(), dec = new TextDecoder(), written: string[] = [], opened: number[] = [];
  let ctrl: ReadableStreamDefaultController<Uint8Array> | null = null, timer: ReturnType<typeof setInterval> | undefined;
  const port: SerialPortLike = {
    readable: null, writable: null,
    async open(o) {
      opened.push(o.baudRate);
      port.readable = new ReadableStream<Uint8Array>({ start(c) { ctrl = c; }, cancel() { clearInterval(timer); } });
      port.writable = new WritableStream<Uint8Array>({ write(ch) { written.push(dec.decode(ch)); ctrl?.enqueue(enc.encode('ACK\r\n')); } });
      let n = 0;
      timer = setInterval(() => { try { ctrl?.enqueue(o.baudRate === rightBaud ? enc.encode(`TEMP=${180 + n++} C\r\nDOOR=CLOSED\r\n`) : new Uint8Array([0xf8, 0x80, 0x00, 0xe0, 0xfe, 0x78, 0x80, 0x1c, 0x00, 0xff])); } catch { /* geschlossen */ } }, 15);
    },
    async close() { clearInterval(timer); port.readable = null; port.writable = null; },
  };
  return { port, written, opened };
}

describe('Serielle Schnittstelle – Seite', () => {
  it('verbinden mit 9600 8N1, Zeilen erscheinen, Hex-Ansicht, senden nur nach Freigabe', async () => {
    const d = device(9600);
    const { container, getByLabelText, queryByLabelText } = render(<SerialMonitor port={d.port} />);
    fireEvent.click(container.querySelector('[data-serial-connect]')!);
    await waitFor(() => expect(container.querySelector('[data-serial-log]')!.textContent).toMatch(/TEMP=180 C.*DOOR=CLOSED/));
    expect(container.querySelector('[data-serial-on]')!.textContent).toContain('9600 8N1');
    fireEvent.click(container.querySelector('[data-serial-view]')!);
    expect(container.querySelector('[data-serial-log]')!.textContent).toContain('54 45 4D 50 3D');
    fireEvent.click(container.querySelector('[data-serial-view]')!);
    expect(queryByLabelText('Zu sendende Daten')).toBeNull();
    fireEvent.click(getByLabelText(/Senden erlauben/));
    fireEvent.change(getByLabelText('Zu sendende Daten'), { target: { value: 'STATUS?' } });
    fireEvent.click(container.querySelector('[data-serial-send]')!);
    await waitFor(() => expect(d.written).toEqual(['STATUS?\r\n']));
    await waitFor(() => { const t = container.querySelector('[data-serial-log]')!.textContent!; expect(t).toContain('→STATUS?'); expect(t).toContain('ACK'); });
  });
  it('Geschwindigkeit suchen: findet 19200 und verbindet damit', async () => {
    const d = device(19200);
    const { container } = render(<SerialMonitor port={d.port} searchMs={120} />);
    fireEvent.click(container.querySelector('[data-serial-search]')!);
    await waitFor(() => expect(container.querySelector('[data-serial-on]')?.textContent).toContain('19200 8N1'), { timeout: 5000 });
    expect(container.querySelector('[data-serial-info]')!.textContent).toMatch(/Gefunden: 19200 Baud/);
    expect(d.opened.slice(0, 3)).toEqual([9600, 115200, 19200]);
    await waitFor(() => expect(container.querySelector('[data-serial-log]')!.textContent).toContain('DOOR=CLOSED'));
  });
});
