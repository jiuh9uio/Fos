// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { entryVerdict, mergeCool, type CoolEntry, type CoolUnit } from '../calc/coolLog';
import { fingerJoint } from '../calc/dovetail';
import { portMatches } from '../print/serialSend';
import { testDoc } from '../print/printers';
import { addEntry, coolStore, normalizeCool, saveUnit } from '../store/coolLog';
import { exportProject, importProject, projectStore } from '../store/projects';
import { measurementStore, saveMeasurement } from '../store/measurements';
import { finishShopping, shoppingStore, smartStore } from '../store/shopping';
import { rowKey } from '../calc/smartShopping';

beforeEach(() => { localStorage.clear(); projectStore.set(() => []); shoppingStore.set(() => []); measurementStore.set(() => []); coolStore.set(() => ({ units: [], entries: [], lastBy: '' })); smartStore.set((s) => ({ ...s, extras: [], checked: [] })); });

describe('Audit: Kühlprotokoll', () => {
  const U: CoolUnit = { id: 'u', name: 'KS', kind: 'kuehlschrank', max: 7, min: null, checks: 2, location: '', active: true, updatedAt: '2026-01-01T00:00:00.000Z' };
  const E = (x: Partial<CoolEntry>): CoolEntry => ({ id: 'e', unitId: 'u', at: '2026-12-01T08:00', temp: 8, by: 'MM', action: '', note: '', savedAt: '2026-12-01T08:00:00.000Z', ...x });
  it('alte Einträge werden gegen den Grenzwert von damals bewertet, nicht gegen den heutigen', () => {
    expect(entryVerdict({ ...U, max: 10 }, E({ lim: { max: 7, min: null } }))).toBe('warm');
    expect(entryVerdict({ ...U, max: 10 }, E({}))).toBe('ok'); // ohne gespeicherten Grenzwert: heutiger
  });
  it('neue Messung speichert den Grenzwert mit; der Speicher behält ihn', () => {
    const u = saveUnit({ name: 'KS', kind: 'kuehlschrank', max: 7, min: 2, checks: 2, location: '', active: true });
    const e = addEntry({ unitId: u.id, temp: 5, by: 'MM' });
    expect(e.lim).toEqual({ max: 7, min: 2 });
    expect(normalizeCool(JSON.parse(JSON.stringify(coolStore.get()))).entries[0].lim).toEqual({ max: 7, min: 2 });
  });
  it('Übertragung: nachgetragene Maßnahme geht nicht verloren, nichts wird doppelt', () => {
    const a = { units: [U], entries: [E({ action: 'Tür geschlossen' })] }, b = { units: [U], entries: [E({ action: 'Tür geschlossen; Ware umgelagert (eingetragen 2026-12-01 09:00, MM)' })] };
    expect(mergeCool(a, b).entries[0].action).toBe('Tür geschlossen; Ware umgelagert (eingetragen 2026-12-01 09:00, MM)');
    expect(mergeCool(b, a).entries[0].action).toBe('Tür geschlossen; Ware umgelagert (eingetragen 2026-12-01 09:00, MM)');
    expect(mergeCool(a, { units: [U], entries: [E({ action: 'Techniker gerufen' })] }).entries[0].action).toBe('Tür geschlossen; Techniker gerufen');
  });
});

describe('Audit: Projekte', () => {
  it('ein kaputter Rechenstand kostet nicht das ganze Projekt', () => {
    localStorage.setItem('wp.projects', JSON.stringify([{ id: 'p1', name: 'Bad', items: [{ id: 'i1', moduleId: 'boden', title: 'ok' }, { kaputt: true }] }]));
    const fresh = JSON.parse(localStorage.getItem('wp.projects')!);
    projectStore.set(() => fresh);
    const list = projectStore.get();
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Bad');
  });
  it('Export und Import nehmen Stunden, Stundensatz und die Rechner-Stände mit', () => {
    projectStore.set(() => [{ id: 'p1', name: 'Bad', notes: '', createdAt: 'x', updatedAt: 'x', items: [], estHours: 12, hourRate: 55 } as never]);
    localStorage.setItem('wp.pdraft.p1.boden', JSON.stringify({ a: 1 }));
    const json = exportProject(projectStore.get()[0]);
    const p = importProject(json);
    expect(p.estHours).toBe(12);
    expect(p.hourRate).toBe(55);
    expect(p.id).not.toBe('p1');
    expect(localStorage.getItem(`wp.pdraft.${p.id}.boden`)).toBe('{"a":1}');
  });
});

describe('Audit: Messen und Einkauf', () => {
  it('das 201. Aufmaß löscht nicht mehr still das älteste', () => {
    for (let i = 0; i < 205; i++) saveMeasurement({ name: `A${i}` } as never);
    expect(measurementStore.get()).toHaveLength(205);
  });
  it('Einkauf abschließen entfernt nur Abgehaktes, wenn nicht alles im Wagen liegt', () => {
    const item = (name: string) => ({ key: name, group: 'g', name, qty: 1, unit: 'Stk', detail: '' });
    shoppingStore.set(() => [{ id: 'l1', title: 'Bad', source: 's', items: [item('Silikon'), item('Fliesenkleber')], addedAt: 'x', checked: [] }, { id: 'l2', title: 'Flur', source: 's2', items: [item('Silikon')], addedAt: 'x', checked: [] }]);
    finishShopping('alle', () => true, [rowKey('Silikon', 'Stk')]);
    const left = shoppingStore.get();
    expect(left).toHaveLength(1);
    expect(left[0].items.map((i) => i.name)).toEqual(['Fliesenkleber']);
    finishShopping('alle');
    expect(shoppingStore.get()).toHaveLength(0);
  });
});

describe('Audit: Holz und Druck', () => {
  it('Fingerzinken: Finger und Lücken ergeben mit Passungszugabe genau die Brettbreite', () => {
    const r = fingerJoint(120, 18, 10, 0.1);
    const gaps = (r.count - 1) / 2, fingers = (r.count + 1) / 2;
    expect(2 * r.edgeFinger + (fingers - 2) * r.fingerNet + gaps * r.cutWidth).toBeCloseTo(120, 6);
    expect(r.cutWidth - r.fingerNet).toBeCloseTo(0.2, 6);
  });
  it('COM1 trifft nicht COM10', () => {
    expect(portMatches('Standardmäßige Seriell-über-Bluetooth-Verbindung (COM10)', 'COM1')).toBe(false);
    expect(portMatches('Standardmäßige Seriell-über-Bluetooth-Verbindung (COM1)', 'com1')).toBe(true);
    expect(portMatches('PT-E560BT (COM10)', 'COM10')).toBe(true);
    expect(portMatches('PT-E560BT', 'e560')).toBe(true);
    expect(portMatches('PT-E560BT', ' ')).toBe(false);
  });
  it('Testetikett enthält keinen unersetzten Platzhalter', () => {
    const d = testDoc({ name: 'Drucker', media: { w: 62, h: 29, continuous: false } } as never);
    expect(JSON.stringify(d)).not.toContain('{{');
  });
});

import { unsuitable } from '../data/drillingData';
import { JOINTS } from '../data/jointsData';
describe('Audit: Holz, zweiter Block', () => {
  it('Holzbohrer in Metall gilt als ungeeignet, Spiralbohrer nicht', () => {
    expect(unsuitable('forstner', 'stahl')).toBe(true);
    expect(unsuitable('holzspiral', 'aluminium')).toBe(true);
    expect(unsuitable('spiral', 'stahl')).toBe(false);
    expect(unsuitable('forstner', 'hartholz')).toBe(false);
  });
  it('Verbindungskatalog enthält keine Rangworte zur Belastbarkeit', () => {
    for (const j of JOINTS) expect(j.strength, j.strength).not.toMatch(/^(Sehr hoch|Hoch|Mittel|Gering)\b/);
  });
});

import { putOnShoppingList, addListItem } from '../store/shopping';
import { records } from '../print/sources';
import { assetStore } from '../store/assets';
import { classifyDtc } from '../calc/obd';
describe('Audit: dritter Block', () => {
  it('erneutes Senden einer Liste behält von Hand ergänzte Positionen und Haken', () => {
    const it0 = (name: string) => ({ key: name, group: 'g', name, qty: 1, unit: 'Stk', detail: '' });
    const l = putOnShoppingList('Bad', 'boden', [it0('Fliesen')]);
    addListItem(l.id, { name: 'Eimer', qty: 2, unit: 'Stk' });
    shoppingStore.set((all) => all.map((x) => ({ ...x, checked: ['Fliesen'] })));
    const n = putOnShoppingList('Bad', 'boden', [it0('Fliesen'), it0('Kleber')]);
    expect(n.items.map((i) => i.name)).toEqual(['Fliesen', 'Kleber', 'Eimer']);
    expect(n.checked).toEqual(['Fliesen']);
    expect(shoppingStore.get()).toHaveLength(1);
  });
  it('Prüfetikett: nicht bestandene Prüfung ergibt kein Etikett; nächste Prüfung zählt ab dem Prüfdatum', () => {
    const base = { id: 'a1', code: 'G-1', name: 'Bohrmaschine', kind: 'geraet', category: '', location: '', tasks: [{ id: 't1', title: 'DGUV-Prüfung', intervalDays: 365, lastDone: '2026-11-01', checklist: '' }] };
    const log = (result?: 'bestanden' | 'nicht') => [{ id: 'l1', date: '2026-01-10', type: 'pruefung', text: 'Prüfung', measurements: '', cost: 0, by: 'MM', taskId: 't1', result }];
    assetStore.set((db) => ({ ...db, assets: [{ ...base, log: log('nicht') }] as never }));
    expect(records('pruefung', '2026-12-11')).toHaveLength(0);
    assetStore.set((db) => ({ ...db, assets: [{ ...base, log: log('bestanden') }] as never }));
    const r = records('pruefung', '2026-12-11');
    expect(r).toHaveLength(1);
    expect(r[0].data.naechste).toBe('10.01.2027');
  });
  it('Fahrzeug: Bereichstext nur bei P0-Codes', () => {
    expect(classifyDtc('P0301')!.area).not.toBe('');
    expect(classifyDtc('P3401')!.area).toBe('');
    expect(classifyDtc('P2101')!.area).toBe('');
  });
});

import { cutShopItems } from '../calc/cutting/shop';
import { programExists, programStore, saveProgram } from '../store/programs';
import { addRoom, addRoomTask, linkRoomTaskProject, normalizeRooms, roomStore } from '../store/rooms';

describe('Überarbeitung Block 4', () => {
  it('Zuschnitt → Einkaufszettel: gleiche Sorte gezählt, Reststücke nicht gekauft, Preis nur wenn bekannt', () => {
    const items = cutShopItems([
      { stockId: 'a', stockName: 'Stange', price: 12.5, remnant: false, detail: 'Länge 3000 mm' },
      { stockId: 'a', stockName: 'Stange', price: 12.5, remnant: false, detail: 'Länge 3000 mm' },
      { stockId: 'r', stockName: 'Rest', price: null, remnant: true, detail: 'Länge 900 mm' },
      { stockId: 'b', stockName: '', price: null, remnant: false, detail: 'Länge 6000 mm' },
    ], 'Stangen / Profile');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ name: 'Stange', qty: 2, unit: 'Stk', price: 12.5 });
    expect(items[1].name).toBe('Stangen / Profile');
    expect('price' in items[1]).toBe(false);
    expect(cutShopItems([{ stockId: 'r', stockName: 'Rest', price: null, remnant: true, detail: '' }], 'Platten')).toEqual([]);
  });
  it('Werkstückprogramm: vorhandener Name wird erkannt', () => {
    programStore.set(() => []);
    expect(programExists('Seite links')).toBe(false);
    saveProgram({ name: ' Seite links ', note: '', part: {} as never, ops: [] });
    expect(programExists('Seite links')).toBe(true);
    expect(programExists('  ')).toBe(false);
  });
  it('Mangel merkt sein Projekt und behält es beim Laden', () => {
    roomStore.set(() => []);
    const r = addRoom('101');
    addRoomTask(r.id, 'Wasserhahn tropft');
    const t = roomStore.get()[0].tasks[0];
    linkRoomTaskProject(r.id, t.id, 'prj1');
    expect(roomStore.get()[0].tasks[0].projectId).toBe('prj1');
    const again = normalizeRooms(JSON.parse(JSON.stringify(roomStore.get())));
    expect(again[0].tasks[0].projectId).toBe('prj1');
    expect(normalizeRooms([{ id: 'x', name: 'y', tasks: [{ id: 't', title: 'a', projectId: 5 }] }])[0].tasks[0].projectId).toBeUndefined();
  });
});

import { needsResult } from '../calc/maintenance';
import { addItem, issueLoan, loanStore, updateItem } from '../store/loans';

describe('Überarbeitung Block 5', () => {
  it('Wartung lässt sich abhaken, Prüfung braucht ein Ergebnis', () => {
    expect(needsResult('maschine', 'Filter reinigen')).toBe(false);
    expect(needsResult('maschine', 'DGUV V3 Prüfung')).toBe(true);
    expect(needsResult('messgeraet', 'Jährlich')).toBe(true);
    expect(needsResult('anlage', 'Kalibrierung')).toBe(true);
  });
  it('Ausleihe: Exemplare nicht unter die ausgegebene Zahl senken', () => {
    loanStore.set(() => ({ items: [], loans: [] }));
    const it = addItem({ kind: 'schluessel', name: 'Zimmer 104', copies: 3 });
    issueLoan({ itemId: it.id, to: 'Firma Muster', qty: 2 });
    expect(() => updateItem(it.id, { kind: 'schluessel', name: 'Zimmer 104', copies: 1 })).toThrow(/2 sind gerade ausgegeben/);
    updateItem(it.id, { kind: 'schluessel', name: 'Zimmer 104', copies: 2 });
    expect(loanStore.get().items[0].copies).toBe(2);
  });
});

import { cabinet } from '../calc/cabinet';
import { hinges } from '../calc/furniture';
import { addCustomContact, cardContacts, customContacts, emergencyStore } from '../store/emergency';

describe('Überarbeitung Block 6', () => {
  const korpus = { width: 800, height: 2000, depth: 580, thickness: 19, backThickness: 8, shelves: 4, doors: 2, construction: 'seiten' as const, backType: 'nut' as const, grooveDepth: 8, backInset: 15, backClearance: 1, plinthHeight: 0, doorGapOuter: 2, doorGapBetween: 3, shelfClearance: 1, shelfSetback: 10, edgeThickness: 0 };
  it('Möbelbau: weggelassene Fachboden-Lagen werden gemeldet', () => {
    expect(cabinet({ ...korpus, shelfPositions: [500, 1000] }).warnings.some((w) => /weggelassen|Keine der/.test(w))).toBe(false);
    expect(cabinet({ ...korpus, shelfPositions: [500, 1000, 5000] }).warnings.some((w) => /1 von 3 eingetragenen Fachboden-Lagen/.test(w))).toBe(true);
    expect(cabinet({ ...korpus, shelfPositions: [5000, 9000] }).warnings.some((w) => /Keine der 2 eingetragenen/.test(w))).toBe(true);
  });
  it('Möbelbau: weggelassene Scharnier-Lagen werden gemeldet', () => {
    const t = { doorHeight: 1896, edgeDistance: 100, count: 0, cupDiameter: 35, cupEdgeDistance: 5 };
    expect(hinges({ ...t, positions: [100, 900, 1800, 4000] }).warnings.some((w) => /1 von 4 eingetragenen Scharnier-Lagen/.test(w))).toBe(true);
    const r = hinges({ ...t, positions: [4000, 100] });
    expect(r.manual).toBe(false);
    expect(r.warnings.some((w) => /nur eine brauchbar/.test(w))).toBe(true);
    expect(hinges(t).warnings.some((w) => /eingetragenen/.test(w))).toBe(false);
  });
  it('Notfall: eigener Kontakt braucht Bezeichnung und Nummer und erscheint auf der Karte', () => {
    emergencyStore.set(() => ({ address: '', points: [], contacts: [], updatedAt: '' }));
    expect(() => addCustomContact('', 'x', '1')).toThrow();
    expect(() => addCustomContact('Brandmeldeanlage (Wartung)', 'x', ' ')).toThrow(/Telefonnummer/);
    expect(() => addCustomContact('Hausmeister', '', '0171 2345678')).toThrow(/gibt es schon/);
    addCustomContact('Brandmeldeanlage (Wartung)', 'Sicherheitstechnik Muster', '0171 2345678');
    expect(customContacts(emergencyStore.get())).toHaveLength(1);
    expect(cardContacts(emergencyStore.get()).map((c) => c.role)).toContain('Brandmeldeanlage (Wartung)');
    expect(() => addCustomContact('Brandmeldeanlage (Wartung)', '', '1')).toThrow(/gibt es schon/);
  });
});

import { calcState, defaultValues, runCalc, type CalcDef } from '../core/calcdef';

describe('Überarbeitung Block 8', () => {
  const def: CalcDef = { id: 't', title: 'T', group: 'g', formula: [], inputs: [{ key: 'a', label: 'A', kind: 'number', default: 2, min: 0, minExclusive: true }], compute: ({ a }) => ({ outputs: [{ label: 'x', value: a * 2, kind: 'number' }], steps: [] }) };
  it('Rechner-Zustand: Beispiel, gerechnet, Angabe fehlt', () => {
    const st = (v: Record<string, number>) => calcState(def, v, runCalc(def, v));
    expect(st(defaultValues(def))).toBe('beispiel');
    expect(st({ a: 3 })).toBe('gerechnet');
    expect(st({ a: NaN })).toBe('fehlt');
    expect(st({ a: 0 })).toBe('fehlt');
  });
});

import { boardStamp } from '../calc/boardBewertung';
import { circuitsOfRoom, cleanBoards, distributionStore } from '../store/distribution';
import { removeRoom } from '../store/rooms';

describe('Überarbeitung Block 9', () => {
  const circuit = { id: 'c1', nr: 'F1', name: 'Steckdosen', kind: '1' as const, phase: 'auto' as const, power: 2000, characteristic: 'B' as const, rated: 16, rcd: 'FI 1', area: 1.5 };
  it('Stromkreis ↔ Raum: bleibt beim Laden, ändert die Freigabe nicht, wird mit dem Raum gelöst', () => {
    roomStore.set(() => []);
    const r = addRoom('Küche');
    const boards = cleanBoards({ boards: [{ id: 'b1', name: 'UV', circuits: [{ ...circuit, roomId: r.id }] }] }).boards;
    expect(boards[0].circuits[0].roomId).toBe(r.id);
    expect(boardStamp(boards[0])).toBe(boardStamp({ ...boards[0], circuits: [circuit] }));
    distributionStore.set(() => ({ boards }));
    expect(circuitsOfRoom(distributionStore.get().boards, r.id)).toHaveLength(1);
    removeRoom(r.id);
    expect(distributionStore.get().boards[0].circuits[0].roomId).toBeUndefined();
    expect(cleanBoards({ boards: [{ id: 'b1', name: 'UV', circuits: [{ ...circuit, roomId: 7 }] }] }).boards[0].circuits[0].roomId).toBeUndefined();
  });
});

import { costing } from '../calc/costing';
import { offerFromCosting } from '../calc/project';

describe('Überarbeitung Block 10', () => {
  const base = { materials: [{ id: 'm', name: 'Holz', qty: 1, price: 100 }], labor: [], machines: [], external: [], materialOverheadPercent: 0, overheadPercent: 20, profitPercent: 10, discountPercent: 0, vatPercent: 19, laborVariable: false };
  it('Kalkulation: Vollkostensatz bekommt keinen zweiten Aufschlag', () => {
    const r = costing({ ...base, labor: [{ id: 'a', name: 'Arbeit', qty: 2, price: 60, full: true }] });
    // Material 100 → +20 % → 120 → +10 % → 132; Arbeit 2 × 60 = 120 kommt unverändert dazu
    expect(r.laborFull).toBe(120);
    expect(r.labor).toBe(0);
    expect(r.production).toBe(100);
    expect(r.net).toBeCloseTo(252, 9);
    expect(r.laborHours).toBe(2);
    const normal = costing({ ...base, labor: [{ id: 'a', name: 'Arbeit', qty: 2, price: 60 }] });
    expect(normal.net).toBeCloseTo((100 + 120) * 1.2 * 1.1, 9);
  });
  it('Angebot aus der Kalkulation: Summe stimmt auf den Cent, auch mit Rabatt und nur Vollkosten-Arbeit', () => {
    const r = costing({ ...base, discountPercent: 5, labor: [{ id: 'a', name: 'Arbeit', qty: 3, price: 55.55, full: true }] });
    const o = offerFromCosting(r);
    expect(o.reduce((a, g) => a + g.amount, 0)).toBeCloseTo(r.net, 9);
    expect(o.find((g) => g.text === 'Arbeitsleistung')!.amount).toBeCloseTo(3 * 55.55 * 0.95, 1);
    const only = costing({ ...base, materials: [], labor: [{ id: 'a', name: 'Arbeit', qty: 1, price: 80, full: true }] });
    expect(offerFromCosting(only)).toEqual([{ text: 'Arbeitsleistung', amount: 80 }]);
  });
});

import { anomaly, intervals } from '../calc/meters';

describe('Zähler: Jahreszeit', () => {
  const rd = (date: string, value: number) => ({ id: date, date, value, swap: false }) as never;
  // Heizung: Winter 20/Tag, Sommer 2/Tag – ein Jahr Monatsablesungen, dann wieder Winter
  const rows: [string, number][] = [];
  let v = 0;
  const per: Record<string, number> = { '01': 20, '02': 20, '03': 15, '04': 8, '05': 3, '06': 2, '07': 2, '08': 2, '09': 4, '10': 10, '11': 16, '12': 20 };
  for (const ym of ['2024-01', '2024-02', '2024-03', '2024-04', '2024-05', '2024-06', '2024-07', '2024-08', '2024-09', '2024-10', '2024-11', '2024-12', '2025-01']) {
    rows.push([`${ym}-01`, v]); v += per[ym.slice(5)] * 30;
  }
  it('Winter gegen Vorjahres-Winter: nicht auffällig; ohne Vorjahr gegen den Durchschnitt', () => {
    const readings = [...rows.map(([d, x]) => rd(d, x)), rd('2025-01-31', v)];
    const a = anomaly(intervals(readings), 1.5)!;
    expect(a.basis).toBe('vorjahr');
    expect(a.flag).toBeNull();
    const spike = anomaly(intervals([...rows.map(([d, x]) => rd(d, x)), rd('2025-01-31', v + 600)]), 1.5)!;
    expect(spike).toMatchObject({ basis: 'vorjahr', flag: 'hoch' });
    const short = anomaly(intervals(readings.slice(6)), 1.5)!;
    expect(short.basis).toBe('gesamt');
  });
});

import { holeRow, holeRowProgram } from '../calc/furniture';
import { buildPlan } from '../calc/workplan';

describe('Möbelbau → Werkstückprogramm', () => {
  it('Lochreihen werden übergeben, Stärke/Durchmesser/Tiefe bleiben leer statt erfunden', () => {
    const i = { height: 720, start: 64, pitch: 32, minEnd: 64, depth: 560, frontDistance: 37, rearDistance: 37 };
    const r = holeRow(i);
    const p = holeRowProgram(i, r);
    expect(p).toMatchObject({ length: 720, width: 560, thickness: null });
    expect(p.ops.map((o) => o.y)).toEqual([37, 523]);
    expect(p.ops.every((o) => o.count === r.count && o.spacing === 32 && o.d === null && o.depth === null)).toBe(true);
    // Mit nachgetragenen Werten ergibt das ein gültiges Programm
    const ops = p.ops.map((o, k) => ({ ...o, id: `o${k}`, d: 5, depth: 12 }));
    expect(buildPlan({ length: 720, width: 560, thickness: 19 }, ops).errors).toEqual([]);
  });
});

import { HOLZ_ASSIST_CALCS } from '../calc/holzAssist';
import { linkValues } from '../ui/useCalcParam';
import { executeTool } from '../assistant/tools';
import { allCalcs, search as searchApp } from '../modules/searchIndex';

describe('Assistent: Werte im Link, Holz-Rechner erreichbar', () => {
  it('linkValues nimmt nur bekannte Schlüssel und echte Zahlen', () => {
    const def = HOLZ_ASSIST_CALCS[0].def;
    expect(linkValues(def, JSON.stringify({ height: 800, foo: 1, start: 'x' }))).toEqual({ height: 800 });
    expect(linkValues(def, 'kein json')).toBeUndefined();
    expect(linkValues(def, JSON.stringify({ foo: 1 }))).toBeUndefined();
  });
  it('Holz-Rechner rechnen wie die Seiten und sind über Suche und Assistent erreichbar', () => {
    expect(allCalcs().map((c) => c.key)).toEqual(expect.arrayContaining(['moebelbau/lochreihe', 'moebelbau/scharniere', 'holzverbindungen/fingerzinken']));
    expect(searchApp('Fingerzinken').some((r) => r.path === '/holzverbindungen?rechner=fingerzinken')).toBe(true);
    const ctx = { assets: [], shareInventory: false };
    const r = executeTool('rechner_ausfuehren', { rechner_id: 'moebelbau/lochreihe', werte: { height: 720, start: 64, pitch: 32, minEnd: 64, depth: 560, frontDistance: 37, rearDistance: 37 } }, ctx);
    expect(r.isError).toBe(false);
    expect(r.content).toMatch(new RegExp(`Bohrungen je Reihe: ${holeRow({ height: 720, start: 64, pitch: 32, minEnd: 64, depth: 560, frontDistance: 37, rearDistance: 37 }).count}`));
    const fz = executeTool('rechner_ausfuehren', { rechner_id: 'holzverbindungen/fingerzinken', werte: { width: 120, thickness: 12, target: 10, clearance: 0.1 } }, ctx);
    expect(fz.content).toMatch(new RegExp(`Teilungen: ${fingerJoint(120, 12, 10, 0.1).count}`));
  });
});

describe('Nachschlagen: Prüfdatum', () => {
  it('eigenes Prüfdatum, keins in der Zukunft, „Heute geprüft“ setzt neu', async () => {
    const { addRef, recheckRef, refStore } = await import('../store/references');
    const { todayIso } = await import('../core/date');
    refStore.set([]);
    const base = { category: 'Anzugsmoment' as const, title: 'Radschraube', value: '120 Nm', source: 'Handbuch S. 3', note: '' };
    const r = addRef({ ...base, checkedAt: '2025-03-01' });
    expect(r.checkedAt).toBe('2025-03-01');
    expect(addRef(base).checkedAt).toBe(todayIso());
    expect(() => addRef({ ...base, checkedAt: '2999-01-01' })).toThrow(/Zukunft/);
    recheckRef(r.id);
    expect(refStore.get().find((x) => x.id === r.id)!.checkedAt).toBe(todayIso());
    refStore.set([]);
  });
});

describe('Testetikett passt in den Druckbereich', () => {
  it('P-touch 3,5 bis 24 mm und ein großes Etikett: keine Prüfmeldung über Rand oder Druckbereich', async () => {
    const { emptyProfile, testDoc } = await import('../print/printers');
    const { validateDoc } = await import('../print/validate');
    const { outside } = await import('../print/model');
    for (const mm of [3.5, 6, 9, 12, 18, 24]) {
      const p = emptyProfile({ name: 'PT-E560BT', adapter: 'ptouch-serial', ptTape: mm, media: { w: 60, h: mm, continuous: true, gap: 0, material: '', ribbon: '' } });
      const d = testDoc(p);
      expect(outside(d), `${mm} mm`).toEqual([]);
      const bad = validateDoc(d, p).filter((i) => /Druckkopf|Randbereich|Rand/.test(i.text));
      expect(bad, `${mm} mm`).toEqual([]);
    }
    const big = testDoc(emptyProfile({ name: 'Zebra', adapter: 'zpl-tcp', media: { w: 100, h: 50, continuous: false, gap: 3, material: '', ribbon: '' } }));
    expect(outside(big)).toEqual([]);
  });
});
