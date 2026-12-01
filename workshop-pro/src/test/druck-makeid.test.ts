// @vitest-environment node
import { createRequire } from 'node:module';
import http from 'node:http';
import { describe, expect, it } from 'vitest';

interface Lab { w: number; h: number; png: Buffer }
type Res = { state: string; error?: string; errCode?: string; done?: number; total?: number; image?: string; printers?: { printer: string; dots: number; hasDrive: string; usbId: string }[] };
type Core = {
  PORT: number; errorText: (c: string) => string;
  listPrinters: (o?: { port: number; timeoutMs?: number }) => Promise<Res>;
  printLabels: (o: { printer: string; hasDrive: string; labels: Lab[]; copies?: number; port: number; pauseMs?: number; fullTries?: number; keepMs?: number; isCancelled?: () => boolean }) => Promise<Res>;
  preview: (o: { printer: string; hasDrive: string; label: Lab; port: number; keepMs?: number }) => Promise<Res>;
};
const core = createRequire(import.meta.url)('../../electron/makeid-core.cjs') as Core;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==', 'base64');
const lab = (): Lab => ({ w: 496, h: 232, png: PNG });
const get = (url: string) => new Promise<Buffer | null>((res) => { http.get(url, (r) => { const p: Buffer[] = []; r.on('data', (d: Buffer) => p.push(d)); r.on('end', () => res(r.statusCode === 200 ? Buffer.concat(p) : null)); }).on('error', () => res(null)); });

interface Req { handleType: string; printer: string; hasDrive: string; copyNum: string; labels: { labelWidth: string; labelHeight: string; rfid: string; ddfLength: string; blocks: { type: string; x: string; y: string; width: string; height: string; path: string; oritention: string }[] }[] }
/** Nachgebauter MakeID-Dienst: nimmt Anfragen wie der echte an (encodeURI-JSON, form-urlencoded) und holt die Bilder ab. */
async function service(answer: (req: Req, n: number) => object | string) {
  const got: Req[] = [], images: (Buffer | null)[] = [], types: string[] = [];
  const srv = http.createServer((q, r) => {
    const p: Buffer[] = []; q.on('data', (d: Buffer) => p.push(d));
    q.on('end', async () => {
      types.push(String(q.headers['content-type']));
      const req = JSON.parse(decodeURI(Buffer.concat(p).toString('utf8'))) as Req; got.push(req);
      for (const l of req.labels ?? []) for (const b of l.blocks) images.push(await get(b.path));
      const a = answer(req, got.length); r.writeHead(200); r.end(typeof a === 'string' ? a : JSON.stringify(a));
    });
  });
  await new Promise<void>((res) => srv.listen(0, '127.0.0.1', () => res()));
  return { port: (srv.address() as { port: number }).port, got, images, types, close: () => srv.close() };
}
const OK = { errCode: 'PRINTER_ERROR_SUCCESS' };

describe('MakeID-Druckdienst', () => {
  it('fester Anschluss des Dienstes laut SDK', () => { expect(core.PORT).toBe(18188); });

  it('Druckerliste: Name, Punkte je mm, Treiber-Kennzeichen', async () => {
    const s = await service(() => ({ content: [{ printer: 'MakeID E1', dots: '8', hasDrive: '0', USBID: 'E1X123' }, { printer: 'MakeID Q1', dots: 12, hasDrive: '1' }, { kaputt: 1 }] }));
    const r = await core.listPrinters({ port: s.port });
    expect(s.got[0]).toEqual({ handleType: '0' });
    expect(s.types[0]).toBe('application/x-www-form-urlencoded');
    expect(r.printers).toEqual([{ printer: 'MakeID E1', dots: 8, hasDrive: '0', usbId: 'E1X123' }, { printer: 'MakeID Q1', dots: 12, hasDrive: '1', usbId: '' }]);
    s.close();
  });

  it('Dienst läuft nicht: nichts gesendet, klare Meldung', async () => {
    const s = await service(() => OK); const port = s.port; s.close(); await new Promise((r) => setTimeout(r, 30));
    expect((await core.listPrinters({ port })).state).toBe('nicht-verbunden');
    const r = await core.printLabels({ printer: 'MakeID E1', hasDrive: '0', labels: [lab()], port, keepMs: 10 });
    expect(r.state).toBe('nicht-verbunden'); expect(r.error).toContain('label-print-server');
  });

  it('Drucken: ein Bild über das ganze Etikett, alle Zahlen als Text, Bild ist für den Dienst abrufbar', async () => {
    const s = await service(() => OK);
    const r = await core.printLabels({ printer: 'MakeID E1', hasDrive: '0', labels: [lab()], copies: 2, port: s.port, keepMs: 50 });
    expect(r).toMatchObject({ state: 'uebergeben', done: 1, total: 1 });
    expect(s.got).toHaveLength(1);
    const q = s.got[0];
    expect(q).toMatchObject({ handleType: '1', printer: 'MakeID E1', hasDrive: '0', copyNum: '1' });
    expect(q.labels).toHaveLength(2); // Kopien = wiederholte Etiketten, wie im SDK
    expect(q.labels[0]).toMatchObject({ labelWidth: '496', labelHeight: '232', rfid: '', ddfLength: '0' });
    expect(q.labels[0].blocks).toHaveLength(1);
    expect(q.labels[0].blocks[0]).toMatchObject({ type: '3', x: '0', y: '0', width: '496', height: '232', oritention: '0' });
    expect(q.labels[0].blocks[0].path).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{24}\/0\.png$/);
    expect(s.images.every((b) => b?.equals(PNG))).toBe(true);
    // fremde Pfade liefert der Bildspeicher nicht aus
    expect(await get(q.labels[0].blocks[0].path.replace(/[0-9a-f]{24}/, 'x'.repeat(24)))).toBeNull();
    s.close();
  });

  it('mehr als 20 Etiketten gehen in Paketen zu 20', async () => {
    const s = await service(() => OK);
    const r = await core.printLabels({ printer: 'P', hasDrive: '1', labels: Array.from({ length: 45 }, lab), port: s.port, pauseMs: 1, keepMs: 50 });
    expect(r.state).toBe('uebergeben');
    expect(s.got.map((q) => q.labels.length)).toEqual([20, 20, 5]);
    expect(s.got[2].labels[4].blocks[0].path).toMatch(/\/44\.png$/);
    s.close();
  });

  it('Warteschlange voll: dieselben Etiketten werden erneut angeboten (handleType 3) – nichts doppelt', async () => {
    const s = await service((_q, n) => (n < 3 ? { errCode: 'PRINTER_ERROR_TASKFULL' } : OK));
    const r = await core.printLabels({ printer: 'P', hasDrive: '0', labels: [lab()], port: s.port, pauseMs: 1, keepMs: 50 });
    expect(r.state).toBe('uebergeben');
    expect(s.got.map((q) => q.handleType)).toEqual(['1', '3', '3']);
    s.close();
  });

  it('Fehler des Dienstes kommt verständlich zurück; nach angenommenen Paketen heißt es „teilweise“', async () => {
    const a = await service(() => ({ errCode: 'PRINTER_ERROR_OPEN_PORT_FAIL' }));
    const r1 = await core.printLabels({ printer: 'P', hasDrive: '0', labels: [lab()], port: a.port, keepMs: 50 });
    expect(r1.state).toBe('fehler'); expect(r1.error).toContain('findet den Drucker nicht'); expect(r1.done).toBe(0);
    a.close();
    const b = await service((_q, n) => (n === 1 ? OK : { errCode: 'PRINTER_ERROR_JSON_WRONG' }));
    const r2 = await core.printLabels({ printer: 'P', hasDrive: '0', labels: Array.from({ length: 25 }, lab), port: b.port, pauseMs: 1, keepMs: 50 });
    expect(r2).toMatchObject({ state: 'teilweise', done: 20, total: 25 });
    b.close();
  });

  it('unverständliche Antwort nach dem Senden ist „unklar“, nicht „fehlgeschlagen“', async () => {
    const s = await service(() => '<html>kaputt');
    expect((await core.printLabels({ printer: 'P', hasDrive: '0', labels: [lab()], port: s.port, keepMs: 50 })).state).toBe('unklar');
    s.close();
  });

  it('Vorschau: handleType 2, Bild des Dienstes kommt zurück; anderes als ein Bild wird nicht durchgereicht', async () => {
    const img = `data:image/png;base64,${PNG.toString('base64')}`;
    const s = await service(() => ({ errCode: 'PRINTER_BASE64', content: img }));
    const r = await core.preview({ printer: 'P', hasDrive: '0', label: lab(), port: s.port, keepMs: 50 });
    expect(s.got[0].handleType).toBe('2'); expect(r).toEqual({ state: 'ok', image: img });
    s.close();
    const bad = await service(() => ({ errCode: 'PRINTER_BASE64', content: 'javascript:alert(1)' }));
    expect((await core.preview({ printer: 'P', hasDrive: '0', label: lab(), port: bad.port, keepMs: 50 })).state).toBe('fehler');
    bad.close();
  });
});
