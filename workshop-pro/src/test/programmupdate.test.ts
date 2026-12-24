// @vitest-environment node
import { createRequire } from 'node:module';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const up = createRequire(import.meta.url)('../../electron/shell-update.cjs') as {
  isNewer: (a: string, b: string) => boolean;
  pickFromList: (d: unknown) => { version: string };
  RELEASES_API: string; RELEASES_LIST_API: string;
  pickRelease: (d: unknown) => { version: string; exe: { name: string; api: string; size: number | null }; sha: { api: string } | null; notes: string };
  parseSha: (t: string) => string;
  sha256File: (f: string) => Promise<string>;
  apiHeaders: (t: string, accept?: string) => Record<string, string>;
  downloadFile: (url: string, file: string, o: { headers?: Record<string, string>; idleMs?: number; attempts?: number; onProgress?: (r: number, t: number | null, a: number) => void; pause?: (ms: number) => Promise<void> }) => Promise<void>;
  errorText: (e: unknown) => string;
  applyScript: (o: { target: string; source: string; log: string }) => string;
};

const BODY = Buffer.alloc(200_000, 7);
const seen: { url: string; auth?: string; range?: string }[] = [];
let failOnce = true;
let port = 0, port2 = 0;
const s1 = createServer((req: IncomingMessage, res: ServerResponse) => {
  seen.push({ url: req.url!, auth: req.headers.authorization, range: req.headers.range });
  if (req.url === '/asset') { res.writeHead(302, { Location: `http://127.0.0.1:${port2}/blob` }); return res.end(); }
  if (req.url === '/missing') { res.writeHead(404); return res.end(); }
  res.writeHead(500); res.end();
});
const s2 = createServer((req: IncomingMessage, res: ServerResponse) => {
  seen.push({ url: req.url!, auth: req.headers.authorization, range: req.headers.range });
  const m = /bytes=(\d+)-/.exec(req.headers.range ?? '');
  const from = m ? Number(m[1]) : 0;
  if (failOnce && !m) {
    // erster Versuch: nur die Hälfte schicken, dann abbrechen
    failOnce = false;
    res.writeHead(200, { 'Content-Length': BODY.length });
    res.write(BODY.subarray(0, 100_000));
    setTimeout(() => res.destroy(), 20);
    return;
  }
  res.writeHead(from ? 206 : 200, { 'Content-Length': BODY.length - from });
  res.end(BODY.subarray(from));
});
beforeAll(async () => {
  await new Promise<void>((r) => s1.listen(0, '127.0.0.1', () => { port = (s1.address() as { port: number }).port; r(); }));
  await new Promise<void>((r) => s2.listen(0, '127.0.0.1', () => { port2 = (s2.address() as { port: number }).port; r(); }));
});
afterAll(() => { s1.close(); s2.close(); });

describe('Programm-Update (Exe) wie beim PMS', () => {
  it('Versionen vergleichen', () => {
    expect(up.isNewer('0.76.0', '0.75.0')).toBe(true);
    expect(up.isNewer('v1.0.0', '0.99.9')).toBe(true);
    expect(up.isNewer('0.75.0', '0.75.0')).toBe(false);
    expect(up.isNewer('0.74.9', '0.75.0')).toBe(false);
  });
  it('Quelle ist das öffentliche Programm-Repository; die neueste Veröffentlichung ohne Dateien wird übersprungen', () => {
    expect(up.RELEASES_API).toContain('/repos/jiuh9uio/Fos/');
    expect(up.RELEASES_LIST_API).toContain('/repos/jiuh9uio/Fos/releases');
    const full = (v: string) => ({ tag_name: `v${v}`, assets: [{ name: `FacilityOS-${v}.exe`, url: 'u', size: 1 }, { name: `FacilityOS-${v}.exe.sha256`, url: 's' }] });
    expect(up.pickFromList([{ tag_name: 'v0.294.0', assets: [] }, full('0.293.0'), full('0.292.0')]).version).toBe('0.293.0');
    expect(up.pickFromList([{ ...full('0.295.0'), draft: true }, { ...full('0.294.0'), prerelease: true }, full('0.293.0')]).version).toBe('0.293.0');
    expect(() => up.pickFromList([{ tag_name: 'v1', assets: [] }])).toThrow(/noch keine fertige/);
  });
  it('Veröffentlichung auswerten: Exe und Prüfsumme über die API-Adresse', () => {
    const r = up.pickRelease({ tag_name: 'v0.76.0', body: 'Neu', html_url: 'x', assets: [
      { name: 'Update einrichten.bat', url: 'a1' }, { name: 'WorkshopPro-0.76.0.exe', url: 'a2', size: 100 }, { name: 'WorkshopPro-0.76.0.exe.sha256', url: 'a3' },
    ] });
    expect(r).toMatchObject({ version: '0.76.0', exe: { api: 'a2', size: 100 }, sha: { api: 'a3' }, notes: 'Neu' });
    expect(() => up.pickRelease({ tag_name: 'v1', assets: [] })).toThrow(/keine Programmdatei/);
    expect(() => up.pickRelease({ tag_name: 'v0.77.0', assets: [{ name: 'WorkshopPro-0.76.0.exe', url: 'x' }] })).toThrow(/enthält die Programmdatei/);
  });
  it('Prüfsummen-Datei lesen', () => {
    const h = 'a'.repeat(64);
    expect(up.parseSha(`${h}  WorkshopPro-0.76.0.exe\n`)).toBe(h);
    expect(() => up.parseSha('kaputt')).toThrow();
  });
  it('Schlüssel nur an die GitHub-Schnittstelle, mit gültigem Format', () => {
    const t = 'github_pat_' + 'A1b2C3d4'.repeat(4);
    expect(up.apiHeaders(t).Authorization).toBe(`Bearer ${t}`);
    expect(up.apiHeaders('kein schlüssel').Authorization).toBeUndefined();
  });
  it('Download: Weiterleitung ohne Schlüssel, Abbruch wird fortgesetzt, Prüfsumme stimmt', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wp-up-')), file = join(dir, 'neu.exe');
    const progress: number[] = [];
    await up.downloadFile(`http://127.0.0.1:${port}/asset`, file, { headers: { Authorization: 'Bearer geheim', 'User-Agent': 't' }, idleMs: 3000, attempts: 3, pause: async () => {}, onProgress: (r) => progress.push(r) });
    expect(readFileSync(file).length).toBe(BODY.length);
    expect(await up.sha256File(file)).toBe(createHash('sha256').update(BODY).digest('hex'));
    expect(seen.find((x) => x.url === '/asset')!.auth).toBe('Bearer geheim');
    expect(seen.filter((x) => x.url === '/blob').every((x) => x.auth === undefined)).toBe(true); // Schlüssel nicht an fremden Server
    expect(seen.some((x) => x.url === '/blob' && x.range?.startsWith('bytes='))).toBe(true); // fortgesetzt
    expect(Math.max(...progress)).toBe(BODY.length);
  });
  it('404: kein endloses Wiederholen, verständliche Meldung', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wp-up-'));
    const before = seen.length;
    await expect(up.downloadFile(`http://127.0.0.1:${port}/missing`, join(dir, 'x'), { attempts: 5, pause: async () => {} })).rejects.toThrow(/404/);
    expect(seen.length - before).toBe(1);
    expect(up.errorText(new Error('Antwort 404 von api.github.com'))).toMatch(/Update-Repository/);
  });
  it('Hilfsskript: wartet, sichert, kopiert, stellt bei Fehler wieder her, startet neu', () => {
    const bat = up.applyScript({ target: 'C:\\Tools\\WorkshopPro.exe', source: 'C:\\U\\WorkshopPro-0.76.0.exe', log: 'C:\\U\\update.log' });
    expect(bat).toContain('goto swap');
    expect(bat).toContain('copy /Y "%TARGET%" "%TARGET%.vorher"');
    expect(bat).toContain('copy /Y "%SOURCE%" "%TARGET%"');
    expect(bat).toContain('copy /Y "%TARGET%.vorher" "%TARGET%"');
    expect(bat).toContain('start "FacilityOS" "%TARGET%"');
    expect(bat.includes('\r\n')).toBe(true);
    writeFileSync(join(tmpdir(), 'x.bat'), bat); expect(existsSync(join(tmpdir(), 'x.bat'))).toBe(true);
  });
});
