// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type Any = Record<string, (...a: never[]) => Promise<unknown>> & { fritzSave: (v: unknown) => unknown };
type Net = { createNet: (o: { file: string; fetchFn: (u: string, o?: unknown) => Promise<Response> }) => Any };
const net = createRequire(import.meta.url)('../../electron/net-core.cjs') as Net;
const file = () => join(mkdtempSync(join(tmpdir(), 'wp-steuern-')), 'net.json');

/**
 * Nachgebaute FRITZ!Box: Dienstliste wie in tr64desc.xml, Antworten mit den Argumentnamen aus AVMs Dienstbeschreibungen
 * (wlanconfigSCPD, x_homeautoSCPD, hostsSCPD, userifSCPD). Merkt sich alle Aufrufe.
 */
function fakeBox(o: { apType?: boolean; denySmart?: boolean } = {}) {
  const apType = o.apType ?? true;
  const calls: string[] = [];
  const wlan: Record<number, { ssid: string; on: boolean; type: string; pass: string; clients: number; channel: number }> = {
    1: { ssid: 'Haus', on: true, type: 'normal', pass: 'GEHEIM-HEIM', clients: 7, channel: 6 },
    2: { ssid: 'Haus', on: true, type: 'normal', pass: 'GEHEIM-HEIM', clients: 3, channel: 36 },
    3: { ssid: 'Gäste & Freunde', on: false, type: 'guest', pass: 'Willkommen2026', clients: 0, channel: 6 },
  };
  const smart = [
    { ain: '11657 0240192', name: 'Kühlschrank Bar', on: 'ON', present: 'CONNECTED', power: 8234, energy: 12345, temp: 215 },
    { ain: '11657 0240193', name: 'Heizlüfter Keller', on: 'OFF', present: 'DISCONNECTED', power: 0, energy: 50, temp: 180 },
  ];
  const svc = (t: string, p: string) => `<service><serviceType>urn:dslforum-org:service:${t}</serviceType><controlURL>${p}</controlURL></service>`;
  const desc = `<root><device><serviceList>${svc('DeviceInfo:1', '/upnp/control/deviceinfo')}${svc('UserInterface:1', '/upnp/control/userif')}${svc('X_AVM-DE_Homeauto:1', '/upnp/control/x_homeauto')}${svc('WLANConfiguration:1', '/upnp/control/wlanconfig1')}${svc('WLANConfiguration:2', '/upnp/control/wlanconfig2')}${svc('WLANConfiguration:3', '/upnp/control/wlanconfig3')}${svc('Hosts:1', '/upnp/control/hosts')}</serviceList></device></root>`;
  const fetchFn = async (url: string, opt?: unknown) => {
    if (url.endsWith('/tr64desc.xml')) return new Response(desc, { status: 200 });
    const req = opt as { headers: Record<string, string>; body: string };
    const [service, action] = (req.headers.SOAPACTION || '').replace(/"/g, '').split('#');
    const arg = (k: string) => (new RegExp(`<${k}>([^<]*)</${k}>`).exec(req.body) || [])[1] ?? '';
    const path = new URL(url).pathname;
    calls.push(`${path} ${action}${req.body.includes('<New') ? ' ' + [...req.body.matchAll(/<(New\w+)>([^<]*)</g)].map((m) => `${m[1]}=${m[2]}`).join(',') : ''}`);
    const ok = (inner: string) => new Response(`<s:Envelope><s:Body><u:${action}Response xmlns:u="${service}">${inner}</u:${action}Response></s:Body></s:Envelope>`, { status: 200 });
    const fault = (code: string, d: string) => new Response(`<s:Envelope><s:Body><s:Fault><detail><UPnPError><errorCode>${code}</errorCode><errorDescription>${d}</errorDescription></UPnPError></detail></s:Fault></s:Body></s:Envelope>`, { status: 500 });
    const wn = Number((/wlanconfig(\d)/.exec(path) || [])[1]);
    const xe = (t: string) => t.replace(/&/g, '&amp;');
    if (wn) {
      const n = wlan[wn];
      if (action === 'GetInfo') return ok(`<NewEnable>${n.on ? 1 : 0}</NewEnable><NewStatus>${n.on ? 'Up' : 'Disabled'}</NewStatus><NewChannel>${n.channel}</NewChannel><NewSSID>${xe(n.ssid)}</NewSSID><NewBeaconType>11iandWPA3</NewBeaconType><NewStandard>ax</NewStandard>`);
      if (action === 'X_AVM-DE_GetWLANExtInfo') return apType ? ok(`<NewX_AVM-DE_APEnabled>${n.on ? 1 : 0}</NewX_AVM-DE_APEnabled><NewX_AVM-DE_APType>${n.type}</NewX_AVM-DE_APType>`) : fault('401', 'Invalid Action');
      if (action === 'GetTotalAssociations') return ok(`<NewTotalAssociations>${n.clients}</NewTotalAssociations>`);
      if (action === 'SetEnable') { n.on = arg('NewEnable') === '1'; return ok(''); }
      if (action === 'GetSecurityKeys') return ok(`<NewPreSharedKey>X</NewPreSharedKey><NewKeyPassphrase>${n.pass}</NewKeyPassphrase>`);
    }
    if (path === '/upnp/control/x_homeauto') {
      if (o.denySmart) return fault('606', 'Action Not Authorized');
      if (action === 'GetGenericDeviceInfos') {
        const d = smart[Number(arg('NewIndex'))];
        if (!d) return fault('713', 'SpecifiedArrayIndexInvalid');
        return ok(`<NewAIN>${d.ain}</NewAIN><NewProductName>FRITZ!Smart Energy 200</NewProductName><NewManufacturer>AVM</NewManufacturer><NewDeviceName>${d.name}</NewDeviceName><NewPresent>${d.present}</NewPresent><NewMultimeterIsEnabled>ENABLED</NewMultimeterIsEnabled><NewMultimeterIsValid>VALID</NewMultimeterIsValid><NewMultimeterPower>${d.power}</NewMultimeterPower><NewMultimeterEnergy>${d.energy}</NewMultimeterEnergy><NewTemperatureIsEnabled>ENABLED</NewTemperatureIsEnabled><NewTemperatureIsValid>VALID</NewTemperatureIsValid><NewTemperatureCelsius>${d.temp}</NewTemperatureCelsius><NewSwitchIsEnabled>ENABLED</NewSwitchIsEnabled><NewSwitchIsValid>VALID</NewSwitchIsValid><NewSwitchState>${d.on}</NewSwitchState><NewSwitchMode>MANUAL</NewSwitchMode><NewSwitchLock>0</NewSwitchLock>`);
      }
      if (action === 'SetSwitch') { const d = smart.find((x) => x.ain === arg('NewAIN'))!; d.on = arg('NewSwitchState'); return ok(''); }
    }
    if (path === '/upnp/control/hosts' && action === 'X_AVM-DE_WakeOnLANByMACAddress') return ok('');
    if (path === '/upnp/control/userif' && action === 'GetInfo') return ok('<NewUpgradeAvailable>1</NewUpgradeAvailable><NewX_AVM-DE_Version>8.25</NewX_AVM-DE_Version>');
    return fault('401', 'Invalid Action');
  };
  return { fetchFn, calls, wlan, smart };
}
const setup = (o?: Parameters<typeof fakeBox>[0]) => {
  const box = fakeBox(o);
  const n = net.createNet({ file: file(), fetchFn: box.fetchFn });
  n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
  return { box, n };
};

describe('FRITZ!Box: WLAN und Gastnetz', () => {
  it('liest alle WLAN-Netze; das Gastnetz nur an der Kennung „guest“', async () => {
    const { n } = setup();
    const r = await n.fritzWlan() as { nets: { index: number; ssid: string; enabled: boolean; guest: boolean | null; clients: number | null; channel: number | null }[] };
    expect(r.nets.map((x) => [x.index, x.ssid, x.enabled, x.guest, x.clients, x.channel])).toEqual([[1, 'Haus', true, false, 7, 6], [2, 'Haus', true, false, 3, 36], [3, 'Gäste & Freunde', false, true, 0, 6]]);
  });
  it('schaltet nur das Gastnetz – nie das Heim-WLAN', async () => {
    const { n, box } = setup();
    await n.fritzGuestWlan(true as never);
    expect(box.wlan[3].on).toBe(true);
    expect(box.calls.filter((c) => c.includes('SetEnable'))).toEqual(['/upnp/control/wlanconfig3 SetEnable NewEnable=1']);
    await n.fritzGuestWlan(false as never);
    expect(box.wlan[3].on).toBe(false);
    expect(box.wlan[1].on && box.wlan[2].on).toBe(true);
  });
  it('ohne Kennung „guest“ (älteres FRITZ!OS) wird nichts geschaltet und nicht geraten', async () => {
    const { n, box } = setup({ apType: false });
    const r = await n.fritzWlan() as { nets: { guest: boolean | null }[] };
    expect(r.nets.every((x) => x.guest === null)).toBe(true);
    await expect(n.fritzGuestWlan(true as never)).rejects.toThrow(/Gastzugang/);
    await expect(n.fritzGuestKey()).rejects.toThrow(/Gastzugang/);
    expect(box.calls.some((c) => /SetEnable|GetSecurityKeys/.test(c))).toBe(false);
  });
  it('liest für den Aushang nur das Kennwort des Gastnetzes', async () => {
    const { n, box } = setup();
    expect(await n.fritzGuestKey()).toEqual({ ssid: 'Gäste & Freunde', password: 'Willkommen2026', open: false });
    expect(box.calls.filter((c) => c.includes('GetSecurityKeys'))).toEqual(['/upnp/control/wlanconfig3 GetSecurityKeys']);
  });
});

describe('FRITZ!Box: Smart Home', () => {
  it('liest Geräte bis zum Listenende; Einheiten 1/100 W, Wh, 1/10 °C', async () => {
    const { n } = setup();
    const r = await n.fritzSmart() as { devices: { ain: string; name: string; on: boolean | null; present: boolean; powerW: number; energyKwh: number; tempC: number }[] };
    expect(r.devices).toHaveLength(2);
    expect(r.devices[0]).toMatchObject({ ain: '11657 0240192', name: 'Kühlschrank Bar', on: true, present: true, powerW: 82.34, energyKwh: 12.345, tempC: 21.5 });
    expect(r.devices[1]).toMatchObject({ on: false, present: false });
  });
  it('schaltet mit ON/OFF (nie TOGGLE); unbekannte oder getrennte Geräte gar nicht', async () => {
    const { n, box } = setup();
    const off = await n.fritzSwitch('11657 0240192' as never, false as never) as { on: boolean };
    expect(off.on).toBe(false);
    expect(box.calls.filter((c) => c.includes('SetSwitch'))).toEqual(['/upnp/control/x_homeauto SetSwitch NewAIN=11657 0240192,NewSwitchState=OFF']);
    await n.fritzSwitch('11657 0240192' as never, true as never);
    expect(box.smart[0].on).toBe('ON');
    await expect(n.fritzSwitch('99999 0000000' as never, true as never)).rejects.toThrow(/nicht \(mehr\)/);
    await expect(n.fritzSwitch('11657 0240193' as never, true as never)).rejects.toThrow(/nicht mit der FRITZ!Box verbunden/);
    await expect(n.fritzSwitch('<x>' as never, true as never)).rejects.toThrow(/Unbekanntes/);
    expect(box.calls.filter((c) => c.includes('SetSwitch'))).toHaveLength(2);
    expect(box.calls.some((c) => c.includes('TOGGLE'))).toBe(false);
  });
  it('fehlendes Recht „Smart Home“ wird verständlich gemeldet', async () => {
    const { n } = setup({ denySmart: true });
    await expect(n.fritzSmart()).rejects.toThrow(/Recht „Smart Home“/);
  });
});

describe('FRITZ!Box: Aufwecken und Update-Hinweis', () => {
  it('Weckruf nur mit gültiger Geräteadresse; Update wird nur gemeldet, nicht eingespielt', async () => {
    const { n, box } = setup();
    expect(await n.fritzWake('aa-bb-cc-dd-ee-01' as never)).toEqual({ sent: true, mac: 'aa:bb:cc:dd:ee:01' });
    expect(box.calls.at(-1)).toBe('/upnp/control/hosts X_AVM-DE_WakeOnLANByMACAddress NewMACAddress=AA:BB:CC:DD:EE:01');
    await expect(n.fritzWake('aa:bb<x>' as never)).rejects.toThrow(/MAC/);
    expect(await n.fritzUpdate()).toEqual({ available: true, version: '8.25' });
    expect(box.calls.some((c) => /DoUpdate|DoManualUpdate/.test(c))).toBe(false);
  });
});
