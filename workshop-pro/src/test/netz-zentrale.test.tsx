import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { addressClass, isMobileName, kvLines, signalPct, summarizePath } from '../calc/net/mobile';
import { MobileTab, OverviewTab, WatchTab } from '../modules/NetCenterTabs';
import { audit, auditStore, auditText } from '../store/auditLog';
import { secLatest, setLatest } from '../store/secLatest';
import type { PathResult } from '../store/net';

const r = createRequire(import.meta.url);
type Exec = (c: string, a: string[]) => Promise<{ text: string; ok: boolean; missing: boolean }>;
const mob = r('../../electron/net-mobile.cjs') as { createMobile: (o: { exec?: Exec; platform?: string; addresses?: () => { name: string; address: string }[]; connect?: (ip: string, p: number, local: string | undefined, ms: number) => Promise<{ ok: boolean; ms: number | null; localAddress: string; error?: string }> }) => { modem: () => Promise<{ items: { name: string; signal: string }[] }>; path: (o: Record<string, unknown>) => Promise<PathResult> } };
const wat = r('../../electron/net-watch.cjs') as { createWatch: (o: { store: { get: () => Record<string, unknown>; patch: (p: Record<string, unknown>) => void }; knock: (h: string, p: number) => Promise<string>; now?: () => Date }) => { get: () => { targets: { id: string; up?: boolean | null; name: string }[]; log: { kind: string; name: string; afterSec?: number }[] }; add: (t: unknown) => unknown; remove: (id: string) => unknown; tick: () => Promise<string> } };

const NICS = [{ name: 'WLAN', address: '192.168.178.50' }, { name: 'Mobilfunk', address: '100.72.1.9' }];

describe('Mobilfunk – Anzeige-Helfer', () => {
  it('Adressarten: CGNAT nach RFC 6598, privat, Notadresse, öffentlich – ohne Behauptung über „von außen“', () => {
    expect(addressClass('100.72.1.9').kind).toBe('cgnat'); expect(addressClass('100.63.0.1').kind).toBe('oeffentlich'); expect(addressClass('100.128.0.1').kind).toBe('oeffentlich');
    expect(addressClass('10.20.30.40').kind).toBe('privat'); expect(addressClass('172.31.0.1').kind).toBe('privat'); expect(addressClass('172.32.0.1').kind).toBe('oeffentlich');
    expect(addressClass('169.254.3.3').kind).toBe('link');
    expect(addressClass('93.184.216.34').text).toContain('kann dieses Programm nicht sehen');
    expect(['Cellular', 'Mobilfunk 2', 'WWAN', 'WLAN', 'Ethernet'].map(isMobileName)).toEqual([true, true, true, false, false]);
  });
  it('Windows-Ausgaben nur durchreichen: Zeilen und Prozentzahl, sonst nichts', () => {
    expect(kvLines('Schnittstelle:\n    Zustand           : Verbunden\n    Anbieter          : Testnetz')).toEqual([{ key: 'Zustand', value: 'Verbunden' }, { key: 'Anbieter', value: 'Testnetz' }]);
    expect(signalPct('Signalstärke : 4\nQualität : 78%')).toBe(78); expect(signalPct('Signalstärke : 4')).toBeNull(); expect(signalPct('150%')).toBeNull();
  });
  it('Testergebnis nennt den tatsächlich benutzten Weg; bei Misserfolg kein Beweis gegen die Verbindung', () => {
    const base: PathResult = { host: 'x.de', port: 443, via: 'auto', target: '1.2.3.4', tries: 6, ok: 6, lossPct: 0, minMs: 30, maxMs: 80, avgMs: 45, usedAddresses: ['100.72.1.9'], nics: NICS, checkedAt: 't', error: '' };
    const ok = summarizePath(base);
    expect(ok.level).toBe('ok'); expect(ok.text).toContain('Mobilfunk (100.72.1.9)'); expect(ok.text).toContain('kein echter Ping');
    expect(summarizePath({ ...base, ok: 4, lossPct: 33 }).level).toBe('achtung');
    const bad = summarizePath({ ...base, ok: 0, lossPct: 100, via: '100.72.1.9', error: 'keine Verbindung' });
    expect(bad.level).toBe('achtung'); expect(bad.text).toContain('beweist nicht');
  });
});

describe('Mobilfunk – Hauptprozess', () => {
  const exec: Exec = async (_c, a) => ({ ok: true, missing: false, text: a.join(' ').includes('interfaces') ? 'Es gibt 1 Schnittstelle:\n    Name : Mobilfunk\n    Status : Verbunden' : `Ausgabe ${a[2]} ${a[3]}: Signalqualität : 66%` });
  it('Modem: nur Windows; je Schnittstelle Verbindung/Signal/Anmeldung; Kennungen der SIM werden nie abgefragt', async () => {
    const seen: string[][] = [];
    const m = mob.createMobile({ platform: 'win32', exec: async (c, a) => { seen.push(a); return exec(c, a); } });
    const res = await m.modem();
    expect(res.items.map((i) => i.name)).toEqual(['Mobilfunk']); expect(res.items[0].signal).toContain('66%');
    expect(seen.flat().join(' ')).not.toMatch(/readyinfo|subscriber|imsi|iccid/i);
    expect(seen.every((a) => a[0] === 'mbn' && a[1] === 'show')).toBe(true);
    await expect(mob.createMobile({ platform: 'linux', exec }).modem()).rejects.toThrow(/Windows-Programm/);
    expect((await mob.createMobile({ platform: 'win32', exec: async () => ({ ok: true, missing: false, text: 'Es gibt keine Mobilfunk-Schnittstelle.' }) }).modem()).items).toEqual([]);
  });
  it('Verbindungstest: nur öffentliche Ziele, nur eigene Absenderadressen, begrenzte Versuche, ehrliche Zahlen', async () => {
    const calls: { ip: string; local?: string }[] = [];
    const connect = async (ip: string, _p: number, local: string | undefined) => { calls.push({ ip, local }); return calls.length % 3 === 0 ? { ok: false, ms: null, localAddress: local ?? '192.168.178.50', error: 'keine Antwort' } : { ok: true, ms: 40 + calls.length, localAddress: local ?? '192.168.178.50' }; };
    const m = mob.createMobile({ addresses: () => NICS, connect });
    await expect(m.path({ host: '192.168.178.1', port: 443 })).rejects.toThrow(/Hausnetz|öffentlichen|Name/);
    await expect(m.path({ host: 'localhost', port: 443 })).rejects.toThrow();
    await expect(m.path({ host: '8.8.8.8', port: 0 })).rejects.toThrow(/Anschluss/);
    await expect(m.path({ host: '8.8.8.8', port: 443, via: '1.2.3.4' })).rejects.toThrow(/gehört nicht/);
    const res = await m.path({ host: '8.8.8.8', port: 443, via: '100.72.1.9', count: 99 });
    expect(res.tries).toBe(10); expect(calls.every((c) => c.local === '100.72.1.9')).toBe(true);
    expect(res.ok).toBe(7); expect(res.lossPct).toBe(30); expect(res.usedAddresses).toEqual(['100.72.1.9']);
  });
});

describe('Fernüberwachung – nur ausgehend', () => {
  const mem = () => { let d: Record<string, unknown> = {}; return { get: () => d, patch: (p: Record<string, unknown>) => { d = { ...d, ...p }; } }; };
  it('Ziele prüfen: Name, Adresse, Anschluss; keine Loopback-Adresse; höchstens 10; keine Doppelten', () => {
    const w = wat.createWatch({ store: mem(), knock: async () => 'offen' });
    for (const bad of [{ name: '', host: 'a.de', port: 443 }, { name: 'x', host: '127.0.0.1', port: 80 }, { name: 'x', host: 'localhost', port: 80 }, { name: 'x', host: 'a b', port: 80 }, { name: 'x', host: 'a.de', port: 70000 }, { name: 'x', host: '1.2.3', port: 80 }]) expect(() => w.add(bad)).toThrow();
    w.add({ name: 'Router', host: '192.168.178.1', port: 80 });
    expect(() => w.add({ name: 'Router 2', host: '192.168.178.1', port: 80 })).toThrow(/schon/);
    for (let i = 2; i <= 10; i++) w.add({ name: `S${i}`, host: `10.0.0.${i}`, port: 22 });
    expect(() => w.add({ name: 'elftes', host: '10.0.0.99', port: 22 })).toThrow(/Höchstens/);
  });
  it('Ausfall erst nach zwei Fehlschlägen; Wiederkehr mit Dauer im Protokoll', async () => {
    let up = true, t = Date.parse('2026-12-27T10:00:00Z');
    const w = wat.createWatch({ store: mem(), knock: async () => (up ? 'offen' : 'zu'), now: () => new Date(t) });
    w.add({ name: 'Server', host: 'server.example.de', port: 443 });
    await w.tick(); expect(w.get().targets[0].up).toBe(true);
    up = false; t += 60_000; await w.tick(); expect(w.get().targets[0].up).toBe(true); expect(w.get().log).toHaveLength(0); // ein Fehlschlag allein zählt nicht
    t += 60_000; await w.tick(); expect(w.get().targets[0].up).toBe(false); expect(w.get().log[0].kind).toBe('down');
    up = true; t += 5 * 60_000; await w.tick(); expect(w.get().targets[0].up).toBe(true);
    expect(w.get().log[0]).toMatchObject({ kind: 'up', name: 'Server' }); expect(w.get().log[0].afterSec).toBe(300);
    expect(await w.tick()).toBe('ok');
    const id = w.get().targets[0].id; w.remove(id); expect(w.get().targets).toHaveLength(0);
  });
  it('ohne Ziele wird nichts geprüft', async () => {
    const knock = vi.fn(); const w = wat.createWatch({ store: mem(), knock });
    expect(await w.tick()).toBe('skip'); expect(knock).not.toHaveBeenCalled();
  });
});

const w = window as unknown as { workshopDesktop?: unknown };
beforeEach(() => { localStorage.clear(); auditStore.set({ entries: [] }); secLatest.set({}); });
afterEach(() => { cleanup(); delete w.workshopDesktop; vi.restoreAllMocks(); });
const view = (c: React.ReactElement) => render(<MemoryRouter>{c}</MemoryRouter>);

describe('Oberfläche: Mobilfunk, Überwachung, Übersicht', () => {
  it('alte Exe / Browser: Hinweis', () => {
    expect(view(<MobileTab />).container.textContent).toContain('zu alt'); cleanup();
    expect(view(<WatchTab />).container.textContent).toContain('zu alt'); cleanup();
  });
  it('Mobilfunk: Verbindungen mit Hinweis zu CGNAT; Modem ohne Schnittstelle = klare Meldung', async () => {
    const mobileModem = vi.fn().mockResolvedValue({ value: { interfacesText: '', items: [], readAt: '2026-12-27T10:00:00Z' } });
    w.workshopDesktop = { net: { mobileModem, mobileNics: async () => ({ value: NICS }), pathTest: vi.fn() } };
    const v = view(<MobileTab />);
    await waitFor(() => expect(v.container.querySelector('[data-nic="Mobilfunk"]')).not.toBeNull());
    expect(v.container.querySelector('[data-nic="Mobilfunk"]')!.textContent).toContain('CGNAT'); expect(v.container.querySelector('[data-nic="Mobilfunk"]')!.textContent).toContain('nach außen');
    fireEvent.click(v.container.querySelector('[data-mobile-read]')!);
    await waitFor(() => expect(v.container.textContent).toContain('keine Mobilfunk-Schnittstelle'));
    expect(v.container.textContent).toContain('installiert keine Treiber');
    expect(secLatest.get().mobile!.level).toBe('unbekannt'); // kein Modem gemeldet ≠ „in Ordnung“
    expect(auditText()).toContain('Modem abgefragt');
  });
  it('Verbindungstest braucht „mein Ziel“ und zeigt den benutzten Weg', async () => {
    const res: PathResult = { host: 'meine-firma.de', port: 443, via: '100.72.1.9', target: '1.2.3.4', tries: 6, ok: 6, lossPct: 0, minMs: 40, maxMs: 90, avgMs: 55, usedAddresses: ['100.72.1.9'], nics: NICS, checkedAt: '2026-12-27T10:00:00Z', error: '' };
    const pathTest = vi.fn().mockResolvedValue({ value: res });
    w.workshopDesktop = { net: { mobileModem: vi.fn(), mobileNics: async () => ({ value: NICS }), pathTest } };
    const v = view(<MobileTab />);
    await waitFor(() => expect(v.container.querySelector('[data-path-via] option[value="100.72.1.9"]')).not.toBeNull());
    fireEvent.change(v.container.querySelector('[data-path-host]')!, { target: { value: 'meine-firma.de' } });
    fireEvent.change(v.container.querySelector('[data-path-via]')!, { target: { value: '100.72.1.9' } });
    const go = v.container.querySelector('[data-path-go]') as HTMLButtonElement;
    expect(go.disabled).toBe(true); fireEvent.click(v.container.querySelector('[data-path-own]')!); expect(go.disabled).toBe(false);
    fireEvent.click(go);
    await waitFor(() => expect(pathTest).toHaveBeenCalledWith({ host: 'meine-firma.de', port: 443, via: '100.72.1.9', count: 6 }));
    await waitFor(() => expect(v.container.textContent).toContain('Der Test lief über: Mobilfunk (100.72.1.9)'));
    expect(secLatest.get().mobile!.level).toBe('ok');
  });
  it('Überwachung: Ziel anlegen, Ausfall sichtbar mit Wort, Fehler der Eingabe gezeigt', async () => {
    let view1 = { targets: [] as { id: string; name: string; host: string; port: number; up?: boolean | null; since?: string }[], log: [] as { at: string; id: string; name: string; kind: 'up' | 'down' }[] };
    const watchAdd = vi.fn().mockResolvedValueOnce({ error: 'Diese Adresse kann nicht überwacht werden.' }).mockImplementationOnce(async () => { view1 = { targets: [{ id: 't1', name: 'Router', host: '192.168.178.1', port: 80, up: false, since: '2026-12-27T09:00:00Z' }], log: [{ at: '2026-12-27T09:00:00Z', id: 't1', name: 'Router', kind: 'down' }] }; return { value: view1 }; });
    w.workshopDesktop = { net: { watchGet: async () => ({ value: view1 }), watchAdd, watchRemove: async () => ({ value: { targets: [], log: [] } }) } };
    const v = view(<WatchTab />);
    fireEvent.change(v.container.querySelector('[data-watch-name]')!, { target: { value: 'Router' } });
    fireEvent.change(v.container.querySelector('[data-watch-host]')!, { target: { value: '127.0.0.1' } });
    fireEvent.click(v.container.querySelector('[data-watch-add]')!);
    await waitFor(() => expect(v.container.textContent).toContain('nicht überwacht werden'));
    fireEvent.change(v.container.querySelector('[data-watch-host]')!, { target: { value: '192.168.178.1' } });
    fireEvent.click(v.container.querySelector('[data-watch-add]')!);
    await waitFor(() => expect(v.container.querySelector('[data-watch="t1"]')).not.toBeNull());
    expect(v.container.querySelector('[data-watch="t1"]')!.textContent).toContain('Ausfall'); expect(v.container.querySelector('[data-watch-log]')!.textContent).toContain('nicht mehr erreichbar');
    expect(v.container.textContent).toContain('nichts geöffnet');
  });
  it('Übersicht: kein Gesamturteil; „Noch nie“ bei fehlenden Prüfungen; alt = Hinweis; Protokoll exportierbar', async () => {
    w.workshopDesktop = { net: { status: async () => ({ value: { online: true } }), watchGet: async () => ({ value: { targets: [{ id: 'a', name: 'Server', host: 'x.de', port: 443, up: false }], log: [] } }) } };
    setLatest('box', { at: new Date(Date.now() - 45 * 86_400_000).toISOString(), level: 'achtung', text: '1 in Ordnung, 3 ansehen, 0 nicht prüfbar' });
    setLatest('wifi', { at: new Date().toISOString(), level: 'ok', text: '5 Netz(e) gesehen, 0 Punkt(e) zum Ansehen' });
    audit('Test', 'Probe');
    const v = view(<OverviewTab />);
    expect(v.container.textContent).toContain('kein Gesamturteil');
    expect(v.container.querySelector('[data-latest="box"]')!.textContent).toContain('Älter als 30 Tage');
    expect(v.container.querySelector('[data-latest="box"]')!.textContent).toContain('Ansehen');
    expect(v.container.querySelector('[data-latest="wifi"]')!.textContent).toContain('heute');
    expect(v.container.querySelector('[data-latest="ports"]')!.textContent).toContain('Noch nie');
    await waitFor(() => expect(v.container.querySelector('[data-overview-now]')!.textContent).toContain('Server nicht erreichbar'));
    expect(v.container.querySelector('[data-overview-now]')!.textContent).toContain('Online');
    expect(v.container.querySelector('[data-audit]')!.textContent).toContain('Probe');
    expect((v.container.querySelector('[data-audit-save]') as HTMLButtonElement).disabled).toBe(false);
  });
});
