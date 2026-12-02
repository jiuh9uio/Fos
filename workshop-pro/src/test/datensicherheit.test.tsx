import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createBackup, restoreBackup } from '../store/backup';
import { clearLog, installErrorLog, logError, readLog } from '../store/diag';
import { listSnapshots, restoreSnapshot, saveSnapshot, dailySnapshot, safeSnapshot } from '../store/snapshots';
import { createStore, healthStore, writeJson } from '../store/storage';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { StorageBanner } from '../ui/StorageBanner';

installErrorLog();
beforeEach(() => { localStorage.clear(); clearLog(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Datenschicht – Speichern und Lesen', () => {
  it('Speicher voll: Fehler wird gemeldet und protokolliert, Banner erscheint, Sicherung enthält das Ungespeicherte', () => {
    const st = createStore('wp.test.voll', { n: 0 });
    const orig = Storage.prototype.setItem;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) { if (k === 'wp.test.voll') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); orig.call(this, k, v); });
    st.set({ n: 5 });
    expect(healthStore.get().failed).toContain('wp.test.voll');
    spy.mockRestore();
    expect(readLog().some((e) => e.where.includes('wp.test.voll'))).toBe(true);
    const v = render(<StorageBanner />);
    expect(v.container.querySelector('[data-storage-banner]')).toBeTruthy();
    expect(localStorage.getItem('wp.test.voll')).toBeNull();
    expect(createBackup().data['wp.test.voll']).toEqual({ n: 5 });
    // sobald es wieder klappt, verschwindet die Meldung
    st.set({ n: 6 });
    expect(healthStore.get().failed).not.toContain('wp.test.voll');
    expect(JSON.parse(localStorage.getItem('wp.test.voll')!)).toEqual({ n: 6 });
  });
  it('beschädigter Eintrag wird beim Start unverändert beiseitegelegt statt überschrieben', () => {
    localStorage.setItem('wp.test.kaputt', '{"a":1,');
    const st = createStore('wp.test.kaputt', { a: 0 });
    expect(st.get()).toEqual({ a: 0 });
    const copy = Object.keys(localStorage).find((k) => k.startsWith('wp.defekt.wp.test.kaputt.'))!;
    expect(localStorage.getItem(copy)).toBe('{"a":1,');
    expect(healthStore.get().rescued).toContain('wp.test.kaputt');
    st.set({ a: 2 });
    expect(localStorage.getItem(copy)).toBe('{"a":1,'); // Rohdaten bleiben erhalten
    expect(readLog().some((e) => e.message.includes('Beschädigter Eintrag'))).toBe(true);
  });
  it('writeJson meldet Erfolg und Misserfolg', () => {
    expect(writeJson('wp.test.ok', [1])).toBe(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('gesperrt'); });
    expect(writeJson('wp.test.ok', [2])).toBe(false);
  });
  it('Fehlerprotokoll behält höchstens 100 Einträge', () => {
    for (let i = 0; i < 120; i++) logError('Test', new Error(`F${i}`));
    const l = readLog();
    expect(l).toHaveLength(100); expect(l[99].message).toBe('Error: F119');
  });
});

describe('Automatische Sicherungsstände', () => {
  it('anlegen, auflisten (neueste zuerst), höchstens 15', async () => {
    localStorage.setItem('wp.projekte', JSON.stringify([{ id: 'p1' }]));
    for (let i = 0; i < 17; i++) await saveSnapshot(`Stand ${i}`, '1.0');
    const l = await listSnapshots();
    expect(l).toHaveLength(15);
    expect(l[0].reason).toBe('Stand 16');
    expect(l[0].size).toBeGreaterThan(10);
  });
  it('täglicher Stand nur einmal je Tag', async () => {
    const n0 = (await listSnapshots()).length;
    await dailySnapshot('1.0');
    const n1 = (await listSnapshots()).length;
    expect(await dailySnapshot('1.0')).toBeNull();
    expect((await listSnapshots()).length).toBe(n1);
    expect(n1).toBeGreaterThanOrEqual(Math.min(15, n0));
  });
  it('Zurückholen sichert vorher den jetzigen Stand und stellt den alten wieder her', async () => {
    localStorage.setItem('wp.lager', JSON.stringify({ a: 'alt' }));
    const s = await saveSnapshot('Test-Stand');
    localStorage.setItem('wp.lager', JSON.stringify({ a: 'neu' }));
    await restoreSnapshot(s.id);
    expect(JSON.parse(localStorage.getItem('wp.lager')!)).toEqual({ a: 'alt' });
    expect((await listSnapshots())[0].reason).toBe('vor Wiederherstellung');
    expect(await safeSnapshot('x')).toBe(true);
  });
  it('Datei-Wiederherstellung: Fehler lässt alten Stand stehen', () => {
    localStorage.setItem('wp.a', '1');
    const json = JSON.stringify({ format: 'workshop-pro-sicherung', version: 1, createdAt: '2026-01-01', app: '', data: { 'wp.a': 2 } });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('voll'); });
    expect(() => restoreBackup(json)).toThrow(/beibehalten/);
    vi.restoreAllMocks();
    expect(localStorage.getItem('wp.a')).toBe('1');
  });
});

describe('Programmfehler in einer Seite', () => {
  it('zeigt eine Meldung statt eines leeren Fensters und protokolliert den Fehler', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Boom = () => { throw new Error('Kaputt'); };
    const v = render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(v.container.querySelector('[data-error-boundary]')!.textContent).toContain('Deine gespeicherten Daten sind davon nicht betroffen');
    expect(readLog().some((e) => e.message.includes('Kaputt'))).toBe(true);
  });
});
