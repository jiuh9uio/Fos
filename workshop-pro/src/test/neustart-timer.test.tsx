import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterCheck, DEFAULT_SEC, durText, estimate, GIVE_UP_SEC, progress, type RestartRun, type RestartSample } from '../calc/net/restart';
import { checkOnce, normalizeRestart, restartStore, startRestart } from '../store/netRestart';
import { RestartRunner, RestartTimerCard } from '../ui/RestartTimer';

afterEach(() => { cleanup(); restartStore.set({ samples: [], run: null }); localStorage.clear(); });
const s = (sec: number, i: number, kind: 'reconnect' | 'reboot' = 'reboot'): RestartSample => ({ id: `x${i}`, kind, sec, at: `2026-11-${String(1 + i).padStart(2, '0')}T10:00:00.000Z` });
const run0 = (startedAt = 0): RestartRun => ({ kind: 'reboot', startedAt, sawOffline: false, lastCheck: null, lastOnline: null, checks: 0 });

describe('Neustart-Timer: Schätzung aus eigenen Messwerten', () => {
  it('ohne Messung der grobe Startwert, danach Durchschnitt', () => {
    expect(estimate('reboot', [])).toMatchObject({ sec: DEFAULT_SEC.reboot, n: 0, quality: 'startwert' });
    expect(estimate('reboot', [s(180, 1), s(200, 2)])).toMatchObject({ sec: 190, n: 2, min: 180, max: 200, quality: 'grob' });
    // Messungen der anderen Art zählen nicht
    expect(estimate('reconnect', [s(180, 1)]).n).toBe(0);
  });
  it('ab 5 Messungen ohne schnellsten und langsamsten Wert; nur die letzten 20', () => {
    const five = [s(100, 1), s(200, 2), s(210, 3), s(220, 4), s(1500, 5)];
    expect(estimate('reboot', five)).toMatchObject({ sec: 210, n: 5, min: 100, max: 1500, quality: 'ordentlich' });
    const many = [...Array.from({ length: 10 }, (_, i) => s(600, i)), ...Array.from({ length: 20 }, (_, i) => s(120, 10 + i))];
    expect(estimate('reboot', many)).toMatchObject({ sec: 120, n: 20, quality: 'genau' });
  });
});

describe('Neustart-Timer: Ablauf', () => {
  it('weg und wieder da → Messwert vom Start bis zur ersten erfolgreichen Prüfung', () => {
    let r = afterCheck(run0(), true, 5_000, 240);
    expect(r.done).toBeUndefined();
    r = afterCheck(r, false, 10_000, 240);
    expect(r.sawOffline).toBe(true);
    r = afterCheck(r, true, 185_000, 240);
    expect(r.done).toEqual({ sec: 185, recorded: true, reason: 'wieder-da' });
  });
  it('nie weg → nach der üblichen Zeit fertig, aber ohne Messwert; nach 30 Minuten aufgeben', () => {
    expect(afterCheck(run0(), true, 100_000, 45).done).toBeUndefined(); // mindestens 2 Minuten warten
    expect(afterCheck(run0(), true, 121_000, 45).done).toMatchObject({ recorded: false, reason: 'nie-weg' });
    expect(afterCheck(run0(), false, GIVE_UP_SEC * 1000, 240).done).toMatchObject({ recorded: false, reason: 'aufgegeben' });
  });
  it('Fortschritt und Texte', () => {
    expect(progress(run0(), 60_000, 240)).toMatchObject({ elapsed: 60, left: 180, share: 0.25, late: false });
    expect(progress(run0(), 800_000, 240)).toMatchObject({ late: true, veryLate: true, share: 1 });
    expect(durText(45)).toBe('45 Sekunden');
    expect(durText(240)).toBe('4 Minuten');
    expect(durText(200)).toBe('3 Min. 20 Sek.');
  });
  it('Speicher: Prüfungen eintragen, Messwert sammeln, nächste Schätzung genauer', async () => {
    startRestart('reboot', Date.now() - 150_000);
    await checkOnce(async () => false, 'Tablet / Browser');
    expect(restartStore.get().run?.sawOffline).toBe(true);
    const r = await checkOnce(async () => true, 'Tablet / Browser');
    expect(r?.done?.recorded).toBe(true);
    const db = restartStore.get();
    expect(db.samples).toHaveLength(1);
    expect(db.samples[0]).toMatchObject({ kind: 'reboot', device: 'Tablet / Browser' });
    expect(db.samples[0].sec).toBeGreaterThanOrEqual(150);
    expect(estimate('reboot', db.samples).n).toBe(1);
  });
  it('unbrauchbare Daten aus einer Sicherung fallen weg', () => {
    const n = normalizeRestart({ samples: [s(100, 1), { id: 'a', kind: 'x', sec: 5, at: '' }, { id: 'b', kind: 'reboot', sec: -3, at: '2026' }], run: { kind: 'falsch', startedAt: 1 } });
    expect(n.samples).toHaveLength(1);
    expect(n.run).toBeNull();
  });
});

describe('Neustart-Timer: Oberfläche (Tablet ohne Windows-Programm)', () => {
  it('starten, Fortschritt sehen, fertig melden', async () => {
    const { container } = render(<MemoryRouter><RestartTimerCard /></MemoryRouter>);
    expect(container.querySelector('[data-restart-estimate="reboot"]')?.textContent).toContain('etwa 4 Minuten');
    fireEvent.click(container.querySelector('[data-restart-start="reboot"]')!);
    expect(container.querySelector('[data-restart-run="reboot"]')).not.toBeNull();
    expect(container.querySelector('[data-restart-left]')?.textContent).toMatch(/noch etwa [34]:\d\d/);
    await act(async () => { restartStore.set((db) => ({ ...db, run: { ...db.run!, startedAt: Date.now() - 200_000 } })); await checkOnce(async () => false); await checkOnce(async () => true); });
    expect(container.querySelector('[data-restart-done="wieder-da"]')).not.toBeNull();
    expect(container.querySelector('[data-restart-estimate="reboot"]')?.textContent).toContain('Durchschnitt aus 1 Messung');
    expect(container.querySelector('[data-restart-estimate="reboot"]')?.textContent).toMatch(/etwa 3 Min\. 2\d Sek\./);
    fireEvent.click(container.querySelector('[data-restart-list-toggle]')!);
    expect(container.querySelectorAll('[data-restart-list] tbody tr')).toHaveLength(1);
  });
  it('auf anderen Seiten eine schmale Leiste, auf der Internet-Seite nicht', () => {
    startRestart('reconnect');
    const other = render(<MemoryRouter initialEntries={['/']}><RestartRunner /></MemoryRouter>);
    expect(other.container.querySelector('[data-restart-banner="laeuft"]')).not.toBeNull();
    other.unmount();
    const page = render(<MemoryRouter initialEntries={['/internet']}><RestartRunner /></MemoryRouter>);
    expect(page.container.querySelector('[data-restart-banner]')).toBeNull();
  });
});
