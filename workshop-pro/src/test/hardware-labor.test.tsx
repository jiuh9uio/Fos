import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseKv, parseStorageList } from '../calc/net/flipper';
import { HardwareTab } from '../modules/HardwareTab';
import { auditStore, auditText } from '../store/auditLog';
import { secLatest } from '../store/secLatest';

type R = { ok: boolean; missing: boolean; text: string };
const core = createRequire(import.meta.url)('../../electron/flipper-core.cjs') as {
  createFlipper: (o: { exec: (s: string, ms: number) => Promise<R>; platform?: string }) => { detect: () => Promise<{ flippers: { port: string; name: string; status: string }[]; ports: string[] }>; query: (o: Record<string, unknown>) => Promise<{ command: string; complete: boolean; text: string }> };
  queryScript: (p: string, c: string) => string;
};
const FOUND = 'F|Flipper Zero (COM7)|OK\nP|COM3\nP|COM7\n';
const mk = (detect = FOUND, answer = 'device_info\nhardware_model : Flipper Zero\nhardware_name : TestGerät\n\n>: \n@@PROMPT@@1') => {
  const scripts: string[] = [];
  const exec = async (s: string): Promise<R> => { scripts.push(s); return { ok: true, missing: false, text: s.includes('GetPortNames') ? detect : answer }; };
  return { f: core.createFlipper({ exec, platform: 'win32' }), scripts };
};

describe('Flipper – Hauptprozess (nur lesen)', () => {
  it('Erkennung: Flipper über USB-Kennung, übrige Anschlüsse getrennt', async () => {
    const { f } = mk();
    expect(await f.detect()).toMatchObject({ flippers: [{ port: 'COM7', name: 'Flipper Zero (COM7)', status: 'OK' }], ports: ['COM3', 'COM7'] });
    expect((await mk('P|COM3\n').f.detect()).flippers).toEqual([]);
    await expect(core.createFlipper({ exec: async () => ({ ok: true, missing: false, text: '' }), platform: 'linux' }).detect()).rejects.toThrow(/Windows-Programm/);
  });
  it('Antwort: Echo und Eingabeaufforderung entfernt, „vollständig“ nur mit Eingabeaufforderung', async () => {
    const a = await mk().f.query({ kind: 'info', port: 'COM7' });
    expect(a).toMatchObject({ command: 'device_info', complete: true }); expect(a.text).toBe('hardware_model : Flipper Zero\nhardware_name : TestGerät');
    const b = await mk(FOUND, 'device_info\nhalbe Antwort\n@@PROMPT@@0').f.query({ kind: 'info', port: 'COM7' });
    expect(b.complete).toBe(false);
  });
  it('nur feste Abfragen: Befehle kommen aus der Liste, Ordner aus der Freigabeliste', async () => {
    const { f, scripts } = mk();
    for (const [kind, cmd] of [['info', 'device_info'], ['power', 'info power'], ['uptime', 'uptime'], ['date', 'date'], ['top', 'top 0'], ['free', 'free'], ['sd', 'storage info /ext']] as const) expect((await f.query({ kind, port: 'COM7' })).command).toBe(cmd);
    // „date“ wird nie mit einem Argument aufgerufen (das würde am Gerät die Uhrzeit setzen) – es gibt nur den festen Befehl ohne Zusatz
    expect(scripts.some((s) => /'date [^']/.test(s))).toBe(false);
    expect((await f.query({ kind: 'list', port: 'COM7', dir: '/ext/nfc' })).command).toBe('storage list /ext/nfc');
    for (const bad of ['/ext/../int', '/int', '/ext/badusb', '/ext/nfc; storage remove /ext', '', 'x']) await expect(f.query({ kind: 'list', port: 'COM7', dir: bad })).rejects.toThrow(/nicht freigegeben/);
    for (const kind of ['storage remove /ext/x', 'write', 'subghz tx', 'nfc', 'loader open', 'info; reboot', '']) await expect(f.query({ kind, port: 'COM7' })).rejects.toThrow(/Unbekannte Abfrage/);
    const all = scripts.filter((s) => s.includes('SerialPort ')).join('\n');
    expect(all).not.toMatch(/storage (write|remove|rename|copy|mkdir|format)|subghz|\btx\b|emulate|\bnfc\b |loader|reboot|bad_usb|ir tx|gpio/i);
  });
  it('Anschluss: nur erkannte; fremde Anschlüsse nur mit ausdrücklicher Bestätigung; Unsinn nie', async () => {
    const { f, scripts } = mk();
    for (const bad of ['COM7; calc', 'COM', 'com7', 'COM1234', '"COM7', '', '../COM7']) await expect(f.query({ kind: 'info', port: bad })).rejects.toThrow(/Ungültiger Anschluss/);
    await expect(f.query({ kind: 'info', port: 'COM3' })).rejects.toThrow(/gehört nicht zu einem erkannten Flipper/);
    expect(scripts.some((s) => s.includes("'COM3'"))).toBe(false);
    await expect(f.query({ kind: 'info', port: 'COM9', other: true })).rejects.toThrow(/nicht .* vorhanden/);
    expect((await f.query({ kind: 'info', port: 'COM3', other: true })).command).toBe('device_info');
  });
  it('Anschluss belegt (z. B. qFlipper): verständliche Meldung; nur eine Abfrage gleichzeitig', async () => {
    const busy = mk(FOUND, '@@OPENERR@@Zugriff verweigert');
    await expect(busy.f.query({ kind: 'info', port: 'COM7' })).rejects.toThrow(/qFlipper/);
    let release: () => void = () => undefined;
    const slow = core.createFlipper({ platform: 'win32', exec: (s) => (s.includes('GetPortNames') ? Promise.resolve({ ok: true, missing: false, text: FOUND }) : new Promise((r) => { release = () => r({ ok: true, missing: false, text: 'x\n@@PROMPT@@1' }); })) });
    const first = slow.query({ kind: 'info', port: 'COM7' });
    await new Promise((r) => setTimeout(r, 20));
    await expect(slow.query({ kind: 'uptime', port: 'COM7' })).rejects.toThrow(/läuft schon/);
    release(); await first;
  });
  it('Skript enthält Port und Befehl nur als geprüfte feste Zeichenketten', () => {
    const s = core.queryScript('COM7', 'device_info');
    expect(s).toContain("'COM7'"); expect(s).toContain("'device_info'");
  });
});

describe('Flipper – Anzeige', () => {
  it('Schlüssel/Wert und Dateiliste, ohne etwas dazuzuerfinden', () => {
    expect(parseKv('hardware_model : Flipper Zero\nUnsinn ohne Doppelpunkt\nfirmware.version: 0.99')).toEqual([{ key: 'hardware_model', value: 'Flipper Zero' }, { key: 'firmware.version', value: '0.99' }]);
    expect(parseStorageList('[D] Haus\n[F] Tür.nfc 512b\n[F] ohne_Größe.sub\nsonstiges')).toEqual([{ dir: true, name: 'Haus', size: null }, { dir: false, name: 'Tür.nfc', size: 512 }, { dir: false, name: 'ohne_Größe.sub', size: null }]);
    expect(parseStorageList('Seltsame Ausgabe')).toEqual([]);
  });
});

const w = window as unknown as { workshopDesktop?: unknown };
beforeEach(() => { localStorage.clear(); auditStore.set({ entries: [] }); secLatest.set({}); });
afterEach(() => { cleanup(); delete w.workshopDesktop; vi.restoreAllMocks(); });
const view = () => render(<MemoryRouter><HardwareTab /></MemoryRouter>);

describe('Hardware-Labor – Oberfläche', () => {
  it('Browser oder alte Exe: Hinweis', () => {
    expect(view().container.textContent).toContain('zu alt'); cleanup();
    w.workshopDesktop = { hw: {} };
    expect(view().container.querySelector('[data-flipper-status]')).toBeNull();
  });
  it('nicht verbunden: klare Anleitung, keine Abfrage-Knöpfe aktiv', async () => {
    w.workshopDesktop = { hw: { flipperDetect: async () => ({ value: { flippers: [], ports: [], checkedAt: 'x' } }), flipperQuery: vi.fn() } };
    const v = view();
    await waitFor(() => expect(v.container.querySelector('[data-flipper-status]')!.getAttribute('data-connected')).toBe('false'));
    expect(v.container.textContent).toContain('Nicht gefunden'); expect(v.container.textContent).toContain('qFlipper');
    expect((v.container.querySelector('[data-flipper-q="info"]') as HTMLButtonElement).disabled).toBe(true);
  });
  it('verbunden: Bestätigung nötig; Abfrage zeigt Werte, Protokoll und Übersicht werden gefüllt; Trennung wird protokolliert', async () => {
    const flipperQuery = vi.fn().mockResolvedValueOnce({ value: { kind: 'info', port: 'COM7', command: 'device_info', complete: true, text: 'hardware_model : Flipper Zero', at: '2026-12-27T10:00:00Z' } })
      .mockResolvedValueOnce({ value: { kind: 'list', port: 'COM7', command: 'storage list /ext/nfc', complete: false, text: '[F] Test.nfc 100b', at: '2026-12-27T10:01:00Z' } });
    let present = true;
    const flipperDetect = vi.fn(async () => ({ value: { flippers: present ? [{ port: 'COM7', name: 'Flipper Zero (COM7)', status: 'OK' }] : [], ports: present ? ['COM7'] : [], checkedAt: 'x' } }));
    w.workshopDesktop = { hw: { flipperDetect, flipperQuery } };
    const v = view();
    await waitFor(() => expect(v.container.querySelector('[data-flipper-status]')!.getAttribute('data-connected')).toBe('true'));
    const btn = v.container.querySelector('[data-flipper-q="info"]') as HTMLButtonElement;
    await waitFor(() => expect(btn.disabled).toBe(true)); // ohne Bestätigung gesperrt
    fireEvent.click(v.container.querySelector('[data-flipper-consent]')!);
    await waitFor(() => expect(btn.disabled).toBe(false));
    fireEvent.click(btn);
    await waitFor(() => expect(v.container.querySelector('[data-flipper-answer]')!.textContent).toContain('hardware_model'));
    expect(flipperQuery).toHaveBeenCalledWith({ kind: 'info', port: 'COM7', dir: undefined, other: false });
    fireEvent.click(v.container.querySelector('[data-flipper-dir="/ext/nfc"]')!);
    await waitFor(() => expect(v.container.querySelector('[data-flipper-answer]')!.textContent).toContain('Test.nfc (100 Byte)'));
    expect(v.container.querySelector('[data-flipper-answer]')!.textContent).toContain('nicht vollständig');
    expect(secLatest.get().hardware!.level).toBe('unbekannt'); // unvollständige Antwort ≠ „in Ordnung“
    expect(auditText()).toContain('Abfrage info auf COM7'); expect(auditText()).toContain('Abfrage list /ext/nfc auf COM7 (unvollständig)');
    expect(v.container.textContent).toContain('bewusst nicht eingebaut');
  });
  it('Fehler der Abfrage wird gezeigt und protokolliert', async () => {
    w.workshopDesktop = { hw: { flipperDetect: async () => ({ value: { flippers: [{ port: 'COM7', name: 'Flipper Zero (COM7)', status: 'OK' }], ports: ['COM7'], checkedAt: 'x' } }), flipperQuery: async () => ({ error: 'Der Anschluss COM7 ließ sich nicht öffnen: Zugriff verweigert.' }) } };
    const v = view();
    await waitFor(() => expect(v.container.querySelector('[data-flipper-status]')!.getAttribute('data-connected')).toBe('true'));
    fireEvent.click(v.container.querySelector('[data-flipper-consent]')!);
    await waitFor(() => expect((v.container.querySelector('[data-flipper-q="info"]') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(v.container.querySelector('[data-flipper-q="info"]')!);
    await waitFor(() => expect(v.container.textContent).toContain('Zugriff verweigert'));
    expect(auditText()).toContain('fehlgeschlagen');
  });
});
