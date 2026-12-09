import { describe, expect, it } from 'vitest';
import { bandLines, FORMATS } from '../print/library';
import { packScrewLines, rowsOf, SCREW_PRESETS, screwFields, type ScrewPart } from '../print/screwPresets';

const P = (text: string, id: ScrewPart, short = text) => ({ id, text, short });

describe('Schrauben-Etikett – was draufsteht', () => {
  it('Zeilen je Format', () => {
    expect(bandLines(FORMATS.band6)).toBe(1); expect(bandLines(FORMATS.band9)).toBe(2); expect(bandLines(FORMATS.band12)).toBe(2);
    expect(bandLines(FORMATS.band18)).toBe(3); expect(bandLines(FORMATS.band24)).toBe(3); expect(bandLines(FORMATS.e50x25)).toBe(3);
  });
  it('reicht der Platz, bekommt jede Angabe ihre Zeile', () => {
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb')], 3)).toEqual(['4 × 40', 'Spanplattenschraube', 'TX20']);
    expect(packScrewLines('4 × 40', [P('TX20', 'antrieb')], 2)).toEqual(['4 × 40', 'TX20']);
    expect(packScrewLines('4 × 40', [], 1)).toEqual(['4 × 40']);
  });
  it('reicht er nicht, rückt der Antrieb neben die Größe – nichts fällt weg', () => {
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb')], 2)).toEqual(['4 × 40 · TX20', 'Spanplattenschraube']);
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb')], 1)).toEqual(['4 × 40 · TX20 · Spanplattenschraube']);
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb'), P('Hartholz Ø 2,5–3 mm', 'vorbohren', 'Ø 2,5')], 3)).toEqual(['4 × 40 · TX20', 'Spanplattenschraube', 'Ø 2,5']);
    expect(packScrewLines('4 × 40', [P('Spanplattenschraube', 'art'), P('TX20', 'antrieb'), P('lang', 'vorbohren', 'Ø 2,5')], 2)).toEqual(['4 × 40 · TX20', 'Spanplattenschraube · Ø 2,5']);
    expect(packScrewLines('4 × 40', [P('', 'antrieb'), P('Spanplattenschraube', 'art')], 2)).toEqual(['4 × 40', 'Spanplattenschraube']);
  });
  it('Felder der Vorlage: ohne Angabe wie bisher; mit Auswahl nach Zeilenzahl', () => {
    const p = SCREW_PRESETS.find((x) => x.tool && rowsOf(x).length > 0)!;
    const s = rowsOf(p)[0].sizes[0];
    const old = screwFields('schraube', p, [s]);
    expect(screwFields('schraube', p, [s], '', undefined, { show: ['art', 'antrieb'], lines: 3 })).toEqual(old);
    const two = screwFields('schraube', p, [s], '', undefined, { show: ['art', 'antrieb'], lines: 2 });
    expect(two.zeile3).toBe('');
    if (old.zeile3) { expect(two.text.startsWith(`${old.text} · `)).toBe(true); expect(two.zeile2).toBe(old.zeile2); }
    const only = screwFields('schraube', p, [s], '', undefined, { show: ['antrieb'], lines: 2 });
    expect(only).toEqual({ text: old.text, zeile2: old.zeile3, zeile3: '' });
    expect(screwFields('schraube', p, [s], '', undefined, { show: [], lines: 3 })).toEqual({ text: old.text, zeile2: '', zeile3: '' });
  });
});
