import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { addMonths, anomaly, checkReading, compareYear, intervals, monthly, nextDue, readingsCsv, todayIso, type Reading } from '../calc/meters';
import MetersPage from '../modules/MetersPage';
import { addMeter, addReading, dueMeters, meterStore, normalizeMeters } from '../store/meters';

afterEach(() => { cleanup(); localStorage.clear(); meterStore.set({ meters: [], factor: 1.5 }); });

let n = 0;
const rd = (date: string, value: number, extra: Partial<Reading> = {}): Reading => ({ id: `r${++n}`, date, value, note: '', createdAt: `${date}T08:00:00.${String(n).padStart(3, '0')}Z`, ...extra });
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('Zählerstände: Rechenlogik', () => {
  it('verteilt den Verbrauch tagesanteilig auf die Monate', () => {
    // 15.01. bis 15.03. = 59 Tage, 590 kWh → 10 kWh/Tag
    const months = monthly(intervals([rd('2025-01-15', 1000), rd('2025-03-15', 1590)]));
    expect(months.map((m) => m.month)).toEqual(['2025-01', '2025-02', '2025-03']);
    near(months[0].amount, 170); // 15.–31.01. = 17 Tage
    near(months[1].amount, 280); // Februar 28 Tage
    near(months[2].amount, 140); // 01.–14.03. = 14 Tage
    expect(months.map((m) => m.complete)).toEqual([false, true, false]);
    near(months.reduce((a, m) => a + m.amount, 0), 590);
  });

  it('Vorjahresmonat nur bei ganz abgelesenen Monaten, Auffälligkeit nur gegen eigene Historie', () => {
    const rs = [rd('2024-02-01', 0), rd('2024-03-01', 290), rd('2025-02-01', 3000), rd('2025-03-01', 3560)];
    const months = monthly(intervals(rs));
    const cmp = compareYear(months, '2025-02')!;
    near(cmp.previous.amount, 290);
    near(cmp.current.amount, 560);
    expect(cmp.diff).toBeGreaterThan(0);
    expect(compareYear(months, '2025-03')).toBeNull();

    const base = [rd('2025-01-01', 0), rd('2025-01-11', 100), rd('2025-01-21', 200)];
    expect(anomaly(intervals(base), 1.5)).toMatchObject({ flag: null, ratio: 1 });
    expect(anomaly(intervals([...base, rd('2025-01-31', 360)]), 1.5)!.flag).toBe('hoch'); // 16/Tag vs. 10/Tag
    expect(anomaly(intervals([...base, rd('2025-01-31', 360)]), 2)!.flag).toBeNull(); // eigener Faktor
    expect(anomaly(intervals([...base, rd('2025-01-31', 220)]), 1.5)!.flag).toBe('niedrig');
    expect(anomaly(intervals(base.slice(0, 2)), 1.5)).toBeNull(); // zu wenig Historie
  });

  it('Zählerwechsel: kein negativer Verbrauch, mit Endstand zählt der alte Zähler bis zum Wechsel', () => {
    const ohne = intervals([rd('2025-01-01', 5000), rd('2025-02-01', 12, { swap: true }), rd('2025-03-01', 112)]);
    expect(ohne[0]).toMatchObject({ amount: null, swap: true });
    expect(ohne[1].amount).toBe(100);
    const mit = intervals([rd('2025-01-01', 5000), rd('2025-02-01', 12, { swap: true, oldEnd: 5300 }), rd('2025-03-01', 112)]);
    expect(mit.map((iv) => iv.amount)).toEqual([300, 100]);
    expect(monthly(mit).every((m) => m.amount >= 0)).toBe(true);
    // Rückwärtslaufender Stand ohne Wechsel wird nicht als negativer Verbrauch gerechnet
    expect(intervals([rd('2025-01-01', 50), rd('2025-01-02', 40)])[0]).toMatchObject({ amount: null, invalid: true });
  });

  it('Plausibilität: kleiner als vorher → Hinweis, mit Zählerwechsel in Ordnung', () => {
    const rs = [rd('2025-01-01', 100), rd('2025-02-01', 200)];
    expect(checkReading(rs, '2025-03-01', 150).map((i) => i.kind)).toEqual(['kleiner']);
    expect(checkReading(rs, '2025-03-01', 150, { swap: true })).toEqual([]);
    expect(checkReading(rs, '2025-03-01', 150, { swap: true, oldEnd: 190 }).map((i) => i.kind)).toEqual(['endstand_kleiner']);
    expect(checkReading(rs, '2025-01-15', 250).map((i) => i.kind)).toEqual(['groesser_als_spaeter']);
    expect(checkReading(rs, '2025-03-01', 250)).toEqual([]);
    expect(checkReading(rs, '2030-01-01', 250, { today: '2025-06-01' }).map((i) => i.kind)).toEqual(['zukunft']);
  });

  it('Fälligkeit nach eigenem Intervall, CSV mit Semikolon und Dezimalkomma, defekte Daten werden bereinigt', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
    expect(nextDue([rd('2025-01-10', 1)], 'monat', '2025-02-09')).toEqual({ due: '2025-02-10', overdueDays: -1 });
    expect(nextDue([], 'monat', '2025-02-09')!.overdueDays).toBe(0);
    expect(nextDue([rd('2025-01-10', 1)], 'keins', '2026-01-01')).toBeNull();

    const a = addMeter({ name: 'Hauptzähler Strom', kind: 'strom', unit: 'kWh', interval: 'monat' });
    addMeter({ name: 'Wasser Küche', kind: 'wasser_kalt', unit: 'm³' });
    addReading(a.id, { date: '2020-01-01', value: 10.5 });
    expect(dueMeters(meterStore.get().meters).map((d) => d.meter.name)).toEqual(['Hauptzähler Strom']);
    expect(dueMeters(meterStore.get().meters, '2020-01-15')).toEqual([]);

    const csv = readingsCsv([{ name: 'Strom; Haupt', number: '123', kind: 'strom', unit: 'kWh', place: 'Keller', readings: [rd('2025-01-01', 1000.25), rd('2025-01-11', 1010.75, { note: 'Notiz' })] }]);
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(lines[0].split(';')[0]).toBe('Zähler');
    expect(lines[2]).toBe('"Strom; Haupt";123;Strom;kWh;Keller;11.01.2025;1010,75;10,5;10;1,05;;;Notiz');

    const db = normalizeMeters({ factor: 0.5, meters: [null, { id: 'x' }, { id: 'm1', name: 'Gas', kind: 'quatsch', readings: [{ id: 'a', date: '2025-01-01', value: 'x' }, { id: 'b', date: '2025-01-02', value: 3 }] }] });
    expect(db.factor).toBe(1.5);
    expect(db.meters).toHaveLength(1);
    expect(db.meters[0]).toMatchObject({ kind: 'sonstiges', interval: 'keins', unit: '' });
    expect(db.meters[0].readings.map((r) => r.id)).toEqual(['b']);
  });
});

describe('Zählerstände: Oberfläche', () => {
  it('Zähler anlegen, zwei Stände erfassen, Verbrauch wird angezeigt; kleinerer Stand bietet Zählerwechsel an', () => {
    const { container, getByRole, getByLabelText, getAllByText, getByText } = render(<MemoryRouter initialEntries={['/zaehler']}><MetersPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Ersten Zähler anlegen/ }));
    fireEvent.click(getByRole('button', { name: /Wasser kalt/ }));
    expect(getByRole('button', { name: 'm³' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(getByRole('button', { name: 'kWh' }));
    fireEvent.click(getByRole('button', { name: /Strom/ }));
    fireEvent.change(getByRole('textbox', { name: /Name des Zählers/ }), { target: { value: 'Hauptzähler Strom' } });
    fireEvent.click(getByRole('button', { name: /Zähler anlegen/ }));
    const m = meterStore.get().meters[0];
    expect(m).toMatchObject({ name: 'Hauptzähler Strom', kind: 'strom', unit: 'kWh' });
    expect(m.price).toBeUndefined();

    // erste Ablesung (vor 10 Tagen), zweite heute über die Oberfläche
    const tenAgo = todayIso(new Date(Date.now() - 10 * 86400000));
    addReading(m.id, { date: tenAgo, value: 1000 });
    fireEvent.change(getByLabelText('Zählerstand'), { target: { value: '1250,5' } });
    fireEvent.click(getByRole('button', { name: /Stand speichern/ }));
    expect(meterStore.get().meters[0].readings.map((r) => r.value)).toEqual([1000, 1250.5]);
    expect(getAllByText(/250,5 kWh/).length).toBeGreaterThan(0);
    expect(getByText('Pro Tag')).toBeTruthy();
    expect(getAllByText(/25,05 kWh/).length).toBeGreaterThan(0);

    // Plausibilität: kleinerer Stand → Hinweis, Speichern gesperrt, Zählerwechsel möglich
    fireEvent.change(getByLabelText('Zählerstand'), { target: { value: '20' } });
    expect(getByText(/kleiner/)).toBeTruthy();
    expect((getByRole('button', { name: /Stand speichern/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(getByRole('button', { name: /Ja, Zählerwechsel/ }));
    fireEvent.click(getByRole('button', { name: /Stand speichern/ }));
    const rs = meterStore.get().meters[0].readings;
    expect(rs).toHaveLength(3);
    expect(rs[2]).toMatchObject({ value: 20, swap: true });
    expect(container.querySelector('.meter-bars')).not.toBeNull();
  });

  it('Ablese-Runde: Zähler für Zähler, Fortschritt bleibt gespeichert', () => {
    addMeter({ name: 'A Strom', kind: 'strom', unit: 'kWh' });
    addMeter({ name: 'B Wasser', kind: 'wasser_kalt', unit: 'm³' });
    const { container, getByRole, getByLabelText, unmount } = render(<MemoryRouter initialEntries={['/zaehler?ansicht=runde']}><MetersPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Ablese-Runde starten/ }));
    expect(container.querySelector('[data-round-meter="A Strom"]')).not.toBeNull();
    fireEvent.change(getByLabelText('Zählerstand'), { target: { value: '42' } });
    fireEvent.click(getByRole('button', { name: /Speichern & weiter/ }));
    expect(container.querySelector('[data-round-meter="B Wasser"]')).not.toBeNull();
    expect(JSON.parse(localStorage.getItem('wp.draft.zaehler-runde')!).index).toBe(1);
    unmount();
    const again = render(<MemoryRouter initialEntries={['/zaehler?ansicht=runde']}><MetersPage /></MemoryRouter>);
    expect(again.container.querySelector('[data-round-meter="B Wasser"]')).not.toBeNull();
    fireEvent.click(again.getByRole('button', { name: /Überspringen/ }));
    expect(again.getByText('Ablese-Runde fertig')).toBeTruthy();
    expect(meterStore.get().meters.find((m) => m.name === 'A Strom')!.readings[0].value).toBe(42);
  });
});
