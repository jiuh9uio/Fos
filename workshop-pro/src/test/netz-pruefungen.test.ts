// @vitest-environment node
import { createRequire } from 'node:module';
import nodeNet from 'node:net';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluatePorts, evaluateSite, type PortResult, type SiteResult } from '../calc/net/securityCheck';
import { wlanPassword } from '../calc/net/wlanPassword';

const r = createRequire(import.meta.url);
const chk = r('../../electron/net-check.cjs') as {
  createPortCheck: (o?: { knock?: (ip: string, port: number) => Promise<string> }) => { run: (t: unknown[], n: { net: number; size: number }[]) => Promise<PortResult>; cancel: () => void; ports: { port: number }[] };
  tcpKnock: (ip: string, port: number, ms?: number) => Promise<string>;
  siteCheck: (h: string, o?: Record<string, unknown>) => Promise<SiteResult>; cleanHost: (h: string) => string; publicIp: (ip: string) => boolean;
};
const ip = (s: string) => s.split('.').reduce((n, p) => n * 256 + Number(p), 0);
const NETS = [{ net: ip('192.168.178.0'), size: 256 }];

describe('Portprüfung im eigenen Netz', () => {
  it('prüft nur eigene, fremde Geräte im Hausnetz – übersprungen: eigener Rechner, Gast, anderes Netz, Nicht-Hausnetz-Adressen, Unsinn', async () => {
    const seen: string[] = [];
    const pc = chk.createPortCheck({ knock: async (a, p) => { seen.push(`${a}:${p}`); return a === '192.168.178.20' && p === 23 ? 'offen' : 'zu'; } });
    const res = await pc.run([
      { ip: '192.168.178.1', name: 'FRITZ!Box', gateway: true }, { ip: '192.168.178.20', name: 'Alte Kamera' },
      { ip: '192.168.178.30', self: true }, { ip: '192.168.178.40', guest: true }, { ip: '192.168.179.5' }, { ip: '8.8.8.8' }, { ip: '127.0.0.1' }, { ip: '192.168.178.999' }, { ip: 'x; rm -rf' }, null,
    ], NETS);
    expect([...new Set(seen.map((s) => s.split(':')[0]))].sort()).toEqual(['192.168.178.1', '192.168.178.20']);
    expect(res.skipped).toBe(8);
    expect(res.devices.find((d) => d.ip === '192.168.178.20')!.open).toEqual([23]);
    expect(evaluatePorts({ ...res, ports: chk.createPortCheck().ports.map((p) => ({ ...p, label: '' })) })[0].level).toBe('achtung');
  });
  it('Feste Anschlussliste; keine Port-Auswahl von außen', () => {
    expect(chk.createPortCheck().ports.map((p) => p.port)).toEqual([21, 22, 23, 80, 139, 443, 445, 554, 1883, 3389, 5900, 8080, 9100]);
  });
  it('abbrechen stoppt die Prüfung', async () => {
    let n = 0; const pc = chk.createPortCheck({ knock: async () => { n++; if (n === 3) pc.cancel(); await new Promise((r2) => setTimeout(r2, 5)); return 'zu'; } });
    const res = await pc.run([{ ip: '192.168.178.2' }, { ip: '192.168.178.3' }, { ip: '192.168.178.4' }], NETS);
    expect(res.cancelled).toBe(true); expect(n).toBeLessThan(39);
  });
  it('Anklopfen sendet keine Daten (Drucker an 9100 druckt nichts)', async () => {
    let got = 0, connected = 0;
    const srv = nodeNet.createServer((s) => { connected++; s.on('data', () => { got++; }); });
    await new Promise<void>((res2) => srv.listen(0, '127.0.0.1', () => res2()));
    const port = (srv.address() as nodeNet.AddressInfo).port;
    expect(await chk.tcpKnock('127.0.0.1', port)).toBe('offen');
    await new Promise((r2) => setTimeout(r2, 50));
    expect(connected).toBe(1); expect(got).toBe(0);
    srv.close();
    expect(await chk.tcpKnock('127.0.0.1', port)).toBe('zu');
  });
  it('Ohne Bestätigung läuft nichts (Hauptprozess)', async () => {
    const net = r('../../electron/net-core.cjs') as { createNet: (o: unknown) => { portCheck: (c: unknown) => Promise<unknown> } };
    const svc = net.createNet({ file: join(mkdtempSync(join(tmpdir(), 'wp-pc-')), 'net.json'), fetchFn: async () => new Response('') });
    for (const v of [false, undefined, 'true', 1]) await expect(svc.portCheck(v)).rejects.toThrow(/bestätigen/);
  });
});

describe('Webseiten-Check', () => {
  const ok = { lookup: async () => [{ address: '93.184.216.34' }], tlsFn: async () => ({ reachable: true, authorized: true, error: '', validTo: '2027-03-01T00:00:00Z', protocol: 'TLSv1.3' }), now: () => new Date('2026-12-27T12:00:00Z') };
  it('nur normale Webnamen; keine Adressen, Pfade oder Hausnetz', async () => {
    expect(chk.cleanHost('https://Meine-Firma.de/start')).toBe('meine-firma.de');
    for (const bad of ['192.168.178.1', 'localhost', 'a b.de', 'x.de:8080', '', 'fritz.box.', '[::1]']) expect(() => chk.cleanHost(bad)).toThrow();
    expect(chk.publicIp('192.168.1.1') || chk.publicIp('10.0.0.1') || chk.publicIp('127.0.0.1') || chk.publicIp('169.254.1.1') || chk.publicIp('::1')).toBe(false);
    expect(chk.publicIp('93.184.216.34')).toBe(true);
    await expect(chk.siteCheck('intern.example.de', { ...ok, lookup: async () => [{ address: '192.168.178.20' }] })).rejects.toThrow(/öffentlichen Internet/);
    await expect(chk.siteCheck('gemischt.example.de', { ...ok, lookup: async () => [{ address: '93.184.216.34' }, { address: '10.0.0.5' }] })).rejects.toThrow(/öffentlichen Internet/);
    await expect(chk.siteCheck('gibtsnicht.example.de', { ...ok, lookup: async () => { throw new Error('x'); } })).rejects.toThrow(/nicht gefunden/);
  });
  it('gute Seite: Zertifikat, Weiterleitung, HSTS', async () => {
    const getFn = async (lib: { globalAgent?: { protocol?: string } }) => (lib === r('node:http') ? { status: 301, location: 'https://x.de/', hsts: '' } : { status: 200, location: '', hsts: 'max-age=31536000' });
    const res = await chk.siteCheck('x.de', { ...ok, getFn });
    expect(res.tls!.daysLeft).toBeGreaterThan(60);
    expect(evaluateSite(res).filter((f) => f.level === 'ok').map((f) => f.id)).toEqual(['site-tls', 'site-http', 'site-hsts']);
  });
  it('schlechte Seiten: ohne https, abgelaufen, Zertifikat bald weg', () => {
    const base: SiteResult = { host: 'x.de', checkedAt: '2026-12-27T00:00:00Z', tls: { ok: true, error: '', validTo: null, daysLeft: 400, protocol: '' }, http: { status: 200, toHttps: null }, hsts: { present: false, maxAge: null } };
    expect(evaluateSite({ ...base, tls: null }).find((f) => f.id === 'site-tls')!.level).toBe('achtung');
    expect(evaluateSite({ ...base, tls: { ...base.tls!, daysLeft: -3 } })[0].text).toContain('abgelaufen');
    expect(evaluateSite({ ...base, tls: { ...base.tls!, daysLeft: 10 } })[0].level).toBe('achtung');
    expect(evaluateSite(base).find((f) => f.id === 'site-http')!.level).toBe('achtung');
    expect(evaluateSite(base).some((f) => /dicht|sicher/i.test(f.text) && !/nicht|keine|Weiterleitung|Besucher/.test(f.text))).toBe(false);
  });
});

describe('WLAN-Kennwort bewerten', () => {
  it('zu kurz, schwach, mittel, gut – ohne erfundene Zeitangaben', () => {
    expect(wlanPassword('abc123').rating).toBe('zu-kurz');
    expect(wlanPassword('12345678').rating).toBe('schwach');
    expect(wlanPassword('fritzbox2020!').rating).toBe('schwach');
    expect(wlanPassword('Kuchenblech7Tanne').rating).toBe('gut');
    expect(wlanPassword('Zx9#kLm2Qp').rating).toBe('mittel');
    expect(JSON.stringify(wlanPassword('Kuchenblech7Tanne'))).not.toMatch(/Jahre|Sekunden|Stunden/);
  });
});
