import { describe, expect, it } from 'vitest';
import { pickScrew, plugMounting, screwChoices, suitableAnchors } from '../calc/anchors';
import { DEFAULT_LIMITS, evaluateCircuit, summary, type CircuitRow } from '../calc/inspection';
import { ANCHOR_TYPES, PLUG_SCREW } from '../data/anchorData';
import { WALLS } from '../data/fischerAnchors';

describe('Dübel', () => {
  it('Montagegeometrie: Dübel 8 × 40, Schraube 5 mm, 19 mm Anbauteil → Bohrtiefe 50, Schraube ≥ 64 → 70', () => {
    const r = plugMounting({ plug: 8, plugLength: 40, screw: 5, fixture: 19, nonBearing: 0 });
    expect(r).toMatchObject({ drill: 8, drillDepth: 50, minScrew: 64, screwLength: 70, screwFits: true });
    expect(r.screwRange).toEqual({ min: 4.5, max: 6 });
  });
  it('Putz zählt bei Bohrtiefe und Schraubenlänge mit; unpassende Schraube wird gemeldet', () => {
    const r = plugMounting({ plug: 6, plugLength: 30, screw: 4, fixture: 10, nonBearing: 15 });
    expect(r.drillDepth).toBe(55);
    expect(r.minScrew).toBe(59);
    expect(r.screwLength).toBe(60);
    expect(r.warnings.some((w) => /tragen nicht/.test(w))).toBe(true);
    expect(plugMounting({ plug: 10, plugLength: 50, screw: 4, fixture: 5, nonBearing: 0 }).screwFits).toBe(false);
    expect(() => plugMounting({ plug: 6, plugLength: 30, screw: 6, fixture: 0, nonBearing: 0 })).toThrow();
    expect(() => plugMounting({ plug: 0, plugLength: 30, screw: 4, fixture: 0, nonBearing: 0 })).toThrow();
  });
  it('Schraubendicke wird gewählt, nicht unterstellt: 8 × 40 mit 5 mm → 64, mit 6 mm → 65', () => {
    expect(screwChoices(8)).toEqual([4.5, 5, 6]);
    expect(screwChoices(5)).toEqual([3, 3.5, 4]);
    expect(pickScrew(8, 5)).toBe(5);
    expect(pickScrew(8, NaN)).toBe(6); // nichts gewählt → dickste passende (längste Mindestlänge)
    expect(pickScrew(8, 10)).toBe(6); // passt nicht zum Dübel → dickste passende
    const base = { plug: 8, plugLength: 40, fixture: 19, nonBearing: 0 };
    expect(plugMounting({ ...base, screw: pickScrew(8, 5) }).minScrew).toBe(64);
    expect(plugMounting({ ...base, screw: pickScrew(8, NaN) }).minScrew).toBe(65);
  });
  it('Auswahl nach Wandart (dieselben Ids wie im Dübel-Berater) und Last', () => {
    const ids = (s: Parameters<typeof suitableAnchors>[0], l: Parameters<typeof suitableAnchors>[1]) => suitableAnchors(s, l).map((a) => a.id);
    expect(ids('beton', 'schwer')).toEqual(['bolzen', 'betonschraube', 'injektion', 'hinterschnitt']);
    expect(ids('lochstein', 'schwer')).toEqual(['injektion']);
    expect(ids('gipskarton', 'schwer')).toEqual([]);
    expect(ids('lochstein', 'leicht')).toEqual(['universal']);
    expect(ids('gipskarton', 'mittel')).toContain('metallhohlraum');
    expect(ids('beton', 'leicht')).not.toContain('bolzen');
  });
  it('Katalog ist vollständig, eindeutig und enthält keine Lastwerte', () => {
    expect(new Set(ANCHOR_TYPES.map((a) => a.id)).size).toBe(ANCHOR_TYPES.length);
    const wallIds = WALLS.map((w) => w.id) as string[];
    for (const a of ANCHOR_TYPES) for (const w of a.substrates) expect(wallIds, `${a.id}: ${w}`).toContain(w);
    // jede Wand außer Holz (dort: Schraube direkt) hat mindestens eine Dübelart
    for (const w of WALLS.filter((x) => x.id !== 'holz')) expect(ANCHOR_TYPES.some((a) => a.substrates.includes(w.id)), w.id).toBe(true);
    for (const a of ANCHOR_TYPES) {
      expect(a.mounting.length && a.products.length && a.loads.length, a.id).toBeTruthy();
      expect(JSON.stringify(a)).not.toMatch(/\d\s?(kN|kg\b|N\b)/);
    }
    for (const p of PLUG_SCREW) expect(p.screwMax).toBeLessThan(p.plug);
  });
});

describe('Elektro-Messprotokoll', () => {
  const row = (o: Partial<CircuitRow> = {}): CircuitRow => ({ id: 'c', name: 'Steckdosen Küche', characteristic: 'B', rated: 16, area: 2.5, length: 20, rpe: 0.2, riso: 250, zs: 0.65, rcdRated: 30, rcdTime: 24, rcdCurrent: 21, ...o });
  it('Grenzwert Schleifenimpedanz B16: 2/3 · 230 / 80 = 1,917 Ω', () => {
    const e = evaluateCircuit(row(), DEFAULT_LIMITS);
    expect(e.zsLimit).toBeCloseTo(1.9167, 3);
    expect(e.ik).toBeCloseTo(353.8, 1);
    expect(e.rpeExpected).toBeCloseTo(0.1429, 3); // 20 / (56 · 2,5)
    expect(e).toMatchObject({ zs: 'ok', riso: 'ok', rcdTime: 'ok', rcdCurrent: 'ok', overall: 'ok' });
    expect(evaluateCircuit(row({ characteristic: 'C' }), DEFAULT_LIMITS).zsLimit).toBeCloseTo(0.9583, 3);
  });
  it('Überschreitungen und fehlende Messwerte', () => {
    expect(evaluateCircuit(row({ zs: 2.1 }), DEFAULT_LIMITS)).toMatchObject({ zs: 'fail', overall: 'fail' });
    expect(evaluateCircuit(row({ riso: 0.4 }), DEFAULT_LIMITS).riso).toBe('fail');
    expect(evaluateCircuit(row({ rcdTime: 320 }), DEFAULT_LIMITS).rcdTime).toBe('fail');
    expect(evaluateCircuit(row({ rcdCurrent: 12 }), DEFAULT_LIMITS).rcdCurrent).toBe('fail'); // ≤ 50 % von 30 mA
    expect(evaluateCircuit(row({ rcdCurrent: 31 }), DEFAULT_LIMITS).rcdCurrent).toBe('fail');
    expect(evaluateCircuit(row({ zs: NaN }), DEFAULT_LIMITS)).toMatchObject({ zs: 'none', overall: 'incomplete' });
    // ohne RCD zählen die RCD-Felder nicht
    expect(evaluateCircuit(row({ rcdRated: NaN, rcdTime: NaN, rcdCurrent: NaN }), DEFAULT_LIMITS).overall).toBe('ok');
    // ein Fehler wiegt schwerer als ein fehlender Wert
    expect(evaluateCircuit(row({ zs: NaN, riso: 0.2 }), DEFAULT_LIMITS).overall).toBe('fail');
  });
  it('Grenzwerte sind einstellbar; Zusammenfassung', () => {
    expect(evaluateCircuit(row({ zs: 2.1 }), { ...DEFAULT_LIMITS, zsFactor: 1 }).zs).toBe('ok'); // 2,875 Ω rechnerisch
    expect(evaluateCircuit(row({ rcdTime: 250 }), { ...DEFAULT_LIMITS, rcdTimeMax: 200 }).rcdTime).toBe('fail');
    // „in Ordnung“ erst, wenn auch Polarität, Prüftaste und Funktion abgehakt sind (gleiche Bewertung wie Ausdruck)
    const done = { polarity: 'io' as const, rcdButton: 'io' as const, funktion: 'io' as const };
    expect(summary([row(done), row({ ...done, zs: 3 }), row({ ...done, riso: NaN })], DEFAULT_LIMITS)).toEqual({ ok: 1, fail: 1, incomplete: 1 });
    expect(summary([row()], DEFAULT_LIMITS)).toEqual({ ok: 0, fail: 0, incomplete: 1 });
  });
});
