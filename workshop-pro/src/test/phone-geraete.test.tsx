import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { addAsset, addLog, addTask, assetStore } from '../store/assets';
import { phoneAssets, phoneContext } from '../store/phone';
import { roomStore } from '../store/rooms';

const req = createRequire(import.meta.url);
beforeEach(() => { localStorage.clear(); roomStore.set([]); assetStore.set((db) => ({ ...db, assets: [] })); });
afterEach(() => { localStorage.clear(); });

describe('Handy: Geräte nur ansehen', () => {
  it('liefert letzte dokumentierte Prüfung, Ergebnis und nächste Fälligkeit – ohne Seriennummer', () => {
    const a = addAsset('werkzeug', 'Bohrmaschine');
    addTask(a.id, 'DGUV V3 Prüfung', 365);
    const task = assetStore.get().assets[0].tasks[0];
    addLog(a.id, { date: '2026-06-01', type: 'pruefung', text: '', measurements: 'Schutzleiter 0,2 Ω', cost: 0, by: 'Fachbetrieb', taskId: task.id, result: 'bestanden' });
    const [x] = phoneAssets('2026-12-25');
    expect(x).toMatchObject({ name: 'Bohrmaschine', checkType: 'pruefung', checkDate: '2026-06-01', checkResult: 'bestanden', checkBy: 'Fachbetrieb', nextDue: '2027-06-01' });
    expect(JSON.stringify(phoneContext())).not.toContain('serial');
  });
  it('ohne dokumentierte Prüfung bleibt alles leer – nichts wird ergänzt', () => {
    addAsset('werkzeug', 'Schlagschrauber');
    expect(phoneAssets('2026-12-25')[0]).toMatchObject({ checkDate: '', checkResult: '', nextDue: '' });
  });
  it('Handy-Seite: Reiter „Geräte“, Skript ist gültig, Prüfergebnis „nicht bestanden“ wird deutlich gezeigt', () => {
    const page = (req('../../electron/phone-core.cjs') as { page: () => string }).page();
    expect(page).toContain('id="tG"'); expect(page).toContain('NICHT bestanden'); expect(page).toContain('geraet=');
    const script = /<script>([\s\S]*)<\/script>/.exec(page)![1];
    expect(() => new Function(script)).not.toThrow();
  });
  it('Rechner-Teil reicht Geräte weiter (nur lesen: es gibt keinen Schreibweg dafür)', () => {
    const phone = req('../../electron/phone-core.cjs') as { createPhone: (o: Record<string, unknown>) => { handler: (r: unknown, s: unknown) => Promise<void> } };
    const TOKEN = 'c'.repeat(32);
    const h = phone.createPhone({ token: TOKEN, getContext: () => ({ ready: true, rooms: [], meters: [], defects: [], assets: [{ id: 'a1', name: 'Bohrmaschine' }] }), inbox: { count: () => 0, add: () => 'x' } }).handler;
    let body = '';
    const res = { writeHead() {}, end(b: string) { body = b; } };
    return h({ url: `/h/${TOKEN}/ctx`, method: 'GET', headers: {}, socket: { remoteAddress: '192.168.1.5' } }, res).then(() => {
      expect(JSON.parse(body).assets[0].name).toBe('Bohrmaschine');
    });
  });
});

import { addRoom } from '../store/rooms';
import { applyPhoneItem } from '../store/phone';

describe('Handy: Maß eintragen (von Hand getippt, kein Messen im Browser)', () => {
  const phone = req('../../electron/phone-core.cjs') as { createPhone: (o: Record<string, unknown>) => { handler: (r: unknown, s: unknown) => Promise<void> }; page: () => string };
  const TOKEN = 'd'.repeat(32);
  const post = async (payload: unknown) => {
    const added: unknown[] = [];
    const h = phone.createPhone({ token: TOKEN, getContext: () => ({ ready: true, rooms: [{ id: 'r1', name: 'Küche', area: '' }], meters: [], defects: [] }), inbox: { count: () => 0, add: (i: unknown) => { added.push(i); return 'x'; } }, body: async () => JSON.stringify(payload) }).handler;
    let out = '';
    await h({ url: `/h/${TOKEN}/mass`, method: 'POST', headers: { 'x-fos': '1' }, socket: { remoteAddress: '192.168.1.5' } }, { writeHead() {}, end(b: string) { out = b; } });
    return { added, json: JSON.parse(out) };
  };
  it('gültiges Maß kommt in den Eingang; Unsinn wird abgelehnt', async () => {
    const ok = await post({ roomId: 'r1', what: 'Türbreite', value: 88.5, unit: 'cm' });
    expect(ok.json).toEqual({ ok: true }); expect(ok.added[0]).toMatchObject({ type: 'mass', roomId: 'r1', what: 'Türbreite', value: 88.5, unit: 'cm' });
    for (const bad of [{ roomId: 'r1', what: 'x', value: 0, unit: 'cm' }, { roomId: 'r1', what: 'x', value: 5, unit: 'km' }, { roomId: 'r1', what: '', value: 5, unit: 'cm' }, { roomId: 'zz', what: 'x', value: 5, unit: 'cm' }]) {
      const r = await post(bad); expect(r.json.error).toBeTruthy(); expect(r.added).toHaveLength(0);
    }
  });
  it('am Rechner wird das Maß als Notiz am Raum vermerkt – mit Hinweis „von Hand eingetippt“', async () => {
    const room = addRoom('Küche');
    const log = await applyPhoneItem({ id: 'i1', type: 'mass', at: Date.parse('2026-12-25T10:00:00Z'), roomId: room.id, what: 'Türbreite', value: 88.5, unit: 'cm' });
    expect(log.ok).toBe(true); expect(log.text).toContain('Türbreite 88,5 cm');
    expect(roomStore.get().find((r) => r.id === room.id)!.note).toContain('Maß 2026-12-25: Türbreite 88,5 cm (vom Handy, von Hand eingetippt)');
    expect((await applyPhoneItem({ id: 'i2', type: 'mass', at: 1, roomId: 'weg', what: 'x', value: 1, unit: 'cm' })).ok).toBe(false);
  });
  it('Seite hat den Reiter „Maß“ und bleibt gültiges Skript', () => {
    const page = phone.page();
    expect(page).toContain('id="tA"'); expect(page).toContain('Diese Seite misst nicht selbst');
    expect(() => new Function(/<script>([\s\S]*)<\/script>/.exec(page)![1])).not.toThrow();
  });
});

import { render, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { nfcLinks, boardUrl } from '../calc/phoneShortcuts';
import { NfcGuide } from '../ui/DesktopCards';

describe('NFC-Sticker, Tafel und Kamera-Tipp', () => {
  const phone = req('../../electron/phone-core.cjs') as { page: () => string };
  const U = 'http://192.168.178.20:47781/h/0123456789abcdef0123456789abcdef';
  it('Links für Räume und Geräte passen zu dem, was die Handy-Seite versteht', () => {
    const l = nfcLinks(U + '/', [{ id: 'rm_1', name: 'Heizraum' }], [{ id: 'ger_1', code: '0042', name: 'Bohrmaschine' }]);
    expect(l.map((x) => x.url)).toEqual([`${U}/#raum=rm_1`, `${U}/#geraet=ger_1`]);
    expect(boardUrl(U)).toBe(`${U}/#tafel`);
    const page = phone.page();
    expect(page).toContain('raum=([A-Za-z0-9_-]{1,60})'); expect(page).toContain('geraet=([A-Za-z0-9_-]{1,60})'); expect(page).toContain("/tafel/.test(location.hash)");
  });
  it('Tafel zeigt Mängel und Prüfungen nur lesend; Skript gültig; Kamera-Tipp im Zähler', () => {
    const page = phone.page();
    expect(page).toContain('id="board"'); expect(page).toContain('Prüfung überfällig oder nicht bestanden'); expect(page).toContain('nur zum Ansehen');
    expect(page).toContain('Text aus Kamera'); expect(page).toContain('mit dem Zähler vergleichen');
    expect(() => new Function(/<script>([\s\S]*)<\/script>/.exec(page)![1])).not.toThrow();
  });
  it('Anleitung: ehrlich zum iPad ohne NFC, Warnung zum Zugangscode, Links zum Kopieren', () => {
    addRoom('Heizraum');
    const v = render(<MemoryRouter><NfcGuide url={U} /></MemoryRouter>);
    expect(v.container.textContent).toContain('Ein iPad kann NFC-Sticker weder lesen noch beschreiben');
    expect(v.container.textContent).toContain('geheimen Zugangscode');
    expect(v.container.querySelectorAll('[data-nfc-link]').length).toBeGreaterThan(0);
    expect(v.container.querySelector('[data-board]')!.textContent).toContain('#tafel');
    cleanup();
  });
});
