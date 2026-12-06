// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { boardLayout, customPart, deviceTe } from '../calc/boardLayout';
import { masterCheck, RISKS } from '../calc/boardCheck';
import { boardMaterial, planHints } from '../calc/boardPlan';
import { RISK_KEYS, type Board, type DbCircuit } from '../calc/distribution';
import { ElektroBoard } from '../modules/ElektroBoard';
import { cleanBoards, distributionStore } from '../store/distribution';

let n = 0;
const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: 'Küche', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, ...x });
const B = (circuits: DbCircuit[], more: Partial<Board> = {}): Board => ({ id: 'b', name: 'UV', circuits, ...more });
const item = (b: Board, id: string) => masterCheck(b).find((i) => i.id === id)!;
beforeEach(() => { n = 0; localStorage.clear(); distributionStore.set({ boards: [] }); });
afterEach(cleanup);

describe('Meister-Check: Rechenlogik', () => {
  it('Risikofragen decken alle Schlüssel ab', () => {
    expect(RISKS.map((r) => r.id).sort()).toEqual([...RISK_KEYS].sort());
  });
  it('Hauptschalter: fehlt mit Einbau-Knopf, passt wenn eingeplant', () => {
    expect(item(B([]), 'haupt')).toMatchObject({ state: 'todo', add: 'haupt' });
    expect(item(B([], { extras: ['haupt'] }), 'haupt').state).toBe('ok');
  });
  it('Überspannungsschutz: nur bei neuer Anlage als „fehlt“, sonst Hinweis; Freileitung nennt Typ 1', () => {
    expect(item(B([]), 'spd')).toMatchObject({ state: 'info', add: 'spd' });
    expect(item(B([], { risk: { neu: true } }), 'spd').state).toBe('todo');
    expect(item(B([], { risk: { neu: true, freileitung: true } }), 'spd').text).toContain('Typ 1');
    expect(item(B([], { extras: ['spd'] }), 'spd').state).toBe('check');
  });
  it('Fehlerstromschutz: FI/LS zählt als geschützt; alles an einem RCD wird bemängelt', () => {
    expect(item(B([C({})]), 'rcd')).toMatchObject({ state: 'check', add: 'fi' });
    expect(item(B([C({ rcbo: true })]), 'rcd').state).toBe('ok');
    expect(item(B([1, 2, 3, 4].map(() => C({ rcd: 'FI 1' }))), 'aufteilung').state).toBe('todo');
    expect(item(B([C({ rcd: 'FI 1' }), C({ rcd: 'FI 1' }), C({ rcd: 'FI 2' }), C({ rcd: 'FI 2' })]), 'aufteilung').state).toBe('ok');
    expect(item(B([C({ rcd: 'FI 1' }), C({ rcd: 'FI 1' }), C({ rcd: 'FI 1' }), C({ rcbo: true })]), 'aufteilung').state).toBe('ok');
    expect(item(B(Array.from({ length: 7 }, () => C({ rcd: 'FI 1' })).concat(C({ rcd: 'FI 2' }))), 'aufteilung').state).toBe('check');
  });
  it('FI-Typ erscheint nur bei Wallbox/Solar/Umrichter und nennt gewählten Typ B', () => {
    expect(masterCheck(B([C({ rcd: 'FI 1' })])).some((i) => i.id === 'rcdtyp')).toBe(false);
    const b = B([C({ rcd: 'FI 1' })], { risk: { dc: true }, rcdInfo: { 'FI 1': { type: 'B' } } });
    expect(item(b, 'rcdtyp').text).toContain('Typ B ist gewählt bei FI 1');
  });
  it('AFDD: ohne Risiko Hinweis, mit Risiko Empfehlung – nie als Pflicht; Löschmodul nie als Pflicht oder Ersatz', () => {
    expect(item(B([C({})]), 'afdd').state).toBe('info');
    const r = item(B([C({})], { risk: { schlaf: true } }), 'afdd');
    expect(r.state).toBe('todo');
    expect(r.text).toContain('Eine Einbaupflicht ist es nicht');
    expect(item(B([C({ afdd: true })], { risk: { schlaf: true } }), 'afdd').state).toBe('check');
    for (const risk of [{}, { unbeaufsichtigt: true }, { feuer: true, brennbar: true }]) for (const extras of [[], ['loesch'] as const]) {
      const l = item(B([C({})], { risk, extras: [...extras] }), 'loesch');
      expect(l.state).not.toBe('todo');
      expect(l.source).toBe('Hersteller');
      expect(l.text).toContain('Keine Norm fordert sie');
      expect(l.text).toContain('ersetzen weder RCD noch Brandschutzschalter');
    }
    expect(item(B([C({})], { risk: { unbeaufsichtigt: true } }), 'loesch').add).toBe('loesch');
  });
  it('Platzreserve: unter 20 % frei wird bemängelt; Beschriftung nennt Stromkreise ohne Namen', () => {
    const full = B(Array.from({ length: 11 }, () => C({ rcbo: true })), { rowTe: 12 });
    const l = boardLayout(full);
    expect(l.used / (l.rows * 12)).toBeGreaterThan(0.8);
    expect(item(full, 'reserve').state).toBe('todo');
    expect(item(B([C({ rcd: 'FI 1' })]), 'reserve').state).toBe('ok');
    expect(item(B([C({ name: '' })]), 'beschriftung')).toMatchObject({ state: 'todo' });
    expect(item(B([C({})]), 'beschriftung').state).toBe('ok');
  });
});

describe('Meister-Baukasten: Anordnung und Material', () => {
  it('Einspeisefeld steht in Reihe 0 in fester Reihenfolge, Stromkreise beginnen darunter', () => {
    const l = boardLayout(B([C({ rcd: 'FI 1' })], { extras: ['haupt', 'spd', 'loesch'] }));
    const ex = l.devices.filter((d) => d.kind === 'extra');
    expect(ex.map((d) => `${d.extra}@${d.row}/${d.col}+${d.te}`)).toEqual(['haupt@0/0+3', 'spd@0/3+4', 'loesch@0/7+2']);
    expect(l.feedRow).toBe(true);
    expect(l.devices.filter((d) => d.kind !== 'extra').every((d) => d.row >= 1)).toBe(true);
    expect(l.used).toBe(9 + 4 + 1);
    expect(boardLayout(B([C({})])).feedRow).toBe(false);
  });
  it('FI/LS: 2 TE, 3-polig 4 TE, mit AFDD 3 TE; steht ohne RCD-Gruppe und gilt als geschützt', () => {
    expect(deviceTe(C({ rcbo: true }))).toBe(2);
    expect(deviceTe(C({ rcbo: true, kind: '3' }))).toBe(4);
    expect(deviceTe(C({ rcbo: true, afdd: true }))).toBe(3);
    const b = B([C({ rcbo: true })]);
    expect(boardLayout(b).rcds).toEqual([]);
    expect(planHints(b).some((h) => h.id.startsWith('kein-rcd'))).toBe(false);
    expect(boardMaterial(b).lines.some((m) => m.name.includes('FI/LS'))).toBe(true);
  });
  it('eigene Sicherung übernimmt Charakteristik, Strom und Polzahl', () => {
    const p = customPart('C', 20, '3', false);
    expect(p).toMatchObject({ characteristic: 'C', rated: 20, kind: '3' });
    expect(customPart('B', 13, '1', true).rcbo).toBe(true);
  });
  it('Material nennt Einspeise-Bausteine und RCD-Typ', () => {
    const m = boardMaterial(B([C({ rcd: 'FI 1' })], { extras: ['haupt', 'spd', 'loesch'], rcdInfo: { 'FI 1': { type: 'B', rated: 63 } } })).lines.map((x) => `${x.name} ${x.note ?? ''}`).join(' | ');
    expect(m).toContain('Hauptschalter');
    expect(m).toContain('Überspannungsschutz');
    expect(m).toContain('Löschmodul');
    expect(m).toContain('Typ B, 63 A');
  });
  it('Speicher räumt Bausteine, Risiken und RCD-Angaben auf', () => {
    const raw = [{ id: 'b', name: 'UV', circuits: [], rcds: ['FI 1'], extras: ['loesch', 'quatsch', 'haupt', 'haupt'], risk: { schlaf: true, feuer: false, x: true }, rcdInfo: { 'FI 1': { type: 'B', rated: 63 }, 'FI 9': { type: 'A' }, }, }];
    const [b] = cleanBoards({ boards: raw }).boards;
    expect(b.extras).toEqual(['haupt', 'loesch']);
    expect(b.risk).toEqual({ schlaf: true });
    expect(b.rcdInfo).toEqual({ 'FI 1': { type: 'B', rated: 63 } });
    const [bad] = cleanBoards({ boards: [{ id: 'b', name: 'UV', circuits: [], rcds: ['FI 1'], rcdInfo: { 'FI 1': { type: 'Z', rated: 99 } } }] }).boards;
    expect(bad.rcdInfo?.['FI 1'] ?? {}).toEqual({});
  });
});

describe('Meister-Baukasten: Bedienung', () => {
  const open = () => { const r = render(<MemoryRouter><ElektroBoard /></MemoryRouter>); fireEvent.click(r.container.querySelector('[data-add-board]')!); return r.container; };
  const q = (c: HTMLElement, s: string) => c.querySelector(s) as HTMLElement;
  it('Einspeise-Bausteine lassen sich einbauen, erscheinen im Bild und im Warenkorb', () => {
    const c = open();
    for (const k of ['haupt', 'spd', 'loesch']) fireEvent.click(q(c, `[data-build="${k}"]`));
    expect(distributionStore.get().boards[0].extras).toEqual(['haupt', 'spd', 'loesch']);
    expect(c.querySelectorAll('[data-dev="extra"]').length).toBe(3);
    expect(q(c, '[data-build-cart]').textContent).toContain('Löschmodul');
  });
  it('Risiko ankreuzen ändert die Liste; „einbauen“ setzt den Baustein', () => {
    const c = open();
    expect(q(c, '[data-check="spd"]').getAttribute('data-check-state')).toBe('info');
    fireEvent.click(q(c, '[data-risk="neu"]'));
    expect(q(c, '[data-check="spd"]').getAttribute('data-check-state')).toBe('todo');
    fireEvent.click(q(c, '[data-check="spd"] [data-check-add]'));
    expect(distributionStore.get().boards[0].extras).toEqual(['spd']);
    expect(q(c, '[data-check="spd"]').getAttribute('data-check-state')).toBe('check');
    fireEvent.click(q(c, '[data-check="haupt"] [data-check-add]'));
    expect(q(c, '[data-check="haupt"]').getAttribute('data-check-state')).toBe('ok');
  });
  it('ein einzelnes Gerät aus dem Baukasten bleibt stehen, wenn danach FI oder Hauptschalter kommt', () => {
    const c = open();
    fireEvent.click(q(c, '[data-build="b16"]'));
    fireEvent.click(q(c, '[data-build="fi"]'));
    fireEvent.click(q(c, '[data-build="haupt"]'));
    expect(distributionStore.get().boards[0].circuits.length).toBe(1);
  });
  it('FI/LS-Baustein und RCD-Typ landen im Speicher', () => {
    const c = open();
    fireEvent.click(q(c, '[data-build="filsb16"]'));
    fireEvent.click(q(c, '[data-build="fi"]'));
    const b = () => distributionStore.get().boards[0];
    expect(b().circuits[0].rcbo).toBe(true);
    fireEvent.change(q(c, '[data-rcd-type]'), { target: { value: 'B' } });
    fireEvent.change(q(c, '[data-rcd-rated]'), { target: { value: '63' } });
    expect(b().rcdInfo).toEqual({ [b().rcds![0]]: { type: 'B', rated: 63 } });
  });
});
