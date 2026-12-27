import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { authKind, bandOf, channelLoad, evaluateWifi, parseWlanLink, parseWlanNetworks, pmfSupport } from '../calc/net/wifiScan';
import { parseIpconfig, parsePing, pingSummary } from '../calc/net/diag';
import { NetAnalysisTab } from '../modules/NetAnalysisTab';
import { netKnown } from '../store/netKnown';

const DE = `
Schnittstellenname : WLAN
Zurzeit sind 4 Netzwerke sichtbar.

SSID 1 : Haus WLAN
    Netzwerktyp            : Infrastruktur
    Authentifizierung      : WPA2-Personal
    Verschl\u00FCsselung        : CCMP
    BSSID 1                : AA:BB:CC:00:00:01
         Signal            : 92%
         Funktyp           : 802.11ax
         Band              : 5 GHz
         Kanal             : 36
    BSSID 2                : aa:bb:cc:00:00:02
         Signal            : 70%
         Funktyp           : 802.11n
         Band              : 2,4 GHz
         Kanal             : 6

SSID 2 : Nachbar-Netz
    Netzwerktyp            : Infrastruktur
    Authentifizierung      : Offen
    Verschl\u00FCsselung        : Keine
    BSSID 1                : 11:22:33:44:55:66
         Signal            : 40%
         Funktyp           : 802.11n
         Kanal             : 6

SSID 3 :
    Netzwerktyp            : Infrastruktur
    Authentifizierung      : WPA3-Personal
    Verschl\u00FCsselung        : CCMP
    BSSID 1                : 77:88:99:aa:bb:cc
         Signal            : 20%
         Funktyp           : 802.11ac
         Kanal             : 44
`;
const EN = `SSID 1 : Cafe
    Authentication         : WPA2-Personal
    Encryption             : CCMP
    BSSID 1                : de:ad:be:ef:00:01
         Signal            : 55%
         Radio type        : 802.11g
         Channel           : 11
         Channel Utilization: 10 (3 %)
`;
const LINK = `    Name                   : WLAN
    SSID                   : Haus WLAN
    BSSID                  : aa:bb:cc:00:00:01
    Funktyp                : 802.11ax
    Kanal                  : 36
    Signal                 : 92%
`;

describe('WLAN-Ausgabe von Windows auswerten', () => {
  it('deutsch: Netze, Zugangspunkte, Signal, Band, Kanal; verstecktes Netz', () => {
    const n = parseWlanNetworks(DE);
    expect(n.map((x) => x.ssid)).toEqual(['Haus WLAN', 'Nachbar-Netz', '']);
    expect(n[0].bssids.map((b) => b.bssid)).toEqual(['aa:bb:cc:00:00:01', 'aa:bb:cc:00:00:02']);
    expect(n[0].bssids[0]).toMatchObject({ signal: 92, channel: 36, band: '5 GHz', radio: '802.11ax' });
    expect(authKind(n[0].auth)).toBe('wpa2'); expect(authKind(n[1].auth)).toBe('offen'); expect(authKind(n[2].auth)).toBe('wpa3');
  });
  it('englisch; „Channel Utilization“ wird nicht mit „Channel“ verwechselt', () => {
    const n = parseWlanNetworks(EN);
    expect(n[0].bssids[0]).toMatchObject({ signal: 55, channel: 11, radio: '802.11g' });
    expect(authKind(n[0].auth)).toBe('wpa2');
  });
  it('verbunden mit …; Anmeldeverfahren-Einordnung', () => {
    expect(parseWlanLink(LINK)).toEqual({ ssid: 'Haus WLAN', bssid: 'aa:bb:cc:00:00:01', signal: 92, channel: 36 });
    expect(parseWlanLink('Das WLAN ist nicht verbunden')).toBeNull();
    expect(['WPA2-Enterprise', 'WPA-Personal', 'WEP', 'WPA3-SAE', 'Open', 'Enhanced Open (OWE)', 'Irgendwas', ''].map(authKind)).toEqual(['wpa2', 'wpa1', 'wep', 'wpa3', 'offen', 'owe', 'unbekannt', 'unbekannt']);
  });
  it('Band: nur wenn gemeldet oder sicher aus dem Funktyp – sonst „unbekannt“', () => {
    const b = (radio: string, channel: number | null, band = '') => bandOf({ bssid: 'x', signal: 1, radio, band, channel });
    expect(b('802.11n', 6, '2,4 GHz')).toMatchObject({ ghz: 2.4, sure: true });
    expect(b('802.11g', 11)).toMatchObject({ ghz: 2.4, sure: true });
    expect(b('802.11ac', 44)).toMatchObject({ ghz: 5, sure: true });
    expect(b('802.11ax', 5)).toMatchObject({ ghz: null, sure: false }); // 6 GHz oder 2,4 GHz – nicht erraten
    expect(b('802.11ax', 5, '6 GHz')).toMatchObject({ ghz: 6, sure: true });
  });
  it('Kanalbelegung: Überlappung bei 2,4 GHz, Empfehlung nur aus 1/6/11', () => {
    const l = channelLoad(parseWlanNetworks(DE)).find((x) => x.ghz === 2.4)!;
    expect(l.rows.find((r) => r.channel === 6)).toMatchObject({ own: 2, overlap: 2 });
    expect([1, 6, 11]).toContain(l.best);
    expect(l.best).not.toBe(6);
    expect(l.skipped).toBe(0);
  });
});

describe('PMF-Fähigkeit des eigenen Adapters (netsh wlan show drivers)', () => {
  it('deutsch, englisch, fehlend', () => {
    expect(pmfSupport('    802.11w Management Frame Protection wird unterstützt: Ja')).toBe(true);
    expect(pmfSupport('    802.11w Management Frame Protection wird unterstützt: Nein')).toBe(false);
    expect(pmfSupport('    802.11 Management Frame Protection supported : Yes')).toBe(true);
    expect(pmfSupport('    802.11 Management Frame Protection supported : No')).toBe(false);
    expect(pmfSupport('Irgendein anderer Text')).toBeNull();
    expect(pmfSupport('')).toBeNull();
    expect(pmfSupport(undefined as unknown as string)).toBeNull();
  });
});

describe('Verdacht auf fremde Zugangspunkte (Verdacht, nie Beweis)', () => {
  const nets = parseWlanNetworks(DE);
  it('gleicher Name, unbekannter Zugangspunkt → ansehen; bekannte → in Ordnung', () => {
    const f = evaluateWifi(nets, { 'Haus WLAN': { bssids: ['aa:bb:cc:00:00:01'], auth: 'wpa2' } }, null);
    expect(f.find((x) => x.id === 'rogue-Haus WLAN')!.level).toBe('achtung');
    expect(f.find((x) => x.id === 'rogue-Haus WLAN')!.text).toContain('Verdacht, kein Beweis');
    const g = evaluateWifi(nets, { 'Haus WLAN': { bssids: ['aa:bb:cc:00:00:01', 'aa:bb:cc:00:00:02'], auth: 'wpa2' } }, null);
    expect(g.find((x) => x.id === 'rogue-Haus WLAN')).toBeUndefined();
    expect(g.find((x) => x.id === 'ok-Haus WLAN')!.level).toBe('ok');
  });
  it('schwächere Verschlüsselung als gemerkt → ansehen; Nachbarn werden nicht bemängelt', () => {
    const weaker = parseWlanNetworks(DE.replace('WPA2-Personal', 'Offen'));
    const f = evaluateWifi(weaker, { 'Haus WLAN': { bssids: ['aa:bb:cc:00:00:01', 'aa:bb:cc:00:00:02'], auth: 'wpa2' } }, null);
    expect(f.find((x) => x.id === 'down-Haus WLAN')!.level).toBe('achtung');
    const foreign = f.find((x) => x.id === 'foreign')!;
    expect(foreign.level).toBe('info'); expect(foreign.text).toContain('kann dieses Programm nicht feststellen');
  });
  it('verbunden mit unbekannter Adresse eines „meinen“ Netzes → ansehen; leere Liste → nicht prüfbar mit Grund', () => {
    const f = evaluateWifi(nets, { 'Haus WLAN': { bssids: ['aa:bb:cc:00:00:02'], auth: 'wpa2' } }, { ssid: 'Haus WLAN', bssid: 'aa:bb:cc:00:00:01', signal: 90, channel: 36 });
    expect(f.find((x) => x.id === 'link')!.level).toBe('achtung');
    const none = evaluateWifi([], {}, null);
    expect(none.find((x) => x.id === 'none')!.level).toBe('unbekannt'); expect(none.find((x) => x.id === 'none')!.text).toContain('Standort');
  });
});

describe('Ping, DHCP und DNS auswerten', () => {
  it('Windows deutsch und englisch', () => {
    const de = `Ping wird ausgeführt für 1.1.1.1\nAntwort von 1.1.1.1: Bytes=32 Zeit=12ms TTL=57\nAntwort von 1.1.1.1: Bytes=32 Zeit=14ms TTL=57\nZeitüberschreitung der Anforderung.\nAntwort von 1.1.1.1: Bytes=32 Zeit=13ms TTL=57\n\nPaketstatistik für 1.1.1.1:\n    Pakete: Gesendet = 4, Empfangen = 3, Verloren = 1 (25% Verlust),\nCa. Zeitangaben in Millisek.:\n    Minimum = 12ms, Maximum = 14ms, Mittelwert = 13ms`;
    const p = parsePing(de);
    expect(p).toMatchObject({ sent: 4, received: 3, lossPct: 25, minMs: 12, maxMs: 14, avgMs: 13 });
    expect(pingSummary(p).level).toBe('achtung');
    const en = `Reply from 8.8.8.8: bytes=32 time=9ms TTL=117\nPackets: Sent = 4, Received = 4, Lost = 0 (0% loss),\n    Minimum = 9ms, Maximum = 11ms, Average = 10ms`;
    expect(pingSummary(parsePing(en))).toMatchObject({ level: 'ok' });
    expect(pingSummary(parsePing('Zielhost nicht erreichbar.')).level).toBe('unbekannt'); // nichts erfunden
    expect(pingSummary({ ...p, received: 0, lossPct: 100 }).level).toBe('achtung');
  });
  it('ipconfig: DHCP, Server, DNS, Gateway je Adapter', () => {
    const t = `Windows-IP-Konfiguration\n\nDrahtlos-LAN-Adapter WLAN:\n\n   Beschreibung. . . . . . . . . . . : Intel\n   DHCP aktiviert. . . . . . . . . . : Ja\n   Standardgateway . . . . . . . . . : 192.168.178.1\n   DHCP-Server . . . . . . . . . . . : 192.168.178.1\n   DNS-Server  . . . . . . . . . . . : 192.168.178.1\n                                       9.9.9.9\n   NetBIOS über TCP/IP . . . . . . . : Aktiviert\n`;
    expect(parseIpconfig(t)).toEqual([{ name: 'WLAN', dhcp: true, dhcpServer: '192.168.178.1', dns: ['192.168.178.1', '9.9.9.9'], gateway: '192.168.178.1' }]);
  });
});

describe('Hauptprozess-Werkzeuge', () => {
  const r = createRequire(import.meta.url);
  const tools = r('../../electron/net-tools.cjs') as { cleanTarget: (t: string) => string; createTools: (o: { exec: (c: string, a: string[]) => Promise<{ text: string; ok: boolean; missing: boolean }> }) => { diag: (k: string, t?: string) => Promise<{ text?: string }> } };
  const chk = r('../../electron/net-check.cjs') as { reachCheck: (ips: unknown, o?: { knock: (ip: string, p: number) => Promise<string> }) => Promise<{ results: { ip: string; open: number[] }[] }> };
  it('Ziel: nur Namen/Adressen, nie etwas, das als Schalter gelten könnte', () => {
    expect(tools.cleanTarget(' fritz.box ')).toBe('fritz.box');
    for (const bad of ['-t', '--help', 'a b', 'x;y', '1.2.3', '999.1.1.1', '', 'a..b', '$(x)', '|calc']) expect(() => tools.cleanTarget(bad)).toThrow();
  });
  it('ping/tracert bekommen das Ziel als eigenes Argument, nie als Befehlszeile', async () => {
    const seen: { c: string; a: string[] }[] = [];
    const t = tools.createTools({ exec: async (c, a) => { seen.push({ c, a }); return { text: 'x', ok: true, missing: false }; } });
    await t.diag('ping', 'example.com'); await t.diag('trace', '192.168.178.1');
    expect(seen.map((s) => s.a[s.a.length - 1])).toEqual(['example.com', '192.168.178.1']);
    await expect(t.diag('format', 'c:')).rejects.toThrow(); await expect(t.diag('ping', '-t')).rejects.toThrow();
  });
  it('Trennungs-Test: höchstens 5 Hausnetz-Adressen, nur 4 Anschlüsse, nie Internet- oder Loopback-Adressen', async () => {
    const asked: string[] = [];
    const knock = async (ip: string, p: number) => { asked.push(`${ip}:${p}`); return ip === '192.168.178.20' && p === 445 ? 'offen' : 'zu'; };
    const res = await chk.reachCheck(['192.168.178.20', '192.168.178.21'], { knock });
    expect(res.results[0].open).toEqual([445]); expect(res.results[1].open).toEqual([]);
    expect(asked.map((a) => Number(a.split(':')[1]))).toEqual([22, 80, 443, 445, 22, 80, 443, 445]);
    for (const bad of [['8.8.8.8'], ['127.0.0.1'], ['192.168.178.999'], [], ['192.168.1.1', '192.168.1.2', '192.168.1.3', '192.168.1.4', '192.168.1.5', '192.168.1.6'], ['x']]) await expect(chk.reachCheck(bad, { knock })).rejects.toThrow();
  });
});

const w = window as unknown as { workshopDesktop?: unknown };
beforeEach(() => { localStorage.clear(); netKnown.set({ mine: {}, devices: {} }); });
afterEach(() => { cleanup(); delete w.workshopDesktop; vi.restoreAllMocks(); });
const view = () => render(<MemoryRouter><NetAnalysisTab /></MemoryRouter>);

describe('Reiter „WLAN & Diagnose“', () => {
  it('Browser oder alte Exe: Hinweis statt Fehler', () => {
    expect(view().container.textContent).toContain('zu alt');
    cleanup(); w.workshopDesktop = { net: {} };
    expect(view().container.querySelector('[data-wifi-scan]')).toBeNull();
  });
  it('WLAN suchen → Meine Netze merken → später unbekannter Zugangspunkt wird gemeldet', async () => {
    const wifiRaw = vi.fn().mockResolvedValue({ value: { networks: DE, interfaces: LINK, drivers: '    802.11w Management Frame Protection wird unterstützt: Ja', readAt: 'x' } });
    w.workshopDesktop = { net: { wifiRaw } };
    const v = view();
    fireEvent.click(v.container.querySelector('[data-wifi-scan]')!);
    await waitFor(() => expect(v.container.querySelector('[data-wifi-mine]')).not.toBeNull());
    expect(v.container.querySelector('[data-pmf="true"]')!.textContent).toContain('unterstützt PMF');
    fireEvent.click(v.container.querySelector('[data-wifi-pick="Haus WLAN"]')!);
    fireEvent.click(v.container.querySelector('[data-wifi-save]')!);
    expect(netKnown.get().mine['Haus WLAN'].bssids).toHaveLength(2);
    // später: ein dritter Zugangspunkt mit demselben Namen
    wifiRaw.mockResolvedValue({ value: { networks: DE.replace('SSID 2 : Nachbar-Netz', 'SSID 2 : Haus WLAN'), interfaces: '', readAt: 'y' } });
    fireEvent.click(v.container.querySelector('[data-wifi-scan]')!);
    await waitFor(() => expect(v.container.querySelector('[data-finding="rogue-Haus WLAN"]')).not.toBeNull());
    expect(v.container.querySelector('[data-finding="rogue-Haus WLAN"]')!.textContent).toContain('Ansehen');
  });
  it('Netze nicht lesbar (z. B. Standort verweigert): Fehler wird gezeigt', async () => {
    w.workshopDesktop = { net: { wifiRaw: vi.fn().mockResolvedValue({ error: 'Die WLAN-Analyse gibt es nur im Windows-Programm.' }) } };
    const v = view();
    fireEvent.click(v.container.querySelector('[data-wifi-scan]')!);
    await waitFor(() => expect(v.container.textContent).toContain('nur im Windows-Programm'));
  });
  it('Neue Geräte: erste Liste „prüfen“, danach „neu“ nur für Unbekannte; eigener Rechner zählt nicht', async () => {
    const dev = (mac: string, name: string, self = false) => ({ ip: '192.168.178.' + (mac.length + name.length), mac, hostname: name, online: true, self, randomMac: false, gateway: false, box: null });
    const scan = vi.fn().mockResolvedValueOnce({ value: { scannedAt: 't1', networks: [], devices: [dev('aa:aa:aa:aa:aa:01', 'Drucker'), dev('aa:aa:aa:aa:aa:02', 'Dell', true)], note: null, boxNote: null, gateway: null } })
      .mockResolvedValueOnce({ value: { scannedAt: 't2', networks: [], devices: [dev('aa:aa:aa:aa:aa:01', 'Drucker'), dev('aa:aa:aa:aa:aa:03', 'Unbekannt')], note: null, boxNote: null, gateway: null } });
    w.workshopDesktop = { net: { scan } };
    const v = view();
    fireEvent.click(v.container.querySelector('[data-dev-scan]')!);
    await waitFor(() => expect(v.container.querySelector('[data-dev-summary]')).not.toBeNull());
    expect(v.container.querySelectorAll('[data-dev]')).toHaveLength(1);
    expect(v.container.querySelector('[data-dev-summary]')!.textContent).toContain('noch keine Liste');
    fireEvent.click(v.container.querySelector('[data-dev-save]')!);
    expect(Object.keys(netKnown.get().devices)).toEqual(['aa:aa:aa:aa:aa:01']);
    fireEvent.click(v.container.querySelector('[data-dev-scan]')!);
    await waitFor(() => expect(v.container.querySelector('[data-dev-summary]')!.textContent).toBe('1 neu, 1 bekannt'));
    expect(v.container.querySelector('[data-dev="aa:aa:aa:aa:aa:03"]')!.getAttribute('data-new')).toBe('1');
    expect(v.container.querySelector('[data-dev="aa:aa:aa:aa:aa:01"]')!.getAttribute('data-new')).toBe('0');
  });
  it('Diagnose: Ziel nötig; Ping-Ergebnis mit Wort; Fehler sichtbar', async () => {
    const diag = vi.fn().mockResolvedValueOnce({ value: { kind: 'ping', target: 'fritz.box', text: 'Pakete: Gesendet = 4, Empfangen = 4, Verloren = 0 (0% Verlust),\n Minimum = 1ms, Maximum = 2ms, Mittelwert = 1ms' } }).mockResolvedValueOnce({ error: 'Bitte einen Namen eintragen.' });
    w.workshopDesktop = { net: { diag } };
    const v = view();
    const ping = v.container.querySelector('[data-diag="ping"]') as HTMLButtonElement;
    expect(ping.disabled).toBe(true);
    fireEvent.change(v.container.querySelector('[data-diag-target]')!, { target: { value: 'fritz.box' } });
    fireEvent.click(ping);
    await waitFor(() => expect(v.container.querySelector('[data-diag-result]')).not.toBeNull());
    expect(v.container.querySelector('[data-diag-result]')!.textContent).toContain('In Ordnung');
    fireEvent.click(ping);
    await waitFor(() => expect(v.container.textContent).toContain('Bitte einen Namen eintragen.'));
  });
  it('Trennungs-Test braucht Bestätigung und zeigt „kein Beweis“ bei keiner Antwort', async () => {
    const reachCheck = vi.fn().mockResolvedValue({ value: { checkedAt: 'x', ports: [22, 80, 443, 445], results: [{ ip: '192.168.178.20', open: [] }, { ip: '192.168.178.30', open: [445] }] } });
    w.workshopDesktop = { net: { reachCheck } };
    const v = view();
    fireEvent.change(v.container.querySelector('[data-iso-ips]')!, { target: { value: '192.168.178.20, 192.168.178.30' } });
    const go = v.container.querySelector('[data-iso-go]') as HTMLButtonElement;
    expect(go.disabled).toBe(true); fireEvent.click(v.container.querySelector('[data-iso-consent]')!); expect(go.disabled).toBe(false);
    fireEvent.click(go);
    await waitFor(() => expect(reachCheck).toHaveBeenCalledWith(['192.168.178.20', '192.168.178.30'], true));
    await waitFor(() => expect(v.container.querySelector('[data-iso-result]')).not.toBeNull());
    expect(v.container.querySelector('[data-iso-result]')!.textContent).toContain('kein Beweis');
    expect(v.container.querySelector('[data-iso-result]')!.textContent).toContain('nicht getrennt');
  });
});
