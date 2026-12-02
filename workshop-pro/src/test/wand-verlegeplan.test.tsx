// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { CalcError } from '../core/num';
import { layPattern, PATTERNS } from '../calc/parquet';
import { TILE_SHOP_DEFAULTS } from '../calc/shopping';
import { unionPerimeter, wallBoxes, wallLayout, wallShopping, type WallLayoutInput } from '../calc/wallLayout';
import { projectStore, readDraft, writeDraft } from '../store/projects';
import { settingsStore } from '../store/settings';

const base = (p: Partial<WallLayoutInput> = {}): WallLayoutInput => ({
  width: 3000, height: 2500, edgeGap: 0, openings: [], pattern: 'parallel', pieceLength: 600, pieceWidth: 300, joint: 0,
  direction: 'waagrecht', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10, ...p,
});
const door = { id: 'd', kind: 'tuer' as const, x: 500, y: 0, w: 900, h: 2000 };
const win = { id: 'f', kind: 'fenster' as const, x: 1900, y: 900, w: 800, h: 1000 };
const area = (bs: { x0: number; y0: number; x1: number; y1: number }[]) => bs.reduce((s, b) => s + (b.x1 - b.x0) * (b.y1 - b.y0), 0);
const inside = (x: number, y: number, o: { x: number; y: number; w: number; h: number }, H: number) => x > o.x + 1e-6 && x < o.x + o.w - 1e-6 && y > H - o.y - o.h + 1e-6 && y < H - o.y - 1e-6;

describe('Wand-Verlegeplan: Rechnung', () => {
  it('Zerlegung: Fläche = Wand − Öffnungen, Rechtecke überlappen nicht', () => {
    const bs = wallBoxes(3000, 2500, [door, win], 0);
    expect(area(bs)).toBeCloseTo(3000 * 2500 - 900 * 2000 - 800 * 1000, 6);
    for (let a = 0; a < bs.length; a++) for (let b = a + 1; b < bs.length; b++) {
      const A = bs[a], B = bs[b];
      expect(Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0) <= 1e-9 || Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0) <= 1e-9).toBe(true);
    }
  });

  it('Randfuge: Wand und Öffnungen schrumpfen bzw. wachsen um die Fuge', () => {
    const g = 5;
    const bs = wallBoxes(3000, 2500, [win], g);
    expect(area(bs)).toBeCloseTo((3000 - 2 * g) * (2500 - 2 * g) - (800 + 2 * g) * (1000 + 2 * g), 6);
  });

  it('Anschlusslänge = Umfang der Belagsfläche (Tür am Boden: keine Kante unter der Tür)', () => {
    expect(unionPerimeter(wallBoxes(3000, 2500, [], 0))).toBeCloseTo(11000, 6);
    // Fenster mitten in der Wand: Wandumfang + Fensterumfang
    expect(wallLayout(base({ openings: [win] })).edgeLength).toBeCloseTo(11000 + 2 * (800 + 1000), 6);
    // Tür am Boden: Bodenkante um die Türbreite kürzer, dafür zwei Laibungen + Sturz
    expect(wallLayout(base({ openings: [door] })).edgeLength).toBeCloseTo(11000 - 900 + 2 * 2000 + 900, 6);
  });

  it('Alle Muster: Summe der Stücke = Belagsfläche, kein Stück in Tür oder Fenster', () => {
    for (const p of PATTERNS) {
      const sizes = p.id === 'wuerfel' ? { pieceLength: 300, pieceWidth: 100 } : p.id === 'flecht' || p.id === 'leiter' || p.id === 'altdeutsch' ? { pieceLength: 400, pieceWidth: 100 } : { pieceLength: 500, pieceWidth: 100 };
      const r = wallLayout(base({ pattern: p.id, openings: [door, win], ...sizes }));
      const laid = r.plan.pieces.reduce((s, x) => s + x.area, 0);
      expect(laid, p.id).toBeCloseTo(r.netArea, 0);
      expect(r.netArea, p.id).toBeCloseTo(3000 * 2500 - 900 * 2000 - 800 * 1000, 0);
      for (const pc of r.plan.pieces) for (const poly of pc.polys) {
        const cx = poly.reduce((s, q) => s + q.x, 0) / poly.length, cy = poly.reduce((s, q) => s + q.y, 0) / poly.length;
        expect(inside(cx, cy, door, 2500) || inside(cx, cy, win, 2500), p.id).toBe(false);
      }
      expect(r.plan.kinds.every((k) => k.need >= Math.ceil(k.full * 1.1 - 1e-9))).toBe(true);
    }
  });

  it('Fliesen mit Fuge: Rastermaß = Fliese + Fuge, ohne Öffnung genau wie der Boden-Fliesenplan', () => {
    const i = base({ width: 1206, height: 606, joint: 3, pieceLength: 600, pieceWidth: 300 });
    // wie am Boden: eine Fliese sitzt mittig (gleich breite Zuschnitte links und rechts)
    const floor = layPattern({ pattern: 'parallel', room: { length: 1206, width: 606, cutLength: 0, cutWidth: 0 }, gap: 0, plankLength: 603, plankWidth: 303, direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10 });
    const c = wallLayout(i);
    expect([c.plan.full, c.plan.cut, c.plan.kinds[0].need]).toEqual([floor.full, floor.cut, floor.kinds[0].need]);
    // um eine halbe Fliese verschoben: 1206 / 603 = 2, 606 / 303 = 2 → 4 ganze Fliesen, kein Zuschnitt
    const r = wallLayout({ ...i, offsetX: 301.5, offsetY: 151.5 });
    expect(r.plan.full).toBe(4);
    expect(r.plan.cut).toBe(0);
    expect(r.plan.kinds[0].need).toBe(5); // 4 · 1,1 = 4,4 → 5
  });

  it('Fliesenspiegel: Fenster über der Belagshöhe wird gekürzt bzw. weggelassen', () => {
    const r = wallLayout(base({ height: 1200, openings: [win, { ...win, id: 'g', y: 1500 }] }));
    expect(r.openingArea).toBeCloseTo(800 * 300, 6);
    expect(r.warnings.join(' ')).toMatch(/reicht über die Belagshöhe/);
    expect(r.warnings.join(' ')).toMatch(/ganz über der Belagshöhe/);
  });

  it('Fehleingaben werden verständlich abgewiesen', () => {
    expect(() => wallLayout(base({ width: 0 }))).toThrow(CalcError);
    expect(() => wallLayout(base({ openings: [{ ...door, x: 2500 }] }))).toThrow(/nicht ganz in der Wand/);
    expect(() => wallLayout(base({ openings: [{ ...door, w: 0 }] }))).toThrow(/größer als 0/);
    expect(() => wallLayout(base({ edgeGap: 2000 }))).toThrow(/Randfuge/);
    expect(() => wallLayout(base({ openings: [{ ...door, x: 0, w: 3000, h: 2500 }] }))).toThrow(/keine Fläche/);
    expect(wallLayout(base({ openings: [door, { ...door, id: 'e', x: 800 }] })).warnings.join(' ')).toMatch(/überschneiden sich/);
  });

  it('Einkaufsliste: Fliesen mit Kleber/Fuge/Silikon über die Anschlusslänge, Paneele mit Leisten', () => {
    const i = base({ joint: 3, openings: [door] });
    const r = wallLayout(i);
    const t = wallShopping(r, i, 'fliesen', TILE_SHOP_DEFAULTS, 0);
    expect(t.find((x) => x.key === 'fliese')!.qty).toBe(r.plan.kinds.reduce((s, k) => s + k.need, 0));
    expect(t.find((x) => x.key === 'silikon')!.qty).toBeCloseTo(Math.ceil(r.edgeLength / 100) / 10, 6);
    expect(t.some((x) => x.key === 'kleber')).toBe(true);
    const ip = base({ pieceLength: 2000, pieceWidth: 96, direction: 'senkrecht', openings: [door] });
    const rp = wallLayout(ip);
    const p = wallShopping(rp, ip, 'paneel', TILE_SHOP_DEFAULTS, 10);
    expect(p.find((x) => x.key === 'leisten')!.qty).toBeCloseTo(Math.ceil(rp.edgeLength / 100) / 10, 6);
    expect(p.find((x) => x.key === 'pakete')!.qty).toBe(Math.ceil(rp.plan.kinds.reduce((s, k) => s + k.need, 0) / 10));
  });
});

describe('Wand-Verlegeplan: Oberfläche', () => {
  beforeEach(() => {
    localStorage.clear();
    projectStore.set([]);
    settingsStore.set((s) => ({ ...s, activeProjectId: null, lengthUnit: 'mm' }));
  });
  afterEach(() => { cleanup(); window.location.hash = ''; });

  it('Reiter „Wand“: Beispielwand mit Tür, Plan, Fenster hinzufügen, Muster wechseln, Einkaufsliste', async () => {
    writeDraft('boden', { tab: 'planer' });
    window.location.hash = '#/boden';
    const a = render(<App />);
    fireEvent.click(await a.findByRole('tab', { name: /Wand: Fliesen & Paneele/ }, { timeout: 5000 }));
    await waitFor(() => expect(a.container.querySelector('[data-opening="tuer"]')).not.toBeNull());
    expect(a.container.querySelectorAll('[data-piece]').length).toBeGreaterThan(10);
    expect(a.container.textContent).not.toMatch(/\{\{/);
    const net0 = a.container.querySelector('[data-net]')!.textContent;
    fireEvent.click(a.getByRole('button', { name: /Fenster dazu/ }));
    await waitFor(() => expect(a.container.querySelector('[data-opening="fenster"]')).not.toBeNull());
    expect(a.container.querySelector('[data-net]')!.textContent).not.toBe(net0);
    fireEvent.click(a.getByRole('radio', { name: /Französisches Fischgrät 45°/ }));
    await waitFor(() => expect(readDraft<{ wall?: { pattern: string } }>('boden', {}).wall?.pattern).toMatch(/^chevron/));
    expect(a.getByRole('button', { name: /Öffnung 2 entfernen/ })).toBeTruthy();
    expect(a.container.textContent).toContain('Fliesenkleber');
    expect(a.container.textContent).toContain('Silikon');
  });
});
