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
    expect(PARTS.length).toBeGreaterThanOrEqual(20);
  });
});

import { current3, DEVICES, heat3Ohm, thermoMv } from './partCheck';
describe('Bauteile prüfen – Großküchengeräte', () => {
  it('jedes Bauteil der Geräte-Listen hat eine Prüfung; Kombidämpfer deckt Heizung, Lüfter, Fühler, Wasser ab', () => {
    for (const d of DEVICES) for (const x of d.parts) expect(PARTS.some((p) => p.id === x.part), `${d.id}:${x.part}`).toBe(true);
    const k = DEVICES.find((d) => d.id === 'kombidaempfer')!.parts.map((x) => x.part);
    for (const need of ['netz3', 'strom3', 'heizung3', 'ssr', 'relais', 'thermo', 'motor3', 'pt', 'thermoelement', 'ventil', 'niveau', 'pumpe', 'schalter', 'netzteil']) expect(k, need).toContain(need);
    for (const p of PARTS) expect(overall(p.check(defaultsOf(p))), p.id).toBe('offen');
  });
  it('Drehstrom-Heizung: 18 kW im Dreieck → 26,7 Ω je Heizkreis; im Stern 8,9 Ω', () => {
    expect(heat3Ohm(18000, 400, true)).toBeCloseTo(26.67, 1);
    expect(heat3Ohm(18000, 400, false)).toBeCloseTo(8.89, 1);
    const r = run('heizung3', { p: 18, r1: 26.5, r2: 27.2, g: 'nein' });
    expect(row(r, 'r1')).toMatchObject({ verdict: 'io', limit: '24 Ω … 29,3 Ω' });
    expect(row(run('heizung3', { p: 18, r3: 900 }), 'r3').note).toMatch(/unterbrochen/);
    expect(row(run('heizung3', { p: 18, schaltung: 'stern', r1: 9 }), 'r1').verdict).toBe('io');
  });
  it('Stromaufnahme: 18 kW an 400 V → 26 A je Phase; eine Phase tot fällt auf', () => {
    expect(current3(18000, 400)).toBeCloseTo(25.98, 1);
    const r = run('strom3', { p: 18, i1: 25.4, i2: 26.3, i3: 12.9 });
    expect([row(r, 'i1').verdict, row(r, 'i2').verdict, row(r, 'i3').verdict]).toEqual(['io', 'io', 'nio']);
    expect(row(r, 'i3').note).toMatch(/Heizkreis an dieser Phase/);
  });
  it('Netzanschluss: fehlende Phase; Neutralleiter-Zeilen nur wenn gemessen', () => {
    const r = run('netz3', { u12: 401, u23: 228, u31: 399 });
    expect(row(r, 'u23').verdict).toBe('nio'); expect(r.length).toBe(3);
    expect(run('netz3', { u1: 231 }).length).toBe(4);
  });
  it('Thermoelement Typ K: 100 °C an der Spitze, 20 °C am Messgerät → etwa 3,3 mV', () => {
    expect(thermoMv('K', 100)).toBe(4.096);
    expect(thermoMv('K', 20)).toBeCloseTo(0.809, 2);
    expect(thermoMv('J', 200)).toBe(10.779);
    expect(row(run('thermoelement', { mv: 3.25 }), 'mv').verdict).toBe('io');
    expect(row(run('thermoelement', { mv: -3.2 }), 'mv').note).toMatch(/verpolt/);
    expect(row(run('thermoelement', { d: 'nein' }), 'd').note).toMatch(/Fühlerbruch/);
  });
  it('Halbleiterrelais: durchlegiert; Unterscheidung Relais oder Steuerung', () => {
    expect(row(run('ssr', { aus: 'ja' }), 'aus').note).toMatch(/dauernd an/);
    expect(row(run('ssr', { steuer: 'ja', last: 'nein' }), 'last')).toMatchObject({ verdict: 'nio' });
    expect(row(run('ssr', { steuer: 'nein', last: 'nein' }), 'last').note).toMatch(/Fehler liegt davor/);
  });
  it('Niveauelektrode, Netzteil, Induktionsspule, IGBT, Potentiometer, Energieregler, Pumpe', () => {
    expect(row(run('niveau', { g: 'ja' }), 'g').note).toMatch(/Kalkbrücke/);
    expect(row(run('netzteil', { usoll: 24, u: 21.5 }), 'u')).toMatchObject({ verdict: 'nio', limit: '22,8 V … 25,2 V' });
    expect(overall(run('induktion', { d: 'ja', r: 0.2, g: 'nein', sicht: 'ok' }))).toBe('io');
    expect(row(run('igbt', { kurz: 'ja' }), 'kurz').note).toMatch(/Durchlegiert/);
    expect(row(run('poti', { rsoll: 10000, r: 9100 }), 'r').verdict).toBe('io');
    expect(row(run('energieregler', { null: 'ja' }), 'null').note).toMatch(/klebt/);
    expect(row(run('pumpe', { dreht: 'nein' }), 'dreht').note).toMatch(/Kalk/);
  });
});
