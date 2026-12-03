// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { coolCsv, dayState, isLate, localStamp, mergeCool, monthSheet, openToday, parseTemp, slotOf, verdict, type CoolEntry, type CoolUnit } from '../calc/coolLog';
import { addAction, addEntry, coolFile, coolStore, importCoolFile, normalizeCool, removeUnit, saveUnit, voidEntry } from '../store/coolLog';
import { MODULES, TASKS } from '../modules/registry';

const U = (p: Partial<CoolUnit> = {}): CoolUnit => ({ id: 'k1', name: 'Kühlschrank Küche', kind: 'kuehlschrank', max: 7, min: null, checks: 2, location: '', active: true, updatedAt: '2026-01-01T00:00:00.000Z', ...p });
const E = (p: Partial<CoolEntry>): CoolEntry => ({ id: Math.random().toString(36).slice(2), unitId: 'k1', at: '2026-12-03T07:30', temp: 4, by: 'MK', action: '', note: '', savedAt: '2026-12-03T06:31:00.000Z', ...p });
const reset = () => { localStorage.clear(); coolStore.set({ units: [], entries: [], lastBy: '' }); };

describe('Kühlprotokoll: Logik', () => {
  it('Temperatur lesen: Komma, Minus in allen Schreibweisen, °C; Unsinn abgelehnt', () => {
    expect(parseTemp('4,5')).toBe(4.5);
    expect(parseTemp('−18')).toBe(-18);
    expect(parseTemp('-18,0 °C')).toBe(-18);
    expect(parseTemp('+3')).toBe(3);
    expect(parseTemp('')).toBeNull();
    expect(parseTemp('-')).toBeNull();
    expect(parseTemp('abc')).toBeNull();
    expect(parseTemp('99')).toBeNull();
  });

  it('Bewertung gegen die eigenen Grenzwerte', () => {
    expect(verdict(U(), 7)).toBe('ok');
    expect(verdict(U(), 7.1)).toBe('warm');
    expect(verdict(U({ max: -18, kind: 'tiefkuehl' }), -17.5)).toBe('warm');
    expect(verdict(U({ max: -18 }), -22)).toBe('ok');
    expect(verdict(U({ min: 1 }), 0.5)).toBe('kalt');
    expect(verdict(U({ max: null }), 30)).toBe('offen');
  });

  it('Runden nach Uhrzeit; offene Messungen heute nur für begonnene Runden', () => {
    expect(slotOf(2, '2026-12-03T07:00')).toBe(0);
    expect(slotOf(2, '2026-12-03T18:00')).toBe(1);
    expect(slotOf(3, '2026-12-03T12:00')).toBe(1);
    const units = [U(), U({ id: 'k2', name: 'TK', checks: 1 }), U({ id: 'k3', name: 'alt', active: false })];
    const entries = [E({ at: '2026-12-03T07:30' })];
    expect(openToday(units, entries, '2026-12-03T09:00').map((o) => `${o.unit.name}/${o.slot}`)).toEqual(['TK/Messung']);
    expect(openToday(units, entries, '2026-12-03T17:00').map((o) => `${o.unit.name}/${o.slot}`)).toEqual(['Kühlschrank Küche/Abends', 'TK/Messung']);
    // gestrichene Messung zählt nicht
    expect(dayState(U(), [E({ voided: { at: '', by: '', reason: 'Tippfehler' } })], '2026-12-03').slots[0].entry).toBeUndefined();
    expect(dayState(U(), [E({ temp: 9 })], '2026-12-03').missingAction).toBe(true);
    expect(dayState(U(), [E({ temp: 9, action: 'umgelagert' })], '2026-12-03').missingAction).toBe(false);
  });

  it('Monatsbogen: alle Tage, Runden, weitere Messungen, Abweichungen, Gestrichenes', () => {
    const entries = [E({ at: '2026-11-01T07:00', temp: 4 }), E({ at: '2026-11-01T19:00', temp: 9, action: 'Tür zu' }), E({ at: '2026-11-01T20:00', temp: 5 }), E({ at: '2026-11-02T07:00', temp: 3, voided: { at: '', by: 'MK', reason: 'falsches Gerät' } }), E({ at: '2026-12-01T07:00' })];
    const s = monthSheet(U(), entries, 2026, 11);
    expect(s.rows).toHaveLength(30);
    expect(s.labels).toEqual(['Morgens', 'Abends']);
    expect(s.rows[0].slots.map((e) => e?.temp)).toEqual([4, 5]);
    expect(s.rows[0].extra.map((e) => e.temp)).toEqual([9]);
    expect(s.deviations.map((e) => e.temp)).toEqual([9]);
    expect(s.voided).toHaveLength(1);
    expect(s.count).toBe(3);
  });

  it('nachgetragen = mehr als 2 Stunden nach der Messung gespeichert', () => {
    expect(isLate(E({ at: '2026-12-03T07:30', savedAt: new Date('2026-12-03T07:40').toISOString() }))).toBe(false);
    expect(isLate(E({ at: '2026-12-01T07:30', savedAt: new Date('2026-12-03T07:40').toISOString() }))).toBe(true);
  });

  it('Zusammenführen Tablet ↔ Rechner: nichts doppelt, nichts verloren, Streichung setzt sich durch', () => {
    const a = { units: [U()], entries: [E({ id: 'x' }), E({ id: 'y' })] };
    const b = { units: [U({ name: 'neuer Name', updatedAt: '2026-12-01T00:00:00.000Z' }), U({ id: 'k2', name: 'TK' })], entries: [E({ id: 'y', voided: { at: 'a', by: 'b', reason: 'c' } }), E({ id: 'z' })] };
    const m = mergeCool(a, b);
    expect([m.newUnits, m.newEntries, m.voidedNow]).toEqual([1, 1, 1]);
    expect(m.entries.map((e) => e.id).sort()).toEqual(['x', 'y', 'z']);
    expect(m.entries.find((e) => e.id === 'y')!.voided?.reason).toBe('c');
    expect(m.units.find((u) => u.id === 'k1')!.name).toBe('neuer Name');
    const again = mergeCool(m, b);
    expect([again.newUnits, again.newEntries, again.voidedNow]).toEqual([0, 0, 0]);
  });

  it('CSV mit Semikolon, deutschen Zahlen und Bewertung', () => {
    const csv = coolCsv([U()], [E({ temp: 9.5, action: 'Tür; zu' })]);
    expect(csv.split('\r\n')[1]).toBe('Kühlschrank Küche;03.12.2026 07:30;9,5;höchstens +7,0 °C;zu warm;MK;"Tür; zu";;2026-12-03T06:31:00.000Z;');
  });
});

describe('Kühlprotokoll: Speicher', () => {
  beforeEach(reset);
  it('Pflichtangaben, keine Zukunft, Streichen statt Löschen, Maßnahme nachtragen', () => {
    const u = saveUnit({ name: ' Kühlzelle ', kind: 'kuehlzelle', max: 7, min: null, checks: 2, location: '', active: true });
    expect(() => addEntry({ unitId: u.id, temp: '', by: 'MK' })).toThrow(/Temperatur/);
    expect(() => addEntry({ unitId: u.id, temp: '4', by: ' ' })).toThrow(/Kürzel/);
    expect(() => addEntry({ unitId: u.id, temp: '4', by: 'MK', at: '2999-01-01T00:00' })).toThrow(/Zukunft/);
    const e = addEntry({ unitId: u.id, temp: '8,5', by: 'MK' });
    expect(coolStore.get().lastBy).toBe('MK');
    expect(() => voidEntry(e.id, ' ', 'MK')).toThrow(/Grund/);
    addAction(e.id, 'Ware umgelagert', 'MK');
    expect(coolStore.get().entries[0].action).toMatch(/^Ware umgelagert \(eingetragen .*MK\)$/);
    voidEntry(e.id, 'falsches Gerät', 'MK');
    expect(coolStore.get().entries).toHaveLength(1);
    expect(coolStore.get().entries[0].voided?.reason).toBe('falsches Gerät');
    expect(removeUnit(u.id)).toBe('stillgelegt');
    expect(coolStore.get().units[0].active).toBe(false);
    const u2 = saveUnit({ name: 'leer', kind: 'theke', max: 7, min: null, checks: 1, location: '', active: true });
    expect(removeUnit(u2.id)).toBe('geloescht');
  });

  it('Übertragungsdatei: speichern und auf dem anderen Gerät einlesen; fremde Dateien abgelehnt', () => {
    const u = saveUnit({ name: 'TK', kind: 'tiefkuehl', max: -18, min: null, checks: 1, location: '', active: true });
    addEntry({ unitId: u.id, temp: '-20', by: 'AB' });
    const file = coolFile();
    reset();
    expect(importCoolFile(file)).toMatchObject({ newUnits: 1, newEntries: 1 });
    expect(importCoolFile(file)).toMatchObject({ newUnits: 0, newEntries: 0 });
    expect(() => importCoolFile('{"kind":"etwas"}')).toThrow(/keine Kühlprotokoll-Datei/);
    expect(() => importCoolFile('kaputt')).toThrow();
    expect(normalizeCool({ units: [{ id: 'a' }], entries: [{ id: 'b', unitId: 'a', at: 'gestern', temp: 3 }] })).toEqual({ units: [], entries: [], lastBy: '' });
  });
});

describe('Kühlprotokoll: Oberfläche', () => {
  beforeEach(reset);
  afterEach(() => { cleanup(); window.location.hash = ''; });

  it('eigener Bereich „Protokolle“ und Kachel auf der Startseite', () => {
    expect(MODULES.find((m) => m.id === 'kuehlprotokoll')?.section).toBe('Protokolle');
    expect(TASKS.find((t) => t.id === 'protokolle')!.goals.length).toBeLessThanOrEqual(5);
  });

  it('Gerät anlegen, messen, Abweichung verlangt Maßnahme, Monatsbogen zeigt den Wert', async () => {
    window.location.hash = '#/kuehlprotokoll';
    const a = render(<App />);
    const name = await a.findByLabelText('Name des Kühlgeräts', {}, { timeout: 5000 });
    fireEvent.change(name, { target: { value: 'Kühlschrank Bar' } });
    fireEvent.click(a.container.querySelector('[data-cool-unit-save]')!);
    await waitFor(() => expect(coolStore.get().units).toHaveLength(1));
    expect(coolStore.get().units[0]).toMatchObject({ max: 7, checks: 2 });
    fireEvent.click(a.getByText('Zu „Heute messen“'));
    const u = coolStore.get().units[0];
    fireEvent.click(await a.findByText('Temperatur eintragen'));
    fireEvent.change(a.getByLabelText('Temperatur in °C'), { target: { value: '9,5' } });
    fireEvent.change(a.getByLabelText('Kürzel'), { target: { value: 'MK' } });
    expect(a.container.querySelector('[data-cool-verdict]')!.getAttribute('data-cool-verdict')).toBe('warm');
    fireEvent.click(a.container.querySelector('[data-cool-save]')!);
    expect((await a.findByRole('alert')).textContent).toMatch(/Maßnahme/);
    expect(coolStore.get().entries).toHaveLength(0);
    fireEvent.click(a.getByText('Ware in anderes Kühlgerät umgelagert'));
    fireEvent.click(a.container.querySelector('[data-cool-save]')!);
    await waitFor(() => expect(coolStore.get().entries).toHaveLength(1));
    expect(coolStore.get().entries[0]).toMatchObject({ unitId: u.id, temp: 9.5, by: 'MK', action: 'Ware in anderes Kühlgerät umgelagert' });
    expect(a.container.querySelector('[data-cool-msg]')!.textContent).toContain('+9,5 °C');
    // Monatsbogen
    fireEvent.click(a.getByRole('tab', { name: 'Monatsbogen & Druck' }));
    const sheet = await waitFor(() => { const s = a.container.querySelector(`[data-cool-sheet="${u.id}"]`); expect(s).toBeTruthy(); return s!; });
    expect(sheet.textContent).toContain('+9,5 °C');
    expect(sheet.textContent).toContain('1 Messung · 1 Abweichung');
    expect(sheet.textContent).toContain('Maßnahme: Ware in anderes Kühlgerät umgelagert');
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    fireEvent.click(a.container.querySelector('[data-cool-print]')!);
    expect(print).toHaveBeenCalled();
    expect(a.container.textContent).not.toMatch(/\{\{/);
    expect(localStamp().slice(0, 7)).toBe((a.getByLabelText('Monat') as HTMLInputElement).value);
  });
});
