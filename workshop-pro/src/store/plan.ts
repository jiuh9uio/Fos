/**
 * Hausmeister-Plan: wiederkehrende Aufgaben mit Regel, Startdatum, optional Raum und Anleitung.
 * Fälligkeiten werden nicht gespeichert, sondern immer aus Regel + „erledigt bis“ berechnet (calc/recurrence).
 */
import { useMemo } from 'react';
import { uid } from '../core/num';
import { addDays, completeThrough, isDate, nextDue, normalizeRule, occursOn, overdueDays, todayStr, type Rule } from '../calc/recurrence';
import { createStore, useStore } from './storage';

export interface PlanEntry {
  id: string;
  kind: 'done' | 'skip';
  /** Tag, an dem erledigt/übersprungen wurde */
  date: string;
  /** Termin, der damit abgedeckt ist */
  due: string;
  note?: string;
  /** Stand „erledigt bis“ vor diesem Eintrag – für „Rückgängig“ */
  prev?: string;
  at: string;
}

export interface PlanTask {
  id: string;
  title: string;
  rule: Rule;
  start: string;
  roomId?: string;
  guideId?: string;
  note: string;
  /** geschätzte Dauer in Minuten */
  minutes?: number;
  paused: boolean;
  /** beim Fortsetzen nach einer Pause übersprungen bis einschließlich (Rückgängig geht nie davor zurück) */ resumedThrough?: string;
  /** alle Termine bis einschließlich dieses Tages sind erledigt/übersprungen */
  doneThrough?: string;
  history: PlanEntry[];
  templateId?: string;
  createdAt: string;
}

export interface PlanInput {
  title: string;
  rule: Rule;
  start: string;
  roomId?: string;
  guideId?: string;
  note?: string;
  minutes?: number;
  templateId?: string;
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);

function normEntry(raw: unknown): PlanEntry | null {
  const e = raw as PlanEntry;
  if (!e || typeof e !== 'object' || !isDate(e.date)) return null;
  return { id: typeof e.id === 'string' ? e.id : uid('pe'), kind: e.kind === 'skip' ? 'skip' : 'done', date: e.date, due: isDate(e.due) ? e.due : e.date, note: str(e.note), prev: isDate(e.prev) ? e.prev : undefined, at: typeof e.at === 'string' ? e.at : `${e.date}T12:00:00.000Z` };
}

/** Repariert gespeicherte Aufgaben (fehlende Felder, kaputte Daten), verwirft Unbrauchbares. */
export function normalizePlan(raw: unknown): PlanTask[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is PlanTask => !!t && typeof (t as PlanTask).id === 'string' && typeof (t as PlanTask).title === 'string' && !!(t as PlanTask).title.trim())
    .map((t) => {
      const start = isDate(t.start) ? t.start : todayStr();
      const minutes = typeof t.minutes === 'number' && Number.isFinite(t.minutes) && t.minutes > 0 ? Math.round(t.minutes) : undefined;
      return {
        id: t.id, title: t.title.trim(), rule: normalizeRule(t.rule, start), start,
        roomId: str(t.roomId), guideId: str(t.guideId), note: typeof t.note === 'string' ? t.note : '', minutes,
        paused: t.paused === true, doneThrough: isDate(t.doneThrough) ? t.doneThrough : undefined, resumedThrough: isDate(t.resumedThrough) ? t.resumedThrough : undefined,
        history: Array.isArray(t.history) ? t.history.map(normEntry).filter((e): e is PlanEntry => e !== null) : [],
        templateId: str(t.templateId), createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
      };
    });
}

export const planStore = createStore<PlanTask[]>('wp.plan', [], normalizePlan);
export const usePlan = () => useStore(planStore);

const clean = (p: PlanInput) => {
  const title = p.title.trim();
  if (!title) throw new Error('Bitte einen Titel eingeben.');
  if (!isDate(p.start)) throw new Error('Bitte ein gültiges Startdatum wählen.');
  const minutes = typeof p.minutes === 'number' && Number.isFinite(p.minutes) && p.minutes > 0 ? Math.round(p.minutes) : undefined;
  return { title, rule: normalizeRule(p.rule, p.start), start: p.start, roomId: str(p.roomId), guideId: str(p.guideId), note: (p.note ?? '').trim(), minutes, templateId: str(p.templateId) };
};

/**
 * Neue Aufgabe. Liegt das Startdatum in der Vergangenheit, zählen Termine vor heute nicht als überfällig
 * (das Startdatum dient dann nur als Bezug, z. B. für „alle 2 Wochen“).
 */
export function addPlanTask(p: PlanInput, today = todayStr()): PlanTask {
  const c = clean(p);
  const t: PlanTask = { id: uid('pl'), ...c, paused: false, history: [], createdAt: new Date().toISOString(), doneThrough: c.start < today ? addDays(today, -1) : undefined };
  planStore.set((all) => [...all, t]);
  return t;
}

/**
 * Aufgabe ändern. Wird das Startdatum dabei in die Vergangenheit verlegt, gilt wie beim Anlegen: Termine vor heute
 * zählen nicht als überfällig (sonst stünde die Aufgabe sofort wochenlang „überfällig“ da).
 */
export function updatePlanTask(id: string, p: PlanInput, today = todayStr()) {
  const c = clean(p);
  const yesterday = addDays(today, -1);
  planStore.set((all) => all.map((t) => {
    if (t.id !== id) return t;
    const moved = c.start !== t.start && c.start < today && (!t.doneThrough || t.doneThrough < yesterday);
    return { ...t, ...c, doneThrough: moved ? yesterday : t.doneThrough };
  }));
}
export const removePlanTask = (id: string) => planStore.set((all) => all.filter((t) => t.id !== id));
export const setPlanPaused = (id: string, paused: boolean, today = todayStr()) =>
  // beim Fortsetzen keine Termine aus der Pause nachholen
  planStore.set((all) => all.map((t) => { if (t.id !== id) return t; const skip = !paused && t.paused && nextDue(t) < today; return { ...t, paused, doneThrough: skip ? addDays(today, -1) : t.doneThrough, resumedThrough: skip ? addDays(today, -1) : t.resumedThrough }; }));

function mark(id: string, kind: PlanEntry['kind'], today: string, note?: string): PlanTask | undefined {
  let out: PlanTask | undefined;
  planStore.set((all) => all.map((t) => {
    if (t.id !== id) return t;
    const due = nextDue(t);
    const entry: PlanEntry = { id: uid('pe'), kind, date: today, due, note: note?.trim() || undefined, prev: t.doneThrough, at: new Date().toISOString() };
    out = { ...t, doneThrough: completeThrough(t, today), history: [...t.history, entry] };
    return out;
  }));
  return out;
}
/** Erledigt (heute). Verpasste Termine zählen zusammen als einer; die nächste Fälligkeit ergibt sich aus der Regel. */
export const completePlanTask = (id: string, note?: string, today = todayStr()) => mark(id, 'done', today, note);
/** Heute überspringen: wie erledigt, aber als „übersprungen“ im Verlauf. */
export const skipPlanTask = (id: string, today = todayStr()) => mark(id, 'skip', today);
/** Letzten Eintrag zurücknehmen. */
export function undoPlanEntry(id: string) {
  planStore.set((all) => all.map((t) => {
    if (t.id !== id || !t.history.length) return t;
    const last = t.history[t.history.length - 1];
    // nie vor einen beim Fortsetzen übersprungenen Zeitraum zurück – sonst stünden die Pausen-Termine als überfällig da
    const floor = t.resumedThrough;
    const prev = floor && (!last.prev || last.prev < floor) ? floor : last.prev;
    return { ...t, doneThrough: prev, history: t.history.slice(0, -1) };
  }));
}

// ───────── Auswertung ─────────

export interface DueItem { task: PlanTask; due: string; overdue: number }

/** Heute fällige und überfällige Aufgaben (ohne pausierte): überfällige zuerst, dann nach Titel. */
export function dueToday(tasks: PlanTask[], today = todayStr()): DueItem[] {
  return tasks
    .filter((t) => !t.paused)
    .map((task) => { const due = nextDue(task); return { task, due, overdue: overdueDays(due, today) }; })
    .filter((x) => x.due <= today)
    .sort((a, b) => b.overdue - a.overdue || a.task.title.localeCompare(b.task.title, 'de'));
}

/** Für die Startseite: heute fällige und überfällige Aufgaben (aktualisiert sich bei Änderungen). */
export function usePlanToday(today = todayStr()): DueItem[] {
  const tasks = usePlan();
  return useMemo(() => dueToday(tasks, today), [tasks, today]);
}

export type DayStatus = 'erledigt' | 'uebersprungen' | 'ueberfaellig' | 'offen';
export interface DayItem { task: PlanTask; status: DayStatus; entry?: PlanEntry }

/** Welcher Verlaufseintrag deckt diesen Termin ab? (auch verpasste Termine, die später gesammelt erledigt wurden) */
export function entryFor(task: PlanTask, day: string): PlanEntry | undefined {
  for (let i = task.history.length - 1; i >= 0; i--) {
    const e = task.history[i];
    const to = e.date > e.due ? e.date : e.due;
    if ((e.prev ?? '') < day && day <= to) return e;
  }
  return undefined;
}

/** Was steht an einem Tag an? Für Vorschau und Wochenansicht. */
export function tasksOnDay(tasks: PlanTask[], day: string, today = todayStr()): DayItem[] {
  const out: DayItem[] = [];
  for (const task of tasks) {
    if (!occursOn(task.rule, task.start, day)) continue;
    const entry = entryFor(task, day);
    if (entry) { out.push({ task, entry, status: entry.kind === 'skip' ? 'uebersprungen' : 'erledigt' }); continue; }
    if (task.paused) continue;
    if (task.doneThrough && day <= task.doneThrough) continue; // vor dem Anlegen bzw. vor dem Fortsetzen – nicht geschuldet
    out.push({ task, status: day < today ? 'ueberfaellig' : 'offen' });
  }
  return out.sort((a, b) => a.task.title.localeCompare(b.task.title, 'de'));
}

/** Heute erledigte Einträge (für den Zähler). */
export const doneTodayCount = (tasks: PlanTask[], today = todayStr()) => tasks.reduce((a, t) => a + t.history.filter((e) => e.kind === 'done' && e.date === today).length, 0);
