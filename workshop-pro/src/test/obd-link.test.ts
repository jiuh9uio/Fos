import { describe, expect, it } from 'vitest';
import { ObdLink, type SerialPortLike } from '../ui/obdLink';

/** Nachgebauter ELM327: antwortet nur bei der richtigen Geschwindigkeit, mit Echo bis ATE0. */
function fakePort(rightBaud: number, answers: Record<string, string>): SerialPortLike & { sent: string[]; opened: number[] } {
  let ctrl: ReadableStreamDefaultController<Uint8Array> | null = null, baud = 0, echo = true;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const p = {
    sent: [] as string[], opened: [] as number[],
    readable: null as ReadableStream<Uint8Array> | null, writable: null as WritableStream<Uint8Array> | null,
    async open(o: { baudRate: number }) {
      baud = o.baudRate; p.opened.push(baud); echo = true;
      p.readable = new ReadableStream<Uint8Array>({ start(c) { ctrl = c; } });
      p.writable = new WritableStream<Uint8Array>({ write(chunk) {
        const cmd = dec.decode(chunk).replace('\r', '');
        p.sent.push(cmd);
        if (baud !== rightBaud) return; // falsche Geschwindigkeit: keine Antwort
        if (cmd === 'ATE0') { ctrl!.enqueue(enc.encode('ATE0\rOK\r\r>')); echo = false; return; }
        const a = answers[cmd] ?? '?';
        const text = (echo ? cmd + '\r' : '') + a + '\r\r>';
        // in zwei Häppchen, wie es echte Adapter tun
        ctrl!.enqueue(enc.encode(text.slice(0, 3))); ctrl!.enqueue(enc.encode(text.slice(3)));
      } });
    },
    async close() { p.readable = null; p.writable = null; },
  };
  return p;
}

describe('OBD2-Adapter über den seriellen Anschluss', () => {
  it('findet die Geschwindigkeit, stellt den Adapter ein und liest Antworten ohne Echo', async () => {
    const port = fakePort(115200, { ATZ: '\rELM327 v1.5', ATL0: 'OK', ATS0: 'OK', ATH0: 'OK', ATSP0: 'OK', '010C': '410C1AF8', '03': '43020133' + '0420' });
    const link = new ObdLink(port);
    // Zeitlimit für den Test klein halten: die erste (falsche) Geschwindigkeit läuft ins Leere
    (link as unknown as { raw: (c: string, t: number) => Promise<string> }).raw = ((orig) => function (this: ObdLink, c: string, t: number) { return orig.call(this, c, Math.min(t, 150)); })((link as unknown as { raw: (c: string, t: number) => Promise<string> }).raw);
    await link.connect();
    expect(port.opened).toEqual([38400, 115200]);
    expect(link.baud).toBe(115200);
    expect(link.adapter).toBe('ELM327 v1.5');
    expect(port.sent.slice(-5)).toEqual(['ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATSP0']);
    expect((await link.send('010C')).trim().startsWith('410C1AF8')).toBe(true);
    const [a, b] = await Promise.all([link.send('03'), link.send('010C')]);
    expect(a).toContain('43020133'); expect(b).toContain('410C1AF8');
    await link.disconnect();
  });
  it('meldet verständlich, wenn kein Adapter antwortet', async () => {
    const link = new ObdLink(fakePort(1, {}));
    (link as unknown as { raw: (c: string, t: number) => Promise<string> }).raw = ((orig) => function (this: ObdLink, c: string, t: number) { return orig.call(this, c, Math.min(t, 60)); })((link as unknown as { raw: (c: string, t: number) => Promise<string> }).raw);
    await expect(link.connect()).rejects.toThrow(/antwortet nicht/);
  });
});
