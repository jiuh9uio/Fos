// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { quickTemps, rangePresets, startQuestion, type CoolUnit } from '../calc/coolLog';
import { coolStore, saveUnit, setStartPref, setUnitRange, startPref } from '../store/coolLog';
import { CoolStartDialog } from '../ui/CoolStartDialog';

const U = (p: Partial<CoolUnit> = {}): CoolUnit => ({ id: 'k1', name: 'Kühlschrank Küche', kind: 'kuehlschrank', max: 7, min: null, checks: 1, location: '', active: true, updatedAt: '2026-01-01T00:00:00.000Z', ...p });
const reset = () => { localStorage.clear(); coolStore.set({ units: [], entries: [], lastBy: '' }); };
beforeEach(() => { reset(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 3, 9, 15)); });
afterEach(() => { cleanup(); vi.useRealTimers(); reset(); });
const show = () => render(<MemoryRouter><CoolStartDialog /></MemoryRouter>);
const q = (sel: string) => document.body.querySelector(sel);

describe('Kühlprotokoll: Abfrage beim Start – Logik', () => {
  it('Bereiche zum Antippen je Art; Richtwerte gekennzeichnet', () => {
    expect(rangePresets('kuehlschrank')[0]).toMatchObject({ max: 7, min: null, note: 'Richtwert' });
    expect(rangePresets('tiefkuehl')[0]).toMatchObject({ max: -18, min: null, note: 'Richtwert' });
    expect(rangePresets('kuehlschrank').filter((p) => p.note)).toHaveLength(1);
    expect(rangePresets('sonstiges')).toEqual([]);
  });
  it('Temperaturen zum Antippen rund um den Bereich', () => {
    expect(quickTemps(U())).toEqual([-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(quickTemps(U({ kind: 'tiefkuehl', max: -18 }))).toEqual([-25, -24, -23, -22, -21, -20, -19, -18, -17, -16, -15]);
    expect(quickTemps(U({ min: 0, max: 4 }))).toEqual([-1, 0, 1, 2, 3, 4, 5, 6, 7]);
  });
  it('fragt nur Geräte mit offener Messung; ohne Bereich zuerst', () => {
    const a = U(), b = U({ id: 'k2', name: 'Truhe', kind: 'tiefkuehl', max: null }), c = U({ id: 'k3', active: false });
    const list = startQuestion([a, b, c], [], '2026-12-03T09:15');
    expect(list.map((x) => x.unit.id)).toEqual(['k2', 'k1']);
    expect(list[0].needsRange).toBe(true);
    const done = startQuestion([a], [{ id: 'm', unitId: 'k1', at: '2026-12-03T08:00', temp: 4, by: 'MK', action: '', note: '', savedAt: '' }], '2026-12-03T09:15');
    expect(done).toEqual([]);
  });
  it('Bereich ändern prüft die Eingabe', () => {
    saveUnit({ ...U(), id: 'k1' });
    expect(() => setUnitRange('k1', 'kuehlschrank', 5, 2)).toThrow(/kälter/);
    expect(() => setUnitRange('k1', 'kuehlschrank', null, null)).toThrow(/Bereich/);
    setUnitRange('k1', 'tiefkuehl', -25, -18);
    expect(coolStore.get().units[0]).toMatchObject({ kind: 'tiefkuehl', min: -25, max: -18 });
  });
});

describe('Kühlprotokoll: Abfrage beim Start – Oberfläche', () => {
  it('ohne Geräte oder abgeschaltet: kein Fenster', () => {
    show();
    expect(q('[data-cool-start]')).toBeNull();
    cleanup();
    coolStore.set({ units: [U()], entries: [], lastBy: 'MK' });
    setStartPref({ off: true });
    show();
    expect(q('[data-cool-start]')).toBeNull();
  });

  it('Art und Bereich antippen, Temperatur antippen, bestätigen', () => {
    coolStore.set({ units: [U({ name: 'Truhe Keller', kind: 'sonstiges', max: null })], entries: [], lastBy: 'MK' });
    show();
    expect(q('[data-cool-start]')).not.toBeNull();
    expect(q('[data-cs-temp]')).toBeNull(); // erst den Bereich festlegen
    fireEvent.click(q('[data-cs-kind="tiefkuehl"]')!);
    fireEvent.click(q('[data-cs-preset="−18 °C oder kälter"]')!);
    expect(coolStore.get().units[0]).toMatchObject({ kind: 'tiefkuehl', max: -18, min: null });
    expect(q('[data-cs-limit]')?.textContent).toBe('höchstens −18,0 °C');
    fireEvent.click(q('[data-cs-temp="-20"]')!);
    expect(q('[data-cs-value]')?.textContent).toBe('−20,0 °C');
    fireEvent.click(q('[data-cs-save="k1"]')!);
    expect(coolStore.get().entries).toHaveLength(1);
    expect(coolStore.get().entries[0]).toMatchObject({ temp: -20, by: 'MK', at: '2026-12-03T09:15' });
    expect(q('[data-cs-done="k1"]')?.textContent).toContain('Truhe Keller: −20,0 °C');
    fireEvent.click(q('[data-cs-finish]')!);
    expect(q('[data-cool-start]')).toBeNull();
  });

  it('außerhalb des Bereichs nur mit Maßnahme; eigener Bereich', () => {
    coolStore.set({ units: [U()], entries: [], lastBy: 'MK' });
    show();
    fireEvent.click(q('[data-cs-edit]')!);
    fireEvent.change(document.body.querySelector('[aria-label="Mindesttemperatur"]')!, { target: { value: '2' } });
    fireEvent.change(document.body.querySelector('[aria-label="Höchsttemperatur"]')!, { target: { value: '5' } });
    fireEvent.click(q('[data-cs-own]')!);
    expect(coolStore.get().units[0]).toMatchObject({ min: 2, max: 5 });
    fireEvent.click(q('[data-cs-temp="8"]')!);
    fireEvent.click(q('[data-cs-save="k1"]')!);
    expect(coolStore.get().entries).toHaveLength(0);
    expect(document.body.textContent).toContain('bitte die Maßnahme antippen');
    fireEvent.click(q('[data-cs-actions] button')!);
    fireEvent.click(q('[data-cs-save="k1"]')!);
    expect(coolStore.get().entries[0]).toMatchObject({ temp: 8 });
    expect(coolStore.get().entries[0].action).not.toBe('');
  });

  it('„Heute nicht mehr fragen“ gilt bis morgen', () => {
    coolStore.set({ units: [U()], entries: [], lastBy: 'MK' });
    show();
    fireEvent.click(q('[data-cs-snooze]')!);
    expect(startPref().snooze).toBe('2026-12-03');
    cleanup();
    show();
    expect(q('[data-cool-start]')).toBeNull();
    cleanup();
    vi.setSystemTime(new Date(2026, 11, 4, 8, 0));
    show();
    expect(q('[data-cool-start]')).not.toBeNull();
  });
});
