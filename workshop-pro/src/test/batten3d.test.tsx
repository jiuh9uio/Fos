import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Batten3D } from '../modules/Batten3D';
import { layoutBattens, type BattenCommon, type Wall } from '../calc/battens';
import { setLite } from '../ui/renderMode';

afterEach(() => { cleanup(); setLite(false); });

const c: BattenCommon = { panelDir: 'senkrecht', battenT: 24, battenB: 48, spacing: 500, endGap: 0, minPiece: 100, counter: false, counterSpacing: 600, fixSpacing: 600, fixEnd: 100, maxLength: 4000 };
const walls: Wall[] = [
  { id: 'a', name: 'Wand 1', width: 3000, height: 2500, openings: [{ id: 'd', kind: 'tuer', width: 1000, height: 2100, x: 1000, y: 0 }] },
  { id: 'b', name: 'Wand 2', width: 2000, height: 2500, openings: [], join: 'innen' },
  { id: 'c', name: '', width: 1500, height: 2500, openings: [], join: 'gerade' },
];
const layouts = (cc = c) => walls.map((w) => layoutBattens({ ...cc, width: w.width, height: w.height, openings: w.openings }));

describe('3D-Skizze der Wände', () => {
  it('eine Wandfläche je Wand, Latten als Streifen, Beschriftung', () => {
    setLite(true);
    const { container } = render(<Batten3D walls={walls} layouts={layouts()} battenT={24} initialYaw={-30} />);
    expect(container.querySelectorAll('[data-wall3d]')).toHaveLength(3);
    // Wand 1 hat eine Tür → Fläche mit Loch (zwei Teilpfade)
    expect(container.querySelector('[data-wall3d="0"]')!.getAttribute('d')!.match(/M/g)).toHaveLength(2);
    expect(container.querySelectorAll('[data-strip="trag"]').length).toBeGreaterThan(10);
    expect([...container.querySelectorAll('[data-label3d]')].map((t) => t.textContent)).toEqual([
      expect.stringMatching(/^Wand 1/), expect.stringMatching(/^Wand 2/), expect.stringMatching(/^Wand 3/),
    ]);
  });
  it('Drehen ändert die Projektion (Knöpfe ±30°)', () => {
    setLite(true);
    const { container } = render(<Batten3D walls={walls} layouts={layouts()} battenT={24} />);
    const svg = container.querySelector('svg.bt3-svg')!;
    const before = container.querySelector('[data-wall3d="0"]')!.getAttribute('d');
    expect(svg.getAttribute('data-yaw')).toBe('-30.0');
    fireEvent.click(screen.getByRole('button', { name: 'Nach rechts drehen' }));
    expect(svg.getAttribute('data-yaw')).toBe('0.0');
    const after = container.querySelector('[data-wall3d="0"]')!.getAttribute('d');
    expect(after).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Nach links drehen' }));
    expect(container.querySelector('[data-wall3d="0"]')!.getAttribute('d')).toBe(before);
  });
  it('Ziehen dreht ebenfalls', () => {
    setLite(true);
    const { container } = render(<Batten3D walls={walls} battenT={24} />);
    const svg = container.querySelector('svg.bt3-svg')!;
    fireEvent.pointerDown(svg, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 200, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(svg.getAttribute('data-yaw')).toBe('10.0');
  });
  it('wahre Winkel: frontal gesehen sind Wandkanten waagerecht/senkrecht und maßstäblich', () => {
    setLite(true);
    const { container } = render(<Batten3D walls={[walls[1]]} battenT={24} initialYaw={0} />);
    const d = container.querySelector('[data-wall3d="0"]')!.getAttribute('d')!;
    const p = [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(p[1][0] - p[0][0]).toBeCloseTo(2000, 0); // Breite unverkürzt
    expect(p[1][1]).toBeCloseTo(p[0][1], 3); // Unterkante waagerecht
    expect(p[3][0]).toBeCloseTo(p[0][0], 3); // Seitenkante senkrecht
    expect(p[0][1] - p[3][1]).toBeCloseTo(2500 * Math.cos(Math.PI / 6), 0); // Höhe um die Neigung verkürzt
  });
  it('Konterlattung, Paneele ein-/ausblenden, von hinten durchsichtig mit sichtbaren Latten', () => {
    const { container } = render(<Batten3D walls={walls} layouts={layouts({ ...c, counter: true })} battenT={24} />);
    expect(container.querySelectorAll('[data-strip="konter"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('polygon.bt3-strip.side').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-panel3d]')).toHaveLength(0);
    const btn = screen.getByRole('button', { name: 'Paneele zeigen' });
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('[data-panel3d]')).toHaveLength(3);
    cleanup();
    setLite(true);
    const back = render(<Batten3D walls={[walls[1]]} layouts={[layouts()[1]]} battenT={24} initialYaw={180} />);
    expect(back.container.querySelector('[data-wall3d="0"]')!.getAttribute('class')).toMatch(/back/);
    expect(back.container.querySelectorAll('[data-strip]').length).toBeGreaterThan(0);
    // die durchsichtige Rückwand liegt über den Latten (zuletzt gezeichnet)
    const g = back.container.querySelector('[data-wall3d="0"]')!;
    expect(g.parentElement!.lastElementChild).toBe(g);
  });
  it('ungültige Maße → nichts zeichnen', () => {
    const { container } = render(<Batten3D walls={[{ ...walls[0], width: NaN }]} battenT={24} />);
    expect(container.querySelector('svg')).toBeNull();
  });
});
