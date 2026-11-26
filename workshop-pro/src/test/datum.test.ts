import { describe, expect, it } from 'vitest';
import { fmtDate, fmtDateTime, todayIso } from '../core/date';
import { money } from '../core/num';

describe('einheitliche Anzeige', () => {
  it('Datum immer zweistellig, Kalendertag ohne Zeitzonen-Sprung', () => {
    expect(fmtDate('2026-03-05')).toBe('05.03.2026');
    expect(fmtDate('')).toBe('');
    expect(fmtDate('kein Datum')).toBe('');
    expect(fmtDateTime(new Date(2026, 10, 9, 7, 5))).toBe('09.11.2026, 07:05');
    expect(todayIso(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
  it('Geld', () => { expect(money(1234.5)).toMatch(/^1\.234,50\s€$/); });
});
