import { describe, expect, it } from 'vitest';
import { defaultsOf, ntcOhm, partById, PARTS, ptOhm } from './partCheck';
import { overall } from './ioCheck';

const run = (id: string, v: Record<string, number | string>) => { const p = partById(id); return p.check({ ...defaultsOf(p), ...v }); };
const row = (rows: ReturnType<typeof run>, k: string) => rows.find((r) => r.key === k)!;

describe('Bauteile prüfen', () => {
  it('jedes Bauteil: ohne Eingaben offen, eindeutige Kennungen', () => {
    expect(new Set(PARTS.map((p) => p.id)).size).toBe(PARTS.length);
    expect(PARTS.length).toBeGreaterThanOrEqual(16);
    for (const p of PARTS) expect(overall(p.check(defaultsOf(p))), p.id).toBe('offen');
  });
  it('Heizelement: 2000 W an 230 V → 26,45 Ω ± 10 %', () => {
    const ok = run('heizung', { p: 2000, r: 27, d: 'ja', g: 'nein' });
    expect(row(ok, 'r').limit).toBe('23,8 Ω … 29,1 Ω');
    expect(overall(ok)).toBe('io');
    expect(row(run('heizung', { p: 2000, r: 15 }), 'r').note).toMatch(/Windungsschluss/);
    expect(row(run('heizung', { p: 2000, g: 'ja' }), 'g').verdict).toBe('nio');
    expect(row(run('heizung', { d: 'nein' }), 'd').note).toMatch(/unterbrochen/);
  });
  it('Kondensator: 8 µF ± 5 %; aufgebläht zählt immer', () => {
    expect(row(run('kondensator', { c: 8, m: 7.8 }), 'm').verdict).toBe('io');
    expect(row(run('kondensator', { c: 8, m: 5.9 }), 'm')).toMatchObject({ verdict: 'nio', limit: '7,6 µF … 8,4 µF' });
    expect(overall(run('kondensator', { c: 8, m: 8, sicht: 'bad' }))).toBe('nio');
  });
  it('Schalter: Schließer und Öffner, verbrannte Kontakte', () => {
    expect(overall(run('schalter', { ein: 'ja', aus: 'nein' }))).toBe('io');
    expect(row(run('schalter', { ein: 'ja', aus: 'ja' }), 'aus').note).toMatch(/verklebt/);
    expect(overall(run('schalter', { art: 'nc', ein: 'nein', aus: 'ja' }))).toBe('io');
    expect(row(run('schalter', { ein: 'ja', aus: 'nein', r: 4 }), 'r').verdict).toBe('nio');
  });
  it('Drehstrommotor: Symmetrie; Einphasen-Motor: Reihe = Summe', () => {
    expect(row(run('motor3', { u: 12.1, v: 12.0, w: 12.2 }), 'sym').verdict).toBe('io');
    expect(row(run('motor3', { u: 12.1, v: 9.0, w: 12.2 }), 'sym').verdict).toBe('nio');
    const m = run('motor1', { h: 18, z: 42, s: 60, g: 'nein' });
    expect(overall(m)).toBe('io');
    expect(row(run('motor1', { h: 18, z: 42, s: 40 }), 's').verdict).toBe('nio');
    expect(row(run('motor1', { h: 0.05 }), 'h').note).toMatch(/Kurzschluss/);
  });
  it('Fühler: NTC nach B-Wert, Pt1000 nach IEC 60751', () => {
    expect(ntcOhm(10000, 3950, 25)).toBeCloseTo(10000);
    expect(Math.round(ntcOhm(10000, 3950, 0))).toBeGreaterThan(30000);
    expect(ptOhm(100, 0)).toBe(100);
    expect(ptOhm(100, 100)).toBeCloseTo(138.51, 1);
    expect(ptOhm(1000, 20)).toBeCloseTo(1077.9, 0);
    expect(row(run('pt', { r: 1078 }), 'r').verdict).toBe('io');
    expect(row(run('pt', { r: 1300 }), 'r').note).toMatch(/unterbrochen/);
    expect(row(run('ntc', { r25: 10000, r: 12400 }), 'r').verdict).toBe('io');
  });
  it('Leitung: 25 m, 1,5 mm² → 0,298 Ω rechnerisch; Diode; Batterie; Trafo', () => {
    expect(row(run('leitung', { l: 25, r: 0.4 }), 'r')).toMatchObject({ verdict: 'io', limit: '≤ 0,6 Ω' });
    expect(row(run('leitung', { l: 25, r: 2 }), 'r').verdict).toBe('nio');
    expect(overall(run('diode', { f: 0.62, s: 'nein' }))).toBe('io');
    expect(row(run('diode', { f: 0.02 }), 'f').note).toMatch(/durchlegiert/);
    expect(row(run('batterie', { typ: 'pb12', u: 11.7 }), 'u').verdict).toBe('nio');
    expect(row(run('batterie', { u: 1.55 }), 'u').verdict).toBe('io');
    expect(row(run('trafo', { ps: 'ja' }), 'ps').note).toMatch(/Gefährlich/);
    expect(row(run('trafo', { usoll: 12, u: 13.8 }), 'u').verdict).toBe('io');
  });
});

describe('Bauteile prüfen – Ergänzungen', () => {
  it('Lüftermotor: schwergängig, Wicklung, Spannung kommt nicht an', () => {
    expect(overall(run('luefter', { dreht: 'ja', r: 180, g: 'nein' }))).toBe('io');
    expect(row(run('luefter', { dreht: 'nein' }), 'dreht').note).toMatch(/Lager/);
    expect(row(run('luefter', { r: 9000 }), 'r').note).toMatch(/Thermosicherung/);
    expect(row(run('luefter', { r: 150, rsoll: 200 }), 'r')).toMatchObject({ verdict: 'nio', limit: '170 Ω … 230 Ω' });
    expect(row(run('luefter', { u: 0 }), 'u').note).toMatch(/Fehler liegt davor/);
    expect(row(run('luefter', { u: 231 }), 'u').verdict).toBe('io');
  });
  it('Druckschalter: schaltet unter Druck um; Schließer nur wenn eingetragen', () => {
    const ok = run('druckschalter', { ncRuhe: 'ja', ncDruck: 'nein', klick: 'ja' });
    expect(overall(ok)).toBe('io'); expect(ok.some((r) => r.key === 'noRuhe')).toBe(false);
    expect(row(run('druckschalter', { ncRuhe: 'ja', ncDruck: 'ja' }), 'ncDruck').note).toMatch(/Membran/);
    expect(row(run('druckschalter', { noDruck: 'nein' }), 'noDruck').verdict).toBe('nio');
  });
  it('Zündtrafo: Wicklungen, Datenblattvergleich in kΩ', () => {
    expect(overall(run('zuendtrafo', { p: 'ja', s: 'ja', pg: 'nein', sicht: 'ok' }))).toBe('io');
    expect(row(run('zuendtrafo', { s: 'nein' }), 's').note).toMatch(/kein Zündfunke/);
    expect(row(run('zuendtrafo', { rs: 5, rsoll: 10 }), 'rs')).toMatchObject({ verdict: 'nio', limit: '8 kΩ … 12 kΩ' });
    expect(partById('zuendtrafo').how).toMatch(/LEBENSGEFAHR/);
  });
  it('Magnetron: Heizfaden unter 1 Ω, kein Schluss zum Gehäuse', () => {
    expect(overall(run('magnetron', { r: 0.3, d: 'ja', g: 'nein', sicht: 'ok' }))).toBe('io');
    expect(row(run('magnetron', { r: 4 }), 'r').verdict).toBe('nio');
    expect(row(run('magnetron', { g: 'ja' }), 'g').note).toMatch(/Hochspannungssicherung/);
    expect(partById('magnetron').how).toMatch(/LEBENSGEFAHR/);
    expect(PARTS.length).toBe(20);
  });
});
