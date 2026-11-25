import { describe, expect, it } from 'vitest';
import { optimizePanels, type PartSpec } from './panel';
import { optimizeLinear } from './linear';
import { barSteps, sawSteps } from './sawGuide';

const opt = { kerf: 3.2, trim: 10, minRemnantLength: 300, minRemnantWidth: 150 };
const parts: PartSpec[] = [
  { id: 'p1', name: 'Seite', length: 1800, width: 560, qty: 2, grain: 'laengs' },
  { id: 'p2', name: 'Boden', length: 762, width: 560, qty: 2, grain: 'laengs' },
  { id: 'p3', name: 'Fachboden', length: 760, width: 540, qty: 3, grain: 'laengs' },
  { id: 'p4', name: 'Blende', length: 762, width: 100, qty: 1, grain: 'egal' },
  { id: 'p5', name: 'Klein', length: 333, width: 217, qty: 7, grain: 'egal' },
];

describe('Sägeführung', () => {
  const sol = optimizePanels(parts, [{ id: 's', name: 'Platte', length: 2800, width: 2070, qty: null }], opt);

  it('ordnet in allen Varianten jeden Schnitt genau einem Werkstück zu', () => {
    for (const v of sol.variants) for (const sh of v.sheets) expect(sawSteps(sh, opt.kerf, opt.trim)).toHaveLength(sh.cuts.length);
  });

  it('jedes Teil entsteht genau einmal als fertiges Stück, mit seinem Maß als Anschlagmaß', () => {
    for (const v of sol.variants) {
      for (const sh of v.sheets) {
        const steps = sawSteps(sh, opt.kerf, opt.trim);
        const made = steps.flatMap((s) => [s.aInfo, s.bInfo]).filter((i) => i?.kind === 'teil').map((i) => i!.part!.label);
        // Teile, die ein freies Rechteck exakt ausfüllen, brauchen keinen eigenen Schnitt mehr
        expect(new Set(made).size).toBe(made.length);
        for (const s of steps) {
          if (s.aInfo.kind === 'teil') expect(s.fence).toBeCloseTo(s.horizontal ? s.aInfo.part!.h : s.aInfo.part!.w, 6);
          expect(s.fence).toBeGreaterThan(0);
          // Stücke + Fuge ergeben wieder das Werkstück
          const sum = s.fence + (s.b ? opt.kerf + (s.horizontal ? s.b.h : s.b.w) : 0);
          if (s.b) expect(sum).toBeCloseTo(s.horizontal ? s.piece.h : s.piece.w, 6);
        }
        for (const p of sh.placements) expect(made.includes(p.label) || steps.every((s) => s.aInfo.part?.label !== p.label)).toBe(true);
      }
    }
  });

  it('erster Schnitt liegt auf der besäumten ganzen Platte', () => {
    const sh = sol.best!.sheets[0];
    const s = sawSteps(sh, opt.kerf, opt.trim)[0];
    expect(s.piece).toEqual({ x: 10, y: 10, w: 2780, h: 2050 });
  });
});

describe('Schnittführung Leisten', () => {
  const lin = optimizeLinear([{ id: 'a', name: 'Lang', length: 1200, qty: 3 }, { id: 'b', name: 'Kurz', length: 395, qty: 4 }], [{ id: 's', name: 'Stange', length: 2000, qty: null }], { kerf: 3, minRest: 200, trimStart: 5 }).best!;
  it('je Stange ein Anschnitt und ein Schritt je Teil mit der Teillänge als Anschlagmaß', () => {
    const steps = barSteps(lin.bars, 5, 3);
    expect(steps.filter((s) => s.kind === 'anschnitt')).toHaveLength(lin.bars.length);
    expect(steps.filter((s) => s.kind === 'teil')).toHaveLength(7);
    // Anschnitt 5 mm inkl. Fuge 3 mm → abzutrennendes Stück 2 mm
    for (const s of steps) expect(s.stop).toBe(s.kind === 'anschnitt' ? 2 : s.cut!.length);
    expect(steps.filter((s) => s.kind === 'teil').map((s) => s.cut!.label).sort()).toEqual(lin.bars.flatMap((b) => b.cuts.map((c) => c.label)).sort());
  });
  it('knapp belegte Stange: Anschnitt inkl. Fuge lässt genau den eingeplanten Platz für alle Teile', () => {
    // 2000 − 5 (Anschnitt inkl. Fuge) = 1995 = 997 + 3 + 995 → passt laut Plan exakt
    const tight = optimizeLinear([{ id: 'a', name: 'A', length: 997, qty: 1 }, { id: 'b', name: 'B', length: 995, qty: 1 }], [{ id: 's', name: 'S', length: 2000, qty: null }], { kerf: 3, minRest: 100, trimStart: 5 }).best!;
    expect(tight.bars).toHaveLength(1);
    const steps = barSteps(tight.bars, 5, 3);
    // an der Säge nachspielen: jeder Schnitt verbraucht Anschlagmaß + Fuge
    let left = 2000;
    for (const st of steps) {
      expect(left).toBeGreaterThanOrEqual(st.stop - 1e-9);
      left -= st.stop + (st.endOfBar ? 0 : 3);
    }
    expect(left).toBeGreaterThanOrEqual(-1e-9);
  });
  it('Reststück schmaler als die Fuge: Trennschnitt bleibt nötig', () => {
    // 1000 + 3 + 996 = 1999 → 1 mm Rest geht in die Fuge, das letzte Teil muss trotzdem abgeschnitten werden
    const sliver = optimizeLinear([{ id: 'a', name: 'A', length: 1000, qty: 1 }, { id: 'b', name: 'B', length: 996, qty: 1 }], [{ id: 's', name: 'S', length: 2000, qty: null }], { kerf: 3, minRest: 100, trimStart: 0 }).best!;
    expect(sliver.bars).toHaveLength(1);
    const steps = barSteps(sliver.bars, 0, 3);
    expect(steps.at(-1)!.endOfBar).toBe(false);
  });
  it('ohne Anschnitt entfällt der Schritt; Stangenende ohne Rest braucht keinen Trennschnitt', () => {
    const exact = optimizeLinear([{ id: 'a', name: 'A', length: 997, qty: 1 }, { id: 'b', name: 'B', length: 1000, qty: 1 }], [{ id: 's', name: 'S', length: 2000, qty: null }], { kerf: 3, minRest: 100, trimStart: 0 }).best!;
    const steps = barSteps(exact.bars, 0, 3);
    expect(steps).toHaveLength(2);
    expect(steps[1].endOfBar).toBe(true);
    expect(steps[0].endOfBar).toBe(false);
  });
});
