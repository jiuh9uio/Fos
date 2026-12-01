import { describe, expect, it } from 'vitest';
import { balance, circuitCurrent, fixAssignment, neutralCurrent, rcdGroups, type DbCircuit } from './distribution';

let n = 0;
const C = (x: Partial<DbCircuit>): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5, ...x });

describe('Verteiler: Lastverteilung', () => {
  it('Ströme: 2300 W einphasig = 10 A; 11 kW Drehstrom = 15,9 A je Außenleiter', () => {
    expect(circuitCurrent({ kind: '1', power: 2300 })).toBeCloseTo(10, 9);
    expect(circuitCurrent({ kind: '3', power: 11000 })).toBeCloseTo(11000 / (Math.sqrt(3) * 400), 9);
    expect(circuitCurrent({ kind: '1', power: NaN })).toBeNaN();
  });
  it('Neutralleiterstrom: symmetrisch 0, nur ein Außenleiter = dessen Strom, zwei gleich = Differenz', () => {
    expect(neutralCurrent(10, 10, 10)).toBeCloseTo(0, 9);
    expect(neutralCurrent(10, 0, 0)).toBeCloseTo(10, 9);
    expect(neutralCurrent(13, 13, 8)).toBeCloseTo(5, 9);
  });
  it('automatisch: größte zuerst auf den am wenigsten belasteten Außenleiter, bei Gleichstand L1 vor L2 vor L3', () => {
    const list = [C({ power: 1000 }), C({ power: 3000 }), C({ power: 2000 }), C({ power: 2000 })];
    const b = balance(list);
    expect(list.map((c) => b.assigned[c.id])).toEqual(['L2', 'L1', 'L2', 'L3']);
    expect(b.phases.map((p) => p.power)).toEqual([3000, 3000, 2000]);
    expect(b.spread).toBeCloseTo(1000 / 230, 9);
    expect(b.neutral).toBeCloseTo(1000 / 230, 9);
    expect(b.totalPower).toBe(8000);
  });
  it('fest zugeordnete und Drehstrom-Kreise zählen vor der automatischen Verteilung', () => {
    const list = [C({ kind: '3', power: 6000 }), C({ phase: 'L1', power: 2300 }), C({ power: 2300 }), C({ power: 2300 })];
    const b = balance(list);
    expect(b.assigned[list[2].id]).toBe('L2'); expect(b.assigned[list[3].id]).toBe('L3');
    expect(b.phases.map((p) => p.current)).toEqual([0, 1, 2].map(() => expect.closeTo(6000 / (Math.sqrt(3) * 400) + 10, 9)));
    expect(b.phases.map((p) => p.power)).toEqual([4300, 4300, 4300]);
    expect(b.neutral).toBeCloseTo(0, 9);
    expect(b.assigned[list[0].id]).toBeUndefined();
  });
  it('Hinweise: Betriebsstrom über dem Nennstrom, fehlende Leistung', () => {
    const list = [C({ power: 4000, rated: 16 }), C({ power: NaN }), C({ power: 3680, rated: 16 })];
    const b = balance(list);
    expect(b.issues.map((x) => x.kind)).toEqual(['warn', 'info']);
    expect(b.issues[0].text).toContain('17,4 A'); expect(b.issues[0].text).toContain('B16');
  });
  it('RCD-Gruppen alphabetisch, „ohne RCD“ zuletzt; Zuordnung festschreiben', () => {
    const list = [C({ rcd: 'FI 2' }), C({ rcd: '' }), C({ rcd: 'FI 1' }), C({ rcd: 'FI 1 ' })];
    expect(rcdGroups(list).map((g) => [g.rcd, g.circuits.length])).toEqual([['FI 1', 2], ['FI 2', 1], ['', 1]]);
    const fixed = fixAssignment([C({ power: 500 }), C({ kind: '3', power: 3000 })]);
    expect(fixed[0].phase).toBe('L1'); expect(fixed[1].phase).toBe('auto');
  });
});
