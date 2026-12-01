// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type Net = { createNet: (o: { file: string; fetchFn: (u: string, o?: unknown) => Promise<Response> }) => { fritzSave: (v: unknown) => unknown; fritzBlock: (ip: string, block: boolean) => Promise<{ ip: string; blocked: boolean; access: string }> } };
const net = createRequire(import.meta.url)('../../electron/net-core.cjs') as Net;
const file = () => join(mkdtempSync(join(tmpdir(), 'wp-sperre-')), 'net.json');

/** Nachgebaute FRITZ!Box mit HostFilter-Dienst; merkt sich gesperrte Adressen und alle Aufrufe. */
function fakeBox(withService = true) {
  const blocked = new Set<string>(), calls: string[] = [];
  const fetchFn = async (url: string, o?: unknown) => {
    if (url.endsWith('/tr64desc.xml')) return new Response(`<root><serviceList><service><serviceType>urn:dslforum-org:service:Hosts:1</serviceType><controlURL>/upnp/control/hosts</controlURL></service>${withService ? '<service><serviceType>urn:dslforum-org:service:X_AVM-DE_HostFilter:1</serviceType><serviceId>urn:X_AVM-DE_HostFilter-com:serviceId:X_AVM-DE_HostFilter1</serviceId><controlURL>/upnp/control/x_hostfilter</controlURL></service>' : ''}</serviceList></root>`, { status: 200 });
    const req = o as { headers: Record<string, string>; body: string };
    const [service, action] = (req.headers.SOAPACTION || '').replace(/"/g, '').split('#');
    const ip = (/<NewIPv4Address>([^<]*)</.exec(req.body) || [])[1] || '';
    calls.push(`${new URL(url).pathname} ${service.split(':').at(-2)} ${action} ${ip}`);
    const wrap = (inner: string) => new Response(`<s:Envelope><s:Body><u:${action}Response>${inner}</u:${action}Response></s:Body></s:Envelope>`, { status: 200 });
    if (action === 'DisallowWANAccessByIP') { if (/<NewDisallow>1</.test(req.body)) blocked.add(ip); else blocked.delete(ip); return wrap(''); }
    if (action === 'GetWANAccessByIP') return wrap(`<NewDisallow>${blocked.has(ip) ? 1 : 0}</NewDisallow><NewWANAccess>${blocked.has(ip) ? 'denied' : 'granted'}</NewWANAccess>`);
    return new Response('<errorCode>401</errorCode>', { status: 500 });
  };
  return { fetchFn, blocked, calls };
}

describe('FRITZ!Box: unbefugte Geräte sperren', () => {
  it('sperrt und gibt frei über den HostFilter-Dienst; Steueradresse aus der Beschreibung der Box', async () => {
    const box = fakeBox();
    const n = net.createNet({ file: file(), fetchFn: box.fetchFn });
    n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
    expect(await n.fritzBlock('192.168.178.77', true)).toEqual({ ip: '192.168.178.77', blocked: true, access: 'denied' });
    expect(box.blocked.has('192.168.178.77')).toBe(true);
    expect(box.calls[0]).toBe('/upnp/control/x_hostfilter X_AVM-DE_HostFilter DisallowWANAccessByIP 192.168.178.77');
    expect((await n.fritzBlock('192.168.178.77', false)).blocked).toBe(false);
    expect(box.blocked.size).toBe(0);
  });
  it('sperrt nie den Router, keine fremden Adressen; meldet verständlich, wenn die Box den Dienst nicht hat', async () => {
    const box = fakeBox();
    const n = net.createNet({ file: file(), fetchFn: box.fetchFn });
    n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
    await expect(n.fritzBlock('192.168.178.1', true)).rejects.toThrow(/Router/);
    await expect(n.fritzBlock('8.8.8.8', true)).rejects.toThrow(/Hausnetz/);
    await expect(n.fritzBlock('192.168.178.5; rm', true)).rejects.toThrow(/Hausnetz/);
    expect(box.calls).toEqual([]);
    const old = net.createNet({ file: file(), fetchFn: fakeBox(false).fetchFn });
    old.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
    await expect(old.fritzBlock('192.168.178.77', true)).rejects.toThrow(/HostFilter/);
  });
});
