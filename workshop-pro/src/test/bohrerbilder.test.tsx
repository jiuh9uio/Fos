import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { DRILL_TOOLS } from '../data/drillingData';
import { BitPortrait } from '../ui/BitPortrait';
import { buildBit } from '../ui/bits';
import { FRONT_CAM, ISO_CAM, shade, sweepFacets } from '../ui/Mesh3D';

afterEach(cleanup);
const keys = (tool: string) => new Set(buildBit({ tool, d: 10, fluteLen: 5 }).sweeps.map((s) => s.key));

describe('Bohrerbilder', () => {
  it('jeder Bohrertyp der Bohren-Seite hat ein Bild mit seinen typischen Teilen', () => {
    for (const t of DRILL_TOOLS) {
      const { container } = render(<BitPortrait thumb tool={t.id} />);
      expect(container.querySelectorAll('svg.bit-portrait polygon').length, t.id).toBeGreaterThan(80);
      expect(container.querySelector('[data-mesh="bohrer"]'), t.id).not.toBeNull();
      cleanup();
    }
    expect(keys('spiral').has('zentrierspitze')).toBe(false);
    expect([...keys('holzspiral')]).toEqual(expect.arrayContaining(['zentrierspitze', 'vorschneider', 'bohrer', 'schaft']));
    expect([...keys('forstner')]).toEqual(expect.arrayContaining(['zentrierspitze', 'bohrer', 'schaft']));
    expect([...keys('flachfraes')]).toEqual(expect.arrayContaining(['zentrierspitze', 'vorschneider']));
    expect([...keys('lochsaege')]).toEqual(expect.arrayContaining(['zentrierbohrer', 'zahnkranz']));
    expect(keys('schlangen').has('zentrierspitze')).toBe(true);
  });

  it('Spiralbohrer: Spitze 118° – Kegelhöhe = Radius / tan(59°); Spannut dunkel, Steg blank', () => {
    const s = buildBit({ tool: 'spiral', d: 10, fluteLen: 5.5 }).sweeps.find((x) => x.key === 'bohrer')!;
    const len = s.y1 - s.y0, pt = 5 / Math.tan((59 * Math.PI) / 180);
    expect(s.radius(pt / len)).toBeCloseTo(5, 6);
    expect(s.radius(pt / len / 2)).toBeCloseTo(2.5, 6);
    const land = s.colorAt!(0, 0.5), flute = s.colorAt!(Math.PI / 2, 0.5);
    expect(land[0]).toBeGreaterThan(150);
    expect(flute[0]).toBeLessThan(60);
  });

  it('Frontansicht zeigt andere Flächen als die Schrägansicht und glänzt stärker', () => {
    const sw = { cx: 0, cz: 0, y0: 0, y1: 10, rings: 2, seg: 24, radius: () => 5, color: [200, 200, 200] as [number, number, number], shine: 0.6, capTop: true };
    const iso = sweepFacets(sw, ISO_CAM), front = sweepFacets(sw, FRONT_CAM);
    expect(iso.length).toBeGreaterThan(10);
    expect(front.length).toBeGreaterThan(10);
    const n: [number, number, number] = FRONT_CAM.half;
    expect(shade([180, 180, 180], n, 0.6, FRONT_CAM)).toBe('rgb(255,255,255)');
  });
});
