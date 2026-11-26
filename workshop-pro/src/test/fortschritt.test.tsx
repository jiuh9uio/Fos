import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { addProgress, BADGES, DAILY_GOAL, EMPTY_PROGRESS, lastDays, levelOf, sanitizeProgress, XP } from '../calc/progress';
import { onReward, progressStore, reward, type RewardEvent } from '../ui/reward';
import ErfolgePage, { ProgressCard } from '../ui/ProgressWidgets';

afterEach(() => { cleanup(); localStorage.clear(); progressStore.set(EMPTY_PROGRESS); vi.useRealTimers(); });
const at = (s: string) => new Date(s);

describe('Fortschritt: Rechnung', () => {
  it('Stufen steigen mit den Punkten', () => {
    expect(levelOf(0)).toMatchObject({ level: 1, title: 'Lehrling' });
    expect(levelOf(49).level).toBe(1);
    expect(levelOf(50).level).toBe(2);
    expect(levelOf(300)).toMatchObject({ level: 4, title: 'Geselle' });
    expect(levelOf(1200)).toMatchObject({ level: 7, title: 'Meister' });
    expect(levelOf(5000).level).toBeGreaterThan(10);
    expect(levelOf(100).pct).toBeCloseTo(50, 6);
  });
  it('Punkte, Serie über Tage, Tagesziel nur einmal je Tag, Aufstieg und Abzeichen', () => {
    let p = EMPTY_PROGRESS;
    let st = addProgress(p, 'tick', at('2026-11-23T09:00:00'));
    expect(st.gained).toBe(XP.tick); expect(st.newBadges.map((b) => b.id)).toContain('erster');
    p = st.next;
    st = addProgress(p, 'big', at('2026-11-23T10:00:00')); p = st.next;
    expect(st.levelUp).toBeNull();
    st = addProgress(p, 'done', at('2026-11-23T10:05:00')); p = st.next; // 42 XP → Tagesziel
    expect(st.goalReached).toBe(true);
    expect(addProgress(p, 'done', at('2026-11-23T11:00:00')).goalReached).toBe(false);
    st = addProgress(p, 'done', at('2026-11-24T08:00:00')); p = st.next;
    expect(p.streak).toBe(2);
    expect(st.levelUp).toMatchObject({ level: 2 }); // 52 XP
    expect(addProgress(p, 'done', at('2026-11-26T08:00:00')).next.streak).toBe(1);
    expect(addProgress(p, 'done', at('2026-11-28T06:30:00')).newBadges.map((b) => b.id)).toEqual(expect.arrayContaining(['frueh', 'wochenende']));
  });
  it('letzte Tage mit Lücken, Bereinigen alter/kaputter Daten', () => {
    const p = { ...EMPTY_PROGRESS, days: { '2026-11-24': 12, '2026-11-26': 40 } };
    expect(lastDays(p, 3, at('2026-11-26T12:00:00'))).toEqual([{ day: '2026-11-24', xp: 12 }, { day: '2026-11-25', xp: 0 }, { day: '2026-11-26', xp: 40 }]);
    const s = sanitizeProgress({ xp: -5, days: { quatsch: 3, '2026-11-01': 7 }, badges: { erster: '2026-11-01', unbekannt: 'x' } });
    expect(s.xp).toBe(0); expect(s.days).toEqual({ '2026-11-01': 7 }); expect(s.badges).toEqual({ erster: '2026-11-01' });
  });
});

describe('Fortschritt: in der App', () => {
  it('reward() verbucht Punkte und meldet Abzeichen und Aufstieg nach', () => {
    vi.useFakeTimers();
    const seen: RewardEvent[] = [];
    const off = onReward((e) => seen.push(e));
    progressStore.set({ ...EMPTY_PROGRESS, xp: 45 });
    reward('done', 'Fertig');
    expect(progressStore.get().xp).toBe(55);
    expect(seen[0]).toMatchObject({ kind: 'done', xp: XP.done });
    act(() => { vi.advanceTimersByTime(4000); });
    expect(seen.map((e) => e.kind)).toEqual(expect.arrayContaining(['level', 'badge']));
    off();
  });
  it('Startseiten-Karte und Erfolge-Seite zeigen Stufe, Tagesziel und Abzeichen', () => {
    progressStore.set({ ...EMPTY_PROGRESS, xp: 320, badges: { erster: '2026-11-20' } });
    const { container, unmount } = render(<MemoryRouter><ProgressCard /></MemoryRouter>);
    expect(container.textContent).toMatch(/Geselle/);
    expect(container.textContent).toContain(`/${DAILY_GOAL}`);
    unmount();
    const page = render(<MemoryRouter><ErfolgePage /></MemoryRouter>);
    expect(page.container.querySelectorAll('[data-badge]').length).toBe(BADGES.length);
    expect(page.container.querySelectorAll('.er-badge.on').length).toBe(1);
  });
});
