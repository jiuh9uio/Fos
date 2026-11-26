import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { resolveLite, setLite, weakDevice } from '../ui/renderMode';
import { ISO_CAM, shade, sweepFacets, type Sweep } from '../ui/Mesh3D';
import { Iso } from '../ui/Iso';
import { settingsStore } from '../store/settings';

afterEach(() => { cleanup(); setLite(false); localStorage.clear(); });
const cyl: Sweep = { cx: 0, cz: 0, y0: 0, y1: 10, rings: 8, seg: 24, radius: () => 2, color: [200, 120, 40], capTop: true };

describe('Leistungsmodus', () => {
  it('erkennt schwache Geräte und folgt der Einstellung', () => {
    expect(weakDevice({ hardwareConcurrency: 2, deviceMemory: 8 })).toBe(true);
    expect(weakDevice({ hardwareConcurrency: 8, deviceMemory: 2 })).toBe(true);
    expect(weakDevice({ hardwareConcurrency: 8, deviceMemory: 8 })).toBe(false);
    expect(resolveLite('auto', true)).toBe(true);
    expect(resolveLite('auto', false)).toBe(false);
    expect(resolveLite('lehrbuch', false)).toBe(true);
    expect(resolveLite('schoen', true)).toBe(false);
    expect(settingsStore.get().performance).toBe('auto');
  });
  it('Lehrbuch: weniger Flächen und helle Grautöne statt kräftiger Farben', () => {
    const full = sweepFacets(cyl).length;
    const beauty = shade([200, 120, 40], [0, 0, 1]);
    setLite(true);
    expect(sweepFacets(cyl).length).toBeLessThan(full * 0.6);
    const book = shade([200, 120, 40], [0, 0, 1]);
    expect(book).not.toBe(beauty);
    const [r, g, b] = book.match(/\d+/g)!.map(Number);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(30); // fast grau
    expect(Math.min(r, g, b)).toBeGreaterThan(150); // hell wie Papier
  });
  it('Lehrbuch: Körper bekommen einen schwarzen Umriss', () => {
    setLite(true);
    const facets = sweepFacets({ ...cyl, key: 'k' }, ISO_CAM);
    const { container } = render(<Iso label="Test" boxes={[]} facets={facets} />);
    expect(container.querySelectorAll('.iso-outline').length).toBe(1);
    setLite(false);
    cleanup();
    const plain = render(<Iso label="Test" boxes={[]} facets={facets} />);
    expect(plain.container.querySelectorAll('.iso-outline').length).toBe(0);
  });
});
