import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { useState } from 'react';
import { clampYaw, wallFaces } from '../ui/Wall3D';
import { WALL_DEFAULTS, WallPlanner, type WallState } from '../modules/WallPlanner';

afterEach(cleanup);
function Host() { const [s, setS] = useState<WallState>(WALL_DEFAULTS); return <WallPlanner s={s} set={(p) => setS((o) => ({ ...o, ...p }))} />; }

describe('Wand in 3D', () => {
  const piece = { pts: [{ x: 0, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 300 }, { x: 0, y: 300 }], fill: '#ccc' };
  const hole = { x: 300, y: 0, w: 885, h: 2010, kind: 'tuer' as const };
  it('malt Boden, Wand, Stücke und Öffnungen in dieser Reihenfolge', () => {
    const f = wallFaces(3000, 2500, [piece], [hole], 0);
    expect(f.map((x) => x.key)).toEqual(['floor', 'wall', 'p0', 'o0']);
  });
  it('von vorn: Wand ist so breit wie eingegeben, oben liegt oben', () => {
    const wall = wallFaces(3000, 2500, [], [], 0).find((x) => x.key === 'wall')!;
    expect(wall.pts[1][0] - wall.pts[0][0]).toBeCloseTo(3000);
    expect(wall.pts[2][1]).toBeLessThan(wall.pts[1][1]); // Oberkante weiter oben im Bild
  });
  it('zeigt je nach Blickrichtung die linke oder rechte Nachbarwand', () => {
    const side = (yaw: number) => wallFaces(3000, 2500, [], [], yaw).find((x) => x.key === 'side')!;
    const wall = wallFaces(3000, 2500, [], [], 0.5).find((x) => x.key === 'wall')!;
    expect(side(0.5).pts[0]).toEqual(wall.pts[0]);   // links: hängt an der linken Wandkante
    expect(wallFaces(3000, 2500, [], [], 0).some((x) => x.key === 'side')).toBe(false);
    expect(side(-0.5).pts[0][0]).toBeGreaterThan(side(0.5).pts[0][0]);
  });
  it('Öffnung höher als die Wand wird gekappt, Drehung ist begrenzt', () => {
    const o = wallFaces(3000, 1000, [], [{ ...hole, h: 5000 }], 0).find((x) => x.key === 'o0')!;
    const wall = wallFaces(3000, 1000, [], [], 0).find((x) => x.key === 'wall')!;
    expect(o.pts[2][1]).toBeCloseTo(wall.pts[2][1]);
    expect(clampYaw(9)).toBeLessThan(1); expect(clampYaw(-9)).toBeGreaterThan(-1);
  });
  it('Wandplaner: vier Schritte, 3D-Modell mit allen Stücken in Schritt 4', () => {
    const { container } = render(<Host />);
    const pane = (n: number) => container.querySelector(`[data-wall-pane="${n}"]`)!;
    expect(pane(1).className).toBe('area-on');
    fireEvent.click(pane(1).querySelector('[data-wall-next]')!);
    expect(pane(2).className).toBe('area-on');
    fireEvent.click(container.querySelector('[data-wall-step="4"]')!);
    expect(pane(4).className).toBe('area-on');
    const in2d = pane(4).querySelectorAll('svg.tile-svg [data-piece]').length;
    expect(in2d).toBeGreaterThan(5);
    expect(pane(4).querySelectorAll('[data-wall3d] .p3-piece').length).toBe(in2d);
    expect(pane(4).querySelectorAll('[data-wall3d] .w3-hole.tuer').length).toBe(1);
  });
});
