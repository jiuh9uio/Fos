import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { bendCorner, profileBend, profileFaces, type BendInput } from '../calc/profileBend';
import ProfileBendPage from '../modules/ProfileBendPage';

afterEach(() => { cleanup(); localStorage.clear(); });
const base: BendInput = { kind: 'L', a: 20, b: 20, tA: 2, tB: 2, angle: 90, r: 0, k: 0.5, side: 'innen' };

describe('Profil biegen', () => {
  it('90°-Ecke scharf: V-Ausschnitt 2 × Tiefe, Flanken je 45°, schmale Biegezone', () => {
    const r = profileBend(base);
    expect(r.ok).toBe(true);
    expect(r.depth).toBe(18);
    expect(r.bottomWidth).toBeCloseTo(Math.PI / 2, 6); // 0,5 · 2 mm · π/2
    expect(r.topWidth).toBeCloseTo(36 + Math.PI / 2, 6);
    expect(r.flankAngle).toBe(45);
    expect(r.cornerAngle).toBe(90);
  });

  it('45°-Knick: Ausschnitt oben 2 · Tiefe · tan 22,5°', () => {
    const r = profileBend({ ...base, angle: 45 });
    expect(r.topWidth).toBeCloseTo(36 * Math.tan(Math.PI / 8) + Math.PI / 4, 6);
    expect(r.flankAngle).toBe(22.5);
    expect(r.cornerAngle).toBe(135);
  });

  it('mit Radius: unten Bogenlänge der neutralen Faser, V beginnt erst ab Höhe r', () => {
    const r = profileBend({ ...base, r: 5 });
    expect(r.bottomWidth).toBeCloseTo(6 * Math.PI / 2, 6);
    expect(r.vStart).toBe(5);
    expect(r.topWidth).toBeCloseTo(6 * Math.PI / 2 + 2 * 13, 6);
    expect(r.outline).toHaveLength(6);
  });

  it('Zuschnitt aus Außenmaßen: Länge = L1 + L2 − 2·(r+t)·tan(θ/2) + Bogen', () => {
    const r = profileBend({ ...base, L1: 300, L2: 300 });
    expect(r.straight1).toBeCloseTo(298, 6);
    expect(r.cutLength).toBeCloseTo(596 + Math.PI / 2, 6);
    expect(r.bendCenter).toBeCloseTo(298 + Math.PI / 4, 6);
    expect(profileBend({ ...base, L1: 1, L2: 300 }).ok).toBe(false);
  });

  it('Schenkel außen: nur Schlitz, oben öffnet sich ein Spalt; U-Profil nur innen', () => {
    const r = profileBend({ ...base, side: 'aussen' });
    expect(r.topWidth).toBeCloseTo(r.bottomWidth, 9);
    expect(r.gapTop).toBeCloseTo(2 * 20 * Math.sin(Math.PI / 4), 6);
    expect(profileBend({ ...base, kind: 'U', side: 'aussen' }).ok).toBe(false);
    expect(profileBend({ ...base, angle: 180 }).ok).toBe(false);
    expect(profileBend({ ...base, a: 2 }).ok).toBe(false);
  });

  it('3D: fertig gebogen treffen sich die Gehrungskanten beider Stücke genau (auch mit Radius)', () => {
    for (const inp of [{ ...base }, { ...base, angle: 60, r: 5 }, { ...base, angle: 45, r: 3, k: 0.4 }]) {
      const fronts = profileFaces(inp, inp.angle).filter((f) => f.part === 'A' && f.pts.every((p) => p[1] === 0));
      expect(fronts).toHaveLength(2);
      const [a, b] = [fronts[0].pts[3], fronts[1].pts[3]];
      expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeLessThan(1e-6);
    }
    // ungebogen liegt alles flach: Schenkel B in einer Ebene
    const flat = profileFaces(base, 0).filter((f) => f.part === 'Bt');
    expect(Math.max(...flat.flatMap((f) => f.pts.map((p) => Math.abs(p[2]))))).toBeLessThan(0.05);
  });

  it('Ansicht ohne Verzerrung: Winkelbogen zeigt genau den Knickwinkel, Außenecke liegt auf beiden Außenflächen', () => {
    for (const [angle, side] of [[45, 'innen'], [90, 'innen'], [30, 'aussen']] as const) {
      const c = bendCorner({ ...base, angle, side, r: 4 }, angle)!;
      expect((Math.atan2(Math.abs(c.dir[1]), c.dir[0]) * 180) / Math.PI).toBeCloseTo(angle, 9);
      expect(c.z).toBe(side === 'innen' ? -2 : 0);
    }
    expect(bendCorner(base, 1)).toBeNull();
  });

  it('Oberfläche: 45° antippen ändert Ausschnitt und 3D-Ansicht', () => {
    const { container, getByRole } = render(<MemoryRouter><ProfileBendPage /></MemoryRouter>);
    expect(container.textContent).toContain('37,6 mm');
    fireEvent.click(getByRole('button', { name: /45°/ }));
    expect(container.textContent).toContain('15,7 mm');
    expect(container.querySelector('.pb-3d polygon')).not.toBeNull();
    expect(container.textContent).toContain('je 22,5°');
    expect(container.querySelector('.pb-angle-mark')?.getAttribute('data-angle')).toBe('45');
  });
});
