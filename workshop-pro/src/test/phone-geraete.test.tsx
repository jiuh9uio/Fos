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
