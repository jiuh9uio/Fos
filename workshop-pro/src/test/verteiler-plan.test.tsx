// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EMPTY_SPEC, afddAdvised, ampacity, boardMaterial, cableText, dropPercent, generateCircuits, planHints, suggestArea } from '../calc/boardPlan';
import { balance, type Board, type DbCircuit } from '../calc/distribution';
import { ElektroBoard } from '../modules/ElektroBoard';
import { EMPTY_PLAN, cleanCircuit, distributionStore } from '../store/distribution';

let n = 0;
const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, ...x });
const B = (circuits: DbCircuit[], plan = {}): Board => ({ id: 'b', name: 'UV', circuits, plan: { ...EMPTY_PLAN, ...plan } });
beforeEach(() => { localStorage.clear(); distributionStore.set({ boards: [] }); });
afterEach(cleanup);

describe('Unterverteilung planen: Rechenlogik', () => {
  it('Querschnitt aus der Tabelle: B16 braucht in Verlegeart C 1,5 mm², in A2 2,5 mm²', () => {
    expect(ampacity(1.5, '1', 'C')).toBe(19.5);
    expect(suggestArea(16, '1', 'C')).toBe(1.5);
    expect(suggestArea(16, '1', 'A2')).toBe(2.5);
    expect(suggestArea(16, '3', 'A2')).toBe(2.5);
    expect(suggestArea(10, '1', 'A2')).toBe(1.5);
    expect(suggestArea(500, '1', 'C')).toBeUndefined();
    expect(suggestArea(NaN, '1', 'C')).toBeUndefined();
  });
  it('Spannungsfall: 2300 W, 20 m, 1,5 mm² → 2·20·10/(56·1,5)/230 = 2,07 %', () => {
    expect(dropPercent({ kind: '1', power: 2300, area: 1.5, length: 20 })).toBeCloseTo(((2 * 20 * 10) / (56 * 1.5) / 230) * 100, 9);
    expect(dropPercent({ kind: '3', power: 11000, area: 2.5, length: 15 })).toBeCloseTo(((Math.sqrt(3) * 15 * (11000 / (Math.sqrt(3) * 400))) / (56 * 2.5) / 400) * 100, 9);
    expect(dropPercent({ kind: '1', power: 2300, area: 1.5 })).toBeNaN();
    expect(cableText({ kind: '3', area: 2.5 })).toBe('5 × 2,5 mm²');
  });
  it('Assistent: Anzahl, Nummern, Sicherung, FI reihum; Herd ohne FI-Vorgabe; Leistung bleibt leer', () => {
    const list = generateCircuits({ ...EMPTY_SPEC, sockets: 2, lights: 1, bath: 1, herd: true, rcdCount: 2 }, (k) => `x${k}`);
    expect(list.map((c) => `${c.nr} ${c.name} ${c.characteristic}${c.rated} ${c.kind} ${c.rcd}`)).toEqual(['F1 Steckdosen 1 B16 1 FI 1', 'F2 Steckdosen 2 B16 1 FI 2', 'F3 Licht B10 1 FI 1', 'F4 Bad B16 1 FI 2', 'F5 Herd B16 3 ']);
    expect(list.every((c) => Number.isNaN(c.power))).toBe(true);
    expect(generateCircuits({ ...EMPTY_SPEC, sockets: 1, lights: 0, rcd: false }, (k) => `x${k}`)[0].rcd).toBe('');
    expect(generateCircuits({ ...EMPTY_SPEC, sockets: 1, lights: 0, method: 'A2' }, (k) => `x${k}`)[0].area).toBe(2.5);
    const sleep = generateCircuits({ ...EMPTY_SPEC, sockets: 1, lights: 1, devices: 1, sleep: true }, (k) => `x${k}`);
    expect(sleep.map((c) => !!c.afdd)).toEqual([true, true, false]);
    expect(generateCircuits({ ...EMPTY_SPEC, sockets: 1, lights: 0 }, (k) => `x${k}`, 7)[0].nr).toBe('F7');
  });
  it('Hinweise: zu kleiner Querschnitt mit Vorschlag, fehlender RCD, AFDD nur als „prüfen“', () => {
    const tooSmall = C({ use: 'steckdosen', rcd: 'FI 1' });
    const hints = planHints(B([tooSmall], { method: 'A2' }));
    expect(hints).toHaveLength(1);
    expect(hints[0].fix).toEqual({ area: 2.5 });
    expect(hints[0].text).toContain('15,5 A');
    expect(planHints(B([C({ use: 'steckdosen' })])).some((h) => h.kind === 'warn' && /kein RCD/.test(h.text))).toBe(true);
    expect(planHints(B([C({ use: 'herd', kind: '3' })])).find((h) => /kein RCD/.test(h.text))!.kind).toBe('info');
    const a = planHints(B([C({ use: 'licht', rated: 10, rcd: 'FI 1', sleep: true })])).find((h) => /AFDD/.test(h.text))!;
    expect(a.kind).toBe('info');
    expect(a.text).toMatch(/prüfen/);
    expect(a.text).not.toMatch(/Pflicht|vorgeschrieben|muss/);
    expect(a.fix).toEqual({ afdd: true });
    expect(afddAdvised(C({ rated: 20, sleep: true }), false)).toBe(false);
    expect(afddAdvised(C({ kind: '3', sleep: true }), true)).toBe(false);
    expect(afddAdvised(C({}), true)).toBe(true);
    expect(planHints(B([C({ rcd: 'FI 1', power: 3500, length: 40 })])).some((h) => /Spannungsfall/.test(h.text))).toBe(true);
  });
  it('Hinweise zum ganzen Verteiler: nur ein RCD, Vorsicherung kleiner als ein Abgang, Zuleitung zu dünn', () => {
    const four = [1, 2, 3, 4].map(() => C({ rcd: 'FI 1' }));
    expect(planHints(B(four)).some((h) => h.id === 'rcd-einer')).toBe(true);
    expect(planHints(B([C({ rcd: 'FI 1', rated: 32, area: 6 })], { supplyFuse: 25 })).some((h) => h.id === 'vorsicherung')).toBe(true);
    expect(planHints(B([C({ rcd: 'FI 1' })], { supplyFuse: 63, supplyArea: 10 })).some((h) => h.id === 'zuleitung')).toBe(true);
    expect(planHints(B([C({ rcd: 'FI 1' })], { supplyFuse: 35, supplyArea: 10 })).some((h) => h.id === 'zuleitung')).toBe(false);
  });
  it('Material: Schutzgeräte nach Bauart, Leitung nur mit Länge, Platzbedarf', () => {
    const m = boardMaterial(B([C({ rcd: 'FI 1', length: 12.2 }), C({ rcd: 'FI 2', length: 8 }), C({ rated: 10, rcd: 'FI 1', afdd: true }), C({ kind: '3', area: 2.5, length: 6 })]));
    const line = (s: string) => m.lines.find((l) => l.name.includes(s));
    expect(line('B16, 1-polig')!.qty).toBe(2);
    expect(line('B16, 3-polig')!.qty).toBe(1);
    expect(line('AFDD mit Leitungsschutz B10')!.qty).toBe(1);
    expect(line('RCD')!.qty).toBe(2);
    expect(line('3 × 1,5 mm²')!.qty).toBe(21);
    expect(line('5 × 2,5 mm²')!.qty).toBe(6);
    expect(m.units).toBe(2 + 3 + 8);
    expect(m.cableMissing).toBe(1);
  });
  it('Ohne Leistungsangabe werden die Stromkreise reihum auf L1, L2, L3 gelegt', () => {
    const list = [1, 2, 3, 4, 5].map(() => C({}));
    const a = balance(list).assigned;
    expect(list.map((c) => a[c.id])).toEqual(['L1', 'L2', 'L3', 'L1', 'L2']);
  });
  it('Speichern: neue Felder bleiben erhalten, alte Stromkreise ohne sie bleiben gültig', () => {
    expect(cleanCircuit({ id: 'a', use: 'licht', length: 12, afdd: true, sleep: true })).toMatchObject({ use: 'licht', length: 12, afdd: true, sleep: true });
    const old = cleanCircuit({ id: 'a', nr: 'F1', use: 'quatsch', length: -3 })!;
    expect('use' in old || 'length' in old || 'afdd' in old).toBe(false);
  });
});

describe('Unterverteilung planen: Oberfläche', () => {
  it('Assistent legt Stromkreise an; Plan zeigt Leitung, Hinweise und Material; Anzugsmoment nur eingetragen', () => {
    const v = render(<MemoryRouter><ElektroBoard /></MemoryRouter>);
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    fireEvent.click(q('[data-add-board]'));
    expect(q('[data-board-wizard]')).not.toBeNull();
    fireEvent.click(q('[data-wizard-herd]'));
    fireEvent.change(q('[data-wizard-method]'), { target: { value: 'A2' } });
    expect(q('[data-wizard-run]').textContent).toContain('6 Stromkreise anlegen');
    fireEvent.click(q('[data-wizard-run]'));
    const board = distributionStore.get().boards[0];
    expect(board.circuits.map((c) => c.name)).toEqual(['Steckdosen 1', 'Steckdosen 2', 'Steckdosen 3', 'Licht 1', 'Licht 2', 'Herd']);
    expect(board.plan!.method).toBe('A2');
    expect(v.container.querySelectorAll('[data-plan-row]').length).toBe(6);
    expect(q('[data-plan-table]').textContent).toContain('3 × 2,5 mm²');
    expect(q('[data-plan-material]').textContent).toContain('RCD (FI-Schutzschalter) 30 mA');
    // Anzugsmoment: ohne Eingabe kein Zahlenwert
    expect(q('[data-board-plan]').textContent).toContain('Leitungsschutzschalter laut Aufdruck auf dem Gerät');
    expect(q('[data-board-plan]').textContent).not.toMatch(/\d\s*Nm/);
    fireEvent.change(v.getByLabelText('Anzugsmoment Leitungsschutzschalter'), { target: { value: '2,5' } });
    expect(q('[data-board-plan]').textContent).toContain('Leitungsschutzschalter 2,5 Nm');
    // Schlafraum ankreuzen → AFDD-Hinweis mit Knopf
    fireEvent.click(v.container.querySelectorAll('[data-circuit-sleep]')[3]);
    const fix = [...v.container.querySelectorAll('[data-plan-fix]')].find((b) => b.textContent === 'AFDD einplanen') as HTMLElement;
    fireEvent.click(fix);
    expect(distributionStore.get().boards[0].circuits[3].afdd).toBe(true);
    expect(q('[data-plan-table]').textContent).toContain('AFDD + B10');
  });
});

describe('Verteiler-Material auf den Einkaufszettel', () => {
  it('Positionen mit Artikelnummer, Leitung ohne Zuschlag; zweimal drücken ersetzt statt verdoppelt', async () => {
    const { boardShopItems } = await import('../calc/boardPlan');
    const { shoppingStore } = await import('../store/shopping');
    const b: Board = { ...B([C({ rcd: 'FI 1', length: 12.2 }), C({ rcd: 'FI 1', length: 8 })]), articles: { 'Leitungsschutzschalter B16, 1-polig': { maker: 'Marke', nr: '123' } } };
    const items = boardShopItems(b);
    const ls = items.find((i) => i.name === 'Leitungsschutzschalter B16, 1-polig')!;
    expect(ls.qty).toBe(2); expect(ls.unit).toBe('Stk'); expect(ls.detail).toContain('Marke 123');
    const cable = items.find((i) => i.unit === 'm')!;
    expect(cable.qty).toBe(21); expect(cable.detail).toContain('ohne Verschnittzuschlag');
    expect(items.every((i) => i.price === undefined)).toBe(true);
    distributionStore.set({ boards: [b] } as never);
    shoppingStore.set([]);
    const v = render(<MemoryRouter><ElektroBoard /></MemoryRouter>);
    const btn = () => v.container.querySelector('[data-board-shop]') as HTMLElement | null;
    if (!btn()) { const tab = [...v.container.querySelectorAll('button')].find((x) => /Unterlagen/.test(x.textContent ?? '')); if (tab) fireEvent.click(tab); }
    fireEvent.click(btn()!); fireEvent.click(btn()!);
    expect(shoppingStore.get()).toHaveLength(1);
    expect(shoppingStore.get()[0].title).toBe('Verteiler UV');
    expect(v.container.querySelector('[data-board-shop-msg]')!.textContent).toMatch(/Positionen stehen/);
  });
});
