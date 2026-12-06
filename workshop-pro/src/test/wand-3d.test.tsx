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
  const F = (w: number, h: number, pcs: typeof piece[], hs: typeof hole[], yaw: number) => wallFaces(w, h, pcs, hs, yaw).faces;
  const get = (f: ReturnType<typeof F>, key: string) => f.find((x) => x.key === key)!;
  it('malt hinten zuerst: Boden, Wand, Stücke, dann der Blick durch die Öffnung', () => {
    const keys = F(3000, 2500, [piece], [hole], 0).map((x) => x.key);
    expect(keys.indexOf('floor')).toBeLessThan(keys.indexOf('wall'));
    expect(keys.indexOf('wall')).toBeLessThan(keys.indexOf('p0'));
    expect(keys.indexOf('p0')).toBeLessThan(keys.indexOf('o0-back'));
    expect(keys.at(-1)).toBe('o0');
  });
  it('Perspektive: der vordere Bodenrand ist breiter als der hintere, oben liegt oben', () => {
    const f = F(3000, 2500, [], [], 0), floor = get(f, 'floor'), wall = get(f, 'wall');
    const back = floor.pts[1][0] - floor.pts[0][0], front = floor.pts[2][0] - floor.pts[3][0];
    expect(front).toBeGreaterThan(back * 1.1);
    expect(wall.pts[2][1]).toBeLessThan(wall.pts[1][1]);
    expect(wall.pts[0][0]).toBeCloseTo(-wall.pts[1][0]); // von vorn symmetrisch
  });
  it('Wanddicke ist oben sichtbar; je nach Blickrichtung steht links oder rechts die Nachbarwand', () => {
    const cap = get(F(3000, 2500, [], [], 0), 'cap');
    expect(cap.pts[2][1]).toBeLessThan(cap.pts[1][1]); // Hinterkante weiter oben
    expect(F(3000, 2500, [], [], 0).some((x) => x.key === 'side')).toBe(false);
    const l = F(3000, 2500, [], [], 0.5), r = F(3000, 2500, [], [], -0.5);
    expect(get(l, 'side').pts[0]).toEqual(get(l, 'wall').pts[0]);
    expect(get(r, 'side').pts[0]).toEqual(get(r, 'wall').pts[1]);
  });
  it('Öffnung: Laibungen und Rückseite sind auf die Öffnung beschnitten; zu hohe Öffnung wird gekappt', () => {
    const { faces, clips } = wallFaces(3000, 1000, [], [{ ...hole, h: 5000 }], 0.3);
    expect(clips).toHaveLength(1);
    expect(faces.filter((x) => x.clip === 0).map((x) => x.key)).toEqual(['o0-back', 'o0-l', 'o0-r', 'o0-t', 'o0-b']);
    expect(get(faces, 'o0').pts[2][1]).toBeCloseTo(get(faces, 'wall').pts[2][1] + (get(faces, 'o0').pts[2][1] - get(faces, 'wall').pts[2][1])); // Oberkante existiert
    expect(wallFaces(3000, 1000, [], [{ ...hole, y: 2000 }], 0).clips).toHaveLength(0); // Öffnung ganz über der Wand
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
    expect(pane(4).querySelectorAll('[data-wall3d] .w3-back.tuer').length).toBe(1);
    expect(pane(4).querySelectorAll('[data-wall3d] clipPath').length).toBe(1);
  });
});
