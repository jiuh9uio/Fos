import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { cabinet } from '../calc/cabinet';
import { dovetail, fingerJoint } from '../calc/dovetail';
import { GEOMETRY_CALCS } from '../calc/geometry';
import { AUSBAU_CALCS, ELECTRO_CALCS } from '../calc/technik';
import * as MetallModul from '../calc/trades/metall';
import type { CalcDef } from '../core/calcdef';
import { calcHint } from '../data/calcHints';
import { BAU_CALCS, DACH_CALCS, GARTEN_CALCS } from '../calc/trades/bau';
import { defaultValues } from '../core/calcdef';
import { helixRuns, sortBoxes, type Box } from '../ui/Iso';
import { hexSection, sweepFacets, twistSection } from '../ui/Mesh3D';
import { Calc3D, Drill3D, Finger3D, hasCalc3D, Dovetail3D } from '../ui/Scenes3D';

afterEach(cleanup);
const METALL = Object.values(MetallModul).filter((v): v is CalcDef[] => Array.isArray(v) && !!(v[0] as CalcDef | undefined)?.inputs).flat();

describe('Räumliche Skizzen', () => {
  it('Zeichenreihenfolge: hinten vor vorn, unten vor oben', () => {
    const a: Box = { key: 'hinten', x: 0, y: 0, z: 0, w: 10, h: 10, d: 1 }, b: Box = { key: 'vorn', x: 0, y: 0, z: 5, w: 10, h: 10, d: 1 }, c: Box = { key: 'oben', x: 0, y: 10, z: 0, w: 10, h: 1, d: 6 };
    expect(sortBoxes([c, b, a]).map((x) => x.key)).toEqual(['hinten', 'vorn', 'oben']);
  });

  it('jede räumliche Rechner-Skizze lässt sich mit den Vorgabewerten zeichnen und zeigt Eingabewerte', () => {
    const all = [...GEOMETRY_CALCS, ...BAU_CALCS, ...DACH_CALCS, ...GARTEN_CALCS, ...AUSBAU_CALCS].filter((c) => hasCalc3D(c.id));
    expect(all.length).toBeGreaterThan(15);
    for (const def of all) {
      const { container } = render(<Calc3D def={def} values={defaultValues(def)} />);
      expect(container.querySelectorAll('svg.iso polygon').length, def.id).toBeGreaterThan(2);
      expect((container.textContent ?? '').length, def.id).toBeGreaterThan(3);
      cleanup();
    }
  });

  it('Zylinder: Rohr mit Bohrung, Kabel mit 3 bzw. 5 Adern', () => {
    const rohr = METALL.find((c) => c.id === 'rundrohr')!;
    const a = render(<Calc3D def={rohr} values={defaultValues(rohr)} />);
    expect(a.container.querySelectorAll('[data-cyl="x"]')).toHaveLength(1);
    expect(a.container.querySelectorAll('.iso-hole')).toHaveLength(1);
    cleanup();
    const sf = ELECTRO_CALCS.find((c) => c.id === 'spannungsfall')!;
    const b = render(<Calc3D def={sf} values={{ ...defaultValues(sf), ph: 1 }} />);
    expect(b.container.querySelectorAll('[data-box^="ader-"]')).toHaveLength(3);
    cleanup();
    const d = render(<Calc3D def={sf} values={{ ...defaultValues(sf), ph: 3 }} />);
    expect(d.container.querySelectorAll('[data-box^="ader-"]')).toHaveLength(5);
  });

  it('jeder Rechner hat einen Erklärsatz in Alltagssprache', () => {
    for (const def of [...GEOMETRY_CALCS, ...BAU_CALCS, ...DACH_CALCS, ...GARTEN_CALCS, ...AUSBAU_CALCS, ...ELECTRO_CALCS, ...METALL]) expect(calcHint(def), def.id).toBeTruthy();
  });

  it('Bohrer als beleuchtete Körper: je Bohrertyp eigene Teile, Futter, Späne, Bohrloch', () => {
    const count = (c: HTMLElement, k: string) => c.querySelectorAll(`[data-mesh="${k}"]`).length;
    const a = render(<Drill3D d={8} depth={30} labels={['Ø 8 mm', '30 mm tief']} tool="spiral" material="metall" />);
    expect(count(a.container, 'bohrer')).toBeGreaterThan(300);
    expect(count(a.container, 'futter')).toBeGreaterThan(50);
    expect(count(a.container, 'zentrierspitze')).toBe(0);
    expect(a.container.querySelectorAll('[data-box^="span-"]')).toHaveLength(7);
    expect(a.container.querySelector('[data-poly="bohrloch-tiefe"]')).not.toBeNull();
    cleanup();
    const b = render(<Drill3D d={35} depth={12} labels={[]} tool="forstner" />);
    expect(count(b.container, 'zentrierspitze')).toBeGreaterThan(5);
    expect(count(b.container, 'bohrer')).toBeGreaterThan(100);
    cleanup();
    const c = render(<Drill3D d={8} depth={30} labels={[]} tool="holzspiral" />);
    expect(count(c.container, 'vorschneider')).toBeGreaterThan(4);
  });

  it('Flächen-Renderer: Zylinder zeigt nur die zugewandte Hälfte, Spannuten ändern den Querschnitt', () => {
    const base = { cx: 0, cz: 0, y0: 0, y1: 10, rings: 4, seg: 40, radius: () => 5, color: [200, 200, 200] as [number, number, number] };
    const f = sweepFacets(base);
    expect(f.length).toBeGreaterThan(60);
    expect(f.length).toBeLessThan(4 * 40 * 0.62);
    for (const q of f) expect(q.fill).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
    expect(twistSection(0.34)(0)).toBeCloseTo(1, 6);
    expect(twistSection(0.34)(Math.PI / 2)).toBeCloseTo(0.34, 6);
    expect(hexSection(0)).toBeCloseTo(1, 6);
    expect(hexSection(Math.PI / 6)).toBeCloseTo(Math.cos(Math.PI / 6), 6);
  });

  it('Spiralnuten liegen nur auf der sichtbaren Mantelhälfte', () => {
    const runs = helixRuns({ x: 0, y: 0, z: 0, w: 10, h: 40, d: 10, cyl: 'y' }, 3);
    expect(runs.length).toBeGreaterThanOrEqual(4);
    for (const r of runs) for (const p of r) expect((p[0] - 5) + (p[2] - 5)).toBeGreaterThan(-0.2);
  });

  it('Treppe: Stufenzahl folgt der Geschosshöhe', () => {
    const def = BAU_CALCS.find((c) => c.id === 'treppe')!;
    const { container } = render(<Calc3D def={def} values={{ ...defaultValues(def), h: 2700, sw: 180 }} />);
    expect(container.querySelectorAll('[data-box^="stufe-"]')).toHaveLength(15);
  });

  it('ungültige Maße: Hinweis statt Zeichnung', () => {
    const def = GEOMETRY_CALCS.find((c) => c.id === 'quader')!;
    const { container } = render(<Calc3D def={def} values={{ l: 0, b: 100, h: 20 }} />);
    expect(container.querySelector('svg')).toBeNull();
    expect(container.textContent).toContain('Skizze erscheint');
  });

  it('Zinken: Fingerzahl und Schwalbenzahl stimmen mit der Rechnung überein', () => {
    const f = fingerJoint(120, 18, 11);
    const a = render(<Finger3D width={120} thickness={18} r={f} />);
    expect(a.container.querySelectorAll('[data-box^="a-"], [data-box^="b-"]')).toHaveLength(f.count);
    expect(a.container.querySelectorAll('[data-box^="brett-"]')).toHaveLength(2);
    const i = { width: 150, pinBoardThickness: 18, tailBoardThickness: 18, tails: 3, ratio: 6, pinNarrow: 6, edgePinNarrow: 9, allowance: 0 };
    const r = dovetail(i);
    const b = render(<Dovetail3D i={i} r={r} />);
    expect(b.container.querySelectorAll('[data-poly^="schwalbe-"]')).toHaveLength(3);
    void cabinet;
  });
});
