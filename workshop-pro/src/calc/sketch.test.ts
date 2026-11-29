import { describe, expect, it } from 'vitest';
import { surveyPolygon } from './roomSurvey';
import { checkRoom, closingWall, interiorAngles, nextPoint, rectRoom, roomArea, roomPerimeter, setCornerAngle, setWallLength, sketchToPlan, snapPoint, wallsOf } from './sketch';
import { planGeometry } from './floorplan';

const close = (a: number, b: number, t = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(t);

describe('Grundriss: Wände und Winkel', () => {
  it('Rechteck 4 × 3 m: Wände, 90°-Ecken, Fläche, Umfang – in beiden Umlaufrichtungen', () => {
    const r = rectRoom(0, 0, 4000, 3000);
    expect(wallsOf(r).map((w) => Math.round(w.length))).toEqual([4000, 3000, 4000, 3000]);
    expect(interiorAngles(r)).toEqual([90, 90, 90, 90]);
    expect(interiorAngles([...r].reverse())).toEqual([90, 90, 90, 90]);
    expect(roomArea(r)).toBe(12e6);
    expect(roomPerimeter(r)).toBe(14000);
  });
  it('L-Raum: eine einspringende Ecke mit 270°', () => {
    const L = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 2000 }, { x: 2000, y: 2000 }, { x: 2000, y: 4000 }, { x: 0, y: 4000 }];
    const a = interiorAngles(L);
    expect(a.filter((x) => x === 270).length).toBe(1);
    expect(a.reduce((s, x) => s + x, 0)).toBe((6 - 2) * 180);
    expect(roomArea(L)).toBe(12e6);
  });
  it('schräge Wand (Raum verjüngt sich): Winkel 45°/135°', () => {
    const t = [{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 6000, y: 1000 }, { x: 6000, y: 3000 }, { x: 0, y: 3000 }];
    expect(interiorAngles(t)).toEqual([90, 135, 135, 90, 90]);
  });
  it('Wandlänge ändern: folgende Ecken rücken nach, Winkel bleiben', () => {
    const r = setWallLength(rectRoom(0, 0, 4000, 3000), 0, 4500);
    expect(wallsOf(r).map((w) => Math.round(w.length))).toEqual([4500, 3000, 4500, 3000]);
    expect(interiorAngles(r)).toEqual([90, 90, 90, 90]);
    const s = setWallLength(rectRoom(0, 0, 4000, 3000), 3, 2500); // Schlusswand
    close(wallsOf(s)[3].length, 2500);
    expect(interiorAngles(s)).toEqual([90, 90, 90, 90]);
    // L-Raum: der Flügel wandert mit
    const L = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 2000 }, { x: 2000, y: 2000 }, { x: 2000, y: 4000 }, { x: 0, y: 4000 }];
    const L2 = setWallLength(L, 0, 5000);
    expect(wallsOf(L2).map((w) => Math.round(w.length))).toEqual([5000, 2000, 3000, 2000, 2000, 4000]);
    expect(() => setWallLength(r, 0, 0)).toThrow();
  });
  it('Winkel an einer Ecke ändern: Ecken danach drehen mit', () => {
    const r = setCornerAngle(rectRoom(0, 0, 4000, 3000), 1, 100);
    close(interiorAngles(r)[1], 100, 0.11);
    close(wallsOf(r)[1].length, 3000);
    const ccwRoom = [...rectRoom(0, 0, 4000, 3000)].reverse();
    close(interiorAngles(setCornerAngle(ccwRoom, 1, 120))[1], 120, 0.11);
  });
  it('Wand für Wand: 4 m geradeaus, 90° rechts 3 m, 90° rechts 4 m → Schlusswand 3 m', () => {
    let p = [{ x: 0, y: 0 }];
    p = [...p, nextPoint(p, 4000, 0)];
    p = [...p, nextPoint(p, 3000, 90)];
    p = [...p, nextPoint(p, 4000, 90)];
    close(p[3].x, 0, 1e-6); close(p[3].y, 3000, 1e-6);
    close(closingWall(p)!.length, 3000, 1e-6);
    expect(() => nextPoint(p, 0, 0)).toThrow();
  });
  it('Fang: 15°-Raster und cm, Magnet auf Ecken', () => {
    const s = snapPoint({ x: 2003, y: 52 }, { x: 0, y: 0 });
    close(s.y, 0, 1e-9); expect(s.x).toBe(2000);
    expect(snapPoint({ x: 1990, y: 20 }, { x: 0, y: 0 }, { magnets: [{ x: 2000, y: 0 }], magnetTol: 50 })).toEqual({ x: 2000, y: 0 });
    expect(snapPoint({ x: 123, y: 77 }, null)).toEqual({ x: 100, y: 100 });
    // Flucht: senkrechte Wand endet auf Höhe einer anderen Ecke
    expect(snapPoint({ x: 795, y: 6530 }, { x: 3200, y: 6530 }, { magnets: [{ x: 800, y: 5100 }], magnetTol: 60 })).toEqual({ x: 800, y: 6530 });
  });
  it('Prüfung: zu wenig Ecken, verknotet', () => {
    expect(checkRoom([{ x: 0, y: 0 }, { x: 1, y: 0 }])).toHaveLength(1);
    expect(checkRoom([{ x: 0, y: 0 }, { x: 1000, y: 1000 }, { x: 1000, y: 0 }, { x: 0, y: 1000 }]).join()).toContain('kreuzen');
    expect(checkRoom(rectRoom(0, 0, 3000, 3000))).toEqual([]);
  });
  it('als Grundriss für die Rechner: Fläche bleibt gleich', () => {
    const t = [{ x: 1000, y: 500 }, { x: 6000, y: 500 }, { x: 7000, y: 1500 }, { x: 7000, y: 3500 }, { x: 1000, y: 3500 }];
    const g = planGeometry(sketchToPlan({ id: 's', name: 'Flur', pts: t, height: 2500 }), 0);
    close(g.area, roomArea(t), 1);
    close(g.perimeter, roomPerimeter(t), 1);
  });
});

import { autoFlips, emptySurvey, reflexCorners, SURVEY_SHAPES, surveySteps } from './roomSurvey';
describe('Geführtes Aufmaß', () => {
  it('Reihenfolge: Wände rundherum, Diagonalen ab A, Kontrolle beim Viereck, dann Höhe', () => {
    expect(surveySteps(4).map((s) => s.label)).toEqual(['Wand von A nach B', 'Wand von B nach C', 'Wand von C nach D', 'Wand von D nach A', 'Schräg durch den Raum: von A nach C', 'Kontrolle: von B nach D', 'Raumhöhe']);
    expect(surveySteps(6).filter((s) => s.kind === 'diag').map((s) => s.to)).toEqual([2, 3, 4]);
  });
  it('L-Form: die nach innen zeigende Ecke wird von selbst richtig gelegt', () => {
    const L = SURVEY_SHAPES.find((x) => x.id === 'l')!.pts;
    expect(reflexCorners(L)).toEqual([3]);
    const s = emptySurvey(6);
    // Maße des Beispielraums
    s.walls = L.map((p, i) => Math.round(Math.hypot(L[(i + 1) % 6].x - p.x, L[(i + 1) % 6].y - p.y)));
    s.diags = [2, 3, 4].map((k) => Math.round(Math.hypot(L[k].x, L[k].y)));
    const t = autoFlips(s, [3])!;
    const r = surveyPolygon(t);
    expect(Math.round(r.area / 1e4) / 100).toBe(12.96);
    expect(r.angles.filter((a) => a > 180)).toHaveLength(1);
  });
});
