import { describe, expect, it } from 'vitest';
import { elektroBom, elektroChecks, ELEKTRO_DEFAULT, sanitizeElektro } from './elektroConfig';

describe('Elektro-Konfigurator', () => {
  it('Doppelsteckdose = 2 Steckdosen + 1 Rahmen 2-fach; Wechselschaltung = 2 Schalter, 2 Rahmen 1-fach', () => {
    const b = elektroBom({ ...ELEKTRO_DEFAULT, items: { steckdose2: 3, steckdose1: 2, wechsel: 1, schalter: 1 } });
    const q = (n: string) => b.find((l) => l.name.startsWith(n))?.qty;
    expect(q('Steckdose mit Schutzkontakt')).toBe(8);
    expect(q('Aus-/Wechselschalter')).toBe(3);
    expect(q('Abdeckrahmen 1-fach')).toBe(5); // 2 Steckdosen + 2 Wechsel-Stellen + 1 Schalter
    expect(q('Abdeckrahmen 2-fach')).toBe(3);
    expect(q('Unterputz-Gerätedose')).toBeUndefined();
    expect(b[0].detail).toContain('Mittelklasse · Reinweiß');
  });
  it('neue Dosen: eine je Einsatz; Leuchten bekommen Anschlussklemmen', () => {
    const b = elektroBom({ ...ELEKTRO_DEFAULT, newBoxes: true, items: { steckdose3: 1, leuchte: 2 } });
    expect(b.find((l) => l.name.startsWith('Unterputz'))!.qty).toBe(3);
    expect(b.find((l) => l.name.startsWith('Leuchtenanschluss'))!.qty).toBe(2);
  });
  it('Prüfungen: leer, Kreuzschalter ohne Wechselschaltung, Hinweise zu Durchschleifen und Fachkraft', () => {
    expect(elektroChecks(ELEKTRO_DEFAULT)[0].kind).toBe('error');
    expect(elektroChecks({ ...ELEKTRO_DEFAULT, items: { kreuz: 1 } }).some((c) => c.kind === 'error' && c.text.includes('Kreuzschalter'))).toBe(true);
    const t = elektroChecks({ ...ELEKTRO_DEFAULT, items: { steckdose2: 1 } }).map((c) => c.text).join(' ');
    expect(t).toContain('durchgeschleift');
    expect(t).toContain('Elektrofachkraft');
  });
  it('gespeicherte Daten werden geprüft', () => {
    expect(sanitizeElektro({ tier: 'x', items: { steckdose1: 2, foo: 3, schalter: -1 } })).toEqual({ tier: 'mittel', color: 'Reinweiß', newBoxes: false, items: { steckdose1: 2 } });
  });
});
