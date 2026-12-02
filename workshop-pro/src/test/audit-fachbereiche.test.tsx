import { describe, expect, it, vi } from 'vitest';
import { writeBlocked } from '../calc/vagCoding';
import { runPrechecks, writeCoding } from '../ui/vagWrite';

describe('Fahrzeug: Codierung ändern ist für Sicherheit/Antrieb gesperrt', () => {
  it('nach Adresse und gemeldetem Namen', () => {
    expect(writeBlocked({ tx: 0x7e0 })).toBeTruthy();
    expect(writeBlocked({ tx: 0x715 })).toBeTruthy();
    expect(writeBlocked({ tx: 0x709, name: 'Airbag' })).toBeTruthy();
    expect(writeBlocked({ tx: 0x709, name: 'Bremsenelektronik' })).toBeTruthy();
    expect(writeBlocked({ tx: 0x709, name: 'Lenkhilfe' })).toBeTruthy();
    expect(writeBlocked({ tx: 0x709, name: 'Bordnetzsteuergerät' })).toBeNull();
  });
  it('auch die Schreibfunktionen selbst senden an gesperrte Adressen nichts', async () => {
    const send = vi.fn(async () => '');
    expect((await runPrechecks(send, 0x715, [1, 2], 12.5, 0))[0].ok).toBe(false);
    expect((await writeCoding(send, 0x713, [1], [2])).status).toBe('abgelehnt');
    expect(send).not.toHaveBeenCalled();
  });
});

import { circuitVerdict, summary, type CircuitRow } from '../calc/inspection';
import { DEFAULT_LIMITS } from '../calc/inspection';
import { balance } from '../calc/distribution';
import { newCircuit } from '../store/distribution';
import { dimensionCable } from '../calc/cable';

const row = (x: Partial<CircuitRow> = {}): CircuitRow => ({ id: 'c', name: 'K1', characteristic: 'B', rated: 16, area: 2.5, length: 20, rpe: 0.3, riso: 200, zs: 0.5, rcdRated: NaN, rcdTime: NaN, rcdCurrent: NaN, polarity: 'io', funktion: 'io', ...x });
describe('Elektro: Messprotokoll bewertet überall gleich', () => {
  it('R_PE außerhalb → Kachel „außerhalb“ wie Ausdruck', () => {
    const r = row({ rpe: 5 });
    expect(circuitVerdict(r, DEFAULT_LIMITS).verdict).toBe('nio');
    expect(summary([r], DEFAULT_LIMITS)).toEqual({ ok: 0, fail: 1, incomplete: 0 });
    expect(summary([row({ polarity: '' })], DEFAULT_LIMITS)).toEqual({ ok: 0, fail: 0, incomplete: 1 });
    expect(summary([row()], DEFAULT_LIMITS)).toEqual({ ok: 1, fail: 0, incomplete: 0 });
  });
  it('TT mit RCD: Abschaltung über den RCD (Zs ≤ 50 V / IΔn), nicht über den LS', () => {
    const r = row({ zs: 25, ra: 20, rcdRated: 30, rcdTime: 20, rcdCurrent: 22, rcdButton: 'io', touch: 1 });
    expect(circuitVerdict(r, DEFAULT_LIMITS, true).verdict).toBe('io');
    expect(circuitVerdict(r, DEFAULT_LIMITS, false).fail).toContain('Schleifenimpedanz');
    expect(circuitVerdict({ ...r, zs: 2000 }, DEFAULT_LIMITS, true).verdict).toBe('nio');
  });
});
describe('Elektro: Verteiler und Leitung', () => {
  it('B32 auf 1,5 mm² wird gemeldet, B16 auf 1,5 mm² nicht', () => {
    const c = { ...newCircuit(1), power: 7000, rated: 32, area: 1.5 };
    expect(balance([c]).issues.some((x) => x.text.includes('zu groß'))).toBe(true);
    expect(balance([{ ...c, power: 2000, rated: 16 }]).issues.some((x) => x.text.includes('zu groß'))).toBe(false);
  });
  it('Spannungsfall knapp unter der Grenze: Hinweis auf betriebswarmen Leiter', () => {
    const r = dimensionCable({ phases: 1, current: 16, cosPhi: 1, length: 30, method: 'C', ambientTemp: 30, circuits: 1, factorOverride: NaN, breaker: 16, characteristic: 'B', dropLimitPercent: 3, sourceImpedance: 0.1, kappa: 56 } as never);
    expect(r.chosen?.area).toBe(2.5);
    expect(r.warnings.join(' ')).toContain('betriebswarmem Leiter');
  });
});

import { costing } from '../calc/costing';
import { parseQuick } from '../calc/smartShopping';
import { createProject, duplicateProject, projectStore, updateProject } from '../store/projects';
import { addArticle, book, removeArticle, stockStore, trimMovements, type Movement } from '../store/stock';
describe('Betrieb', () => {
  it('Kalkulation: Netto + USt = Brutto auf den Cent', () => {
    const r = costing({ materials: [{ id: 'm', name: 'M', qty: 2, price: 33.33 }], labor: [{ id: 'l', name: 'A', qty: 2.5, price: 55 }], machines: [], external: [], materialOverheadPercent: 10, overheadPercent: 15, profitPercent: 10, discountPercent: 3, vatPercent: 19, laborVariable: false });
    expect(Math.round((r.net + r.vat) * 100)).toBe(Math.round(r.gross * 100));
    expect(r.vat).toBe(Math.round(r.net * 19) / 100);
  });
  it('Schnelleingabe: Maße sind keine Mengen', () => {
    expect(parseQuick('10er Dübel')).toEqual({ qty: 1, unit: 'Stück', name: '10er Dübel' });
    expect(parseQuick('6x60 Schrauben')).toEqual({ qty: 1, unit: 'Stück', name: '6x60 Schrauben' });
    expect(parseQuick('4 mm Bohrer')).toEqual({ qty: 1, unit: 'Stück', name: '4 mm Bohrer' });
    expect(parseQuick('3x Silikon')).toEqual({ qty: 3, unit: 'Stück', name: 'Silikon' });
  });
  it('Lager: Löschen behält Projektentnahmen mit Preis; Kürzen behält Projektbuchungen', () => {
    stockStore.set(() => ({ articles: [], movements: [], counter: 0 }));
    const a = addArticle('Schraube'); stockStore.set((d) => ({ ...d, articles: d.articles.map((x) => ({ ...x, price: 0.1 })) }));
    book(a.id, 500, 'Zugang'); book(a.id, -500, 'Projekt', 'prj_1');
    removeArticle(a.id);
    const left = stockStore.get().movements;
    expect(left).toHaveLength(1); expect(left[0]).toMatchObject({ ref: 'prj_1', price: 0.1, name: 'Schraube' });
    const many: Movement[] = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, articleId: 'x', date: '', delta: -1, reason: '', ref: i === 9 ? 'prj' : '', balance: 0 }));
    const t = trimMovements(many, 5);
    expect(t).toHaveLength(5); expect(t.some((m) => m.ref === 'prj')).toBe(true);
  });
  it('Projekt kopieren: kein doppeltes Angebot, Status neu', () => {
    projectStore.set([]);
    const p = createProject('A'); updateProject(p.id, { status: 'abgeschlossen', orderValue: 500, offer: { number: 'A-1', date: '2026-01-01', validDays: 30, subject: '', intro: '', closing: '', lines: [], vatPercent: 19 } as never });
    const c = duplicateProject(p.id)!;
    expect(c).toMatchObject({ status: 'anfrage', orderValue: undefined }); expect(c.offer?.number).toBe('');
  });
});
