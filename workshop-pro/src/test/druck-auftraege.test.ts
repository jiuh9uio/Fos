import { afterEach, describe, expect, it } from 'vitest';
import { resolve } from '../print/model';
import { emptyProfile, printerFor, printerStore, profileError, saveProfile, setDefault, removeProfile } from '../print/printers';
import { cancelJob, enqueue, jobStore, reprint, runQueue, type PrintApi } from '../print/queue';
import { records } from '../print/sources';
import { BUILTIN, duplicateTemplate, templateStore } from '../print/templates';
import { fieldsOf, outside } from '../print/model';
import { SOURCE_FIELDS } from '../print/sources';
import { assetStore } from '../store/assets';

afterEach(() => { localStorage.clear(); jobStore.set([]); printerStore.set({ profiles: [], defaults: {} }); templateStore.set([]); });
const tpl = BUILTIN.find((t) => t.id === 'std-inventar')!;
const docs = [resolve(tpl.doc, { name: 'Bohrmaschine', code: 'W-0042', standort: 'Werkstatt', kennung: 'inv:W-0042' })];
const wait = async () => { for (let i = 0; i < 50 && jobStore.get().some((j) => j.status === 'wartend' || j.status === 'laeuft'); i++) await new Promise((r) => setTimeout(r, 5)); };
const OK_STATUS = '\x02030,0,0,0232,000,0,0,0,000,0,0,0\x03\r\n\x02000,0,0,0,0,2,4,0,00000000,1,000\x03\r\n';
function api(over: Partial<PrintApi> = {}): PrintApi & { calls: string[] } {
  const calls: string[] = [];
  return { calls, html: async (o) => { calls.push(`html:${o.deviceName}:${o.widthMm}x${o.heightMm}:${o.copies}`); return { state: 'uebergeben' }; }, htmlPdf: async () => ({ state: 'gespeichert', path: 'C:/x.pdf' }), rawTcp: async (o) => { calls.push(`tcp:${o.host}:${o.data.slice(0, 3)}`); return { state: 'gesendet', reply: OK_STATUS }; }, rawWin: async (o) => { calls.push(`win:${o.deviceName}`); return { state: 'uebergeben' }; }, cancel: async () => true, ...over };
}

describe('Vorlagen und Datenquellen', () => {
  it('eingebaute Vorlagen: nichts ragt über das Etikett, alle Felder gibt es in ihrer Datenquelle', () => {
    expect(BUILTIN.length).toBeGreaterThanOrEqual(14);
    for (const t of BUILTIN) { expect(outside(t.doc), t.id).toEqual([]); for (const f of fieldsOf(t.doc)) expect(SOURCE_FIELDS[t.source], `${t.id}:${f}`).toContain(f); }
    for (const name of ['Maschinen', 'Betriebsmittel', 'Inventar', 'Werkzeug', 'Lagerplatz', 'Ersatzteil', 'Kabel', 'Stromkreis', 'Sicherung', 'Wartung', 'Prüf', 'Seriennummer', 'Raum', 'QR-Code']) expect(BUILTIN.some((t) => t.name.includes(name)), name).toBe(true);
  });
  it('Prüfkennzeichnung nur für Geräte mit dokumentierter Prüfung', () => {
    const base = { kind: 'werkzeug' as const, category: '', siteId: null, location: '', manufacturer: '', model: '', serial: '', purchaseDate: '', price: null, warrantyUntil: '', links: '', notes: '', tasks: [] };
    assetStore.set({ sites: [], counters: {}, assets: [
      { ...base, id: 'a1', code: 'W-0001', name: 'Bohrhammer', log: [{ id: 'l1', date: '2026-10-02', type: 'pruefung', text: 'DGUV V3 bestanden', measurements: 'Rpe 0,12 Ω', cost: 0, by: 'M. Beispiel' }] },
      { ...base, id: 'a2', code: 'W-0002', name: 'Stichsäge', log: [{ id: 'l2', date: '2026-09-01', type: 'wartung', text: 'gereinigt', measurements: '', cost: 0, by: '' }] },
    ] });
    const r = records('pruefung');
    expect(r.map((x) => x.data.code)).toEqual(['W-0001']);
    expect(r[0].data).toMatchObject({ pruefart: 'Geprüft', pruefdatum: '02.10.2026', pruefer: 'M. Beispiel', naechste: '' });
    expect(records('inventar').length).toBe(2);
    assetStore.set({ sites: [], counters: {}, assets: [] });
  });
  it('eingebaute Vorlage duplizieren ergibt eine eigene, die Originale bleiben', () => {
    const c = duplicateTemplate(tpl);
    expect(c.builtin).toBeUndefined(); expect(templateStore.get()[0].name).toMatch(/eigene/);
    expect(c.doc.elements[0].id).not.toBe(tpl.doc.elements[0].id);
  });
});

describe('Druckerprofile', () => {
  it('Pflichtangaben je Ansteuerung; Standarddrucker je Dokumentart; gelöschtes Profil verliert die Zuweisung', () => {
    expect(profileError(emptyProfile({ name: 'Zebra', adapter: 'zpl-tcp' }))).toMatch(/Netzwerkadresse/);
    expect(profileError(emptyProfile({ name: 'Büro', adapter: 'windows' }))).toMatch(/Windows-Drucker/);
    const a = emptyProfile({ name: 'Zebra Lager', adapter: 'zpl-tcp', host: '192.168.178.40' }), b = emptyProfile({ name: 'Büro A4', adapter: 'windows', deviceName: 'HP LaserJet' });
    expect(profileError(a)).toBeNull();
    saveProfile(a); saveProfile(b);
    expect(printerFor('dokument')!.id).toBe(b.id); // Rohdaten-Drucker ist kein Dokumentendrucker
    setDefault('etikett', a.id);
    expect(printerFor('etikett')!.id).toBe(a.id);
    removeProfile(a.id);
    expect(printerStore.get().defaults.etikett).toBeUndefined();
    expect(printerFor('etikett')!.id).toBe(b.id);
  });
});

describe('Druckaufträge', () => {
  it('Windows: an Windows übergeben, in Etikettengröße, Kopien als Zahl', async () => {
    const p = emptyProfile({ name: 'Brother', adapter: 'windows', deviceName: 'Brother QL-820NWB' }); saveProfile(p);
    const a = api(); enqueue({ title: 'Inventar', profile: p, docs, copies: 3 }, a); await wait();
    expect(a.calls).toEqual(['html:Brother QL-820NWB:50x25:3']);
    expect(jobStore.get()[0]).toMatchObject({ status: 'uebergeben', copies: 3 });
  });
  it('Zebra im Netz: Status „bestätigt“ nur, wenn der Drucker es meldet; Störung wird genannt', async () => {
    const p = emptyProfile({ name: 'Zebra', adapter: 'zpl-tcp', host: '192.168.178.40' }); saveProfile(p);
    const a = api(); enqueue({ title: 'A', profile: p, docs }, a); await wait();
    expect(a.calls[0]).toBe('tcp:192.168.178.40:^XA'); expect(jobStore.get()[0].status).toBe('bestaetigt');
    enqueue({ title: 'B', profile: p, docs }, api({ rawTcp: async () => ({ state: 'gesendet', reply: '\x02030,1,0,0232,001,0,0,0,000,0,0,0\x03\r\n\x02000,0,0,0,0,2,4,0,00000000,1,000\x03' }) })); await wait();
    expect(jobStore.get()[0]).toMatchObject({ status: 'gestoert' }); expect(jobStore.get()[0].message).toMatch(/Etiketten fehlen/);
    enqueue({ title: 'C', profile: p, docs }, api({ rawTcp: async () => ({ state: 'gesendet', reply: '' }) })); await wait();
    expect(jobStore.get()[0].status).toBe('uebergeben');
  });
  it('Verbindungsabbruch: nicht verbunden = Fehler ohne Druck; mitten im Senden = unklar – und es wird nie von selbst wiederholt', async () => {
    const p = emptyProfile({ name: 'Zebra', adapter: 'zpl-tcp', host: '192.168.178.40' }); saveProfile(p);
    let n = 0;
    enqueue({ title: 'A', profile: p, docs }, api({ rawTcp: async () => { n++; return { state: 'nicht-verbunden', error: 'Der Drucker antwortet nicht.' }; } })); await wait();
    expect(jobStore.get()[0].status).toBe('fehler'); expect(jobStore.get()[0].message).toMatch(/nichts gesendet/);
    enqueue({ title: 'B', profile: p, docs }, api({ rawTcp: async () => { n++; return { state: 'unklar', error: 'Verbindung abgebrochen.' }; } })); await wait();
    expect(jobStore.get()[0].status).toBe('unklar');
    await runQueue(api()); await wait();
    expect(n).toBe(2); // je Auftrag genau ein Sendeversuch
  });
  it('Reihenfolge, Abbrechen wartender Aufträge, Wiederholungsdruck als neuer Auftrag', async () => {
    const p = emptyProfile({ name: 'Büro', adapter: 'windows', deviceName: 'HP' }); saveProfile(p);
    let release = () => undefined as void; const order: string[] = [];
    const slow = api({ html: async (o) => { order.push(String(o.copies)); if (o.copies === 1) await new Promise<void>((r) => { release = r; }); return { state: 'uebergeben' }; } });
    enqueue({ title: 'eins', profile: p, docs, copies: 1 }, slow);
    const two = enqueue({ title: 'zwei', profile: p, docs, copies: 2 }, slow);
    await new Promise((r) => setTimeout(r, 10));
    await cancelJob(two, slow);
    release(); await wait();
    expect(order).toEqual(['1']);
    expect(jobStore.get().find((j) => j.id === two)!.status).toBe('abgebrochen');
    const again = reprint(two, api()); await wait();
    expect(again).not.toBe(two); expect(jobStore.get().length).toBe(3); expect(jobStore.get()[0].status).toBe('uebergeben');
  });
  it('gelöschter Drucker, fehlende Programmhülle, Hinweis bei abweichendem Material', async () => {
    const p = emptyProfile({ name: 'Zebra', adapter: 'zpl-tcp', host: '192.168.178.40', media: { w: 100, h: 50, continuous: false, gap: 2, material: '', ribbon: '' } }); saveProfile(p);
    enqueue({ title: 'A', profile: p, docs }, api()); await wait();
    expect(jobStore.get()[0].notes.join(' ')).toMatch(/50 × 25 mm.*100 × 50 mm/);
    removeProfile(p.id);
    jobStore.set((l) => [{ ...l[0], id: 'x', status: 'wartend' }, ...l]); await runQueue(api()); await wait();
    expect(jobStore.get()[0].message).toMatch(/gelöscht/);
  });
});
