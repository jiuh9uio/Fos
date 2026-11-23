import { describe, expect, it } from 'vitest';
import { CalcError } from '../core/num';
import { boxesArea } from './flooring';
import { PLAN_TEMPLATES, planGeometry, supportPoints, type FloorPlan } from './floorplan';
import { layPattern, PATTERNS } from './parquet';

const rect: FloorPlan = { rooms: [{ id: 'a', name: 'Raum', x: 0, y: 0, w: 4000, h: 3000 }], cutouts: [] };
const disjoint = (boxes: { x0: number; y0: number; x1: number; y1: number }[]) => {
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1e-6 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1e-6) return false;
  }
  return true;
};

describe('Grundriss', () => {
  it('Rechteck: Fläche, Umfang, Randfuge', () => {
    const g = planGeometry(rect, 10);
    expect(g.area).toBe(12e6);
    expect(g.perimeter).toBe(14000);
    expect(g.netArea).toBeCloseTo(3980 * 2980, 3);
    expect(g.boxes).toEqual([{ x0: 10, y0: 10, x1: 3990, y1: 2990 }]);
  });

  it('L-Form aus Raum minus Ecke: Fläche, Umfang und Fuge an der Innenecke', () => {
    const l = PLAN_TEMPLATES.find((t) => t.key === 'l')!.plan;
    const g = planGeometry(l, 10);
    expect(g.area).toBe(4800 * 3600 - 1200 * 1200);
    expect(g.perimeter).toBe(2 * (4800 + 3600)); // Einsprung ändert den Umfang nicht
    // Außen rundum 10 mm weniger; die Ecke verschiebt sich um 10 mm nach innen und bleibt 1200 × 1200
    expect(g.netArea).toBeCloseTo(4780 * 3580 - 1200 * 1200, 3);
    expect(disjoint(g.boxes)).toBe(true);
  });

  it('zwei aneinanderstoßende Räume ergeben eine Fläche ohne Fuge an der Stoßkante', () => {
    const two: FloorPlan = { rooms: [{ id: 'a', name: 'A', x: 0, y: 0, w: 3000, h: 2000 }, { id: 'b', name: 'B', x: 3000, y: 0, w: 2000, h: 2000 }], cutouts: [] };
    const g = planGeometry(two, 10);
    expect(g.area).toBe(10e6);
    expect(g.perimeter).toBe(14000);
    expect(g.netArea).toBeCloseTo(4980 * 1980, 3);
  });

  it('überlappende Räume werden nicht doppelt gezählt; Aussparung in der Mitte vergrößert den Umfang', () => {
    const over: FloorPlan = { rooms: [{ id: 'a', name: 'A', x: 0, y: 0, w: 3000, h: 2000 }, { id: 'b', name: 'B', x: 2000, y: 0, w: 2000, h: 2000 }], cutouts: [{ id: 'c', name: 'Säule', x: 1000, y: 800, w: 400, h: 400 }] };
    const g = planGeometry(over, 0);
    expect(g.area).toBe(4000 * 2000 - 160000);
    expect(g.perimeter).toBe(12000 + 1600);
    expect(disjoint(g.rawBoxes)).toBe(true);
    expect(boxesArea(g.rawBoxes)).toBe(g.area);
  });

  it('weist leere oder unsinnige Pläne zurück', () => {
    expect(() => planGeometry({ rooms: [], cutouts: [] }, 10)).toThrow(CalcError);
    expect(() => planGeometry({ rooms: [{ id: 'a', name: 'A', x: 0, y: 0, w: 0, h: 10 }], cutouts: [] }, 0)).toThrow(CalcError);
    expect(() => planGeometry({ rooms: rect.rooms, cutouts: [{ id: 'c', name: 'Alles', x: -1, y: -1, w: 9000, h: 9000 }] }, 0)).toThrow(CalcError);
    expect(() => planGeometry(rect, 2000)).toThrow(CalcError);
  });

  it('alle Vorlagen und alle Muster: Belag deckt die Verlegefläche genau', () => {
    for (const t of PLAN_TEMPLATES) {
      const g = planGeometry(t.plan, 8);
      expect(disjoint(g.boxes), t.key).toBe(true);
      for (const p of PATTERNS) {
        const r = layPattern({ pattern: p.id, room: { length: 1, width: 1, cutLength: 0, cutWidth: 0 }, gap: 0, boxes: g.boxes, plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, offsetX: 13, offsetY: 7, wastePercent: 10 });
        expect(r.warnings, `${t.key} ${p.id}`).toEqual([]);
        expect(r.laidArea).toBeCloseTo(g.netArea, 0);
      }
    }
  });

  it('Stelzlager: 2 × 2 Platten brauchen 9 Auflagepunkte, mit Mittellager 13', () => {
    const g = planGeometry({ rooms: [{ id: 'a', name: 'T', x: 0, y: 0, w: 1200, h: 1200 }], cutouts: [] }, 0);
    const r = layPattern({ pattern: 'parallel', room: { length: 1, width: 1, cutLength: 0, cutWidth: 0 }, gap: 0, boxes: g.boxes, plankLength: 600, plankWidth: 600, direction: 'laenge', diagonal: false, offsetX: 300, offsetY: 300, wastePercent: 0 });
    expect(r.full).toBe(4);
    expect(supportPoints(r.pieces, g.boxes, false)).toHaveLength(9);
    expect(supportPoints(r.pieces, g.boxes, true)).toHaveLength(13);
  });

  it('Stelzlager bei Zuschnitten: Lager auch am Rand der Fläche', () => {
    const g = planGeometry({ rooms: [{ id: 'a', name: 'T', x: 0, y: 0, w: 900, h: 600 }], cutouts: [] }, 0);
    // Raster so gelegt, dass eine ganze Platte links und ein 300-mm-Zuschnitt rechts liegt
    const r = layPattern({ pattern: 'parallel', room: { length: 1, width: 1, cutLength: 0, cutWidth: 0 }, gap: 0, boxes: g.boxes, plankLength: 600, plankWidth: 600, direction: 'laenge', diagonal: false, offsetX: -150, offsetY: 0, wastePercent: 0 });
    expect(r.full).toBe(1);
    expect(r.cut).toBe(1);
    expect(supportPoints(r.pieces, g.boxes, false)).toHaveLength(6);
  });
});
