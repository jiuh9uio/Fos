import { describe, expect, it } from 'vitest';
import { terminalPlan } from '../calc/terminalPlan';
import type { Board, DbCircuit } from '../calc/distribution';

const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: x.nr ?? 'c', nr: '', name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: 'FI 1', area: 1.5, ...x });

describe('Klemmenplan', () => {
  it('fortlaufende Klemmen: 1-phasig L/N/PE, Drehstrom L1–L3/N/PE; N an den RCD des Stromkreises', () => {
    const b: Board = { id: 'b', name: 'UV', circuits: [C({ id: 'a', nr: 'F1', name: 'Licht', phase: 'L2' }), C({ id: 'h', nr: 'F2', name: 'Herd', kind: '3', area: 2.5, rcd: 'FI 2' }), C({ id: 'r', nr: 'F3', name: 'Bad', rcd: '', rcbo: true })] };
    const t = terminalPlan(b);
    expect(t.rows.map((r) => r.term)).toEqual(Array.from({ length: 11 }, (_, i) => `X1:${i + 1}`));
    expect(t.rows.slice(0, 3).map((r) => r.conductor)).toEqual(['L (L2)', 'N', 'PE']);
    expect(t.rows[1].inside).toBe('N-Abgang von FI 1');
    expect(t.rows.slice(3, 8).map((r) => r.conductor)).toEqual(['L1', 'L2', 'L3', 'N', 'PE']);
    expect(t.rows[6].inside).toBe('N-Abgang von FI 2');
    expect(t.rows[9].inside).toBe('N-Abgang von F3 (FI/LS)');
    expect(t.rows.every((r) => !/braun|blau|schwarz|grau|grün/i.test(JSON.stringify(r)))).toBe(true);
    expect(t.notes.join(' ')).toMatch(/5-adrig/);
  });
  it('fehlende Angaben werden benannt, nicht erfunden', () => {
    const t = terminalPlan({ id: 'b', name: 'UV', circuits: [C({ id: 'x', nr: '', name: 'Garage', area: NaN })] });
    expect(t.rows[0].area).toBe('–');
    expect(t.notes.join(' ')).toMatch(/Ohne Betriebsmittelkennzeichen/);
    expect(t.notes.join(' ')).toMatch(/Querschnitt fehlt/);
  });
});
