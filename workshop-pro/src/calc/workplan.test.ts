import { describe, expect, it } from 'vitest';
import { buildPlan, holePositions, parseProgramFile, programFile, type Op, type WorkPart } from './workplan';

const part: WorkPart = { length: 800, width: 400, thickness: 19 };

describe('Werkstückprogramm', () => {
  it('Lochreihe: Positionen im Raster', () => {
    const op: Op = { id: 'a', type: 'lochreihe', axis: 'y', x: 37, y: 64, spacing: 32, count: 5, d: 5, depth: 13 };
    expect(holePositions(op)).toEqual([{ x: 37, y: 64 }, { x: 37, y: 96 }, { x: 37, y: 128 }, { x: 37, y: 160 }, { x: 37, y: 192 }]);
    const p = buildPlan(part, [op]);
    expect(p.errors).toEqual([]);
    expect(p.steps[0].positions).toHaveLength(5);
    expect(p.steps[0].settings.find((s) => s.label === 'Letztes Loch')!.text).toBe('X 37 / Y 192 mm');
  });

  it('Reihenfolge: Falz, Nut, Tasche, dann Bohrungen nach Durchmesser; Werkzeugwechsel nur bei neuem Werkzeug', () => {
    const ops: Op[] = [
      { id: 'b8', type: 'bohrung', x: 100, y: 100, d: 8, depth: 0 },
      { id: 'b5', type: 'bohrung', x: 200, y: 100, d: 5, depth: 12 },
      { id: 'n', type: 'nut', axis: 'x', pos: 20, width: 8, depth: 8, from: 0, to: 0 },
      { id: 'r5', type: 'lochreihe', axis: 'x', x: 50, y: 300, spacing: 32, count: 3, d: 5, depth: 12 },
      { id: 'f', type: 'falz', edge: 'hinten', width: 10, depth: 9 },
      { id: 't', type: 'tasche', x: 300, y: 150, w: 120, h: 60, depth: 10, toolD: 12 },
    ];
    const p = buildPlan(part, ops);
    expect(p.errors).toEqual([]);
    expect(p.steps.map((s) => s.opId)).toEqual(['f', 'n', 't', 'b5', 'r5', 'b8']);
    expect(p.steps.map((s) => s.toolChange)).toEqual([true, true, true, true, false, true]);
    expect(p.steps[5].settings[0].text).toBe('durchgehend (19 mm)');
    expect(p.steps[0].settings.find((s) => s.label === 'Reststärke')!.text).toBe('10 mm');
    expect(p.steps[2].settings.find((s) => s.label === 'Fräsermitte fährt')!.text).toBe('X 306 bis 414 / Y 156 bis 204 mm');
  });

  it('Formen entsprechen den Eingaben', () => {
    const p = buildPlan(part, [{ id: 'n', type: 'nut', axis: 'y', pos: 100, width: 6, depth: 5, from: 50, to: 350 }, { id: 'f', type: 'falz', edge: 'rechts', width: 12, depth: 6 }]);
    expect(p.steps.find((s) => s.opId === 'n')!.shapes).toEqual([{ kind: 'rect', x: 100, y: 50, w: 6, h: 300 }]);
    expect(p.steps.find((s) => s.opId === 'f')!.shapes).toEqual([{ kind: 'rect', x: 788, y: 0, w: 12, h: 400 }]);
  });

  it('meldet Bearbeitungen außerhalb des Werkstücks oder tiefer als die Stärke', () => {
    const bad: Op[] = [
      { id: '1', type: 'bohrung', x: 2, y: 100, d: 8, depth: 5 },
      { id: '2', type: 'bohrung', x: 100, y: 100, d: 8, depth: 25 },
      { id: '3', type: 'lochreihe', axis: 'x', x: 50, y: 50, spacing: 32, count: 30, d: 5, depth: 10 },
      { id: '4', type: 'nut', axis: 'x', pos: 395, width: 8, depth: 8, from: 0, to: 0 },
      { id: '5', type: 'nut', axis: 'x', pos: 20, width: 8, depth: 19, from: 0, to: 0 },
      { id: '6', type: 'tasche', x: 700, y: 100, w: 120, h: 60, depth: 10, toolD: 12 },
      { id: '7', type: 'tasche', x: 100, y: 100, w: 10, h: 60, depth: 10, toolD: 12 },
      { id: '8', type: 'lochreihe', axis: 'x', x: 50, y: 50, spacing: 4, count: 3, d: 5, depth: 10 },
    ];
    const p = buildPlan(part, bad);
    expect(p.steps).toEqual([]);
    expect(p.errors).toHaveLength(8);
    expect(p.errors[2]).toContain('letztes Loch');
  });

  it('Programmdatei: Export und Import ergeben dieselben Bearbeitungen; fremde Dateien werden abgelehnt', () => {
    const ops: Op[] = [{ id: 'x', type: 'bohrung', x: 10, y: 20, d: 5, depth: 0 }, { id: 'y', type: 'falz', edge: 'vorn', width: 10, depth: 5 }];
    const back = parseProgramFile(programFile([{ name: 'Seite links', note: 'Test', part, ops }]));
    expect(back).toHaveLength(1);
    expect(back[0].part).toEqual(part);
    expect(back[0].ops.map(({ id: _id, ...r }) => r)).toEqual(ops.map(({ id: _id, ...r }) => r));
    expect(() => parseProgramFile('{"format":"anders"}')).toThrow();
    expect(() => parseProgramFile('kein json')).toThrow();
    expect(() => parseProgramFile(JSON.stringify({ format: 'workshop-pro-programm', programs: [{ name: 'A', part, ops: [{ type: 'bohrung', x: 1, y: 2, d: 5 }] }] }))).toThrow(/depth/);
  });
});
