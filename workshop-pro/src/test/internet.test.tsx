// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { guessDevice } from '../calc/net/devicekind';
import { wifiProblem, wifiQrText } from '../calc/net/wifi';

type Net = {
  createNet: (o: { file: string; fetchFn?: (u: string, o?: unknown) => Promise<Response>; now?: () => Date }) => {
    tick: (check?: () => Promise<boolean>) => Promise<string>; init: () => void; outages: () => { outages: { startedAt: string; endedAt: string | null; uncertain: boolean }[] };
    alert: () => { offline: boolean; since: string | null }; fritzSave: (v: unknown) => unknown; fritzAction: (a: string) => Promise<unknown>;
  };
  parseNeighbors: (t: string) => { ip: string; mac: string }[]; parseGateway: (t: string, linux: boolean) => string | null;
  digestHeader: (www: string, m: string, p: string, u: string, pw: string, cn?: string) => string; isPrivateIp: (ip: string) => boolean;
};
const net = createRequire(import.meta.url)('../../electron/net-core.cjs') as Net;
const file = () => join(mkdtempSync(join(tmpdir(), 'wp-net-')), 'net.json');

describe('Internet & Hausnetz (aus dem PMS)', () => {
  it('liest die Nachbartabelle von Windows (deutsch) und Linux; Rundruf und Multicast fallen weg', () => {
    const win = `Schnittstelle: 192.168.178.20 --- 0x7\n  Internetadresse      Physische Adresse     Typ\n  192.168.178.1         3c-a6-2f-11-22-33     dynamisch\n  192.168.178.31        a2-b4-c6-d8-e0-f2     dynamisch\n  192.168.178.255       ff-ff-ff-ff-ff-ff     statisch\n  224.0.0.22            01-00-5e-00-00-16     statisch`;
    expect(net.parseNeighbors(win)).toEqual([{ ip: '192.168.178.1', mac: '3c:a6:2f:11:22:33' }, { ip: '192.168.178.31', mac: 'a2:b4:c6:d8:e0:f2' }]);
    const lin = 'IP address       HW type     Flags       HW address            Mask     Device\n192.168.1.5      0x1         0x2         aa:bb:cc:dd:ee:ff     *        eth0';
    expect(net.parseNeighbors(lin)).toEqual([{ ip: '192.168.1.5', mac: 'aa:bb:cc:dd:ee:ff' }]);
  });

  it('findet den Router in der Routentabelle', () => {
    expect(net.parseGateway('          0.0.0.0          0.0.0.0    192.168.178.1   192.168.178.20     25', false)).toBe('192.168.178.1');
    expect(net.parseGateway('Iface\tDestination\tGateway\neth0\t00000000\t01B2A8C0\t0003', true)).toBe('192.168.178.1');
    expect(net.isPrivateIp('192.168.178.1')).toBe(true);
    expect(net.isPrivateIp('8.8.8.8')).toBe(false);
  });

  it('Digest-Anmeldung der FRITZ!Box nach RFC 2617 (Beispiel aus der RFC)', () => {
    const h = net.digestHeader('Digest realm="testrealm@host.com", qop="auth", nonce="dcd98b7102dd2f0e8b11d0f600bfb0c093", opaque="5ccc069c403ebaf9f0171e9517f40e41"', 'GET', '/dir/index.html', 'Mufasa', 'Circle Of Life', '0a4f113b');
    expect(h).toContain('response="6629fae49393a05397450978507c4ef1"');
  });

  it('Ausfallprotokoll: Ausfall ab der zweiten fehlgeschlagenen Prüfung, Beginn = erste; Ende beim nächsten Erfolg', async () => {
    let t = new Date('2026-11-24T10:00:00Z');
    const n = net.createNet({ file: file(), now: () => t });
    n.init();
    expect(await n.tick(async () => false)).toBe('first-fail');
    expect(n.outages().outages).toHaveLength(0);
    t = new Date('2026-11-24T10:01:00Z');
    expect(await n.tick(async () => false)).toBe('offline');
    expect(n.alert()).toMatchObject({ offline: true, since: '2026-11-24T10:00:00.000Z' });
    t = new Date('2026-11-24T10:07:00Z');
    expect(await n.tick(async () => true)).toBe('online');
    expect(n.outages().outages[0]).toMatchObject({ startedAt: '2026-11-24T10:00:00.000Z', endedAt: '2026-11-24T10:07:00.000Z', uncertain: false });
    expect(n.alert().offline).toBe(false);
  });

  it('Programm während eines Ausfalls beendet: beim nächsten Start „Ende unbekannt“', async () => {
    const f = file();
    let t = new Date('2026-11-24T10:00:00Z');
    const a = net.createNet({ file: f, now: () => t });
    await a.tick(async () => false); t = new Date('2026-11-24T10:01:00Z'); await a.tick(async () => false);
    const b = net.createNet({ file: f, now: () => new Date('2026-11-24T12:00:00Z') });
    b.init();
    expect(b.outages().outages[0]).toMatchObject({ uncertain: true, endedAt: '2026-11-24T12:00:00.000Z' });
  });

  it('FRITZ!Box: nur Adressen im Hausnetz; „Verbindung neu aufbauen“ sendet ForceTermination mit Digest-Anmeldung', async () => {
    const calls: { url: string; auth?: string; action?: string }[] = [];
    const fetchFn = async (url: string, o?: unknown) => {
      const opt = o as { headers?: Record<string, string> } | undefined;
      calls.push({ url, auth: opt?.headers?.Authorization, action: opt?.headers?.SOAPACTION });
      if (!opt?.headers?.Authorization) return new Response('', { status: 401, headers: { 'www-authenticate': 'Digest realm="F!Box SOAP-Auth", nonce="abc", qop="auth"' } });
      return new Response('<s:Envelope><s:Body><u:ForceTerminationResponse/></s:Body></s:Envelope>', { status: 200 });
    };
    const n = net.createNet({ file: file(), fetchFn });
    expect(() => n.fritzSave({ enabled: true, host: '8.8.8.8', user: 'a', password: 'b' })).toThrow(/Hausnetz/);
    n.fritzSave({ enabled: true, host: '192.168.178.1', port: 49000, user: 'hausmeister', password: 'geheim' });
    await expect(n.fritzAction('reconnect')).resolves.toEqual({ ok: true });
    expect(calls[0].url).toBe('http://192.168.178.1:49000/upnp/control/wanpppconn1');
    expect(calls[0].action).toContain('ForceTermination');
    expect(calls[1].auth).toMatch(/^Digest username="hausmeister", realm="F!Box SOAP-Auth"/);
  });

  it('Gäste-WLAN-QR im üblichen Format, Sonderzeichen geschützt; Geräte-Einordnung aus dem Namen', () => {
    expect(wifiQrText({ ssid: 'Schützenhaus;Gast', password: 'a:b"c12345', open: false, note: '' })).toBe('WIFI:T:WPA;S:Schützenhaus\\;Gast;P:a\\:b\\"c12345;;');
    expect(wifiQrText({ ssid: 'Gast', password: '', open: true, note: '' })).toBe('WIFI:T:nopass;S:Gast;;');
    expect(wifiProblem({ ssid: 'Gast', password: 'kurz', open: false, note: '' })).toMatch(/mindestens 8/);
    expect(guessDevice({ names: ['iPad-Hausmeister.fritz.box'] }).label).toBe('Tablet');
    expect(guessDevice({ names: ['NPI3A4B5C'] }).label).toBe('Drucker');
    expect(guessDevice({ names: [''], gateway: true }).label).toBe('Router / WLAN-Verstärker');
  });
});
