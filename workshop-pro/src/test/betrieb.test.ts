// Betriebsfunktionen: Wartungsfristen, Kalkulation, Inventar, Lager, Datensicherung, Diagnosebäume.
import { beforeEach, describe, expect, it } from 'vitest';
import { costing, hourlyRate, type CostingInput } from '../calc/costing';
import { addDays, dueInfo, dueList, parseDay } from '../calc/maintenance';
import { DIAG_TREES, validateTree } from '../data/diagnosis';
import { addAsset, addLog, addSite, addTask, assetCost, assetStore, openIssues, removeSite } from '../store/assets';
import { createBackup, parseBackup, restoreBackup } from '../store/backup';
import { addArticle, book, orderList, removeArticle, stockStore, stockValue, updateArticle } from '../store/stock';

beforeEach(() => {
  localStorage.clear();
  assetStore.set({ sites: [], assets: [], counters: {} });
  stockStore.set({ articles: [], movements: [], counter: 0 });
});

describe('Wartungsfristen', () => {
  it('Datumsrechnung über Monats-, Jahres- und Schaltjahresgrenzen', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // Zeitumstellung darf keinen Tag kosten
    expect(addDays('2026-11-23', 365)).toBe('2027-11-23');
    expect(parseDay('2026-02-30')).toBeNaN();
    expect(addDays('kaputt', 5)).toBe('');
  });
  it('Status: offen, ok, bald fällig, überfällig', () => {
    const t = (lastDone: string, intervalDays = 30) => ({ id: 't', title: 'Filter', intervalDays, lastDone });
    expect(dueInfo(t(''), '2026-11-23').status).toBe('offen');
    expect(dueInfo(t('2026-11-20'), '2026-11-23')).toEqual({ status: 'ok', nextDue: '2026-12-20', daysLeft: 27 });
    expect(dueInfo(t('2026-11-01'), '2026-11-23')).toEqual({ status: 'faellig', nextDue: '2026-12-01', daysLeft: 8 });
    expect(dueInfo(t('2026-10-24'), '2026-11-23').daysLeft).toBe(0);
    expect(dueInfo(t('2026-10-01'), '2026-11-23')).toEqual({ status: 'ueberfaellig', nextDue: '2026-10-31', daysLeft: -23 });
    expect(dueInfo(t('2026-11-20', 0), '2026-11-23').status).toBe('offen');
  });
  it('Fälligkeitsliste: dringendste zuerst', () => {
    const list = dueList([{ tasks: [{ id: 'a', title: 'ok', intervalDays: 365, lastDone: '2026-11-01' }, { id: 'b', title: 'spät', intervalDays: 30, lastDone: '2026-09-01' }] }, { tasks: [{ id: 'c', title: 'nie', intervalDays: 30, lastDone: '' }, { id: 'd', title: 'bald', intervalDays: 30, lastDone: '2026-11-01' }] }], '2026-11-23');
    expect(list.map((r) => r.task.id)).toEqual(['b', 'c', 'd', 'a']);
  });
});

describe('Kalkulation', () => {
  const base: CostingInput = {
    materials: [{ id: '1', name: 'Platte', qty: 3, price: 80 }, { id: '2', name: 'Beschläge', qty: 1, price: 60 }],
    labor: [{ id: '3', name: 'Werkstatt', qty: 10, price: 55 }],
    machines: [{ id: '4', name: 'Formatkreissäge', qty: 2, price: 25 }],
    external: [],
    materialOverheadPercent: 10, overheadPercent: 20, profitPercent: 10, discountPercent: 0, vatPercent: 19, laborVariable: false,
  };
  it('Handrechnung Zuschlagskalkulation', () => {
    const r = costing(base);
    expect(r.material).toBe(300);
    expect(r.materialOverhead).toBeCloseTo(30, 9);
    expect(r.labor).toBe(550);
    expect(r.machines).toBe(50);
    expect(r.production).toBeCloseTo(930, 9); // 300 + 30 + 550 + 50
    expect(r.overhead).toBeCloseTo(186, 9);
    expect(r.cost).toBeCloseTo(1116, 9);
    expect(r.profit).toBeCloseTo(111.6, 9);
    expect(r.net).toBeCloseTo(1227.6, 9);
    // USt auf den Cent gerundet: 1227,60 · 19 % = 233,244 → 233,24; Brutto = Netto + USt
    expect(r.vat).toBe(233.24);
    expect(r.gross).toBeCloseTo(1460.84, 9);
    expect(r.gross - r.vat).toBeCloseTo(r.net, 9);
    // Deckungsbeitrag = Netto − (Material 300 + Maschinen 50) = 877,60
    expect(r.contribution).toBeCloseTo(877.6, 9);
    expect(costing({ ...base, laborVariable: true }).contribution).toBeCloseTo(327.6, 9);
    expect(r.laborHours).toBe(10);
  });
  it('Rabatt mindert den Nettopreis vor der Umsatzsteuer; Fehleingaben', () => {
    const r = costing({ ...base, discountPercent: 5 });
    expect(r.discount).toBeCloseTo(61.38, 9);
    expect(r.net).toBeCloseTo(1166.22, 9);
    expect(r.vat).toBe(221.58); // 1166,22 · 19 % = 221,5818 → 221,58
    expect(() => costing({ ...base, vatPercent: -1 })).toThrow();
    expect(() => costing({ ...base, materials: [{ id: 'x', name: 'x', qty: NaN, price: 1 }] })).toThrow();
    expect(costing({ ...base, materials: [], labor: [], machines: [] }).gross).toBe(0);
  });
  it('Stundensatz: 90 000 € Kosten + 40 000 € Unternehmerlohn, 220 Tage · 8 h · 70 %', () => {
    const r = hourlyRate({ yearlyCosts: 90000, ownerSalary: 40000, workDays: 220, hoursPerDay: 8, productivePercent: 70, staff: 1 });
    expect(r.productiveHours).toBeCloseTo(1232, 9);
    expect(r.costRate).toBeCloseTo(73.05, 2);
    expect(r.rate).toBeCloseTo(105.52, 2);
    expect(() => hourlyRate({ yearlyCosts: 1, ownerSalary: 0, workDays: 0, hoursPerDay: 8, productivePercent: 70, staff: 1 })).toThrow();
  });
});

describe('Inventar: Objekte, Geräte, Aufgaben, Historie', () => {
  it('Eindeutige Kennungen je Art, auch nach dem Löschen', () => {
    const site = addSite('Werkstatt');
    const a1 = addAsset('anlage', 'Abluft Küche', site.id);
    const a2 = addAsset('anlage', 'Heizung');
    const w1 = addAsset('werkzeug', 'Tauchsäge');
    expect([a1.code, a2.code, w1.code]).toEqual(['A-0001', 'A-0002', 'W-0001']);
    assetStore.set((db) => ({ ...db, assets: db.assets.filter((a) => a.id !== a2.id) }));
    expect(addAsset('anlage', 'Pumpe').code).toBe('A-0003');
    expect(new Set(assetStore.get().assets.map((a) => a.code)).size).toBe(assetStore.get().assets.length);
    removeSite(site.id);
    expect(assetStore.get().assets.find((a) => a.id === a1.id)!.siteId).toBeNull();
  });
  it('Erledigte Wartung schreibt die Aufgabe fort; Kosten und offene Mängel', () => {
    const a = addAsset('anlage', 'Lüftung');
    addTask(a.id, 'Filterwechsel', 91);
    const task = assetStore.get().assets[0].tasks[0];
    addLog(a.id, { date: '2026-11-01', type: 'wartung', text: 'Filter gewechselt', measurements: '', cost: 45.5, by: 'HM', taskId: task.id });
    addLog(a.id, { date: '2026-10-01', type: 'wartung', text: 'nachgetragen', measurements: '', cost: 10, by: '', taskId: task.id });
    addLog(a.id, { date: '2026-11-10', type: 'stoerung', text: 'Riemen quietscht', measurements: '', cost: 0, by: '', open: true });
    const cur = assetStore.get().assets[0];
    expect(cur.tasks[0].lastDone).toBe('2026-11-01'); // älterer Nachtrag setzt das Datum nicht zurück
    expect(dueInfo(cur.tasks[0], '2026-11-23').nextDue).toBe('2027-01-31');
    expect(assetCost(cur)).toBeCloseTo(55.5, 9);
    expect(openIssues(cur)).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem('wp.assets')!).assets[0].log).toHaveLength(3);
  });
});

describe('Lager', () => {
  it('Buchungen, Bestand nie negativ, Bestellvorschlag, Lagerwert', () => {
    const a = addArticle('Spax 4,5 × 40');
    expect(a.number).toBe('ART-0001');
    updateArticle(a.id, { minQty: 200, price: 0.04, unit: 'Stk.' });
    book(a.id, 500, 'Einkauf');
    book(a.id, -350, 'Projekt Schrank', 'prj_1');
    const cur = () => stockStore.get().articles[0];
    expect(cur().qty).toBe(150);
    expect(() => book(a.id, -151, 'zu viel')).toThrow(/reicht nicht/);
    expect(() => book(a.id, 0, 'nichts')).toThrow();
    expect(cur().qty).toBe(150);
    expect(orderList(stockStore.get().articles)).toEqual([{ article: cur(), missing: 50 }]);
    expect(stockValue(stockStore.get().articles)).toBeCloseTo(6, 9);
    expect(stockStore.get().movements.map((m) => m.balance)).toEqual([150, 500]);
    book(a.id, 0.1, 'Dezimal'); book(a.id, 0.2, 'Dezimal');
    expect(cur().qty).toBe(150.3);
    removeArticle(a.id);
    // Buchungen ohne Projektbezug gehen mit; die Projektentnahme bleibt mit Preis für die Nachkalkulation
    expect(stockStore.get().movements).toHaveLength(1);
    expect(stockStore.get().movements[0]).toMatchObject({ ref: 'prj_1', delta: -350, price: 0.04 });
    expect(addArticle('B').number).toBe('ART-0002');
  });
});

describe('Datensicherung', () => {
  it('Sichern und Wiederherstellen ersetzt den gesamten App-Datenstand', () => {
    addAsset('werkzeug', 'Oberfräse');
    addArticle('Leim');
    localStorage.setItem('fremd', 'bleibt');
    localStorage.setItem('wpsecret.aiKey', 'sk-ant-geheim'); // API-Schlüssel darf nie in die Sicherung
    const json = JSON.stringify(createBackup('test'));
    expect(Object.keys(parseBackup(json).data).sort()).toEqual(['wp.assets', 'wp.stock']);
    expect(json).not.toContain('sk-ant-geheim');
    localStorage.setItem('wp.projects', '[{"id":"x"}]');
    localStorage.removeItem('wp.stock');
    const res = restoreBackup(json);
    expect(res.keys).toBe(2);
    expect(localStorage.getItem('wp.projects')).toBeNull();
    expect(JSON.parse(localStorage.getItem('wp.stock')!).articles[0].name).toBe('Leim');
    expect(localStorage.getItem('fremd')).toBe('bleibt');
  });
  it('Fremde oder beschädigte Dateien werden abgelehnt, ohne Daten zu verändern', () => {
    addArticle('Leim');
    const before = localStorage.getItem('wp.stock');
    expect(() => restoreBackup('x')).toThrow(/JSON/);
    expect(() => restoreBackup('{"format":"anders"}')).toThrow(/Datensicherung/);
    expect(() => restoreBackup(JSON.stringify({ format: 'workshop-pro-sicherung', version: 9, data: {} }))).toThrow(/neueren/);
    expect(() => restoreBackup(JSON.stringify({ format: 'workshop-pro-sicherung', version: 1, data: { 'andere.app': 1 } }))).toThrow(/unbekannte/);
    expect(localStorage.getItem('wp.stock')).toBe(before);
  });
});

describe('Diagnosebäume', () => {
  it('Jeder Baum ist vollständig: keine toten Enden, keine Schleifen, jede Antwort hat ein Ziel', () => {
    expect(DIAG_TREES.length).toBeGreaterThanOrEqual(6);
    for (const t of DIAG_TREES) {
      expect(validateTree(t), t.id).toEqual([]);
      expect(t.safety.length, t.id).toBeGreaterThan(30);
    }
    expect(new Set(DIAG_TREES.map((t) => t.id)).size).toBe(DIAG_TREES.length);
  });
  it('Die Strukturprüfung erkennt Fehler', () => {
    expect(validateTree({ id: 'x', title: '', category: '', safety: '', start: 'a', nodes: [{ id: 'a', question: '', options: [{ label: '1', next: 'a' }, { label: '2', next: 'zz' }] }] }).length).toBeGreaterThanOrEqual(2);
  });
});
