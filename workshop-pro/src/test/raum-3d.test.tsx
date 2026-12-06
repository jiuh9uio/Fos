import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FloorPlanner } from '../modules/FloorPlanner';
import { WALL_DEFAULTS } from '../modules/WallPlanner';
import type { PlanShape } from '../ui/Plan3D';
import { orientWalls, roomFaces } from '../ui/Room3D';

const sq = (w: number, d: number) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: d }, { x: 0, y: d }];
const square: PlanShape = { floors: [sq(4000, 3000)], walls: sq(4000, 3000).map((p, i, a) => [p, a[(i + 1) % a.length]] as [typeof p, typeof p]), height: 2500 };

describe('Ganzer Raum in 3D', () => {
  beforeEach(() => localStorage.clear());
  it('richtet Wände so aus, wie man sie von innen sieht, und fasst Teilstücke zusammen', () => {
    const w = orientWalls(square);
    expect(w).toHaveLength(4);
    // obere Wand (y = 0): von innen gesehen liegt links x = 0
    const top = w.find((x) => x.a.y === 0 && x.b.y === 0)!;
    expect([top.a.x, top.b.x, top.n.y]).toEqual([0, 4000, 1]);
    // untere Wand: von innen gesehen läuft sie von rechts (x = 4000) nach links
    const bottom = w.find((x) => x.a.y === 3000 && x.b.y === 3000)!;
    expect([bottom.a.x, bottom.b.x]).toEqual([4000, 0]);
    // dieselbe obere Wand in zwei Teilstücken → eine Wand mit voller Länge
    const split: PlanShape = { ...square, walls: [[{ x: 0, y: 0 }, { x: 2500, y: 0 }], [{ x: 2500, y: 0 }, { x: 4000, y: 0 }], ...square.walls.slice(1)] };
    const merged = orientWalls(split);
    expect(merged).toHaveLength(4);
    expect(merged.find((x) => x.a.y === 0 && x.b.y === 0)!.length).toBe(4000);
  });

  it('lässt die Wände vor dem Betrachter weg und zeichnet den Boden zuerst', () => {
    const walls = orientWalls(square);
    const { faces, hidden, labels } = roomFaces(square, walls, [], [{ pts: sq(600, 600), fill: '#ccc' }], -Math.PI / 4, 0.5);
    expect(hidden).toHaveLength(2);
    expect(faces.filter((f) => f.cls === 'r3-wall')).toHaveLength(2);
    expect(faces.filter((f) => f.cls === 'r3-curb')).toHaveLength(2);
    expect(faces[0].cls).toBe('r3-floor');
    expect(labels.map((l) => l.text.replace(/Wand \d · /, '')).sort()).toEqual(['3,00 m', '4,00 m']);
    expect(labels.every((l) => /^Wand \d · /.test(l.text))).toBe(true);
    // einmal ganz herum: es sind nie alle und nie keine Wände zu sehen
    for (let y = 0; y < 6.3; y += 0.4) { const h = roomFaces(square, walls, [], [], y, 0.5).hidden.length; expect(h).toBeGreaterThan(0); expect(h).toBeLessThan(4); }
  });

  it('Tür sitzt auf der gewählten Wand an der richtigen Stelle (Abstand von links)', () => {
    const walls = orientWalls(square), top = walls.findIndex((x) => x.a.y === 0 && x.b.y === 0);
    const covers = walls.map((_, i) => (i === top ? { pieces: [], holes: [{ x: 0, y: 0, w: 1000, h: 2000, kind: 'tuer' as const }] } : undefined));
    const f = roomFaces(square, walls, covers, [], 0, 0.5).faces;
    const hole = f.find((x) => x.cls.startsWith('r3-hole'))!, wall = f.find((x) => x.key === `w${top}`)!;
    // linke untere Ecke der Tür = linke untere Ecke der Wand
    expect(hole.pts[0][0]).toBeCloseTo(wall.pts[0][0]);
    expect(hole.pts[0][1]).toBeCloseTo(wall.pts[0][1]);
  });

  it('im Bodenplaner: aufklappen zeigt den Raum, Wände lassen sich ab- und zuschalten', () => {
    const { container } = render(<MemoryRouter><FloorPlanner wall={WALL_DEFAULTS} /></MemoryRouter>);
    const box = container.querySelector('[data-floor3d]') as HTMLDetailsElement;
    expect(container.querySelector('[data-room3d]')).toBeNull(); // zugeklappt wird nichts gerechnet
    box.open = true; fireEvent(box, new Event('toggle'));
    expect(container.querySelectorAll('[data-room3d] .r3-fp').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-room3d] .r3-wp').length).toBeGreaterThan(0);
    expect(container.querySelector('[data-room3d] .r3-hole')).toBeNull();
    fireEvent.click(container.querySelector('[data-room3d-wallrow="0"] [data-room3d-add="tuer"]')!);
    expect(container.querySelector('[data-room3d] .r3-hole')).toBeTruthy();
    fireEvent.click(container.querySelector('[data-room3d-walls]')!);
    expect(container.querySelectorAll('[data-room3d] .r3-wp').length).toBe(0);
    expect(container.querySelectorAll('[data-room3d] .r3-wall').length).toBeGreaterThan(0);
  });

  it('Türen und Fenster je Wand; Schritt 3 zählt das Material aller Wände zusammen', () => {
    const { container } = render(<MemoryRouter><FloorPlanner wall={WALL_DEFAULTS} /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-floor-step="3"]')!);
    const need = () => Number(container.querySelector('[data-room-walls-need]')!.textContent);
    const rows = [...container.querySelectorAll('[data-room-wall-row]')];
    expect(rows.length).toBeGreaterThanOrEqual(4);
    // Summe = Summe der Zeilen
    expect(rows.reduce((a, r) => a + Number(r.lastElementChild!.textContent), 0)).toBe(need());
    const before = need();
    const box = container.querySelector('[data-floor3d]') as HTMLDetailsElement;
    box.open = true; fireEvent(box, new Event('toggle'));
    fireEvent.click(container.querySelector('[data-room3d-wallrow="0"] [data-room3d-add="tuer"]')!);
    fireEvent.click(container.querySelector('[data-room3d-wallrow="2"] [data-room3d-add="fenster"]')!);
    expect(container.querySelectorAll('[data-room3d-holes] .r3-hole-row')).toHaveLength(2);
    expect(need()).toBeLessThan(before); // Öffnungen werden abgezogen
    // eine Öffnung, die nicht in die Wand passt, wird als Fehler an dieser Wand gemeldet, nicht verschwiegen
    const x = container.querySelector('[data-room3d-wallrow="0"] .r3-hole-row input') as HTMLInputElement;
    fireEvent.change(x, { target: { value: '99999' } });
    expect(container.querySelector('[data-room3d-wallrow="0"]')!.textContent).toMatch(/Wand 1: .*liegt nicht ganz in der Wand/);
  });
});
