/**
 * Verbindung zum OBD2-Adapter (ELM327) über einen seriellen Anschluss (USB bzw. COM-Port) – Web Serial.
 * Kennt nur „Befehl senden, Antwort bis zum Eingabezeichen > lesen“; die Auswertung liegt in calc/obd.ts.
 */
export interface SerialPortLike {
  open: (o: { baudRate: number; dataBits?: 7 | 8; stopBits?: 1 | 2; parity?: 'none' | 'even' | 'odd'; flowControl?: 'none' | 'hardware' }) => Promise<void>;
  setSignals?: (s: { dataTerminalReady?: boolean; requestToSend?: boolean }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}
interface SerialLike { requestPort: (o?: object) => Promise<SerialPortLike> }
export const serialApi = (): SerialLike | null => (typeof navigator !== 'undefined' && 'serial' in navigator ? (navigator as unknown as { serial: SerialLike }).serial : null);

export const BAUDS = [38400, 115200, 9600];
const enc = new TextEncoder(), dec = new TextDecoder();

export class ObdLink {
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private buf = '';
  private busy: Promise<unknown> = Promise.resolve();
  baud = 0;
  adapter = '';
  constructor(private port: SerialPortLike) {}

  private async openAt(baud: number): Promise<void> {
    await this.port.open({ baudRate: baud });
    if (!this.port.readable || !this.port.writable) throw new Error('Der Anschluss lässt sich nicht lesen oder beschreiben.');
    this.reader = this.port.readable.getReader();
    this.writer = this.port.writable.getWriter();
    this.buf = '';
  }
  private async shut(): Promise<void> {
    try { await this.reader?.cancel(); } catch { /* egal */ }
    try { this.reader?.releaseLock(); } catch { /* egal */ }
    try { this.writer?.releaseLock(); } catch { /* egal */ }
    this.reader = null; this.writer = null;
    try { await this.port.close(); } catch { /* egal */ }
  }

  /** Roh senden und bis „>“ lesen; bei Zeitüberschreitung Fehler. */
  private async raw(cmd: string, timeoutMs: number): Promise<string> {
    if (!this.reader || !this.writer) throw new Error('Adapter ist nicht verbunden.');
    this.buf = '';
    await this.writer.write(enc.encode(cmd + '\r'));
    const end = Date.now() + timeoutMs;
    while (!this.buf.includes('>')) {
      const left = end - Date.now();
      if (left <= 0) throw new Error('Der Adapter antwortet nicht.');
      let timer: ReturnType<typeof setTimeout> | undefined;
      const r = await Promise.race([this.reader.read(), new Promise<null>((res) => { timer = setTimeout(() => res(null), left); })]);
      clearTimeout(timer);
      if (r === null) throw new Error('Der Adapter antwortet nicht.');
      if (r.done) throw new Error('Die Verbindung zum Adapter wurde getrennt.');
      this.buf += dec.decode(r.value, { stream: true });
    }
    const out = this.buf.replace(/\0/g, '');
    this.buf = '';
    // Echo des Befehls entfernen, falls es (noch) eingeschaltet ist
    return out.replace(new RegExp(`^\\s*${cmd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[\\r\\n]+`, 'i'), '');
  }

  /** Befehle laufen nacheinander – nie zwei gleichzeitig auf der Leitung. */
  send(cmd: string, timeoutMs = 6000): Promise<string> {
    const run = this.busy.then(() => this.raw(cmd, timeoutMs), () => this.raw(cmd, timeoutMs));
    this.busy = run.catch(() => undefined);
    return run;
  }

  /** Geschwindigkeit ausprobieren, Adapter zurücksetzen und für die Auswertung einstellen. */
  async connect(): Promise<void> {
    let last: unknown = new Error('Kein ELM327-Adapter an diesem Anschluss gefunden.');
    for (const baud of BAUDS) {
      try {
        await this.openAt(baud);
        const id = await this.raw('ATZ', 3500);
        if (!/ELM|OBD|STN|v\d/i.test(id)) throw new Error('Kein ELM327-Adapter an diesem Anschluss gefunden.');
        this.baud = baud;
        this.adapter = (id.split(/[\r\n]+/).map((l) => l.trim()).find((l) => /ELM|OBD|STN/i.test(l)) ?? 'ELM327').slice(0, 40);
        for (const c of ['ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATSP0']) await this.raw(c, 2500);
        return;
      } catch (e) { last = e; await this.shut(); }
    }
    throw last instanceof Error ? last : new Error(String(last));
  }
  disconnect(): Promise<void> { return this.shut(); }
}
