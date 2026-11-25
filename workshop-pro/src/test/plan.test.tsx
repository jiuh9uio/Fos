import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  addDays, addMonths, completeThrough, daysBetween, describeRule, dueState, isDate, mondayOf, nextDue, nextOccurrence, normalizeRule,
  occurrencesBetween, occursOn, overdueDays, rule, todayStr, upcoming, weekday,
} from '../calc/recurrence';
import { GUIDES } from '../data/guides';
import { PLAN_TEMPLATES } from '../data/planTemplates';
import PlanPage from '../modules/PlanPage';
import { PlanToday } from '../modules/PlanToday';
import { addPlanTask, completePlanTask, dueToday, normalizePlan, planStore, setPlanPaused, skipPlanTask, tasksOnDay, undoPlanEntry } from '../store/plan';
import { addRoom, roomStore } from '../store/rooms';

describe('Datumshelfer', () => {
  it('rechnet mit lokalen Kalendertagen, auch über Monats-, Jahres- und Zeitumstellungsgrenzen', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // Sommerzeit
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26'); // Winterzeit
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
    expect(daysBetween('2024-01-01', '2025-01-01')).toBe(366);
    expect(weekday('2026-11-25')).toBe(3); // Mittwoch
    expect(weekday('2026-11-29')).toBe(7); // Sonntag
    expect(mondayOf('2026-11-29')).toBe('2026-11-23');
    expect(isDate('2026-02-30')).toBe(false);
    expect(isDate('2024-02-29')).toBe(true);
    expect(isDate('2100-02-29')).toBe(false);
    expect(isDate('2000-02-29')).toBe(true);
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
    expect(todayStr(new Date(2026, 10, 25, 23, 59))).toBe('2026-11-25');
  });
});

describe('Regeln', () => {
  it('täglich und an bestimmten Wochentagen', () => {
    const r = rule('daily', '2026-11-25');
    expect(nextOccurrence(r, '2026-11-25', '2026-11-20')).toBe('2026-11-25'); // nie vor dem Start
    expect(occurrencesBetween(r, '2026-11-25', '2026-11-25', '2026-11-28')).toEqual(['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
    const w = rule('weekdays', '2026-11-25', { weekdays: [4, 1] }); // Mo + Do
    expect(w.weekdays).toEqual([1, 4]);
    expect(upcoming(w, '2026-11-25', '2026-11-25', 4)).toEqual(['2026-11-26', '2026-11-30', '2026-12-03', '2026-12-07']);
    expect(describeRule(w, '2026-11-25')).toBe('Jeden Mo und Do');
    expect(describeRule(rule('weekdays', '2026-11-25', { weekdays: [1, 2, 3, 4, 5] }), '2026-11-25')).toBe('Werktags (Mo–Fr)');
    // leere Auswahl → Wochentag des Startdatums
    expect(rule('weekdays', '2026-11-25', { weekdays: [] }).weekdays).toEqual([3]);
  });

  it('wöchentlich und alle N Wochen – bezogen auf die Woche des Startdatums', () => {
    const w = rule('weekly', '2026-11-25');
    expect(w.weekdays).toEqual([3]);
    expect(upcoming(w, '2026-11-25', '2026-11-26', 2)).toEqual(['2026-12-02', '2026-12-09']);
    const fr = rule('weekly', '2026-11-25', { weekdays: [5] });
    expect(nextOccurrence(fr, '2026-11-25', '2026-11-25')).toBe('2026-11-27');
    const n2 = rule('everyNWeeks', '2026-01-05', { interval: 2 }); // Montag, alle 2 Wochen
    expect(occursOn(n2, '2026-01-05', '2026-01-05')).toBe(true);
    expect(occursOn(n2, '2026-01-05', '2026-01-12')).toBe(false);
    expect(occursOn(n2, '2026-01-05', '2026-01-19')).toBe(true);
    expect(nextOccurrence(n2, '2026-01-05', '2026-01-06')).toBe('2026-01-19');
    // über den Jahreswechsel bleibt der Rhythmus stabil (gezählt wird in Tagen, nicht in Kalenderwochen)
    expect(nextOccurrence(n2, '2026-01-05', '2026-12-08')).toBe('2026-12-21');
    expect(nextOccurrence(n2, '2026-01-05', '2026-12-22')).toBe('2027-01-04');
    expect(nextOccurrence(n2, '2026-01-05', '2027-01-05')).toBe('2027-01-18');
    expect(describeRule(n2, '2026-01-05')).toBe('Alle 2 Wochen am Montag');
    // Startdatum mitten in der Woche, Termin früher in derselben Woche → erst in N Wochen
    const n3 = rule('everyNWeeks', '2026-11-25', { interval: 3, weekdays: [1] });
    expect(nextOccurrence(n3, '2026-11-25', '2026-11-25')).toBe('2026-12-14');
  });

  it('monatlich: der 31. in kurzen Monaten und im Februar (Schaltjahr)', () => {
    const m = rule('monthly', '2026-01-31', { day: 31 });
    expect(occurrencesBetween(m, '2026-01-31', '2026-01-01', '2026-06-30')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31', '2026-06-30']);
    const leap = rule('monthly', '2024-01-30', { day: 30 });
    expect(nextOccurrence(leap, '2024-01-30', '2024-02-01')).toBe('2024-02-29');
    expect(nextOccurrence(leap, '2024-01-30', '2024-03-01')).toBe('2024-03-30');
    expect(describeRule(m, '2026-01-31')).toBe('Monatlich am 31. (in kürzeren Monaten am letzten Tag)');
    // Start am 15., Tag 10 → erster Termin im Folgemonat
    expect(nextOccurrence(rule('monthly', '2026-11-15', { day: 10 }), '2026-11-15', '2026-11-15')).toBe('2026-12-10');
    // Tag am Monatsende nach einem Februar-Termin nicht „hängen bleiben“ (kein 28. im März)
    expect(nextOccurrence(m, '2026-01-31', '2026-03-01')).toBe('2026-03-31');
  });

  it('alle N Monate und jährlich (29. Februar)', () => {
    const q = rule('everyNMonths', '2026-11-25', { interval: 3, day: 31 });
    expect(upcoming(q, '2026-11-25', '2026-11-25', 4)).toEqual(['2026-11-30', '2027-02-28', '2027-05-31', '2027-08-31']);
    expect(occursOn(q, '2026-11-25', '2026-12-31')).toBe(false);
    const y = rule('yearly', '2026-11-25');
    expect(upcoming(y, '2026-11-25', '2026-11-26', 2)).toEqual(['2027-11-25', '2028-11-25']);
    expect(describeRule(y, '2026-11-25')).toBe('Jährlich am 25. November');
    const feb = rule('yearly', '2024-02-29');
    expect(upcoming(feb, '2024-02-29', '2024-03-01', 5)).toEqual(['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29', '2029-02-28']);
    expect(occursOn(feb, '2024-02-29', '2025-03-01')).toBe(false);
    expect(describeRule(feb, '2024-02-29')).toContain('sonst am 28. Februar');
  });

  it('repariert kaputte Regeln', () => {
    expect(normalizeRule(null, '2026-11-25')).toEqual({ kind: 'weekly', interval: 1, weekdays: [3], day: 25 });
    expect(normalizeRule({ kind: 'everyNMonths', interval: -4, day: 99 }, '2026-11-25')).toMatchObject({ interval: 1, day: 31 });
    expect(normalizeRule({ kind: 'everyNWeeks', weekdays: [0, 8, 2, 2, 'x'] }, '2026-11-25')).toMatchObject({ interval: 2, weekdays: [2] });
  });
});

describe('Fälligkeit, Erledigen, Überfälligkeit', () => {
  afterEach(() => { localStorage.clear(); planStore.set([]); });

  it('nächste Fälligkeit nach Erledigung, verpasste Termine zählen als einer, vorzeitig erledigt = nächster Termin', () => {
    const s = { rule: rule('daily', '2026-11-20'), start: '2026-11-20' };
    expect(nextDue(s)).toBe('2026-11-20');
    expect(overdueDays(nextDue(s), '2026-11-25')).toBe(5);
    expect(dueState('2026-11-20', '2026-11-25')).toBe('ueberfaellig');
    const through = completeThrough(s, '2026-11-25');
    expect(through).toBe('2026-11-25');
    expect(nextDue({ ...s, doneThrough: through })).toBe('2026-11-26');
    // wöchentlich am Freitag, schon am Mittwoch erledigt → nächster Termin erst Freitag in einer Woche
    const fr = { rule: rule('weekly', '2026-11-20', { weekdays: [5] }), start: '2026-11-20', doneThrough: '2026-11-20' };
    expect(nextDue(fr)).toBe('2026-11-27');
    expect(nextDue({ ...fr, doneThrough: completeThrough(fr, '2026-11-25') })).toBe('2026-12-04');
    // monatlich am 1., am 3. erledigt → 1. des Folgemonats
    const mo = { rule: rule('monthly', '2026-11-01', { day: 1 }), start: '2026-11-01' };
    expect(nextDue({ ...mo, doneThrough: completeThrough(mo, '2026-11-03') })).toBe('2026-12-01');
    expect(dueState('2026-11-26', '2026-11-25')).toBe('morgen');
    expect(dueState('2026-12-01', '2026-11-25')).toBe('woche');
    expect(dueState('2026-12-02', '2026-11-25')).toBe('spaeter');
  });

  it('Store: anlegen, abhaken, überspringen, rückgängig, pausieren; defekte Daten werden repariert', () => {
    const today = '2026-11-25';
    const a = addPlanTask({ title: 'Müll rausstellen', rule: rule('weekdays', today, { weekdays: [3, 6] }), start: today }, today);
    const b = addPlanTask({ title: 'Heizungsdruck ablesen', rule: rule('weekly', '2026-11-02', { weekdays: [1] }), start: '2026-11-02' }, today);
    // Start in der Vergangenheit: alte Termine sind nicht überfällig
    expect(nextDue(planStore.get().find((t) => t.id === b.id)!)).toBe('2026-11-30');
    expect(dueToday(planStore.get(), today).map((d) => d.task.title)).toEqual(['Müll rausstellen']);
    completePlanTask(a.id, 'Gelbe Säcke mit', today);
    let t = planStore.get().find((x) => x.id === a.id)!;
    expect(t.history[0]).toMatchObject({ kind: 'done', date: today, due: today, note: 'Gelbe Säcke mit' });
    expect(nextDue(t)).toBe('2026-11-28');
    expect(dueToday(planStore.get(), today)).toHaveLength(0);
    expect(tasksOnDay(planStore.get(), today, today)[0]).toMatchObject({ status: 'erledigt' });
    undoPlanEntry(a.id);
    t = planStore.get().find((x) => x.id === a.id)!;
    expect(t.history).toHaveLength(0);
    expect(nextDue(t)).toBe(today);
    skipPlanTask(a.id, today);
    expect(planStore.get().find((x) => x.id === a.id)!.history[0].kind).toBe('skip');
    expect(tasksOnDay(planStore.get(), today, today)[0].status).toBe('uebersprungen');
    // überfällig zwei Tage später, pausiert → nicht in „Heute“; fortsetzen holt die Pause nicht nach
    expect(dueToday(planStore.get(), '2026-12-01').map((d) => [d.task.title, d.overdue])).toEqual([['Müll rausstellen', 3], ['Heizungsdruck ablesen', 1]]);
    setPlanPaused(b.id, true, '2026-12-01');
    expect(dueToday(planStore.get(), '2026-12-01').map((d) => d.task.title)).toEqual(['Müll rausstellen']);
    setPlanPaused(b.id, false, '2026-12-10');
    expect(nextDue(planStore.get().find((x) => x.id === b.id)!)).toBe('2026-12-14');

    expect(() => addPlanTask({ title: '  ', rule: rule('daily', today), start: today })).toThrow(/Titel/);
    const fixed = normalizePlan([null, { id: 'x' }, { id: 'y', title: 'Pool', rule: { kind: 'quatsch' }, start: '2026-02-31', history: [{ date: 'kaputt' }, { date: '2026-11-01', kind: 'done' }], minutes: -3 }]);
    expect(fixed).toHaveLength(1);
    expect(fixed[0]).toMatchObject({ title: 'Pool', paused: false, note: '', minutes: undefined });
    expect(fixed[0].rule.kind).toBe('weekly');
    expect(isDate(fixed[0].start)).toBe(true);
    expect(fixed[0].history).toHaveLength(1);
    expect(normalizePlan('Unsinn')).toEqual([]);
  });

  it('Vorlagen: nur Vorschläge, gültige Regeln und vorhandene Anleitungen', () => {
    for (const tp of PLAN_TEMPLATES) {
      expect(tp.title.length).toBeGreaterThan(3);
      expect(tp.note.length).toBeGreaterThan(10);
      if (tp.guide) expect(GUIDES.some((g) => g.id === tp.guide), tp.id).toBe(true);
      expect(() => describeRule(normalizeRule({ kind: tp.kind, interval: tp.interval, weekdays: tp.weekdays, day: tp.day }, '2026-11-25'), '2026-11-25')).not.toThrow();
      expect(`${tp.title} ${tp.note}`).not.toMatch(/vorgeschrieben(?!e Prüfung)|Pflicht|gesetzlich|Legionell|Frist(?:en)? (?:von|alle)/i);
      expect(`${tp.title} ${tp.note}`).not.toMatch(/\bDIN\b/);
    }
  });
});

describe('Hausmeister-Plan: Oberfläche', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 25, 9, 0)); // Mittwoch, 25.11.2026
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); planStore.set([]); roomStore.set([]); });

  it('Vorlage übernehmen, heute abhaken, nächste Fälligkeit; Mangel beim Raum melden', () => {
    const room = addRoom('Parkplatz', 'Außen', 'Außenbereich');
    const { container, getByRole, getByText, getAllByText, queryByRole } = render(<MemoryRouter><PlanPage /></MemoryRouter>);
    // leerer Plan → Vorlagen
    fireEvent.click(container.querySelector('[data-template="aussen"]')!);
    expect(getByText(/Vorschlag – an eigene Vorgaben\/Herstellerangaben anpassen/)).toBeTruthy();
    expect((getByRole('textbox', { name: 'Titel' }) as HTMLInputElement).value).toBe('Außenbereich kontrollieren');
    expect(getByRole('button', { name: 'Täglich' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(getByRole('button', { name: 'Parkplatz' }));
    fireEvent.click(getByRole('button', { name: /Aufgabe speichern/ }));
    const saved = planStore.get()[0];
    expect(saved).toMatchObject({ title: 'Außenbereich kontrollieren', start: '2026-11-25', roomId: room.id, minutes: 15, templateId: 'aussen' });

    // jetzt „Heute“: Aufgabe zum Abhaken, Mangel melden
    expect(container.querySelector('[data-plan-task="Außenbereich kontrollieren"]')).not.toBeNull();
    fireEvent.click(getByRole('button', { name: /Mangel gefunden/ }));
    expect(getByText('Parkplatz', { selector: 'b' })).toBeTruthy();
    fireEvent.change(getByRole('textbox', { name: 'Mangel beschreiben' }), { target: { value: 'Laterne defekt' } });
    fireEvent.click(getByRole('button', { name: /Mangel notieren/ }));
    expect(roomStore.get()[0].tasks[0]).toMatchObject({ title: 'Laterne defekt', done: false });
    expect(roomStore.get()[0].status).toBe('mangel');

    fireEvent.click(getByRole('button', { name: 'Außenbereich kontrollieren erledigt' }));
    const t = planStore.get()[0];
    expect(t.history).toHaveLength(1);
    expect(t.history[0]).toMatchObject({ kind: 'done', date: '2026-11-25' });
    expect(nextDue(t)).toBe('2026-11-26');
    expect(queryByRole('button', { name: 'Außenbereich kontrollieren erledigt' })).toBeNull();
    expect(container.querySelector('[data-plan-next]')!.textContent).toBe('morgen');
    expect(getByText(/Für heute ist alles erledigt/)).toBeTruthy();
    // Rückgängig
    fireEvent.click(getByRole('button', { name: /Rückgängig/ }));
    expect(planStore.get()[0].history).toHaveLength(0);
    expect(getByRole('button', { name: 'Außenbereich kontrollieren erledigt' })).toBeTruthy();

    // Woche: 7 Tage, heute markiert
    fireEvent.click(getByRole('tab', { name: 'Woche' }));
    expect(container.querySelectorAll('.plan-day')).toHaveLength(7);
    expect(container.querySelector('.plan-day.today')!.getAttribute('aria-label')).toBe('Mittwoch, 25.11.2026');
    expect(getAllByText('Außenbereich kontrollieren').length).toBe(5); // Mi–So

    // Alle Aufgaben: pausieren
    fireEvent.click(getByRole('tab', { name: 'Alle Aufgaben' }));
    fireEvent.click(getByRole('button', { name: /Pausieren/ }));
    expect(planStore.get()[0].paused).toBe(true);
    fireEvent.click(getByRole('button', { name: /Löschen/ }));
    fireEvent.click(getByRole('button', { name: /Wirklich löschen/ }));
    expect(planStore.get()).toHaveLength(0);
  });

  it('eigene Aufgabe: monatlich am 31. mit Vorschau; heute überspringen', () => {
    const { getByRole, getByText } = render(<MemoryRouter><PlanPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Eigene Aufgabe ohne Vorlage/ }));
    fireEvent.change(getByRole('textbox', { name: 'Titel' }), { target: { value: 'Zählerstände' } });
    fireEvent.click(getByRole('button', { name: 'Monatlich' }));
    fireEvent.click(getByRole('button', { name: '31' }));
    expect(getByText(/Nächste Termine: Mo\., 30\.11\. · Do\., 31\.12\. · So\., 31\.01\. · So\., 28\.02\./)).toBeTruthy();
    fireEvent.click(getByRole('button', { name: /Aufgabe speichern/ }));
    expect(nextDue(planStore.get()[0])).toBe('2026-11-30');

    let t = planStore.get()[0];
    act(() => { t = addPlanTask({ title: 'Poolwasser prüfen', rule: rule('daily', '2026-11-25'), start: '2026-11-25' }); });
    act(() => { completePlanTask(t.id); });
    act(() => { undoPlanEntry(t.id); });
    fireEvent.click(getByRole('tab', { name: 'Heute' }));
    fireEvent.click(getByRole('button', { name: /Heute überspringen/ }));
    expect(planStore.get().find((x) => x.id === t.id)!.history[0].kind).toBe('skip');
    expect(getByText('Übersprungen', { exact: false })).toBeTruthy();
  });

  it('Startseite: PlanToday zeigt heutige Aufgaben und hakt ab', () => {
    const { container, rerender } = render(<MemoryRouter><PlanToday /></MemoryRouter>);
    expect(container.innerHTML).toBe(''); // ohne Plan nichts anzeigen
    act(() => {
      addPlanTask({ title: 'Müll rausstellen', rule: rule('weekly', '2026-11-25'), start: '2026-11-25' });
      addPlanTask({ title: 'Heizungsdruck ablesen', rule: rule('weekly', '2026-11-26'), start: '2026-11-26' });
    });
    rerender(<MemoryRouter><PlanToday /></MemoryRouter>);
    expect(container.querySelectorAll('[data-plan-today]')).toHaveLength(1);
    fireEvent.click(container.querySelector('[data-plan-today="Müll rausstellen"]')!);
    expect(container.querySelectorAll('[data-plan-today]')).toHaveLength(0);
    expect(container.textContent).toContain('nächstes Mal Mi., 02.12.');
    expect(container.textContent).toContain('Für heute ist alles erledigt');
  });
});
