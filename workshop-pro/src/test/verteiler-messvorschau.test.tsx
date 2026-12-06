// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BEFORE_TEST, boardPrecheck, precheckRow } from '../calc/boardPrecheck';
import type { Board, DbCircuit } from '../calc/distribution';
import { BoardPrecheckCard } from '../modules/ElektroBoardPrecheck';
import { cleanPlan, EMPTY_PLAN } from '../store/distribution';

let n = 0;
const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: 'Küche', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: 'FI 1', area: 1.5, length: 20, ...x });
const B = (circuits: DbCircuit[], more: Partial<Board> = {}): Board => ({ id: 'b', name: 'UV', circuits, ...more });
beforeEach(() => { n = 0; });
afterEach(cleanup);

describe('Mess-Vorschau: Rechnung', () => {
  it('B16, 1,5 mm², 20 m: Schutzleiter 20/(56·1,5), Schleife doppelt, Grenzwert 2/3·230/80', () => {
    const r = precheckRow(C({}), 0.35);
    expect(r.rpe).toBeCloseTo(0.2381, 4);
    expect(r.loop).toBeCloseTo(0.4762, 4);
    expect(r.zsLimit).toBeCloseTo(1.9167, 4);
    expect(r.zs).toBeCloseTo(0.8262, 4);
    expect(r.zvMax).toBeCloseTo(1.4405, 4);
    expect(r.state).toBe('ok');
  });
  it('lange Leitung wird knapp, C-Charakteristik halbiert den Grenzwert und reicht nicht', () => {
    expect(precheckRow(C({ length: 60 }), 0.35).state).toBe('knapp');
    const c = precheckRow(C({ characteristic: 'C', length: 40 }), 0.35);
    expect(c.zsLimit).toBeCloseTo(0.9583, 4);
    expect(c.state).toBe('fail');
    expect(c.betterArea).toBe(4);
    expect(precheckRow(C({ length: 60 }), 0.35).betterArea).toBe(2.5);
    expect(precheckRow(C({}), 0.35).betterArea).toBeUndefined();
  });
  it('ohne Wert am Verteiler bleibt es offen – außer die Leitung allein reißt den Grenzwert', () => {
    expect(precheckRow(C({}), NaN).state).toBe('offen');
    expect(precheckRow(C({ characteristic: 'C', length: 45 }), NaN).state).toBe('fail');
  });
  it('fehlende Länge wird benannt, nichts wird geschätzt', () => {
    const r = precheckRow(C({ length: undefined }), 0.35);
    expect(r.missing).toEqual(['Leitungslänge']);
    expect(Number.isNaN(r.zs)).toBe(true);
    expect(r.state).toBe('offen');
  });
  it('Spannungsfall über 3 % zieht das Ergebnis herunter', () => {
    const r = precheckRow(C({ power: 3600, length: 30 }), 0.2);
    expect(r.drop).toBeGreaterThan(3);
    expect(r.state).toBe('fail');
  });
  it('Zusammenfassung: Zählung, kleinster zulässiger Wert am Verteiler, Hinweise', () => {
    const b = B([C({}), C({ length: 60 }), C({ rcd: 'FI 2', afdd: true }), C({ length: undefined })], { extras: ['spd'], plan: { ...EMPTY_PLAN, zv: 0.35 } });
    const p = boardPrecheck(b);
    expect([p.ok, p.tight, p.fail, p.open]).toEqual([2, 1, 0, 1]);
    expect(p.zvMax).toBeCloseTo(1.9167 - 1.4286, 3);
    expect(p.notes.length).toBe(3);
    expect(boardPrecheck(B([C({})])).notes).toEqual([]);
  });
  it('Speicher nimmt nur plausible Werte am Verteiler an', () => {
    expect(cleanPlan({ zv: 0.4 })!.zv).toBe(0.4);
    expect(cleanPlan({ zv: -1 })!.zv).toBeUndefined();
    expect(cleanPlan({ zv: 'x' })!.zv).toBeUndefined();
  });
});

describe('Mess-Vorschau: Anzeige', () => {
  it('zeigt Zeilen mit Ergebnis, nennt keine Prozent-Trefferquote und die Schritte vor dem Messen', () => {
    const b = B([C({}), C({ characteristic: 'C', length: 40 })], { plan: { ...EMPTY_PLAN, zv: 0.35 } });
    const { container } = render(<MemoryRouter><BoardPrecheckCard board={b} /></MemoryRouter>);
    const rows = [...container.querySelectorAll('[data-precheck-row]')];
    expect(rows.map((r) => r.getAttribute('data-precheck-state'))).toEqual(['ok', 'fail']);
    expect(rows[0].textContent).toContain('ca. 0,83 Ω');
    expect(rows[0].textContent).toContain('≤ 1,92 Ω');
    const text = container.textContent!;
    expect(text).toContain('keine Trefferquote in Prozent');
    expect(text).not.toMatch(/99\s*%/);
    expect(container.querySelectorAll('[data-precheck-before] li').length).toBe(BEFORE_TEST.length);
  });
});
