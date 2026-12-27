// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluateBox, summarize, type BoxSecurityRaw } from '../calc/net/securityCheck';

type Net = { createNet: (o: { file: string; fetchFn: (u: string, o?: unknown) => Promise<Response> }) => { fritzSave: (v: unknown) => unknown; fritzSecurity: () => Promise<BoxSecurityRaw> } };
const net = createRequire(import.meta.url)('../../electron/net-core.cjs') as Net;
const file = () => join(mkdtempSync(join(tmpdir(), 'wp-seccheck-')), 'net.json');

interface Opt { noService?: string[]; deny606?: string[]; unauthorized?: boolean; upnp?: boolean; anon?: boolean; myfritz?: boolean; forwards?: number; portErrAt?: number; hideActions?: string[]; beacon?: string; update?: boolean }
/** Nachgebaute FRITZ!Box mit Dienstliste, SCPD-Dateien (Aktionsnamen) und Antworten mit den Feldnamen aus den AVM-Beschreibungen. Merkt sich alle Aufrufe. */
function fakeBox(o: Opt = {}) {
  const calls: string[] = [];
  const S: Record<string, { type: string; path: string; actions: string[] }> = {
    ui: { type: 'UserInterface:1', path: '/upnp/control/userif', actions: ['GetInfo'] },
    anon: { type: 'LANConfigSecurity:1', path: '/upnp/control/lanconfigsecurity', actions: ['X_AVM-DE_GetAnonymousLogin'] },
    myfritz: { type: 'X_AVM-DE_MyFritz:1', path: '/upnp/control/x_myfritz', actions: ['GetInfo'] },
    upnp: { type: 'X_AVM-DE_UPnP:1', path: '/upnp/control/x_upnp', actions: ['GetInfo'] },
    ip: { type: 'WANIPConnection:1', path: '/upnp/control/wanipconnection1', actions: ['GetPortMappingNumberOfEntries', 'GetGenericPortMappingEntry'] },
    w1: { type: 'WLANConfiguration:1', path: '/upnp/control/wlanconfig1', actions: ['GetInfo', 'X_AVM-DE_GetWLANExtInfo', 'GetTotalAssociations', 'X_AVM-DE_GetWPSInfo'] },
    w3: { type: 'WLANConfiguration:3', path: '/upnp/control/wlanconfig3', actions: ['GetInfo', 'X_AVM-DE_GetWLANExtInfo', 'GetTotalAssociations'] },
  };
  const present = Object.entries(S).filter(([k]) => !(o.noService ?? []).includes(k));
  const desc = `<root><device><serviceList>${present.map(([, s]) => `<service><serviceType>urn:dslforum-org:service:${s.type}</serviceType><controlURL>${s.path}</controlURL><SCPDURL>/scpd/${s.type.replace(/[:]/g, '_')}.xml</SCPDURL></service>`).join('')}</serviceList></device></root>`;
  const fetchFn = async (url: string, opt?: unknown) => {
    const u = new URL(url);
    if (u.pathname === '/tr64desc.xml') return new Response(desc, { status: 200 });
    if (u.pathname.startsWith('/scpd/')) {
      const s = present.find(([, x]) => u.pathname.includes(x.type.replace(/[:]/g, '_')))![1];
      return new Response(`<scpd><actionList>${s.actions.filter((a) => !(o.hideActions ?? []).includes(a)).map((a) => `<action><name>${a}</name></action>`).join('')}</actionList></scpd>`, { status: 200 });
    }
    const req = opt as { headers: Record<string, string>; body: string };
    const [service, action] = (req.headers.SOAPACTION || '').replace(/"/g, '').split('#');
    const path = u.pathname;
    calls.push(`${path} ${action}`);
    if (o.unauthorized) return new Response('', { status: 401, headers: { 'www-authenticate': 'Basic realm="x"' } });
    const ok = (inner: string) => new Response(`<s:Envelope><s:Body><u:${action}Response xmlns:u="${service}">${inner}</u:${action}Response></s:Body></s:Envelope>`, { status: 200 });
    const fault = (code: string) => new Response(`<s:Envelope><s:Body><s:Fault><detail><UPnPError><errorCode>${code}</errorCode><errorDescription>x</errorDescription></UPnPError></detail></s:Fault></s:Body></s:Envelope>`, { status: 500 });
    const key = Object.entries(S).find(([, s]) => s.path === path)?.[0] ?? '';
    if ((o.deny606 ?? []).includes(key)) return fault('606');
    if (key === 'ui') return ok(`<NewUpgradeAvailable>${o.update ? 1 : 0}</NewUpgradeAvailable><NewX_AVM-DE_Version>7.57</NewX_AVM-DE_Version>`);
    if (key === 'anon') return ok(`<NewX_AVM-DE_AnonymousLoginEnabled>${o.anon ? 1 : 0}</NewX_AVM-DE_AnonymousLoginEnabled><NewX_AVM-DE_ButtonLoginEnabled>1</NewX_AVM-DE_ButtonLoginEnabled>`);
    if (key === 'myfritz') return ok(`<NewEnabled>${o.myfritz ? 1 : 0}</NewEnabled><NewDeviceRegistered>1</NewDeviceRegistered><NewDynDNSName>abc.myfritz.net</NewDynDNSName><NewPort>443</NewPort>`);
    if (key === 'upnp') return ok(`<NewEnable>${o.upnp ? 1 : 0}</NewEnable><NewUPnPMediaServer>0</NewUPnPMediaServer>`);
    if (key === 'ip') {
      const n = o.forwards ?? 0;
      if (action === 'GetPortMappingNumberOfEntries') return ok(`<NewPortMappingNumberOfEntries>${n}</NewPortMappingNumberOfEntries>`);
      const i = Number((/<NewPortMappingIndex>(\d+)</.exec(req.body) || [])[1]);
      if (o.portErrAt === i) return fault('501');
      if (i >= n) return fault('713');
      return ok(`<NewRemoteHost></NewRemoteHost><NewExternalPort>${8000 + i}</NewExternalPort><NewProtocol>TCP</NewProtocol><NewInternalPort>80</NewInternalPort><NewInternalClient>192.168.178.${20 + i}</NewInternalClient><NewEnabled>1</NewEnabled><NewPortMappingDescription>Kamera ${i}</NewPortMappingDescription><NewLeaseDuration>0</NewLeaseDuration>`);
    }
    if (key === 'w1' || key === 'w3') {
      const guest = key === 'w3';
      if (action === 'GetInfo') return ok(`<NewEnable>1</NewEnable><NewStatus>Up</NewStatus><NewChannel>6</NewChannel><NewSSID>${guest ? 'Gast' : 'Haus'}</NewSSID><NewBeaconType>${guest ? 'None' : o.beacon ?? '11i'}</NewBeaconType><NewStandard>n</NewStandard>`);
      if (action === 'X_AVM-DE_GetWLANExtInfo') return ok(`<NewX_AVM-DE_APEnabled>1</NewX_AVM-DE_APEnabled><NewX_AVM-DE_APType>${guest ? 'guest' : 'normal'}</NewX_AVM-DE_APType>`);
      if (action === 'GetTotalAssociations') return ok('<NewTotalAssociations>1</NewTotalAssociations>');
      if (action === 'X_AVM-DE_GetWPSInfo') return ok('<NewX_AVM-DE_WPSMode>disabled</NewX_AVM-DE_WPSMode><NewX_AVM-DE_WPSStatus>off</NewX_AVM-DE_WPSStatus>');
    }
    return fault('401');
  };
  const svc = net.createNet({ file: file(), fetchFn });
  svc.fritzSave({ enabled: true, host: '192.168.178.1', port: 49000, user: 'u', password: 'p', auto: false, autoAfterMin: 5 });
  return { svc, calls };
}
const lvl = (raw: BoxSecurityRaw, id: string) => evaluateBox(raw).find((f) => f.id === id)?.level;

describe('Sicherheits-Check der FRITZ!Box (nur lesen)', () => {
  it('ruhige Box: alles gelesen, nichts verändert, nur Abfragen', async () => {
    const { svc, calls } = fakeBox();
    const raw = await svc.fritzSecurity();
    expect(raw.checks.map((c) => c.state)).toEqual(['gelesen', 'gelesen', 'gelesen', 'gelesen', 'gelesen', 'gelesen']);
    expect(calls.every((c) => /Get|X_AVM-DE_Get/.test(c.split(' ')[1]))).toBe(true); // keine Set…/Reboot/…-Aktion
    expect(['update', 'anon', 'myfritz', 'upnp', 'ports'].map((id) => lvl(raw, id))).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
    expect(evaluateBox(raw).find((f) => f.id === 'wlan-3')?.level).toBe('achtung'); // Gastnetz offen
    expect(evaluateBox(raw).find((f) => f.id === 'wlan-1')?.level).toBe('ok');
    expect(evaluateBox(raw).find((f) => f.id === 'wps-1')?.level).toBe('info'); // WPS: Rohwert, keine Bewertung erfunden
  });
  it('Auffälligkeiten: Update, anonyme Anmeldung, MyFRITZ!, UPnP, Portfreigaben, altes WLAN-Verfahren', async () => {
    const { svc } = fakeBox({ update: true, anon: true, myfritz: true, upnp: true, forwards: 2, beacon: 'WPAand11i' });
    const raw = await svc.fritzSecurity();
    expect(['update', 'anon', 'myfritz', 'upnp', 'ports', 'wlan-1'].map((id) => lvl(raw, id))).toEqual(Array(6).fill('achtung'));
    const ports = evaluateBox(raw).find((f) => f.id === 'ports')!;
    expect(ports.detail).toHaveLength(2); expect(ports.detail![0]).toContain('Kamera 0');
    expect(summarize(evaluateBox(raw)).achtung).toBeGreaterThanOrEqual(6);
  });
  it('fehlendes Recht (606) und fehlender Dienst sind „nicht prüfbar“, nie grün', async () => {
    const { svc } = fakeBox({ deny606: ['anon', 'upnp'], noService: ['myfritz'] });
    const raw = await svc.fritzSecurity();
    expect(['anon', 'upnp', 'myfritz'].map((id) => lvl(raw, id))).toEqual(['unbekannt', 'unbekannt', 'unbekannt']);
    expect(evaluateBox(raw).find((f) => f.id === 'anon')!.text).toContain('Recht');
    expect(summarize(evaluateBox(raw)).unbekannt).toBe(3);
  });
  it('Aktion, die die Box in ihrer Beschreibung nicht nennt, wird nicht aufgerufen', async () => {
    const { svc, calls } = fakeBox({ hideActions: ['X_AVM-DE_GetAnonymousLogin'] });
    const raw = await svc.fritzSecurity();
    expect(lvl(raw, 'anon')).toBe('unbekannt');
    expect(calls.some((c) => c.includes('X_AVM-DE_GetAnonymousLogin'))).toBe(false);
  });
  it('Portfreigaben: nur 713 beendet die Liste; ein anderer Fehler heißt „nicht prüfbar“, nicht „keine Freigaben“', async () => {
    const a = await fakeBox({ forwards: 3 }).svc.fritzSecurity();
    expect((a.checks.find((c) => c.id === 'ports')!.data as { entries: unknown[] }).entries).toHaveLength(3);
    const b = await fakeBox({ forwards: 3, portErrAt: 1 }).svc.fritzSecurity();
    expect(lvl(b, 'ports')).toBe('unbekannt');
    const f = evaluateBox(b).find((x) => x.id === 'ports')!;
    expect(f.level).not.toBe('ok');
  });
  it('abgelehnte Anmeldung (401) bricht sofort ab – nur ein Anmeldeversuch, keine Serie', async () => {
    const { svc, calls } = fakeBox({ unauthorized: true });
    await expect(svc.fritzSecurity()).rejects.toThrow(/Anmeldung|Kennwort/);
    expect(calls.length).toBeLessThanOrEqual(2); // der erste Aufruf (mit und ohne Anmeldedaten), danach nichts mehr
  });
  it('Zusammenfassung nennt nie „sicher“ als Gesamturteil', async () => {
    const raw = await fakeBox().svc.fritzSecurity();
    expect(summarize(evaluateBox(raw)).text).toMatch(/in Ordnung, \d+ ansehen, \d+ nicht prüfbar/);
    expect(summarize(evaluateBox(raw)).text).not.toMatch(/sicher/i);
  });
});
