import { describe, expect, it } from 'vitest';
import { beam, brightness, electric, LIGHT_DEFAULTS, type LightInput } from './lightPlan';

const I = (x: Partial<LightInput> = {}): LightInput => ({ ...LIGHT_DEFAULTS, wPerM: 9.6, lmPerM: 900, ledsPerM: 60, length: 5, ...x });

describe('Lichtplaner', () => {
  it('Abstrahlung: 120° in 100 mm Abstand leuchtet je Seite 173 mm aus', () => {
    const b = beam({ beam: 120, dist: 100, back: 500, lipH: 0, lipDist: 0, ledsPerM: 60 })!;
    expect(b.toBack).toBeCloseTo(173.2, 1); expect(b.toRoom).toBeCloseTo(173.2, 1); expect(b.backWall).toBe(0); expect(b.lipCuts).toBe(false);
  });
  it('Rückwand nah: Licht trifft die Wand; Blende schneidet raumseitig ab', () => {
    const b = beam({ beam: 120, dist: 100, back: 30, lipH: 30, lipDist: 30, ledsPerM: 60 })!;
    expect(b.toBack).toBe(30);
    expect(b.backWall).toBeCloseTo(100 - 30 / Math.tan(Math.PI / 3), 1); // 82,7 mm der Wand werden angestrahlt
    expect(b.lipCuts).toBe(true); expect(b.toRoom).toBe(100); // 100 · 30 / 30
    expect(b.band).toBe(130);
  });
  it('Lichtpunkte: Abstand zur Fläche im Verhältnis zum LED-Abstand', () => {
    expect(beam({ beam: 120, dist: 20, back: 30, lipH: 0, lipDist: 0, ledsPerM: 30 })!.dots).toBe('grenzwertig'); // 33 mm Raster, 20 mm Abstand
    expect(beam({ beam: 120, dist: 10, back: 30, lipH: 0, lipDist: 0, ledsPerM: 30 })!.dots).toBe('punkte');
    expect(beam({ beam: 120, dist: 80, back: 30, lipH: 0, lipDist: 0, ledsPerM: 60 })!.dots).toBe('gleichmaessig');
    expect(beam({ beam: 120, dist: 80, back: 30, lipH: 0, lipDist: 0, ledsPerM: NaN })!.dots).toBe('offen');
    expect(beam({ beam: 200, dist: 80, back: 30, lipH: 0, lipDist: 0, ledsPerM: 60 })).toBeNull();
  });
  it('Elektrik 12 V: 5 m × 9,6 W/m = 48 W, 4 A, Netzteil mit 20 % Reserve 57,6 W', () => {
    const e = electric(I())!;
    expect(e.power).toBe(48); expect(e.current).toBe(4); expect(e.psu).toBe(57.6); expect(e.segments).toBe(1); expect(e.feedPoints).toBe(1);
    // ΔU = 2 · 2 m · 4 A / (56 · 1,5) = 0,19 V = 1,6 %
    expect(e.dropV).toBeCloseTo(0.19, 2); expect(e.dropPct).toBeCloseTo(1.6, 1); expect(e.dropOk).toBe(true);
  });
  it('lange Strecke: 12 m bei höchstens 5 m je Einspeisung → 3 Abschnitte; mit Mitteneinspeisung 2 Einspeisepunkte', () => {
    const end = electric(I({ length: 12 }))!;
    expect(end.segments).toBe(3); expect(end.feedPoints).toBe(3); expect(end.segLength).toBe(4); expect(end.feedCurrent).toBeCloseTo(3.2, 2);
    const mid = electric(I({ length: 12, feed: 'mitte' }))!;
    expect(mid.feedPoints).toBe(2); expect(mid.segments).toBe(3);
    const both = electric(I({ length: 8, feed: 'beide' }))!;
    expect(both.feedPoints).toBe(1); expect(both.feedCurrent).toBeCloseTo(3.2, 2); // 6,4 A auf zwei Zuleitungen
  });
  it('zu lange, dünne Zuleitung wird gemeldet und ein passender Querschnitt genannt; 24 V halbiert den Strom', () => {
    const e = electric(I({ cable: 10, area: 0.5 }))!;
    expect(e.dropOk).toBe(false); expect(e.dropPct).toBeCloseTo(23.8, 1); expect(e.minArea).toBe(4);
    expect(e.warnings.join(' ')).toContain('4 mm²');
    expect(e.maxCable).toBeCloseTo(1.3, 1);
    expect(electric(I({ voltage: 24 }))!.current).toBe(2);
    expect(electric(I({ length: 20 }))!.warnings.join(' ')).toContain('Gesamtstrom');
  });
  it('fehlende Datenblattwerte ergeben kein Ergebnis statt geratener Zahlen', () => {
    expect(electric({ ...LIGHT_DEFAULTS, length: 5 })).toBeNull();
    expect(brightness(I())).toBeNull();
  });
  it('Helligkeit: 4500 lm · 0,6 · 0,8 auf 20 m² ≈ 108 lx', () => {
    const b = brightness(I({ roomL: 5, roomW: 4 }))!;
    expect(b.flux).toBe(4500); expect(b.useful).toBe(2160); expect(b.lux).toBe(108);
  });
});

import { alongPerimeter, layout, perimeterPoint, type LayoutInput } from './lightPlan';
const LI = (x: Partial<LayoutInput> = {}): LayoutInput => ({ roomL: 5, roomW: 4, walls: ['oben'], psuWall: 'oben', psuOff: 0, maxRun: 5, voltage: 12, wPerM: 9.6, area: 1.5, dropLimit: 3, reserve: 20, ...x });
describe('Verlegeplan', () => {
  it('Umfang abwickeln und kürzester Weg', () => {
    expect(perimeterPoint(2, 5, 4)).toEqual({ x: 2, y: 0 }); expect(perimeterPoint(7, 5, 4)).toEqual({ x: 5, y: 2 });
    expect(perimeterPoint(11, 5, 4)).toEqual({ x: 3, y: 4 }); expect(perimeterPoint(16, 5, 4)).toEqual({ x: 0, y: 2 });
    expect(alongPerimeter(1, 17, 18)).toEqual({ dist: 2, dir: -1 }); expect(alongPerimeter(1, 6, 18)).toEqual({ dist: 5, dir: 1 });
  });
  it('eine Wand, Netzteil in der Ecke: ein Abschnitt, Zuleitung 0 m', () => {
    const p = layout(LI())!;
    expect(p.segs).toHaveLength(1); expect(p.segs[0]).toMatchObject({ length: 5, corners: 0, feed: 0 });
    expect(p.feeds).toHaveLength(1); expect(p.feeds[0].cable).toBe(0); expect(p.stripTotal).toBe(5); expect(p.power).toBe(48); expect(p.psuW).toBe(57.6);
  });
  it('rundum 18 m bei höchstens 5 m: 4 Abschnitte zu 4,5 m, geschlossen; benachbarte Abschnitte teilen sich Einspeisepunkte', () => {
    const p = layout(LI({ walls: ['oben', 'rechts', 'unten', 'links'], psuOff: 0 }))!;
    expect(p.closed).toBe(true); expect(p.segs.map((s) => s.length)).toEqual([4.5, 4.5, 4.5, 4.5]); expect(p.stripTotal).toBe(18);
    // Netzteil bei 0: Abschnitt 1 (0–4,5) und 4 (13,5–18) am Punkt 0; Abschnitt 2 (4,5–9) bei 4,5; Abschnitt 3 (9–13,5) bei 13,5
    expect(p.feeds.map((f) => [f.pos, f.cable, f.segs])).toEqual([[0, 0, [1, 4]], [4.5, 4.5, [2]], [13.5, 4.5, [3]]]);
    expect(p.feeds[0].current).toBeCloseTo(7.2, 2); // 9 m · 9,6 W/m / 12 V
    expect(p.corners).toBe(2); // Ecke bei 5 m liegt in Abschnitt 2, Ecke bei 14 m in Abschnitt 4; 9 m und 18 m sind Abschnittsgrenzen
    expect(p.cableTotal).toBe(9);
  });
  it('gegenüberliegende Wände sind zwei getrennte Läufe; über Eck zusammenhängende Wände ein Lauf (auch über den Anfang hinweg)', () => {
    const two = layout(LI({ walls: ['oben', 'unten'], psuWall: 'rechts', psuOff: 2 }))!;
    expect(two.segs.map((s) => [s.from, s.to])).toEqual([[0, 5], [9, 14]]);
    expect(two.feeds.map((f) => f.cable)).toEqual([2, 2]); // je 2 m bis zur nächsten Ecke
    const wrap = layout(LI({ walls: ['links', 'oben'], maxRun: 10 }))!;
    expect(wrap.segs).toHaveLength(1); expect(wrap.segs[0]).toMatchObject({ from: 14, to: 23, length: 9, corners: 1 });
  });
  it('lange Zuleitung: Spannungsfall je Einspeisung und passender Querschnitt', () => {
    const p = layout(LI({ walls: ['unten'], psuWall: 'oben', psuOff: 0, area: 0.5 }))!;
    // Abschnitt unten 9–14; näheres Ende ist 14 (4 m über links) – 4 A, 2·4·4/(56·0,5)=1,14 V = 9,5 %
    expect(p.feeds[0]).toMatchObject({ pos: 14, cable: 4, dropOk: false }); expect(p.feeds[0].dropPct).toBeCloseTo(9.5, 1); expect(p.feeds[0].minArea).toBe(2.5);
  });
  it('ohne Wände oder Raummaße kein Plan; ohne Watt-Angabe Plan ohne Stromwerte', () => {
    expect(layout(LI({ walls: [] }))).toBeNull(); expect(layout(LI({ roomL: NaN }))).toBeNull();
    const p = layout(LI({ wPerM: NaN }))!; expect(p.stripTotal).toBe(5); expect(Number.isNaN(p.power)).toBe(true);
  });
});
