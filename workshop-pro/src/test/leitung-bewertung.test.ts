import { describe, expect, it } from 'vitest';
import { dimensionCable, type CableInput } from '../calc/cable';
import { cableVerdict } from '../calc/cableVerdict';

const base: CableInput = { phases: 1, current: 16, cosPhi: 1, length: 20, method: 'C', ambientTemp: 30, circuits: 1, factorOverride: NaN, breaker: 0, characteristic: 'B', dropLimitPercent: 3, sourceImpedance: 0.3, kappa: 56 };
const v = (x: Partial<CableInput>) => { const s = { ...base, ...x }; return cableVerdict(s, dimensionCable(s)); };

describe('Leitung: Bewertung in Klartext', () => {
  it('Beispielwert der Vorimpedanz → nur „mit Vorbehalt“', () => {
    const r = v({});
    expect(r.level).toBe('vorbehalt');
    expect(r.points.join(' ')).toMatch(/Beispielwert 0,3 Ω/);
  });
  it('gemessene Vorimpedanz, geprüfte Zeile, Faktor 1 → erfüllt, aber nie „sicher“ und immer Hinweis auf Messung', () => {
    const r = v({ sourceImpedance: 0.25 });
    expect(r.level).toBe('erfuellt');
    const all = [r.title, ...r.points].join(' ');
    expect(all).not.toMatch(/sicher|freigegeben/i);
    expect(all).toMatch(/kein Nachweis/);
  });
  it('Häufung → Vorbehalt wegen ungeprüfter Faktoren', () => {
    expect(v({ sourceImpedance: 0.25, circuits: 4 }).points.join(' ')).toMatch(/Häufungsfaktor/);
  });
  it('viel zu lang → nicht erfüllt mit Grund', () => {
    const r = v({ sourceImpedance: 0.25, length: 2000, current: 32 });
    expect(r.level).toBe('nicht');
    expect(r.points.length).toBeGreaterThan(1);
  });
});

import { resultConflicts, suggestResult } from '../calc/inspection';
describe('Prüfprotokoll: Gesamtbeurteilung', () => {
  it('kein Vorschlag „ohne Mängel“ bei Lücken; Widerspruch wird gemeldet', () => {
    const vis = [{ state: 'io' as const }, { state: '' as const }];
    expect(suggestResult([{ verdict: 'io' }], vis)).toBe('');
    expect(suggestResult([{ verdict: 'io' }], [{ state: 'nio' }])).toBe('mit');
    expect(suggestResult([{ verdict: 'io' }], [{ state: 'na' }, { state: 'io' }])).toBe('ohne');
    const c = resultConflicts('ohne', [{ verdict: 'offen' }, { verdict: 'io' }], vis);
    expect(c.join(' ')).toMatch(/1 Stromkreis\(en\) fehlen Messwerte/);
    expect(c.join(' ')).toMatch(/Sichtprüfung sind noch nicht beurteilt/);
    expect(resultConflicts('mit', [{ verdict: 'offen' }], vis)).toEqual([]);
  });
});
