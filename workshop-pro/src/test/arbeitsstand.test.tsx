import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { draftBackups, readDraft, replaceDraft, restoreDraft, writeDraft } from '../store/projects';
import { useModuleState } from '../store/useModuleState';
import { battenDraftWithWall } from '../calc/projectWizard';
import { sanitizeBattens, BATTEN_DEFAULTS } from '../modules/BattenPage';
import { SAVED_ROUTES } from '../modules/registry';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('Arbeitsstand: nichts geht verloren', () => {
  it('Ersetzen sichert den bisherigen Stand; Wiederherstellen holt ihn zurück (und ist selbst rückgängig zu machen)', () => {
    writeDraft('x', { a: 1 });
    replaceDraft('x', { a: 2 }, 'Test');
    expect(readDraft('x', null)).toEqual({ a: 2 });
    expect(draftBackups('x').map((b) => [b.reason, b.value])).toEqual([['Test', { a: 1 }]]);
    restoreDraft('x', 0);
    expect(readDraft('x', null)).toEqual({ a: 1 });
    expect(draftBackups('x').map((b) => b.value)).toEqual([{ a: 2 }]);
  });
  it('gleicher Stand wird nicht doppelt gesichert; höchstens 5 Sicherungen', () => {
    writeDraft('y', { n: 0 });
    replaceDraft('y', { n: 0 }, 'gleich');
    expect(draftBackups('y')).toEqual([]);
    for (let i = 1; i <= 8; i++) replaceDraft('y', { n: i }, `#${i}`);
    expect(draftBackups('y').length).toBe(5);
    expect(draftBackups('y')[0].value).toEqual({ n: 7 });
  });
  it('ein offenes Modul übernimmt den ersetzten Stand sofort (statt ihn mit dem alten zu überschreiben)', () => {
    function M() { const { state, reset } = useModuleState('z', { v: 1 }); return <div><span data-v>{state.v}</span><button onClick={reset}>r</button></div>; }
    writeDraft('z', { v: 5 });
    const { container } = render(<M />);
    expect(container.querySelector('[data-v]')!.textContent).toBe('5');
    act(() => { replaceDraft('z', { v: 9 }, 'außen'); });
    expect(container.querySelector('[data-v]')!.textContent).toBe('9');
    expect(readDraft('z', null)).toEqual({ v: 9 });
    // Zurücksetzen sichert vorher
    act(() => { (container.querySelector('button') as HTMLButtonElement).click(); });
    expect(container.querySelector('[data-v]')!.textContent).toBe('1');
    expect(draftBackups('z')[0]).toMatchObject({ reason: 'Zurückgesetzt', value: { v: 9 } });
  });
});

describe('Projekt-Schritt „Verkleiden“ überschreibt keine eigenen Wände', () => {
  it('leer → eine Wand ohne Beispiel-Tür', () => {
    const d = battenDraftWithWall(null, 'Eingang', 2400, 2600)!;
    expect(sanitizeBattens(d, BATTEN_DEFAULTS).walls).toMatchObject([{ name: 'Eingang', width: 2400, height: 2600, openings: [] }]);
  });
  it('unberührtes Beispiel wird ersetzt', () => {
    const d = battenDraftWithWall(BATTEN_DEFAULTS, 'Eingang', 2400, 2600)!;
    expect(sanitizeBattens(d, BATTEN_DEFAULTS).walls.length).toBe(1);
    expect(sanitizeBattens(d, BATTEN_DEFAULTS).walls[0].openings).toEqual([]);
  });
  it('eigene Wand mit eigener Tür bleibt; Bereich kommt als weitere Wand dazu – nur einmal', () => {
    const mine = { ...BATTEN_DEFAULTS, walls: [{ id: 'wand-1', name: 'Wand 1', width: 4100, height: 2550, openings: [{ id: 'op-1', kind: 'tuer', width: 885, height: 2010, x: 640, y: 0 }] }] };
    const d = battenDraftWithWall(mine, 'Eingang', 2400, 2600)!;
    const walls = sanitizeBattens(d, BATTEN_DEFAULTS).walls;
    expect(walls[0]).toMatchObject({ width: 4100, openings: [{ width: 885, height: 2010, x: 640 }] });
    expect(walls[1]).toMatchObject({ name: 'Eingang', width: 2400, height: 2600, join: 'getrennt' });
    expect(battenDraftWithWall(d, 'Eingang', 2400, 2600)).toBeNull();
  });
});

describe('Speichern: jede gespeicherte Berechnung lässt sich wieder öffnen', () => {
  it('jedes Modul mit „Im Projekt speichern“ hat einen Weg zurück', () => {
    const files: string[] = [];
    const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.tsx')) files.push(p); } };
    walk(join(__dirname, '..', 'modules'));
    const consts = new Map<string, string>();
    const all = files.map((f) => readFileSync(f, 'utf8'));
    for (const src of all) for (const m of src.matchAll(/export const ([A-Z_]+_MODULE) = '([^']+)'/g)) consts.set(m[1], m[2]);
    const ids = new Set<string>();
    for (const src of all) for (const m of src.matchAll(/SaveBar moduleId=\{([A-Za-z_]+)\}/g)) if (m[1] !== 'moduleId') ids.add(consts.get(m[1]) ?? `?${m[1]}`);
    // Seiten mit variabler Modul-ID (Gewerke, Fräsen/Sägen)
    for (const id of ['bau', 'metall', 'fraesen', 'saegen']) ids.add(id);
    const missing = [...ids].filter((id) => !SAVED_ROUTES[id]);
    expect(missing).toEqual([]);
    expect(ids.has('unterkonstruktion')).toBe(true);
  });
});

describe('Rechner-Stände gehören zum Projekt', () => {
  it('jedes Projekt hat eigene Werte; ohne Projekt der allgemeine Stand', async () => {
    const { updateSettings } = await import('../store/settings');
    function M() { const { state, patch } = useModuleState('boden', { m2: 10 }); return <div><span data-v>{state.m2}</span><button onClick={() => patch({ m2: state.m2 + 1 })}>+</button></div>; }
    act(() => { updateSettings({ activeProjectId: 'prjA' }); });
    const { container } = render(<M />);
    const v = () => container.querySelector('[data-v]')!.textContent;
    const plus = () => act(() => { (container.querySelector('button') as HTMLButtonElement).click(); });
    plus(); plus();
    expect(v()).toBe('12');
    act(() => { updateSettings({ activeProjectId: 'prjB' }); });
    expect(v()).toBe('10');
    plus();
    act(() => { updateSettings({ activeProjectId: null }); });
    expect(v()).toBe('10');
    act(() => { updateSettings({ activeProjectId: 'prjA' }); });
    expect(v()).toBe('12');
    expect(JSON.parse(localStorage.getItem('wp.pdraft.prjB.boden')!)).toEqual({ m2: 11 });
    expect(localStorage.getItem('wp.draft.boden')).not.toContain('12');
  });
  it('Betriebsmodule bleiben allgemein', async () => {
    const { updateSettings } = await import('../store/settings');
    const { draftScope } = await import('../store/projects');
    updateSettings({ activeProjectId: 'prjA' });
    expect(draftScope('zaehler')).toBeNull();
    expect(draftScope('boden')).toBe('prjA');
    updateSettings({ activeProjectId: null });
  });
  it('jedes speicherbare Modul ist projektbezogen', async () => {
    const { PROJECT_SCOPED } = await import('../store/projects');
    expect(Object.keys(SAVED_ROUTES).filter((k) => !PROJECT_SCOPED.has(k))).toEqual([]);
  });
  it('Umstieg: bisherige Stände landen im aktiven Projekt', async () => {
    const { updateSettings } = await import('../store/settings');
    const { migrateDraftScope } = await import('../store/projects');
    localStorage.setItem('wp.draft.boden', JSON.stringify({ m2: 33 }));
    updateSettings({ activeProjectId: 'prjX' });
    expect(migrateDraftScope()).toBe(1);
    expect(JSON.parse(localStorage.getItem('wp.pdraft.prjX.boden')!)).toEqual({ m2: 33 });
    expect(migrateDraftScope()).toBe(0);
    updateSettings({ activeProjectId: null });
  });
});
