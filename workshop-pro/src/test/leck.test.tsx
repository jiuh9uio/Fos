import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { durationText, leakResult, litres } from '../calc/leak';
import { finishLeakTest, leakStore, normalizeLeak, startLeakTest } from '../store/leak';
import { LeakCard, isWaterMeter } from '../modules/LeakCard';
import type { Meter } from '../store/meters';

const T0 = '2026-12-07T08:00:00.000Z';
const plus = (min: number) => new Date(Date.parse(T0) + min * 60000).toISOString();
const meter: Meter = { id: 'w1', name: 'Wasser Haus', kind: 'wasser_kalt', unit: 'm³', number: '', note: '', interval: 'monat', price: 4, readings: [], createdAt: '' };

beforeEach(() => leakStore.set(() => ({ running: {}, done: [] })));
afterEach(() => cleanup());

describe('Leck-Prüfung – Rechnung', () => {
  it('unveränderter Stand = dicht', () => {
    expect(leakResult({ at: T0, value: 1234.567 }, { at: plus(120), value: 1234.567 })).toMatchObject({ verdict: 'dicht', minutes: 120, diff: 0, perDay: null });
  });
  it('jede Bewegung wird gemeldet und auf 24 h hochgerechnet', () => {
    const r = leakResult({ at: T0, value: 1234.567 }, { at: plus(120), value: 1234.569 });
    expect(r.verdict).toBe('fluss');
    expect(r.diff).toBeCloseTo(0.002, 9);
    expect(r.perDay).toBeCloseTo(0.024, 9);
    expect(litres(r.perDay as number, 'm³')).toBeCloseTo(24, 6);
  });
  it('zu kurz, rückwärts und kaputte Zeit ergeben kein Ergebnis', () => {
    expect(leakResult({ at: T0, value: 5 }, { at: plus(5), value: 5 }).verdict).toBe('zu_kurz');
    expect(leakResult({ at: T0, value: 5 }, { at: plus(60), value: 4.9 }).verdict).toBe('ungueltig');
    expect(leakResult({ at: 'x', value: 5 }, { at: plus(60), value: 5 }).verdict).toBe('ungueltig');
    expect(leakResult({ at: plus(60), value: 5 }, { at: T0, value: 5 }).verdict).toBe('ungueltig');
  });
  it('Hilfstexte', () => {
    expect(durationText(45)).toBe('45 Minuten');
    expect(durationText(60)).toBe('1 Stunde');
    expect(durationText(135)).toBe('2 Stunden 15 Minuten');
    expect(litres(1, 'kWh')).toBeNull();
    expect(litres(3, 'Liter')).toBe(3);
  });
});

describe('Leck-Prüfung – Speicher', () => {
  it('speichert nur auswertbare Ergebnisse', () => {
    startLeakTest('w1', 10, T0);
    expect(finishLeakTest('w1', 10, plus(3))).toBeNull();
    expect(leakStore.get().running.w1).toBeTruthy();
    expect(finishLeakTest('w1', 9, plus(60))).toBeNull();
    const t = finishLeakTest('w1', 10.004, plus(60));
    expect(t?.end.value).toBe(10.004);
    expect(leakStore.get().running.w1).toBeUndefined();
    expect(leakStore.get().done).toHaveLength(1);
    expect(finishLeakTest('w1', 11, plus(90))).toBeNull();
  });
  it('räumt kaputte Daten weg', () => {
    const db = normalizeLeak({ running: { a: { at: 'nix', value: 1 }, b: { at: T0, value: 2 } }, done: [{ id: 'x', meterId: 'b', start: { at: T0, value: 1 }, end: { at: T0 } }, null] });
    expect(Object.keys(db.running)).toEqual(['b']);
    expect(db.done).toEqual([]);
    expect(normalizeLeak(null)).toEqual({ running: {}, done: [] });
  });
});

describe('Leck-Prüfung – Karte', () => {
  const show = () => render(<MemoryRouter><LeakCard meter={meter} /></MemoryRouter>);
  it('nur für Wasserzähler', () => {
    expect(isWaterMeter({ kind: 'wasser_warm' })).toBe(true);
    expect(isWaterMeter({ kind: 'strom' })).toBe(false);
  });
  it('Start ohne Zahl wird abgelehnt, mit Zahl läuft die Prüfung', () => {
    const a = show();
    fireEvent.click(a.container.querySelector('[data-leak-start]')!);
    expect(a.container.querySelector('[data-leak-error]')?.textContent).toMatch(/Zählerstand eintippen/);
    fireEvent.change(a.container.querySelector('input')!, { target: { value: '1234,567' } });
    fireEvent.click(a.container.querySelector('[data-leak-start]')!);
    expect(leakStore.get().running.w1?.value).toBe(1234.567);
    expect(a.container.textContent).toMatch(/Prüfung läuft/);
    // sofort beenden = zu kurz, nichts wird gespeichert
    fireEvent.change(a.container.querySelector('input')!, { target: { value: '1234,567' } });
    fireEvent.click(a.container.querySelector('[data-leak-finish]')!);
    expect(a.container.querySelector('[data-leak-error]')?.textContent).toMatch(/mindestens 15 Minuten/);
    expect(leakStore.get().done).toHaveLength(0);
  });
  it('zeigt Alarm, wenn Wasser geflossen ist, und verweist auf die Notfallkarte', () => {
    startLeakTest('w1', 1234.567, new Date(Date.now() - 3 * 3600000).toISOString());
    const a = show();
    fireEvent.change(a.container.querySelector('input')!, { target: { value: '1234,570' } });
    fireEvent.click(a.container.querySelector('[data-leak-finish]')!);
    const alarm = a.container.querySelector('[data-leak-alarm]')?.textContent ?? '';
    expect(alarm).toMatch(/es ist Wasser geflossen/);
    expect(alarm).toMatch(/3 Liter in 3 Stunden/);
    expect(alarm).toMatch(/24 Liter am Tag/);
    expect(a.container.querySelector('[data-leak-result] a[href="/notfall"]')).toBeTruthy();
    expect(a.container.querySelector('[data-leak-history]')?.textContent).toMatch(/Wasser geflossen/);
  });
  it('meldet „dicht", wenn sich nichts bewegt hat', () => {
    startLeakTest('w1', 50, new Date(Date.now() - 3 * 3600000).toISOString());
    const a = show();
    fireEvent.change(a.container.querySelector('input')!, { target: { value: '50' } });
    fireEvent.click(a.container.querySelector('[data-leak-finish]')!);
    expect(a.container.querySelector('[data-leak-result]')?.textContent).toMatch(/Kein Wasser geflossen/);
    expect(a.container.querySelector('[data-leak-alarm]')).toBeNull();
  });
});
