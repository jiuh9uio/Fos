// @vitest-environment node
import { createRequire } from 'node:module';
import nodeNet from 'node:net';
import { describe, expect, it } from 'vitest';

type Core = {
  isLocalHost: (h: unknown) => boolean; guessVendor: (n: string) => { vendor: string; adapter: string }; RAW_PS: string; rawError: (c: number) => string;
  sendTcp: (o: { host: string; port: number; data: string | Buffer; ask?: string; connectMs?: number; replyMs?: number; listenMs?: number; onSocket?: (abort: () => void) => void }) => Promise<{ state: string; reply?: string; error?: string }>;
  scan9100: (p: string[], port: number, t: number, probe: (h: string) => Promise<boolean>) => Promise<string[]>;
};
const core = createRequire(import.meta.url)('../../electron/print-core.cjs') as Core;
const server = (onData: (d: string, sock: nodeNet.Socket) => void) => new Promise<{ port: number; close: () => void; got: string[] }>((res) => { const got: string[] = []; const s = nodeNet.createServer((c) => { c.on('data', (d) => { got.push(d.toString('latin1')); onData(d.toString('latin1'), c); }); c.on('error', () => undefined); }); s.listen(0, '127.0.0.1', () => res({ port: (s.address() as nodeNet.AddressInfo).port, close: () => s.close(), got })); });

describe('Druck-Kern: Rohdaten an Netzwerkdrucker', () => {
  it('nur Adressen im eigenen Netz', () => {
    for (const ok of ['192.168.178.40', '10.0.0.7', '172.16.5.9', '127.0.0.1']) expect(core.isLocalHost(ok), ok).toBe(true);
    for (const bad of ['8.8.8.8', 'drucker.example.org', '192.168.1.999', '', null, '192.168.1.1; rm']) expect(core.isLocalHost(bad), String(bad)).toBe(false);
  });
  it('gesendet: Daten kommen vollständig an; Statusantwort wird mitgeliefert', async () => {
    const srv = await server((d, c) => { if (d.includes('~HS')) c.write('\x02030,0,0,0232,000,0,0,0,000,0,0,0\x03\r\n\x02000,0,0,0,0,2,4,0,00000000,1,000\x03\r\n'); });
    const r = await core.sendTcp({ host: '127.0.0.1', port: srv.port, data: '^XA^FDTest^FS^XZ', ask: '~HS', replyMs: 150 });
    expect(r.state).toBe('gesendet'); expect(r.reply).toContain('030,0,0,0232');
    expect(srv.got.join('')).toContain('^XA^FDTest^FS^XZ');
    srv.close();
  });
  it('nicht verbunden: nichts gesendet, verständliche Meldung; fremde Adresse wird gar nicht erst angesprochen', async () => {
    const srv = await server(() => undefined); const port = srv.port; srv.close();
    await new Promise((r) => setTimeout(r, 30));
    const r = await core.sendTcp({ host: '127.0.0.1', port, data: 'x', connectMs: 800 });
    expect(r.state).toBe('nicht-verbunden'); expect(r.error).toMatch(/nimmt .* keine Daten an|nicht erreichbar|antwortet nicht/);
    expect((await core.sendTcp({ host: '8.8.8.8', port: 9100, data: 'x' })).state).toBe('nicht-verbunden');
  });
  it('Abbruch vor dem Verbinden gilt als nicht gesendet', async () => {
    let abort = () => undefined as void;
    const p = core.sendTcp({ host: '10.255.255.1', port: 9100, data: 'x', connectMs: 3000, onSocket: (a) => { abort = a; } });
    abort();
    expect((await p).state).toBe('nicht-verbunden');
  });
  it('Druckersuche: nur Adressen mit offenem Anschluss, ohne Daten zu senden', async () => {
    const found = await core.scan9100(['192.168.50'], 9100, 10, async (h) => h.endsWith('.40') || h.endsWith('.201'));
    expect(found).toEqual(['192.168.50.40', '192.168.50.201']);
  });
});

describe('Druck-Kern: Windows-Rohdruck und Herstellererkennung', () => {
  it('Skript nutzt die Spooler-Schnittstelle mit Datentyp RAW; Name und Datei nur als Parameter', () => {
    expect(core.RAW_PS).toContain('param([string]$Printer,[string]$File)');
    for (const fn of ['OpenPrinter', 'StartDocPrinter', 'WritePrinter', 'EndDocPrinter', 'ClosePrinter']) expect(core.RAW_PS).toContain(fn);
    expect(core.RAW_PS).toContain('d.t="RAW"');
    expect(core.rawError(1)).toMatch(/kennt diesen Drucker nicht/);
  });
  it('Vorschlag aus dem Druckernamen', () => {
    expect(core.guessVendor('ZDesigner ZD421-203dpi ZPL')).toEqual({ vendor: 'Zebra', adapter: 'zpl' });
    expect(core.guessVendor('TSC TE200')).toEqual({ vendor: 'TSC', adapter: 'tspl' });
    expect(core.guessVendor('Brother QL-820NWB')).toEqual({ vendor: 'Brother', adapter: 'brother' });
    expect(core.guessVendor('Brother PT-P750W')).toEqual({ vendor: 'Brother', adapter: 'windows' });
    expect(core.guessVendor('Microsoft Print to PDF').vendor).toBe('Virtuell');
    expect(core.guessVendor('HP LaserJet Pro M404')).toEqual({ vendor: '', adapter: 'windows' });
  });
});

describe('Druck-Kern: Binärdaten und Zuhören (Brother)', () => {
  it('Binärdaten kommen unverändert an; Meldungen des Druckers nach dem Senden werden mitgeliefert', async () => {
    const bytes = Buffer.from([0x00, 0x1b, 0x40, 0x80, 0xff, 0x67, 0x1a]);
    const got: Buffer[] = [];
    const srv = nodeNet.createServer((c) => { c.on('data', (d: Buffer) => { got.push(d); if (d.indexOf(0x1a) >= 0) c.write(Buffer.from([0x80, 0x20, 0x42, 0xfe])); }); c.on('error', () => undefined); });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const r = await core.sendTcp({ host: '127.0.0.1', port: (srv.address() as { port: number }).port, data: bytes, listenMs: 200 });
    expect(r.state).toBe('gesendet');
    expect(Buffer.concat(got).equals(bytes)).toBe(true);
    expect([...(r.reply ?? '')].map((c) => c.charCodeAt(0))).toEqual([0x80, 0x20, 0x42, 0xfe]);
    srv.close();
  });
});
