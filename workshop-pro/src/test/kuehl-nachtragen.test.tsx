// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isLate, localStamp } from '../calc/coolLog';
import CoolLogPage from '../modules/CoolLogPage';
import { addBackfill, addEntry, coolStore, saveUnit } from '../store/coolLog';

beforeEach(() => { localStorage.clear(); coolStore.set({ units: [], entries: [], lastBy: '' }); });
afterEach(cleanup);
const mkUnit = () => saveUnit({ name: 'Kühlschrank', kind: 'kuehlschrank', max: 7, min: null, checks: 2, location: '', active: true });
const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

describe('Messungen aus Papierbögen nachtragen', () => {
  it('speichert nur übergebene Werte, als nachgetragen markiert; Zukunft und Unsinn werden abgelehnt', () => {
    const u = mkUnit();
    expect(() => addBackfill(u.id, [{ at: '2020-01-01T07:30', temp: 4 }], '', 'x')).toThrow(/Kürzel/);
    expect(() => addBackfill(u.id, [{ at: '2999-01-01T07:30', temp: 4 }], 'MK', 'x')).toThrow(/Zukunft/);
    expect(() => addBackfill(u.id, [{ at: '2020-01-01T07:30', temp: 400 }], 'MK', 'x')).toThrow(/Ungültig/);
    expect(coolStore.get().entries).toHaveLength(0);
    expect(addBackfill(u.id, [{ at: '2024-03-01T07:30', temp: 4.5 }, { at: '2024-03-01T17:30', temp: 5 }], 'MK', 'nachgetragen')).toEqual({ saved: 2 });
    const es = coolStore.get().entries;
    expect(es).toHaveLength(2);
    expect(es.every((e) => isLate(e) && e.note.includes('nachgetragen') && e.by === 'MK')).toBe(true);
  });
  it('Tabelle: nur ausgefüllte Felder werden gespeichert, vorhandene bleiben, Einfügen aus Excel füllt Spalten', () => {
    const u = mkUnit();
    const ym = prevMonth();
    addEntry({ unitId: u.id, temp: '3', by: 'AB', at: `${ym}-02T07:30` });
    const before = coolStore.get().entries.length;
    const v = render(<MemoryRouter initialEntries={['/kuehlprotokoll?ansicht=nachtragen']}><CoolLogPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Kürzel'), { target: { value: 'MK' } });
    const cells = () => [...v.container.querySelectorAll<HTMLInputElement>('[data-bf-cell]')];
    expect(cells().length).toBeGreaterThan(50);
    expect(v.container.textContent).toContain('schon da');
    fireEvent.paste(cells()[0], { clipboardData: { getData: () => '4,5\t5\n4\t5,5\n3,5\t4' } });
    expect(cells()[0].value).toBe('4,5'); expect(cells()[1].value).toBe('5');
    expect(v.container.querySelector('[data-bf-summary]')!.textContent).toContain('5 Werte bereit'); // Tag 2 morgens ist „schon da“
    fireEvent.click(v.container.querySelector('[data-bf-save]')!);
    expect(coolStore.get().entries.length).toBe(before + 5);
    expect(coolStore.get().entries.filter((e) => e.by === 'MK').every((e) => e.at.startsWith(ym) && isLate(e))).toBe(true);
    expect(coolStore.get().entries.find((e) => e.by === 'AB')!.temp).toBe(3); // unverändert
  });
  it('unlesbarer Wert verhindert das Speichern', () => {
    mkUnit();
    const v = render(<MemoryRouter initialEntries={['/kuehlprotokoll?ansicht=nachtragen']}><CoolLogPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Kürzel'), { target: { value: 'MK' } });
    fireEvent.change(v.container.querySelector('[data-bf-cell]')!, { target: { value: 'abc' } });
    expect(v.container.querySelector<HTMLButtonElement>('[data-bf-save]')!.disabled).toBe(true);
    void localStamp;
  });
});
