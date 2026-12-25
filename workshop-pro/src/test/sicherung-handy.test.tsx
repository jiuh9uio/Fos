// @vitest-environment jsdom
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { folderHealth, type FolderState } from '../store/folderBackup';
import { addMeter, addReading, meterStore } from '../store/meters';
import { applyPhoneItem, drainPhoneInbox, phoneContext, phoneLogStore, type PhoneApi, type PhoneItem } from '../store/phone';
import { addRoom, addRoomTask, roomStore } from '../store/rooms';
import { BackupReminder, FolderBackupCard, PhoneCaptureCard, PhoneLink } from '../ui/DesktopCards';

const req = createRequire(import.meta.url);
type Handler = (req: unknown, res: unknown) => Promise<void>;
interface Inbox { count(): number; add(i: unknown, p?: Buffer | null): string; list(n?: number): PhoneItem[]; remove(id: string): boolean }
const phone = req('../../electron/phone-core.cjs') as { createPhone: (o: Record<string, unknown>) => { handler: Handler }; createInbox: (dir: string) => Inbox; createPhoneConfig: (f: string) => { get(): { enabled: boolean; port: number; token: string }; save(v: Record<string, unknown>): { token: string; port: number } }; photoBuffer: (v: unknown) => Buffer | null; page: () => string; PHONE_PORT: number };
const backup = req('../../electron/backup-core.cjs') as { createFolderBackup: (o: { file: string; now?: () => Date }) => Record<string, (...a: unknown[]) => unknown>; SUB: string; KEEP: number };

const TOKEN = 'b'.repeat(32);
const JPEG = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64')}`;
const tmp = (p: string) => mkdtempSync(join(tmpdir(), p));
async function call(h: Handler, o: { url: string; method?: string; ip?: string; headers?: Record<string, string> }) {
  let status = 0, head: Record<string, string> = {}, body = '';
  await h({ url: o.url, method: o.method ?? 'GET', headers: o.headers ?? {}, socket: { remoteAddress: o.ip ?? '192.168.178.30' } }, { writeHead: (s: number, hd: Record<string, string>) => { status = s; head = hd; }, end: (b: string) => { body = b; } });
  return { status, head, body, json: () => JSON.parse(body) };
}
const CTX = { ready: true, rooms: [{ id: 'r1', name: 'Zimmer 101', area: '1. OG', lastCheck: '' }], defects: [{ roomId: 'r1', taskId: 't1', title: 'Lampe defekt', urgent: false }], meters: [{ id: 'm1', name: 'Wasser Keller', number: '', unit: 'm³', last: 100, lastDate: '2026-12-01' }] };
function setup(over: Record<string, unknown> = {}) {
  const inbox = phone.createInbox(tmp('fos-eingang-'));
  const onItem = vi.fn();
  let sent: unknown = {};
  const p = phone.createPhone({ token: TOKEN, getContext: () => CTX, inbox, onItem, now: () => Date.parse('2026-12-06T10:00:00Z'), body: async () => JSON.stringify(sent), ...over });
  const post = (what: string, data: unknown, headers: Record<string, string> = { 'x-fos': '1' }, ip?: string) => { sent = data; return call(p.handler, { url: `/h/${TOKEN}/${what}`, method: 'POST', headers, ip }); };
  return { inbox, onItem, post, handler: p.handler };
}

beforeEach(() => { localStorage.clear(); roomStore.set([]); meterStore.set({ meters: [], factor: 1.5 }); phoneLogStore.set([]); });
afterEach(() => { cleanup(); delete (window as unknown as { workshopDesktop?: unknown }).workshopDesktop; });

describe('Handy-Erfassung: Seite des Rechners', () => {
  it('nur aus dem Hausnetz, nur mit richtigem Code; Seite mit strenger Inhaltsrichtlinie', async () => {
    const { handler } = setup();
    expect((await call(handler, { url: `/h/${TOKEN}`, ip: '8.8.8.8' })).status).toBe(403);
    expect((await call(handler, { url: `/h/${'c'.repeat(32)}` })).status).toBe(404);
    expect((await call(handler, { url: '/' })).status).toBe(404);
    const page = await call(handler, { url: `/h/${TOKEN}` });
    expect(page.status).toBe(200);
    expect(page.head['Content-Security-Policy']).toContain("default-src 'none'");
    expect(page.body).toContain('Mangel melden');
    expect(page.body).toContain('Zähler ablesen');
    expect(page.head['Access-Control-Allow-Origin']).toBeUndefined();
  });
  it('gibt nur Namen und letzten Stand heraus', async () => {
    const { handler } = setup();
    const c = (await call(handler, { url: `/h/${TOKEN}/ctx` })).json();
    expect(c).toEqual({ ...CTX, assets: [] }); // Geräte sind neu dabei (nur ansehen), hier leer
  });
  it('Schreiben nur per POST mit eigenem Kopf', async () => {
    const { post, handler, inbox } = setup();
    expect((await call(handler, { url: `/h/${TOKEN}/mangel` })).status).toBe(405);
    expect((await post('mangel', { roomId: 'r1', title: 'x' }, {})).status).toBe(405);
    expect(inbox.count()).toBe(0);
  });
  it('Mangel mit Foto landet im Eingang und meldet sich bei der App', async () => {
    const { post, inbox, onItem } = setup();
    const r = await post('mangel', { roomId: 'r1', title: '  Wasserhahn tropft ', urgent: true, photo: JPEG });
    expect(r.json()).toEqual({ ok: true });
    const [item] = inbox.list();
    expect(item).toMatchObject({ type: 'mangel', roomId: 'r1', title: 'Wasserhahn tropft', urgent: true });
    expect(Buffer.from(item.photo!, 'base64')[0]).toBe(0xff);
    expect(onItem).toHaveBeenCalledTimes(1);
    expect(inbox.remove(item.id)).toBe(true);
    expect(inbox.count()).toBe(0);
  });
  it('lehnt ab: unbekannter Raum, leerer Text, falsches Foto, App nicht bereit', async () => {
    const { post, inbox } = setup();
    expect((await post('mangel', { roomId: 'gibtsnicht', title: 'x' })).json().error).toContain('Raum');
    expect((await post('mangel', { roomId: 'r1', title: '  ' })).json().error).toContain('beschreiben');
    expect((await post('mangel', { roomId: 'r1', title: 'x', photo: 'data:image/png;base64,AAAA' })).json().error).toContain('Format');
    expect((await post('mangel', { roomId: 'r1', title: 'x', photo: `data:image/jpeg;base64,${Buffer.from('kein bild').toString('base64')}` })).json().error).toContain('JPEG');
    expect(inbox.count()).toBe(0);
    const cold = setup({ getContext: () => ({ ready: false, rooms: [], meters: [] }) });
    expect((await cold.post('mangel', { roomId: 'r1', title: 'x' })).json().error).toContain('nicht bereit');
  });
  it('Zählerstand: Zahl, nicht kleiner als der letzte Stand, gültiges Datum, nicht in der Zukunft', async () => {
    const { post, inbox } = setup();
    expect((await post('zaehler', { meterId: 'm1', value: '123', date: '2026-12-06' })).json().error).toContain('Zahl');
    expect((await post('zaehler', { meterId: 'm1', value: 99, date: '2026-12-06' })).json().error).toContain('kleiner');
    expect((await post('zaehler', { meterId: 'm1', value: 120, date: '06.12.2026' })).json().error).toContain('Datum');
    expect((await post('zaehler', { meterId: 'm1', value: 120, date: '2027-01-01' })).json().error).toContain('Zukunft');
    expect((await post('zaehler', { meterId: 'mX', value: 120, date: '2026-12-06' })).json().error).toContain('Zähler');
    expect(inbox.count()).toBe(0);
    expect((await post('zaehler', { meterId: 'm1', value: 120.5, date: '2026-12-06', note: 'Keller' })).json()).toEqual({ ok: true });
    expect(inbox.list()[0]).toMatchObject({ type: 'zaehler', meterId: 'm1', value: 120.5, date: '2026-12-06', note: 'Keller', photo: '' });
  });
  it('Rundgang: „angesehen“ und „erledigt“ nur für bekannte Räume und offene Mängel', async () => {
    const { post, inbox } = setup();
    expect((await post('geprueft', { roomId: 'rX' })).json().error).toContain('Raum');
    expect((await post('erledigt', { roomId: 'r1', taskId: 'tX' })).json().error).toContain('Mangel');
    expect(inbox.count()).toBe(0);
    expect((await post('geprueft', { roomId: 'r1' })).json()).toEqual({ ok: true });
    expect((await post('erledigt', { roomId: 'r1', taskId: 't1', photo: 'unsinn' })).json().error).toContain('Format');
    expect((await post('erledigt', { roomId: 'r1', taskId: 't1' })).json()).toEqual({ ok: true });
    expect(inbox.list().map((i) => i.type)).toEqual(['geprueft', 'erledigt']);
  });
  it('nachgereichte Meldung: gleiche Kennung wird nur einmal eingetragen, die Uhrzeit vom Handy zählt – aber nicht aus der Zukunft und nicht uralt', async () => {
    const { post, inbox } = setup();
    const now = Date.parse('2026-12-06T10:00:00Z');
    expect((await post('geprueft', { roomId: 'r1', cid: 'abc123-xyz', at: now - 3600_000 })).json()).toEqual({ ok: true });
    expect((await post('geprueft', { roomId: 'r1', cid: 'abc123-xyz', at: now - 3600_000 })).json()).toEqual({ ok: true, dup: true });
    expect(inbox.count()).toBe(1);
    expect(inbox.list()[0].at).toBe(now - 3600_000);
    await post('geprueft', { roomId: 'r1', cid: 'zukunft-1', at: now + 60_000 });
    await post('geprueft', { roomId: 'r1', cid: 'uralt-0001', at: now - 30 * 86_400_000 });
    await post('geprueft', { roomId: 'r1', cid: '../boese', at: 'gestern' });
    expect(inbox.list().slice(1).map((i) => i.at)).toEqual([now, now, now]);
  });
  it('Mengenbegrenzung: höchstens 60 Meldungen je Minute', async () => {
    const { post } = setup();
    for (let i = 0; i < 60; i++) expect((await post('mangel', { roomId: 'r1', title: `M${i}` })).status).toBe(200);
    expect((await post('mangel', { roomId: 'r1', title: 'zu viel' })).status).toBe(429);
  });
  it('Einstellungen: aus, bis eingeschaltet; Code bleibt, bis man einen neuen verlangt; Port wird geprüft', () => {
    const cfg = phone.createPhoneConfig(join(tmp('fos-handy-'), 'handy.json'));
    expect(cfg.get()).toEqual({ enabled: false, port: phone.PHONE_PORT, token: '' });
    const a = cfg.save({ enabled: true });
    expect(a.token).toMatch(/^[0-9a-f]{32}$/);
    expect(cfg.save({ enabled: true }).token).toBe(a.token);
    expect(cfg.save({ enabled: true, newToken: true }).token).not.toBe(a.token);
    expect(() => cfg.save({ enabled: true, port: 80 })).toThrow(/Port/);
  });
});

describe('Handy-Erfassung: Übernahme in die App', () => {
  const save = vi.fn(async (p: { owner: string }) => ({ id: 'p', owner: p.owner, name: '', createdAt: '', blob: new Blob() }));
  beforeEach(() => { save.mockClear(); });
  it('Mangel wird beim Raum eingetragen, Foto beim Raum abgelegt', async () => {
    const room = addRoom('Zimmer 101', '1. OG');
    const e = await applyPhoneItem({ id: 'a1', type: 'mangel', at: Date.now(), roomId: room.id, title: 'Lampe defekt', urgent: true, photo: 'AAAA' }, save as never);
    expect(e.ok).toBe(true);
    const r = roomStore.get()[0];
    expect(r.tasks[0]).toMatchObject({ title: 'Lampe defekt', priority: 'dringend', done: false });
    expect(r.status).toBe('mangel');
    expect(save.mock.calls[0][0].owner).toBe(`raum:${room.id}`);
  });
  it('Zählerstand wird eingetragen; kleinerer Wert oder gelöschter Zähler wird nicht übernommen, sondern protokolliert', async () => {
    const m = addMeter({ name: 'Wasser', kind: 'wasser' as never, unit: 'm³' });
    addReading(m.id, { date: '2026-12-01', value: 100 });
    expect((await applyPhoneItem({ id: 'z1', type: 'zaehler', at: Date.now(), meterId: m.id, value: 112, date: '2026-12-06' }, save as never)).ok).toBe(true);
    expect(meterStore.get().meters[0].readings.map((x) => x.value)).toEqual([100, 112]);
    expect(meterStore.get().meters[0].readings[1].note).toContain('vom Handy');
    const low = await applyPhoneItem({ id: 'z2', type: 'zaehler', at: Date.now(), meterId: m.id, value: 50, date: '2026-12-06' }, save as never);
    expect(low.ok).toBe(false);
    expect((await applyPhoneItem({ id: 'z3', type: 'zaehler', at: Date.now(), meterId: 'weg', value: 5, date: '2026-12-06' }, save as never)).ok).toBe(false);
    expect(meterStore.get().meters[0].readings.length).toBe(2);
  });
  it('Rundgang: angesehen setzt das Datum, erledigt hakt den Mangel ab – ein zweites Mal ändert nichts zurück', async () => {
    const room = addRoom('Zimmer 5', 'EG');
    addRoomTask(room.id, 'Fenster klemmt');
    const task = roomStore.get()[0].tasks[0];
    const done: PhoneItem = { id: 'e1', type: 'erledigt', at: Date.parse('2026-12-06T09:00:00Z'), roomId: room.id, taskId: task.id };
    expect((await applyPhoneItem(done, save as never)).text).toBe('Erledigt in Zimmer 5: Fenster klemmt');
    expect((await applyPhoneItem({ ...done, id: 'e2' }, save as never)).ok).toBe(true);
    expect(roomStore.get()[0].tasks[0].done).toBe(true);
    expect((await applyPhoneItem({ id: 'g1', type: 'geprueft', at: Date.parse('2026-12-06T09:05:00Z'), roomId: room.id }, save as never)).ok).toBe(true);
    expect(roomStore.get()[0].lastCheck).toBe('2026-12-06T09:05:00.000Z');
    expect(roomStore.get()[0].status).toBe('ok');
    expect((await applyPhoneItem({ id: 'e3', type: 'erledigt', at: Date.now(), roomId: room.id, taskId: 'weg' }, save as never)).ok).toBe(false);
  });
  it('Eingang wird genau einmal übernommen und danach gelöscht – auch wenn dieselbe Meldung noch einmal auftaucht', async () => {
    const room = addRoom('Flur', 'EG');
    const item: PhoneItem = { id: '0000000000001-aaaaaaaa', type: 'mangel', at: Date.now(), roomId: room.id, title: 'Teppich lose' };
    let queue = [item];
    const done = vi.fn(async (id: string) => { queue = queue.filter((q) => q.id !== id); return { value: true }; });
    const api = { inboxList: async () => ({ value: queue }), inboxDone: done } as unknown as PhoneApi;
    expect(await drainPhoneInbox(api, save as never)).toBe(1);
    queue = [item];
    expect(await drainPhoneInbox(api, save as never)).toBe(0);
    expect(roomStore.get()[0].tasks.length).toBe(1);
    expect(done).toHaveBeenCalledTimes(2);
    expect(phoneLogStore.get().length).toBe(1);
  });
  it('an das Handy gehen nur Namen, Bereich, zuletzt angesehen, offene Mängel, Einheit und letzter Stand', () => {
    const room = addRoom('Zimmer 7', '2. OG');
    addRoomTask(room.id, 'Heizung kalt', 'dringend');
    const task = roomStore.get()[0].tasks[0];
    const m = addMeter({ name: 'Strom', kind: 'strom' as never, unit: 'kWh', number: 'Z-1', note: 'geheim', price: 0.3 });
    addReading(m.id, { date: '2026-12-01', value: 5 });
    expect(phoneContext()).toEqual({ assets: [], rooms: [{ id: room.id, name: 'Zimmer 7', area: '2. OG', lastCheck: '' }], defects: [{ roomId: room.id, taskId: task.id, title: 'Heizung kalt', urgent: true }], meters: [{ id: m.id, name: 'Strom', number: 'Z-1', unit: 'kWh', last: 5, lastDate: '2026-12-01' }] });
  });
});

describe('Sicherung in einen Ordner: Schreiben auf die Festplatte', () => {
  const make = () => { const dir = tmp('fos-ziel-'), cfg = join(tmp('fos-cfg-'), 'sicherung.json'); let t = Date.parse('2026-12-06T10:00:00'); const b = backup.createFolderBackup({ file: cfg, now: () => new Date((t += 61_000)) }); return { dir, b, root: join(dir, backup.SUB) }; };
  it('ohne Ordner: klare Meldung, nichts geschrieben', () => {
    const { b } = make();
    expect((b.get() as FolderState).dir).toBe('');
    expect(() => b.write('{"a":1}')).toThrow(/kein Sicherungsordner/);
  });
  it('schreibt die Datei vollständig, merkt sich Zeit und Größe, behält nur die neuesten 10', () => {
    const { dir, b, root } = make();
    b.setDir(dir);
    const json = JSON.stringify({ format: 'workshop-pro-sicherung', data: { 'wp.x': [1, 2, 3] } });
    for (let i = 0; i < 13; i++) b.write(json, 4);
    const files = readdirSync(root).filter((f) => f.endsWith('.json'));
    expect(files.length).toBe(backup.KEEP);
    expect(readdirSync(root).some((f) => f.endsWith('.teil'))).toBe(false);
    expect(readFileSync(join(root, files[files.length - 1]), 'utf8')).toBe(json);
    const s = b.get() as FolderState;
    expect(s.last).toMatchObject({ bytes: Buffer.byteLength(json), photos: 4 });
    expect(s.files).toBe(10);
    expect((b.latest() as { json: string }).json).toBe(json);
  });
  it('kaputte Eingabe wird abgelehnt und als Fehler vermerkt', () => {
    const { dir, b } = make();
    b.setDir(dir);
    expect(() => b.write('{kaputt')).toThrow();
    expect((b.get() as FolderState).error).not.toBe('');
    b.write('{"ok":true}');
    expect((b.get() as FolderState).error).toBe('');
  });
  it('Fotos: einmal ablegen, Verzeichnis führen, zurücklesen; keine Pfade aus der Kennung', () => {
    const { dir, b, root } = make();
    b.setDir(dir);
    const b64 = Buffer.from([0xff, 0xd8, 1, 2, 3]).toString('base64');
    b.photoPut({ id: 'abc-123', b64 });
    expect(() => b.photoPut({ id: '../../boese', b64 })).toThrow();
    expect(() => b.photoRead('..\\..\\x')).toThrow();
    b.photoIndex([{ id: 'abc-123', owner: 'raum:r1', name: 'a.jpg', createdAt: '2026-12-06' }, { id: 'fehlt-1', owner: 'x', name: 'b.jpg', createdAt: '' }]);
    expect(b.photoHave()).toEqual(['abc-123']);
    expect(b.photoList()).toEqual([{ id: 'abc-123', owner: 'raum:r1', name: 'a.jpg', createdAt: '2026-12-06' }]);
    expect(b.photoRead('abc-123')).toBe(b64);
    expect(existsSync(join(root, 'Fotos', 'abc-123.jpg'))).toBe(true);
  });
  it('nicht erreichbarer Ordner wird erkannt', () => {
    const cfg = join(tmp('fos-cfg-'), 'sicherung.json');
    writeFileSync(cfg, JSON.stringify({ dir: join(tmpdir(), 'gibt-es-nicht-fos-xyz') }));
    const s = backup.createFolderBackup({ file: cfg }).get() as FolderState;
    expect(s.reachable).toBe(false);
    expect(folderHealth(s)).toBe('weg');
  });
  it('Ampel: aus ohne Ordner, alt nach mehr als 3 Tagen', () => {
    const now = Date.parse('2026-12-06T10:00:00Z');
    const base = { dir: 'E:\\', reachable: true, error: '', files: 1 };
    expect(folderHealth(null)).toBe('aus');
    expect(folderHealth({ ...base, last: { at: '2026-12-05T10:00:00Z', file: '', bytes: 1, photos: 0 } }, now)).toBe('ok');
    expect(folderHealth({ ...base, last: { at: '2026-12-01T10:00:00Z', file: '', bytes: 1, photos: 0 } }, now)).toBe('alt');
    expect(folderHealth({ ...base, last: null }, now)).toBe('alt');
  });
});

describe('Karten in den Einstellungen', () => {
  const desk = (o: Record<string, unknown>) => { (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = o; };
  it('ohne Windows-Programm: ehrlicher Hinweis statt toter Knöpfe', () => {
    const { container } = render(<MemoryRouter><FolderBackupCard /><PhoneCaptureCard /><BackupReminder /></MemoryRouter>);
    expect(container.querySelector('[data-folder-none]')).not.toBeNull();
    expect(container.querySelector('[data-phone-none]')).not.toBeNull();
    expect(container.querySelector('button')).toBeNull();
    expect(container.querySelector('[data-backup-reminder]')).toBeNull();
  });
  it('altes Windows-Programm ohne die neuen Funktionen: Hinweis auf die neue EXE', () => {
    desk({ print: {} });
    const { container } = render(<MemoryRouter><FolderBackupCard /><PhoneCaptureCard /></MemoryRouter>);
    expect(container.querySelector('[data-folder-none]')!.textContent).toContain('EXE ab Version 0.187.0');
    expect(container.querySelector('[data-phone-none]')!.textContent).toContain('EXE ab Version 0.187.0');
  });
  it('Sicherung: zeigt Ordner und letzte Sicherung, „Jetzt sichern“ schreibt Fotos-Verzeichnis und Datei', async () => {
    const state: FolderState = { dir: 'E:\\Sicherung', reachable: true, last: { at: '2026-12-01T08:00:00Z', file: 'alt.json', bytes: 2048, photos: 0 }, error: '', files: 1 };
    const write = vi.fn(async (o: { json: string; photos: number }) => ({ value: { at: new Date().toISOString(), file: 'Sicherung-neu.json', bytes: o.json.length, photos: o.photos } }));
    const photoIndex = vi.fn(async () => ({ value: 0 }));
    desk({ folderBackup: { get: async () => ({ value: state }), write, photoHave: async () => ({ value: [] }), photoIndex, photoPut: async () => ({ value: true }) } });
    addRoom('Zimmer 1');
    const { container } = render(<MemoryRouter><FolderBackupCard /><BackupReminder /></MemoryRouter>);
    await waitFor(() => expect(container.querySelector('[data-folder-dir]')!.textContent).toContain('E:\\Sicherung'));
    expect(container.querySelector('[data-folder-backup]')!.getAttribute('data-folder-health')).toBe('alt');
    await waitFor(() => expect(container.querySelector('[data-backup-reminder]')).not.toBeNull());
    fireEvent.click(container.querySelector('[data-folder-now]')!);
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    expect(JSON.parse(write.mock.calls[0][0].json).data['wp.rooms'][0].name).toBe('Zimmer 1');
    expect(photoIndex).toHaveBeenCalled();
    await waitFor(() => expect(container.textContent).toContain('Fertig gesichert'));
  });
  it('für Laien: Sicherung führt in zwei Schritten, Ampel in klaren Worten, Hinweis auf der Startseite lässt sich wegklicken', async () => {
    let state: FolderState = { dir: '', reachable: false, last: null, error: '', files: 0 };
    desk({ folderBackup: { get: async () => ({ value: state }), pick: async () => { state = { ...state, dir: 'E:\\Stick', reachable: true }; return { value: state }; } } });
    const { container } = render(<MemoryRouter><BackupReminder /><FolderBackupCard /></MemoryRouter>);
    await waitFor(() => expect(container.querySelector('[data-backup-reminder="aus"]')).not.toBeNull());
    expect(container.querySelector('[data-folder-light]')!.textContent).toContain('Noch nicht gesichert');
    expect(container.querySelector('[data-step="1"]')!.getAttribute('data-step-done')).toBe('nein');
    expect((container.querySelector('[data-folder-now]') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(container.querySelector('[data-folder-pick]')!);
    await waitFor(() => expect(container.querySelector('[data-step="1"]')!.getAttribute('data-step-done')).toBe('ja'));
    expect((container.querySelector('[data-folder-now]') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(container.querySelector('.notice button')!);
    expect(container.querySelector('[data-backup-reminder]')).toBeNull();
    expect(container.textContent).not.toMatch(/IndexedDB|JSON|Port|Token/);
  });
  it('für Laien: Handy führt in drei Schritten; Fachbegriffe stehen nur unter „Es klappt nicht?“; Knopf in den Modulen nur im Windows-Programm', async () => {
    expect(render(<MemoryRouter><PhoneLink /></MemoryRouter>).container.querySelector('[data-phone-linkbtn]')).toBeNull();
    cleanup();
    let view = { enabled: false, port: 47781, running: false, error: '', waiting: 0, urls: [] as string[] };
    desk({ phone: { get: async () => ({ value: view }), save: async (v: { enabled: boolean }) => { view = { ...view, enabled: v.enabled, running: v.enabled, urls: v.enabled ? ['http://192.168.178.20:47781/h/x'] : [] }; return { value: view }; }, onInbox: () => () => {} } });
    const { container } = render(<MemoryRouter><PhoneLink /><PhoneCaptureCard /></MemoryRouter>);
    expect(container.querySelector('[data-phone-linkbtn]')!.getAttribute('href')).toBe('/einstellungen?zeige=handy');
    await waitFor(() => expect(container.querySelector('[data-phone-enabled]')!.textContent).toContain('Einschalten'));
    expect(container.querySelector('[data-phone-more]')).toBeNull();
    fireEvent.click(container.querySelector('[data-phone-enabled]')!);
    await waitFor(() => expect(container.querySelector('[data-step="1"]')!.getAttribute('data-step-done')).toBe('ja'));
    expect(container.querySelector('[data-step="3"]')!.getAttribute('data-step-done')).toBe('nein');
    const outside = container.cloneNode(true) as HTMLElement;
    outside.querySelector('[data-phone-more]')!.remove();
    outside.querySelector('[data-nfc]')?.remove(); // zugeklappter Bereich für NFC-Sticker und Tafel (Adressen stehen nur dort)
    outside.querySelector('[data-shortcuts]')?.remove(); // zugeklappter Bereich für Siri-Kurzbefehle (Adresse und Inhalt stehen nur dort)
    expect(outside.textContent).not.toMatch(/Port|http:|Token|Eingang/);
    phoneLogStore.set([{ id: 'x1', at: '2026-12-06T10:00:00.000Z', text: 'Mangel in Zimmer 1: Test', ok: true }]);
    await waitFor(() => expect(container.querySelector('[data-phone-arrived]')).not.toBeNull());
    expect(container.querySelector('[data-step="3"]')!.getAttribute('data-step-done')).toBe('ja');
  });
  it('Handy: einschalten zeigt Link und QR-Code; Fehler des Programms wird angezeigt', async () => {
    let view = { enabled: false, port: 47781, running: false, error: '', waiting: 0, urls: [] as string[] };
    const save = vi.fn(async (v: { enabled: boolean }) => { view = { ...view, enabled: v.enabled, running: v.enabled, urls: v.enabled ? [`http://192.168.178.20:47781/h/${TOKEN}`] : [] }; return { value: view }; });
    desk({ phone: { get: async () => ({ value: view }), save, onInbox: () => () => {}, inboxList: async () => ({ value: [] }), inboxDone: async () => ({ value: true }), context: async () => ({ value: true }) } });
    const { container } = render(<MemoryRouter><PhoneCaptureCard /></MemoryRouter>);
    await waitFor(() => expect(container.querySelector('[data-phone-enabled]')).not.toBeNull());
    expect(container.querySelector('[data-phone-link]')).toBeNull();
    fireEvent.click(container.querySelector('[data-phone-enabled]')!);
    await waitFor(() => expect(container.querySelector('[data-phone-url]')!.textContent).toBe(`http://192.168.178.20:47781/h/${TOKEN}`));
    expect(container.querySelector('[data-phone-link] svg')).not.toBeNull();
    save.mockImplementationOnce(async () => ({ error: 'Der Anschluss 47781 ist schon belegt – bitte einen anderen eintragen.' }) as never);
    fireEvent.click(container.querySelector('[data-phone-enabled]')!);
    await waitFor(() => expect(container.textContent).toContain('schon belegt'));
  });
});

describe('Reparatur melden: Name und Aushang', () => {
  it('Handy-Seite fragt nach dem Namen; Name kommt bereinigt im Eingang an', async () => {
    const { post, inbox, handler } = setup();
    const page = await call(handler, { url: `/h/${TOKEN}` });
    expect(page.body).toContain('id="mWho"');
    expect(page.body).toContain('Bitte oben deinen Namen eintragen.');
    await post('mangel', { roomId: 'r1', title: 'Licht flackert', by: '  Anna\u0007 ' + 'x'.repeat(60) });
    const [item] = inbox.list();
    expect(item.by).toBe(('Anna ' + 'x'.repeat(60)).slice(0, 40));
    await post('mangel', { roomId: 'r1', title: 'ohne Name', by: 42 });
    expect(inbox.list().find((i) => i.title === 'ohne Name')!.by).toBeUndefined();
  });
  it('App übernimmt den Namen in den Mangel und zeigt ihn', async () => {
    const room = addRoom('Zimmer 7', 'EG');
    const e = await applyPhoneItem({ id: 'n1', type: 'mangel', at: Date.now(), roomId: room.id, title: 'Tür klemmt', by: 'Anna' }, (async () => undefined) as never);
    expect(e).toMatchObject({ ok: true, text: 'Mangel in Zimmer 7: Tür klemmt · von Anna' });
    expect(roomStore.get()[0].tasks[0]).toMatchObject({ title: 'Tür klemmt', reportedBy: 'Anna' });
    addRoomTask(room.id, 'ohne Namen');
    expect(roomStore.get()[0].tasks[1].reportedBy).toBeUndefined();
  });
  it('Aushang „Reparatur melden“ erscheint mit dem Link der Handy-Seite', async () => {
    const view = { enabled: true, port: 47781, running: true, error: '', waiting: 0, urls: [`http://192.168.178.20:47781/h/${TOKEN}`] };
    (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = ({ phone: { get: async () => ({ value: view }), save: async () => ({ value: view }), onInbox: () => () => {}, inboxList: async () => ({ value: [] }), inboxDone: async () => ({ value: true }), context: async () => ({ value: true }) } });
    const { container } = render(<MemoryRouter><PhoneCaptureCard /></MemoryRouter>);
    await waitFor(() => expect(container.querySelector('[data-report-poster]')).not.toBeNull());
    fireEvent.change(container.querySelector('[data-report-extra]')!, { target: { value: 'Notfall: Haustechnik' } });
    const sheet = document.body.querySelector('[data-report-sheet]')!;
    expect(sheet.textContent).toContain('Etwas kaputt?');
    expect(sheet.textContent).toContain('Notfall: Haustechnik');
    expect(sheet.querySelector('svg')).not.toBeNull();
  });
});
