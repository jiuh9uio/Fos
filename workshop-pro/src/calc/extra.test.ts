import { describe, expect, it } from 'vitest';
import { defaultValues, runCalc, type CalcDef } from '../core/calcdef';
import { deck } from './deck';
import { boxesArea, clipToBox, herringbone, plankRows, polyArea, roomBoxes, type HerringboneInput } from './flooring';
import { drawer, hinges, holeRow, suggestedHinges } from './furniture';
import { AUSBAU_CALCS, ELECTRO_CALCS, SHK_CALCS, TORQUE_CALCS, voltageDrop } from './technik';
import { boltTorque } from './torque';

const run = (list: CalcDef[], id: string, v: Record<string, number> = {}) => {
  const def = list.find((c) => c.id === id)!;
  const r = runCalc(def, { ...defaultValues(def), ...v });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.outputs.map((o) => o.value);
};

const rect = { length: 5000, width: 4000, cutLength: 0, cutWidth: 0 };
const hb = (o: Partial<HerringboneInput> = {}): HerringboneInput => ({ room: rect, gap: 10, plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, align: 'auto', wastePercent: 0, ...o });

describe('Raum und Polygonschnitt', () => {
  it('L-Raum: Fläche = Rechteck − Aussparung, Dehnfuge rundum abgezogen', () => {
    expect(boxesArea(roomBoxes(rect, 0))).toBe(20e6);
    expect(boxesArea(roomBoxes({ ...rect, cutLength: 2000, cutWidth: 1500 }, 0))).toBe(20e6 - 3e6);
    expect(boxesArea(roomBoxes(rect, 10))).toBe(4980 * 3980);
    // L-Form mit Fuge: Die Aussparung wandert um die Fuge nach innen, verliert sie aber an der Außenwand → bleibt 2000 × 1500
    expect(boxesArea(roomBoxes({ ...rect, cutLength: 2000, cutWidth: 1500 }, 10))).toBeCloseTo(4980 * 3980 - 2000 * 1500, 6);
    expect(() => roomBoxes({ ...rect, cutLength: 6000, cutWidth: 100 }, 0)).toThrow();
    expect(() => roomBoxes(rect, 2500)).toThrow();
  });
  it('Schnitt eines gedrehten Quadrats mit einem Rechteck', () => {
    const diamond = [{ x: 0, y: -10 }, { x: 10, y: 0 }, { x: 0, y: 10 }, { x: -10, y: 0 }];
    expect(polyArea(diamond)).toBe(200);
    expect(polyArea(clipToBox(diamond, { x0: 0, y0: -20, x1: 20, y1: 20 }))).toBeCloseTo(100, 9);
    expect(polyArea(clipToBox(diamond, { x0: -5, y0: -5, x1: 5, y1: 5 }))).toBeCloseTo(100, 9);
    expect(clipToBox(diamond, { x0: 50, y0: 50, x1: 60, y1: 60 })).toHaveLength(0);
  });
});

describe('Fischgrät-Verlegeplan', () => {
  it('Die Stäbe decken die Verlegefläche lückenlos und ohne Überlappung (Flächenbilanz)', () => {
    const cases: Partial<HerringboneInput>[] = [
      {}, { direction: 'breite' }, { diagonal: true }, { align: 'spitze' }, { align: 'bahn' },
      { plankLength: 490, plankWidth: 70 }, { plankLength: 600, plankWidth: 120, gap: 0 }, { plankLength: 455, plankWidth: 91 },
      { room: { ...rect, cutLength: 2000, cutWidth: 1500 } }, { room: { length: 3270, width: 2815, cutLength: 900, cutWidth: 640 }, diagonal: true },
    ];
    for (const c of cases) {
      const r = herringbone(hb(c));
      expect(r.laidArea).toBeCloseTo(r.netArea, 0);
      expect(r.pieces.reduce((a, p) => a + p.area, 0)).toBeCloseTo(r.netArea, 0);
      for (const p of r.pieces) expect(p.area).toBeLessThanOrEqual(c.plankLength ? c.plankLength * c.plankWidth! + 1e-3 : 50000 + 1e-3);
      expect(r.warnings.some((w) => /Interne Prüfung/.test(w))).toBe(false);
      expect(r.fullA + r.fullB + r.cutA + r.cutB).toBe(r.pieces.length);
      expect(r.pieces.length).toBeGreaterThanOrEqual(r.minPlanks);
    }
  });
  it('Kennwerte: Bahnbreite L/√2, Versatz B·√2, beide Stabsorten etwa gleich häufig', () => {
    const r = herringbone(hb());
    expect(r.stripWidth).toBeCloseTo(353.553, 3);
    expect(r.stepLength).toBeCloseTo(141.421, 3);
    expect(r.minPlanks).toBe(Math.ceil((4980 * 3980) / 50000));
    const a = r.fullA + r.cutA, b = r.fullB + r.cutB;
    expect(Math.abs(a - b) / (a + b)).toBeLessThan(0.1);
    // Anteil ganzer Stäbe im großen Raum deutlich über der Hälfte
    expect((r.fullA + r.fullB) / r.pieces.length).toBeGreaterThan(0.6);
  });
  it('Ausrichtung: Spitze bzw. Bahnmitte auf Raummitte ergibt ein spiegelsymmetrisches Bild', () => {
    for (const align of ['spitze', 'bahn'] as const) {
      const r = herringbone(hb({ align, gap: 0 }));
      // Fläche oberhalb und unterhalb der Raummitte (y = 2000) ist je Sorte vertauscht gleich
      const half = (kind: 'A' | 'B', upper: boolean) => r.pieces.filter((p) => p.kind === kind).reduce((s, p) => s + p.polys.reduce((t, poly) => t + polyArea(clipToBox(poly, upper ? { x0: 0, y0: 2000, x1: 5000, y1: 4000 } : { x0: 0, y0: 0, x1: 5000, y1: 2000 })), 0), 0);
      expect(half('A', true) + half('B', true)).toBeCloseTo(10e6, 0);
      expect(r.align).toBe(align);
    }
    const auto = herringbone(hb());
    expect(auto.alternatives).toHaveLength(2);
  });
  it('Zuschlag und ungültige Eingaben', () => {
    const r0 = herringbone(hb());
    const r10 = herringbone(hb({ wastePercent: 10 }));
    expect(r10.needA).toBe(Math.ceil(r0.fullA * 1.1 - 1e-9) + r0.cutA);
    expect(() => herringbone(hb({ plankLength: 100, plankWidth: 100 }))).toThrow();
    expect(() => herringbone(hb({ plankWidth: 0 }))).toThrow();
    expect(() => herringbone(hb({ plankLength: 20, plankWidth: 2 }))).toThrow(/Zu viele/);
  });
});

describe('Dielenverlegung', () => {
  const base = { room: rect, gap: 10, plankLength: 2200, plankWidth: 180, direction: 'laenge' as const, minPiece: 300, minRowWidth: 60, wastePercent: 0 };
  it('Reihen, Randreihen und lückenlose Belegung', () => {
    const r = plankRows(base);
    expect(r.rowCount).toBe(Math.ceil(3980 / 180));
    expect(r.rows.reduce((a, x) => a + x.width, 0)).toBeCloseTo(3980, 6);
    for (const row of r.rows) {
      expect(row.segments.reduce((a, s) => a + s.length, 0)).toBeCloseTo(4980, 6);
      row.segments.forEach((s, i) => { if (i > 0) expect(s.x).toBeCloseTo(row.segments[i - 1].x + row.segments[i - 1].length, 6); });
      for (const s of row.segments) expect(s.length).toBeGreaterThanOrEqual(300 - 1e-6);
    }
    // letzte Reihe 3980 − 22·180 = 20 mm < 60 → erste und letzte gleich breit
    expect(r.firstRowWidth).toBeCloseTo((3980 - 21 * 180) / 2, 6);
    expect(r.lastRowWidth).toBeCloseTo(r.firstRowWidth, 9);
    expect(r.planksUsed * 2200 * 180).toBeGreaterThanOrEqual(r.netArea);
    expect(r.planksUsed).toBeLessThanOrEqual(r.rowCount * 3);
  });
  it('Verlegung quer und L-Form', () => {
    const q = plankRows({ ...base, direction: 'breite' });
    expect(q.swapped).toBe(true);
    expect(q.rowCount).toBe(Math.ceil(4980 / 180));
    const l = plankRows({ ...base, room: { ...rect, cutLength: 2000, cutWidth: 1500 } });
    expect(l.rows.at(-1)!.length).toBeCloseTo(5000 - 2000 - 10 - 10, 6);
    expect(l.rows[0].length).toBeCloseTo(4980, 6);
    expect(() => plankRows({ ...base, minPiece: 2200 })).toThrow();
  });
});

describe('Terrasse', () => {
  const base = { length: 4000, width: 3000, boardWidth: 140, boardLength: 4000, gap: 5, joistSpacing: 500, overhang: 50, supportSpacing: 800, screwsPerCrossing: 2, slopePercent: 2, wastePercent: 0 };
  it('Handrechnung 4 × 3 m, Diele 140 mm, Fuge 5 mm', () => {
    const r = deck(base);
    // (3000 + 5) / 145 = 20,72 → 21 Reihen; Belag 21·140 + 20·5 = 3040
    expect(r.rows).toBe(21);
    expect(r.coveredWidth).toBe(3040);
    expect(r.lastBoardWidth).toBe(100);
    // UK: (4000 − 100) / 500 = 7,8 → 8 Felder, 9 Balken, Achsabstand 487,5
    expect(r.joists).toBe(9);
    expect(r.joistSpacingActual).toBeCloseTo(487.5, 9);
    expect(r.jointJoists).toBe(0);
    expect(r.boardsNoReuse).toBe(21);
    expect(r.screws).toBe(21 * 9 * 2);
    expect(r.supportsPerJoist).toBe(5);
    expect(r.slopeHeight).toBe(80);
    expect(r.joistMeters).toBeCloseTo(27, 9);
  });
  it('Stoßfugen und Grenzfälle', () => {
    const r = deck({ ...base, length: 6000 });
    expect(r.piecesPerRow).toBe(2);
    // versetzte Stöße bei 4000 und 2000 mm → zwei Stoßlinien mit Doppelbalken
    expect(r.jointJoists).toBe(2);
    expect(r.boardsNeed).toBe(Math.ceil(21 * (1 + base.wastePercent / 100) - 1e-9) + Math.ceil(21 / 2));
    expect(r.boardsMin).toBe(Math.ceil((21 * 6000) / 4000));
    expect(deck({ ...base, width: 2895 }).widthExcess).toBeCloseTo(0, 9);
    expect(() => deck({ ...base, overhang: 2500 })).toThrow();
    expect(() => deck({ ...base, boardWidth: 0 })).toThrow();
  });
});

describe('Möbelbau-Details', () => {
  it('Schubkasten: lichte Breite 562, Einbauluft 12,7', () => {
    const r = drawer({ openingWidth: 562, slideClearance: 12.7, depth: 500, height: 120, sideThickness: 15, bottomThickness: 6, grooveDepth: 6, bottomInset: 10, count: 3, frontHeightTotal: 716, frontGap: 3 });
    expect(r.outerWidth).toBeCloseTo(536.6, 9);
    expect(r.innerWidth).toBeCloseTo(506.6, 9);
    expect(r.parts[2]).toMatchObject({ qty: 3 });
    expect(r.parts[2].length).toBeCloseTo(506.6 + 12 - 1, 9);
    expect(r.parts[2].width).toBeCloseTo(470 + 12 - 1, 9);
    expect(r.frontHeight).toBeCloseTo((716 - 6) / 3, 9);
    expect(r.innerHeight).toBe(104);
    expect(() => drawer({ openingWidth: 40, slideClearance: 12.7, depth: 500, height: 120, sideThickness: 15, bottomThickness: 6, grooveDepth: 6, bottomInset: 10, count: 1, frontHeightTotal: 140, frontGap: 3 })).toThrow();
  });
  it('Lochreihe im 32er-Raster', () => {
    const r = holeRow({ height: 720, start: 64, pitch: 32, minEnd: 64, depth: 560, frontDistance: 37, rearDistance: 43 });
    // (720 − 64 − 64) / 32 = 18,5 → 19 Löcher, letztes bei 64 + 18·32 = 640
    expect(r.count).toBe(19);
    expect(r.last).toBe(640);
    expect(r.rest).toBe(80);
    expect(r.rowSpacing).toBe(480);
    expect(r.warnings).toEqual([]);
    expect(holeRow({ height: 720, start: 64, pitch: 32, minEnd: 64, depth: 560, frontDistance: 37, rearDistance: 37 }).warnings).toHaveLength(1);
  });
  it('Scharniere: Positionen gleichmäßig, Vorschlag nach Türhöhe', () => {
    expect([700, 900, 1200, 1900, 2300].map(suggestedHinges)).toEqual([2, 2, 3, 4, 5]);
    const r = hinges({ doorHeight: 1896, edgeDistance: 100, count: 0, cupDiameter: 35, cupEdgeDistance: 5 });
    expect(r.count).toBe(4);
    expect(r.positions).toEqual([100, 100 + 1696 / 3, 100 + (2 * 1696) / 3, 1796].map((v) => expect.closeTo(v, 6)));
    expect(r.cupCenter).toBe(22.5);
    expect(hinges({ doorHeight: 1896, edgeDistance: 100, count: 2, cupDiameter: 35, cupEdgeDistance: 5 }).warnings).toHaveLength(1);
  });
});

describe('Anzugsmoment (VDI-2230-Ansatz)', () => {
  it('Referenz: 8.8, μ = 0,12 → M8 ≈ 24,6 Nm, M10 ≈ 48 Nm, M12 ≈ 84 Nm (verbreitete Tabellenwerte)', () => {
    expect(boltTorque(8, 1.25, 640, 0.12, 0.12).torque).toBeCloseTo(24.6, 0);
    expect(Math.abs(boltTorque(10, 1.5, 640, 0.12, 0.12).torque - 48) / 48).toBeLessThan(0.03);
    expect(Math.abs(boltTorque(12, 1.75, 640, 0.12, 0.12).torque - 84) / 84).toBeLessThan(0.03);
    expect(Math.abs(boltTorque(6, 1, 640, 0.12, 0.12).torque - 10.1) / 10.1).toBeLessThan(0.05);
  });
  it('Moment skaliert linear mit der Streckgrenze, steigt mit der Reibung; Vorspannkraft sinkt mit der Reibung', () => {
    const a = boltTorque(10, 1.5, 640, 0.12, 0.12), b = boltTorque(10, 1.5, 940, 0.12, 0.12);
    expect(b.torque / a.torque).toBeCloseTo(940 / 640, 9);
    const dry = boltTorque(10, 1.5, 640, 0.16, 0.16);
    expect(dry.torque).toBeGreaterThan(a.torque);
    expect(dry.preload).toBeLessThan(a.preload);
    expect(() => boltTorque(10, 1.5, 640, 0, 0.1)).toThrow();
    expect(run(TORQUE_CALCS, 'anzugsmoment')[0]).toBeCloseTo(24.6, 0);
  });
  it('Hebel, Verlängerung, Einheiten', () => {
    expect(run(TORQUE_CALCS, 'drehmoment-hebel', { f: 200, l: 250 })[0]).toBe(50);
    expect(run(TORQUE_CALCS, 'verlaengerung', { m: 40, l: 300, e: 100 })[0]).toBeCloseTo(30, 9);
    expect(run(TORQUE_CALCS, 'moment-einheiten', { nm: 100 })[0]).toBeCloseTo(73.756, 3);
  });
});

describe('SHK, Elektro, Ausbau', () => {
  it('SHK-Referenzen', () => {
    // Rohr di 16: 0,201 l/m
    expect(run(SHK_CALCS, 'rohrinhalt', { di: 16, l: 10 })).toEqual([expect.closeTo(2.0106, 3), expect.closeTo(0.20106, 4)]);
    // 12 l/min durch di 16 → 0,995 m/s
    expect(run(SHK_CALCS, 'fliessgeschwindigkeit', { q: 12, di: 16 })[0]).toBeCloseTo(0.995, 2);
    // 1163 W bei 10 K → 100 l/h
    expect(run(SHK_CALCS, 'heizleistung', { p: 1163, dt: 10 })[0]).toBeCloseTo(100, 6);
    // Kupfer 10 m, 50 K → 8,3 mm
    expect(run(SHK_CALCS, 'laengenausdehnung', { alpha: 0.0166, l: 10, dt: 50 })[0]).toBeCloseTo(8.3, 9);
    expect(run(SHK_CALCS, 'gefaelle', { l: 6, g: 2 })[0]).toBeCloseTo(120, 9);
    expect(run(SHK_CALCS, 'druck', { bar: 1 })).toEqual([100, 14.5038, 10.1972]);
  });
  it('Elektro-Referenzen', () => {
    expect(run(ELECTRO_CALCS, 'leistung', { ph: 1, p: 2300, cos: 1 })[0]).toBeCloseTo(10, 9);
    expect(run(ELECTRO_CALCS, 'leistung', { ph: 3, p: 11000, cos: 1 })[0]).toBeCloseTo(15.877, 3);
    // 20 m, 16 A, 1,5 mm² Cu: 2·20·16 / (56·1,5) = 7,62 V = 3,31 %
    expect(voltageDrop(1, 20, 16, 1, 56, 1.5)).toBeCloseTo(7.619, 3);
    expect(run(ELECTRO_CALCS, 'spannungsfall')[0]).toBeCloseTo(3.313, 3);
    expect(voltageDrop(3, 50, 16, 1, 56, 2.5)).toBeCloseTo(9.897, 3);
    // 35 m, 16 A, 3 % von 230 V = 6,9 V → 2,90 mm² → 4 mm²
    expect(run(ELECTRO_CALCS, 'querschnitt')).toEqual([expect.closeTo(2.899, 3), 4]);
    // 60 W · 8 h · 365 d = 175,2 kWh · 0,35 € = 61,32 €
    expect(run(ELECTRO_CALCS, 'energiekosten')).toEqual([expect.closeTo(61.32, 6), expect.closeTo(175.2, 6), expect.closeTo(0.168, 6)]);
  });
  it('Ausbau-Referenzen', () => {
    expect(run(AUSBAU_CALCS, 'farbe', { a: 70, n: 2, e: 7, g: 10 })).toEqual([20, 2]);
    expect(run(AUSBAU_CALCS, 'wandflaeche')[0]).toBe(40);
    // 12 m² / (0,603 · 0,303) = 65,68 · 1,1 = 72,2 → 73
    expect(run(AUSBAU_CALCS, 'fliesen')[0]).toBe(73);
    expect(run(AUSBAU_CALCS, 'beton')).toEqual([expect.closeTo(1.2, 9), expect.closeTo(2880, 6), 116]);
  });
  it('Alle Rechner liefern mit Standardwerten endliche Ergebnisse und Rechenschritte', () => {
    for (const def of [...SHK_CALCS, ...TORQUE_CALCS, ...ELECTRO_CALCS, ...AUSBAU_CALCS]) {
      const r = runCalc(def, defaultValues(def));
      expect(r.ok, def.id).toBe(true);
      if (r.ok) expect(r.steps.length, def.id).toBeGreaterThan(0);
      const first = def.inputs.find((i) => i.minExclusive && i.min === 0 && !i.options);
      if (first) expect(runCalc(def, { ...defaultValues(def), [first.key]: 0 }).ok, def.id).toBe(false);
    }
  });
});

import { ELECTRO_EXTRA } from './technik';
describe('Weitere Elektro-Rechner', () => {
  it('Referenzwerte', () => {
    expect(run(ELECTRO_EXTRA, 'ohm', { u: 230, r: 46 })).toEqual([5, 1150]);
    // 25 m, 2,5 mm² Cu: 25/(56·2,5) = 178,6 mΩ
    expect(run(ELECTRO_EXTRA, 'leitungswiderstand', { l: 25, a: 2.5, k: 56, t: 20 })[0]).toBeCloseTo(178.57, 2);
    expect(run(ELECTRO_EXTRA, 'leitungswiderstand', { l: 25, a: 2.5, k: 56, t: 80 })[0]).toBeCloseTo(178.57 * 1.2358, 1);
    // 4 kW, 400 V, cos 0,82, η 86 % → 8,19 A
    expect(run(ELECTRO_EXTRA, 'motorstrom')[0]).toBeCloseTo(8.187, 2);
    // 16 A Drehstrom: S = 11,085 kVA
    expect(run(ELECTRO_EXTRA, 'scheinleistung', { ph: 3, i: 16, cos: 1 })).toEqual([expect.closeTo(11.085, 3), expect.closeTo(11.085, 3), expect.closeTo(0, 9)]);
    // 20 kW von cos 0,75 auf 0,95: 20·(0,8819 − 0,3287) = 11,06 kvar
    expect(run(ELECTRO_EXTRA, 'kompensation')[0]).toBeCloseTo(11.065, 2);
    expect(run(ELECTRO_EXTRA, 'max-laenge')[0]).toBeCloseTo(30.19, 2);
    // Zs 0,8 Ω → 287,5 A; B16: Ia 80 A, Zs,zul 2,875 Ω / Messwert 1,917 Ω
    expect(run(ELECTRO_EXTRA, 'abschaltbedingung')).toEqual([287.5, 80, 2.875, expect.closeTo(1.9167, 3)]);
    // 30 mA, 50 V → 1667 Ω
    expect(run(ELECTRO_EXTRA, 'erdungswiderstand')[0]).toBeCloseTo(1666.67, 1);
    for (const def of ELECTRO_EXTRA) expect(runCalc(def, defaultValues(def)).ok, def.id).toBe(true);
  });
});

describe('Motor-Typenschild', () => {
  it('4 kW, 400 V, 8,2 A, cos 0,82, 1440 1/min: η ≈ 85,9 %, 4-polig, Schlupf 4 %, M ≈ 26,5 Nm; unpassende Werte werden gemeldet', () => {
    const def = ELECTRO_EXTRA.find((c) => c.id === 'typenschild')!;
    const r = def.compute({ p: 4, u: 400, i: 8.2, cos: 0.82, n: 1440, fr: 50 });
    expect(r.outputs[0].value).toBeCloseTo(85.87, 1);
    expect(r.outputs[2].value).toBeCloseTo(26.53, 1);
    expect(r.outputs[3].value).toBe(4);
    expect(r.outputs[4].value).toBeCloseTo(4, 5);
    const bad = def.compute({ p: 4, u: 690, i: 8.2, cos: 0.82, n: 1440, fr: 50 });
    expect(bad.notes!.join(' ')).toMatch(/ungewöhnlich|passen nicht/);
    const wrongV = def.compute({ p: 4, u: 230, i: 8.2, cos: 0.82, n: 1440, fr: 50 });
    expect(wrongV.notes!.join(' ')).toMatch(/passen nicht zusammen/);
    expect(def.compute({ p: 0.75, u: 400, i: 2, cos: 0.75, n: 2820, fr: 50 }).outputs[3].value).toBe(2);
  });
});
