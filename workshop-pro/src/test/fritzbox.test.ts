// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lineSummary, providerText } from '../calc/net/line';
import type { BoxEvent, LineSample } from '../store/net';

type Ev = { at: string | null; stamp: string; text: string; kind: string; seenAt?: string };
type Net = {
  parseDeviceLog: (t: string) => Ev[]; classifyEvent: (t: string) => string; eventKey: (e: { stamp: string; text: string }) => string;
  createNet: (o: { file: string; fetchFn: (u: string, o?: unknown) => Promise<Response>; now?: () => Date }) => {
    fritzSave: (v: unknown) => unknown; fritzLog: () => Promise<{ events: Ev[]; added: number }>; boxTick: () => Promise<string>;
    fritzLine: (f?: boolean) => Promise<{ line: Record<string, unknown>; history: unknown[] }>; alert: () => { events: Ev[] };
  };
};
const net = createRequire(import.meta.url)('../../electron/net-core.cjs') as Net;
const file = () => join(mkdtempSync(join(tmpdir(), 'wp-box-')), 'net.json');
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Nachgebaute FRITZ!Box: antwortet je SOAP-Aktion (ohne Anmeldung, die prüft internet.test). */
function fakeBox(state: { log: string; dsl: boolean }) {
  return async (_url: string, o?: unknown) => {
    const action = ((o as { headers: Record<string, string> }).headers.SOAPACTION || '').replace(/"/g, '').split('#')[1];
    const wrap = (inner: string) => new Response(`<s:Envelope><s:Body><u:${action}Response>${inner}</u:${action}Response></s:Body></s:Envelope>`, { status: 200 });
    if (action === 'GetDeviceLog') return wrap(`<NewDeviceLog>${esc(state.log)}</NewDeviceLog>`);
    if (action === 'GetCommonLinkProperties') return wrap('<NewWANAccessType>DSL</NewWANAccessType><NewLayer1UpstreamMaxBitRate>40000000</NewLayer1UpstreamMaxBitRate><NewLayer1DownstreamMaxBitRate>250000000</NewLayer1DownstreamMaxBitRate><NewPhysicalLinkStatus>Up</NewPhysicalLinkStatus>');
    if (action === 'GetInfo' && state.dsl) return wrap('<NewStatus>Up</NewStatus><NewDownstreamCurrRate>116800</NewDownstreamCurrRate><NewUpstreamCurrRate>40000</NewUpstreamCurrRate><NewDownstreamMaxRate>132000</NewDownstreamMaxRate><NewUpstreamMaxRate>42000</NewUpstreamMaxRate><NewDownstreamNoiseMargin>85</NewDownstreamNoiseMargin><NewUpstreamNoiseMargin>110</NewUpstreamNoiseMargin><NewDownstreamAttenuation>140</NewDownstreamAttenuation><NewUpstreamAttenuation>120</NewUpstreamAttenuation>');
    if (action === 'GetStatisticsTotal' && state.dsl) return wrap('<NewCRCErrors>12</NewCRCErrors><NewFECErrors>3400</NewFECErrors>');
    return new Response('<errorCode>401</errorCode>', { status: 500 });
  };
}

describe('FRITZ!Box: Ereignisprotokoll und Leitung', () => {
  it('liest Protokollzeilen mit Datum, Fortsetzungszeilen und ordnet nach Stichworten ein', () => {
    const ev = net.parseDeviceLog('24.11.26 10:12:33 Internetverbindung wurde getrennt.\n24.11.26 10:12:40 DSL antwortet nicht (Keine DSL-Synchronisierung).\n  weitere Angaben\n24.11.26 09:00:00 Anmeldung an der FRITZ!Box-Benutzeroberfläche fehlgeschlagen.\n23.11.26 03:10:00 FRITZ!Box wurde neu gestartet.\n23.11.26 04:00:00 Internetverbindung wurde erfolgreich hergestellt.\n23.11.26 04:00:00 Anmeldung beim Internetanbieter ist fehlgeschlagen.');
    expect(ev.map((e) => e.kind)).toEqual(['stoerung', 'stoerung', 'anmeldung', 'neustart', 'info', 'stoerung']);
    expect(ev[1].text).toMatch(/weitere Angaben$/);
    expect(ev[0].stamp).toBe('24.11.26 10:12:33');
    expect(new Date(ev[0].at!).getHours()).toBe(10);
    expect(net.classifyEvent('Zwangstrennung durch den Anbieter')).toBe('info');
  });

  it('erstes Lesen ist nicht „neu“; spätere Störungen erscheinen im Warnband, ältere Einträge bleiben erhalten', async () => {
    const st = { log: '24.11.26 08:00:00 Internetverbindung wurde erfolgreich hergestellt.', dsl: true };
    let t = new Date('2026-11-24T10:00:00Z');
    const n = net.createNet({ file: file(), fetchFn: fakeBox(st), now: () => t });
    n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
    expect((await n.fritzLog()).added).toBe(0);
    expect(n.alert().events).toHaveLength(0);
    st.log = '24.11.26 11:05:00 Internetverbindung wurde getrennt.'; // Box hat den alten Eintrag schon verworfen
    t = new Date('2026-11-24T10:06:00Z');
    expect(await n.boxTick()).toBe('ok');
    const r = await n.fritzLog();
    expect(r.events.map((e) => e.text)).toEqual(['Internetverbindung wurde getrennt.', 'Internetverbindung wurde erfolgreich hergestellt.']);
    expect(n.alert().events.map((e) => e.text)).toEqual(['Internetverbindung wurde getrennt.']);
    t = new Date('2026-11-24T11:30:00Z');
    expect(n.alert().events).toHaveLength(0); // nach einer Stunde kein Hinweis mehr
  });

  it('zusammengefasste Meldungen mit wechselndem Zähler „[N Meldungen seit …]“ werden nicht doppelt und nicht als neu geführt', async () => {
    const line = (n: number) => `24.11.26 08:00:00 WLAN-Anmeldung ist gescheitert. [${n} Meldungen seit 24.11.26 07:00:01]`;
    expect(net.eventKey({ stamp: 'x', text: 'A [3 Meldungen seit 12.11.26 10:00:01]' })).toBe(net.eventKey({ stamp: 'x', text: 'A [4 Meldungen seit 12.11.26 10:00:01]' }));
    expect(net.eventKey({ stamp: 'x', text: 'A [3 messages since 11/12/26 10:00:01]' })).toBe(net.eventKey({ stamp: 'x', text: 'A' }));
    expect(net.eventKey({ stamp: 'x', text: 'A [Gast]' })).not.toBe(net.eventKey({ stamp: 'x', text: 'A' }));
    const st = { log: `${line(3)}\n24.11.26 07:30:00 Internetverbindung wurde erfolgreich hergestellt.`, dsl: true };
    let t = new Date('2026-11-24T10:00:00Z');
    const n = net.createNet({ file: file(), fetchFn: fakeBox(st), now: () => t });
    n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
    expect((await n.fritzLog()).added).toBe(0);
    st.log = `${line(5)}\n24.11.26 07:30:00 Internetverbindung wurde erfolgreich hergestellt.`;
    t = new Date('2026-11-24T10:06:00Z');
    const r = await n.fritzLog();
    expect(r.added).toBe(0);
    expect(r.events).toHaveLength(2);
    expect(r.events[0].text).toBe(line(5).slice(18)); // gespeicherter Text ist der zuletzt gelesene
    expect(r.events[0].seenAt).toBe('');
    expect(n.alert().events).toHaveLength(0);
    // englische Oberfläche
    st.log = '24.11.26 08:00:00 WLAN-Anmeldung ist gescheitert. [6 messages since 24.11.26 07:00:01]';
    expect((await n.fritzLog()).added).toBe(0);
  });

  it('DSL-Werte: Sync in kbit/s, Störabstand/Dämpfung aus Zehntel dB; Verlauf alle 15 Minuten', async () => {
    let t = new Date('2026-11-24T10:00:00Z');
    const n = net.createNet({ file: file(), fetchFn: fakeBox({ log: '', dsl: true }), now: () => t });
    n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
    const a = await n.fritzLine();
    expect(a.line).toMatchObject({ dsl: true, access: 'DSL', linkUp: true, downKbit: 116800, upKbit: 40000, maxDownKbit: 132000, snrDown: 8.5, snrUp: 11, attDown: 14, crc: 12, fec: 3400 });
    t = new Date('2026-11-24T10:05:00Z'); expect((await n.fritzLine()).history).toHaveLength(1);
    t = new Date('2026-11-24T10:16:00Z'); expect((await n.fritzLine()).history).toHaveLength(2);
  });

  it('ohne DSL (Kabel/Glasfaser): nur Geschwindigkeit aus den allgemeinen Angaben', async () => {
    const n = net.createNet({ file: file(), fetchFn: fakeBox({ log: '', dsl: false }) });
    n.fritzSave({ enabled: true, host: '192.168.178.1', user: 'hm', password: 'x' });
    expect((await n.fritzLine()).line).toMatchObject({ dsl: false, downKbit: 250000, upKbit: 40000, snrDown: null, crc: null });
  });

  it('Auswertung: Neusynchronisation an geänderter Rate oder zurückgesetztem Zähler; Text für den Anbieter', () => {
    const h: LineSample[] = [
      { at: '2026-11-24T10:00:00Z', downKbit: 100000, upKbit: 40000, snrDown: 8, snrUp: 10, crc: 10, fec: 0 },
      { at: '2026-11-24T11:00:00Z', downKbit: 100000, upKbit: 40000, snrDown: 8, snrUp: 10, crc: 30, fec: 0 },
      { at: '2026-11-24T12:00:00Z', downKbit: 90000, upKbit: 40000, snrDown: 7, snrUp: 10, crc: 2, fec: 0 },
      { at: '2026-11-24T13:00:00Z', downKbit: 90000, upKbit: 40000, snrDown: 7, snrUp: 10, crc: 12, fec: 0 },
    ];
    const s = lineSummary(h);
    expect(s).toMatchObject({ resyncs: 1, minDown: 90000, maxDown: 100000, samples: 4, hours: 3 });
    expect(s.crcPerHour).toBe(15);
    const ev: BoxEvent[] = [{ at: '2026-11-24T12:00:00Z', stamp: '24.11.26 13:00:00', text: 'DSL antwortet nicht', kind: 'stoerung' }];
    const txt = providerText(s, ev, 7, Date.parse('2026-11-25T00:00:00Z'));
    expect(txt).toContain('1 Störungsmeldung protokolliert');
    expect(txt).toContain('1 Neusynchronisation, Sync-Rate zwischen 90 Mbit/s und 100 Mbit/s');
    expect(txt).toContain('24.11.26 13:00:00 DSL antwortet nicht');
  });
});
