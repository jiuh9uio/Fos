// @vitest-environment jsdom
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InternetPage from '../modules/InternetPage';
import { parseRemoteLink } from '../calc/net/remote';
import { fritzLinkStore } from '../store/net';

type Handler = (req: unknown, res: unknown) => Promise<void>;
const remote = createRequire(import.meta.url)('../../electron/remote-core.cjs') as { createRemote: (o: Record<string, unknown>) => { handler: Handler }; PRIVATE: (a: string) => boolean };
const netCore = createRequire(import.meta.url)('../../electron/net-core.cjs') as { createNet: (o: Record<string, unknown>) => Record<string, (...a: unknown[]) => unknown> };

const TOKEN = 'a'.repeat(32);
/** Anfrage ohne echtes Netzwerk an den Handler schicken */
async function call(h: Handler, { url, method = 'GET', ip = '192.168.178.30', headers = {} }: { url: string; method?: string; ip?: string; headers?: Record<string, string> }) {
  let status = 0, head: Record<string, string> = {}, body = '';
  await h({ url, method, headers, socket: { remoteAddress: ip } }, { writeHead: (s: number, hd: Record<string, string>) => { status = s; head = hd; }, end: (b: string) => { body = b; } });
  return { status, head, body, json: () => JSON.parse(body) };
}
const fakeNet = (o: Partial<Record<string, unknown>> = {}) => ({
  fritzGet: async () => ({ enabled: true, hasPassword: true, host: '192.168.178.1' }),
  fritzInfo: async () => ({ model: 'FRITZ!Box 7590', version: '8.0', uptimeSec: 3600, connection: 'Connected', externalIp: '' }),
  fritzLast: () => ({ model: 'FRITZ!Box 7590', version: '8.0', uptimeSec: 100, connection: 'Connected', readAt: '2026-12-01T10:00:00.000Z' }),
  fritzAction: vi.fn(async () => ({ ok: true })),
  alert: () => ({ offline: true, since: '2026-12-04T08:00:00.000Z', steps: [] }),
  ...o,
});

describe('Fernbedienung im Hausnetz (Rechner)', () => {
  it('nur Hausnetz, nur mit Zugangscode', async () => {
    const { handler } = remote.createRemote({ net: fakeNet(), token: TOKEN });
    expect((await call(handler, { url: `/f/${TOKEN}`, ip: '8.8.8.8' })).status).toBe(403);
    expect((await call(handler, { url: `/f/${'b'.repeat(32)}` })).status).toBe(404);
    expect((await call(handler, { url: '/' })).status).toBe(404);
    const p = await call(handler, { url: `/f/${TOKEN}` });
    expect(p.status).toBe(200);
    expect(p.head['Content-Security-Policy']).toContain("default-src 'none'");
    expect(p.head['Access-Control-Allow-Origin']).toBeUndefined();
    expect(p.body).toContain('FRITZ!Box neu starten');
    expect(remote.PRIVATE('::ffff:10.0.0.5')).toBe(true);
    expect(remote.PRIVATE('203.0.113.9')).toBe(false);
  });
  it('Status ohne Internet: Box antwortet über den Rechner; antwortet sie nicht, bleiben die letzten Werte', async () => {
    const ok = await call(remote.createRemote({ net: fakeNet(), token: TOKEN }).handler, { url: `/f/${TOKEN}/status` });
    expect(ok.json()).toMatchObject({ offline: true, box: { configured: true, fresh: true, model: 'FRITZ!Box 7590' } });
    const down = await call(remote.createRemote({ net: fakeNet({ fritzInfo: async () => { throw new Error('Die FRITZ!Box antwortet nicht.'); } }), token: TOKEN }).handler, { url: `/f/${TOKEN}/status` });
    expect(down.json().box).toMatchObject({ configured: true, fresh: false, model: 'FRITZ!Box 7590', readAt: '2026-12-01T10:00:00.000Z' });
    const none = await call(remote.createRemote({ net: fakeNet({ fritzGet: async () => ({ enabled: false, hasPassword: false, host: '' }) }), token: TOKEN }).handler, { url: `/f/${TOKEN}/status` });
    expect(none.json().box.configured).toBe(false);
  });
  it('Neustart nur per POST mit eigenem Kopf, höchstens einmal pro Minute', async () => {
    const net = fakeNet(); let t = 1_000_000;
    const { handler } = remote.createRemote({ net, token: TOKEN, now: () => t });
    expect((await call(handler, { url: `/f/${TOKEN}/reboot` })).status).toBe(405);
    expect((await call(handler, { url: `/f/${TOKEN}/reboot`, method: 'POST' })).status).toBe(405);
    const r = await call(handler, { url: `/f/${TOKEN}/reboot`, method: 'POST', headers: { 'x-fos': '1' } });
    expect(r.json()).toEqual({ ok: true });
    expect(net.fritzAction).toHaveBeenCalledWith('reboot');
    expect((await call(handler, { url: `/f/${TOKEN}/reconnect`, method: 'POST', headers: { 'x-fos': '1' } })).status).toBe(429);
    t += 61_000;
    expect((await call(handler, { url: `/f/${TOKEN}/reconnect`, method: 'POST', headers: { 'x-fos': '1' } })).json()).toEqual({ ok: true });
    expect(net.fritzAction).toHaveBeenLastCalledWith('reconnect');
  });
});

describe('Rechner merkt sich Box und Fernbedienung', () => {
  it('zuletzt gelesene Box-Angaben bleiben gespeichert; Zugangscode wird erzeugt und auf Wunsch erneuert', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'wp-remote-')), 'net.json');
    const box = async (_u: string, o?: { headers: Record<string, string> }) => {
      const action = (o?.headers.SOAPACTION || '').replace(/"/g, '').split('#')[1];
      const wrap = (inner: string) => new Response(`<s:Envelope><s:Body><u:${action}Response>${inner}</u:${action}Response></s:Body></s:Envelope>`, { status: 200 });
      if (action === 'GetInfo' && o?.headers.SOAPACTION.includes('DeviceInfo')) return wrap('<NewModelName>FRITZ!Box 7590</NewModelName><NewSoftwareVersion>154.08.00</NewSoftwareVersion><NewUpTime>500</NewUpTime>');
      return new Response('<errorCode>401</errorCode>', { status: 500 });
    };
    const n = netCore.createNet({ file, fetchFn: box });
    n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'u', password: 'p' });
    await n.fritzInfo();
    const again = netCore.createNet({ file, fetchFn: async () => { throw new Error('weg'); } });
    expect(again.fritzLast()).toMatchObject({ model: 'FRITZ!Box 7590', version: '154.08.00' });
    expect(again.remoteGet()).toMatchObject({ enabled: false, token: '' });
    const a = again.remoteSave({ enabled: true }) as { token: string };
    expect(a.token).toMatch(/^[0-9a-f]{32}$/);
    expect((again.remoteSave({ enabled: true }) as { token: string }).token).toBe(a.token);
    expect((again.remoteSave({ enabled: true, newToken: true }) as { token: string }).token).not.toBe(a.token);
    expect(() => again.remoteSave({ enabled: true, port: 80 })).toThrow();
  });
});

describe('iPad: Link zum Rechner', () => {
  afterEach(() => { cleanup(); localStorage.clear(); fritzLinkStore.set({ url: '' }); });
  it('nimmt nur Links ins Hausnetz an', () => {
    expect(parseRemoteLink(` http://192.168.178.20:47780/f/${TOKEN}/ `)).toBe(`http://192.168.178.20:47780/f/${TOKEN}`);
    expect(parseRemoteLink(`https://example.com:47780/f/${TOKEN}`)).toBeNull();
    expect(parseRemoteLink(`http://8.8.8.8:47780/f/${TOKEN}`)).toBeNull();
    expect(parseRemoteLink(`http://192.168.178.20/f/${TOKEN}`)).toBeNull();
    expect(parseRemoteLink('http://192.168.178.20:47780/f/abc')).toBeNull();
  });
  it('Link speichern – danach ein Knopf zur Fernbedienung, auch ohne Internet (lokal gespeichert)', async () => {
    const v = render(<MemoryRouter initialEntries={['/internet']}><InternetPage /></MemoryRouter>);
    const input = await v.findByLabelText('Link vom Rechner');
    fireEvent.change(input, { target: { value: 'http://example.com' } });
    fireEvent.click(v.container.querySelector('[data-fritz-link-save]')!);
    expect(v.container.textContent).toContain('kein Fernbedienungs-Link');
    fireEvent.change(input, { target: { value: `http://192.168.178.20:47780/f/${TOKEN}` } });
    fireEvent.click(v.container.querySelector('[data-fritz-link-save]')!);
    const a = v.container.querySelector('[data-fritz-remote]') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe(`http://192.168.178.20:47780/f/${TOKEN}`);
    expect(JSON.parse(localStorage.getItem('wp.fritzFern')!).url).toBe(`http://192.168.178.20:47780/f/${TOKEN}`);
  });
});

describe('Rechner: Fernbedienung einschalten', () => {
  const w = window as unknown as { workshopDesktop?: unknown };
  afterEach(() => { cleanup(); delete w.workshopDesktop; });
  it('Schalter zeigt Link und QR-Code', async () => {
    let state = { enabled: false, port: 47780, running: false, error: '', urls: [] as string[] };
    const remoteSave = vi.fn(async (o: { enabled: boolean }) => { state = { ...state, enabled: o.enabled, running: o.enabled, urls: o.enabled ? [`http://192.168.178.20:47780/f/${TOKEN}`] : [] }; return { value: state }; });
    w.workshopDesktop = { net: {
      status: async () => ({ value: { online: false, ms: null, checkedAt: new Date().toISOString(), addresses: [], error: 'keine Antwort' } }),
      outages: async () => ({ value: { monitoring: true, outages: [] } }),
      fritzGet: async () => ({ value: { enabled: true, host: '192.168.178.1', port: 49000, user: 'u', hasPassword: true, auto: false, autoAfterMin: 5 } }),
      fritzLast: async () => ({ value: { model: 'FRITZ!Box 7590', version: '8.0', uptimeSec: 1, connection: 'Connected', readAt: '2026-12-01T10:00:00.000Z' } }),
      remoteGet: async () => ({ value: state }), remoteSave,
    } };
    const v = render(<MemoryRouter initialEntries={['/internet']}><InternetPage /></MemoryRouter>);
    await waitFor(() => expect(v.container.querySelector('[data-remote-toggle]')).not.toBeNull());
    await waitFor(() => expect(v.container.querySelector('[data-fritz-last]')?.textContent).toContain('FRITZ!Box 7590'));
    fireEvent.click(v.container.querySelector('[data-remote-toggle]')!);
    await waitFor(() => expect(v.container.querySelector('[data-remote-urls]')).not.toBeNull());
    expect(v.container.querySelector('[data-remote-urls]')!.textContent).toContain(`/f/${TOKEN}`);
    expect(v.container.querySelector('[data-remote-urls] svg')).not.toBeNull();
    expect(remoteSave).toHaveBeenCalledWith({ enabled: true, port: 47780 });
  });
});
