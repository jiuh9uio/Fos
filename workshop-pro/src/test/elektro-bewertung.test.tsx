// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EVAL_META, evaluate, stampOf, type Finding } from '../calc/bewertung';
import { boardEvaluation, boardFindings, boardStamp } from '../calc/boardBewertung';
import type { Board, DbCircuit } from '../calc/distribution';
import { NORMS, normMeta } from '../data/normsData';
import { BoardEvalCard } from '../modules/ElektroBoardBewertung';
import { cleanBoards, distributionStore, EMPTY_PLAN } from '../store/distribution';

let n = 0;
const C = (x: Partial<DbCircuit> = {}): DbCircuit => ({ id: `c${++n}`, nr: `F${n}`, name: 'Küche', kind: '1', phase: 'auto', power: 2000, characteristic: 'B', rated: 16, rcd: 'FI 1', area: 1.5, length: 20, use: 'steckdosen', ...x });
const B = (circuits: DbCircuit[], more: Partial<Board> = {}): Board => ({ id: 'b', name: 'UV', circuits, plan: { ...EMPTY_PLAN, zv: 0.35 }, ...more });
const F = (state: Finding['state'], id = state): Finding => ({ id, state, title: 't', text: 'x', basis: 'Rechnung' });
beforeEach(() => { n = 0; localStorage.clear(); distributionStore.set(() => ({ boards: [] })); });
afterEach(cleanup);

describe('Zentrale Bewertung: Regeln', () => {
  it('kennt genau die sieben Zustände mit Beschriftung', () => {
    expect(Object.values(EVAL_META).map((m) => m.label).sort()).toEqual(['Fachlich geprüft', 'Freigabe erforderlich', 'Prüfung erforderlich', 'Rechnerisch plausibel', 'Unvollständige Daten', 'Unzulässige Konfiguration', 'Warnung'].sort());
  });
  it('ohne Befunde ist nichts beurteilbar – nie automatisch gut', () => {
    expect(evaluate([], 'a').state).toBe('unvollstaendig');
    expect(evaluate([], 'a', { name: 'M', date: '2026-12-11', stamp: 'a' }).state).toBe('unvollstaendig');
  });
  it('alles plausibel ergibt „Freigabe erforderlich“, nie „geprüft“', () => {
    const e = evaluate([F('plausibel')], 'a');
    expect(e.state).toBe('freigabe');
    expect(e.canRelease).toBe(true);
    expect(e.released).toBe(false);
  });
  it('Reihenfolge: unzulässig vor unvollständig vor Prüfung vor Warnung', () => {
    expect(evaluate([F('warnung'), F('pruefung'), F('unvollstaendig'), F('unzulaessig')], 'a').state).toBe('unzulaessig');
    expect(evaluate([F('warnung'), F('pruefung'), F('unvollstaendig')], 'a').state).toBe('unvollstaendig');
    expect(evaluate([F('warnung'), F('pruefung')], 'a').state).toBe('pruefung');
    expect(evaluate([F('warnung'), F('plausibel')], 'a').state).toBe('warnung');
    expect(evaluate([F('warnung'), F('unzulaessig')], 'a').findings[0].state).toBe('unzulaessig');
  });
  it('Freigabe gilt nur mit passendem Fingerabdruck und ohne Unzulässiges oder Lücken', () => {
    const rel = { name: 'Max Mustermann', date: '2026-12-11', stamp: 'a' };
    expect(evaluate([F('plausibel'), F('pruefung')], 'a', rel).state).toBe('geprueft');
    const changed = evaluate([F('plausibel')], 'b', rel);
    expect(changed.state).toBe('freigabe');
    expect(changed.stale).toBe(true);
    expect(evaluate([F('unzulaessig')], 'a', rel).state).toBe('unzulaessig');
    expect(evaluate([F('unvollstaendig')], 'a', rel).state).toBe('unvollstaendig');
    expect(evaluate([F('plausibel')], 'a', { ...rel, name: '  ' }).state).toBe('freigabe');
  });
  it('Fingerabdruck: gleich bei gleicher Sache, anders bei jeder Änderung, unabhängig von der Schlüsselreihenfolge', () => {
    expect(stampOf({ a: 1, b: [2, NaN] })).toBe(stampOf({ b: [2, NaN], a: 1 }));
    expect(stampOf({ a: 1 })).not.toBe(stampOf({ a: 2 }));
    expect(stampOf({ a: 1 })).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('Zentrale Bewertung: Verteiler', () => {
  it('leerer Verteiler: unvollständige Daten', () => {
    expect(boardEvaluation(B([])).state).toBe('unvollstaendig');
  });
  it('sauberer Stromkreis wird als plausibel geführt; das Ganze verlangt trotzdem Prüfung oder Freigabe', () => {
    const b = B([C()], { extras: ['haupt'] });
    const f = boardFindings(b);
    expect(f.filter((x) => x.state === 'plausibel')).toHaveLength(1);
    expect(f.some((x) => x.state === 'unzulaessig' || x.state === 'unvollstaendig')).toBe(false);
    expect(['freigabe', 'pruefung', 'warnung']).toContain(boardEvaluation(b).state);
    expect(boardEvaluation(b).state).not.toBe('geprueft');
  });
  it('B16 auf 1,5 mm² in Verlegeart A1 ist unzulässig – keine pauschale „1,5 = B16“-Aussage', () => {
    const b = B([C()], { plan: { ...EMPTY_PLAN, zv: 0.35, method: 'A1' } });
    const f = boardFindings(b);
    expect(f.filter((x) => x.state === 'unzulaessig').map((x) => x.title)).toContain('Leitung zu dünn für die Sicherung');
    expect(f.filter((x) => x.id.includes('in-iz'))).toHaveLength(1);
    expect(f.some((x) => x.state === 'plausibel')).toBe(false);
    expect(boardEvaluation(b).canRelease).toBe(false);
  });
  it('mehr Strom als die Sicherung trägt: unzulässig', () => {
    expect(boardFindings(B([C({ power: 5000 })])).some((x) => x.state === 'unzulaessig' && x.title === 'Mehr Strom als die Sicherung trägt')).toBe(true);
  });
  it('fehlende Länge und Leistung werden benannt, nicht geschätzt', () => {
    const f = boardFindings(B([C({ length: undefined, power: NaN })]));
    const m = f.find((x) => x.id.startsWith('fehlt-'))!;
    expect(m.state).toBe('unvollstaendig');
    expect(m.text).toContain('Leitungslänge');
    expect(m.text).toContain('Leistung');
    expect(f.some((x) => x.state === 'plausibel')).toBe(false);
  });
  it('ohne Schleifenimpedanz am Verteiler: unvollständig, und kein Stromkreis gilt als plausibel', () => {
    const b = B([C()], { plan: { ...EMPTY_PLAN } });
    const f = boardFindings(b);
    expect(f.find((x) => x.id === 'zv')?.state).toBe('unvollstaendig');
    expect(f.some((x) => x.state === 'plausibel')).toBe(false);
    expect(boardEvaluation(b).state).toBe('unvollstaendig');
  });
  it('Abschaltbedingung rechnerisch verfehlt: unzulässig; knapp: Warnung', () => {
    expect(boardFindings(B([C({ characteristic: 'C', length: 40, power: 500 })])).find((x) => x.id.startsWith('zs-'))?.state).toBe('unzulaessig');
    expect(boardFindings(B([C({ length: 60, power: 500 })])).find((x) => x.id.startsWith('zs-'))?.state).toBe('warnung');
  });
  it('Steckdosen ohne RCD: Prüfung erforderlich', () => {
    expect(boardFindings(B([C({ rcd: '' })])).some((x) => x.state === 'pruefung' && x.title === 'Fehlerstromschutz fehlt')).toBe(true);
  });
  it('Freigabe verfällt, sobald die Planung geändert wird; Name und Artikelnummern ändern nichts', () => {
    const b = B([C()], { extras: ['haupt'] });
    const rel = { name: 'Max Mustermann', date: '2026-12-11', stamp: boardStamp(b) };
    expect(boardEvaluation({ ...b, release: rel }).state).toBe('geprueft');
    expect(boardEvaluation({ ...b, name: 'Anders', articles: { x: { nr: '1' } }, release: rel }).state).toBe('geprueft');
    const changed = boardEvaluation({ ...b, circuits: [{ ...b.circuits[0], length: 25 }], release: rel });
    expect(changed.state).not.toBe('geprueft');
    expect(changed.stale).toBe(true);
  });
  it('Speicher: Freigabe bleibt erhalten, kaputte Einträge fallen weg', () => {
    const ok = cleanBoards({ boards: [{ id: 'b', name: 'UV', circuits: [], release: { name: ' Max ', date: '2026-12-11', stamp: 'abc', note: 'x' } }] }).boards[0];
    expect(ok.release).toEqual({ name: 'Max', date: '2026-12-11', stamp: 'abc', note: 'x' });
    expect(cleanBoards({ boards: [{ id: 'b', name: 'UV', circuits: [], release: { name: '', date: 'heute', stamp: 'abc' } }] }).boards[0].release).toBeUndefined();
  });
});

describe('Zentrale Bewertung: Anzeige im Verteiler-Planer', () => {
  const show = (b: Board) => { distributionStore.set(() => ({ boards: [b] })); const Live = () => <BoardEvalCard board={distributionStore.get().boards[0]} />; return render(<MemoryRouter><Live /></MemoryRouter>); };
  it('zeigt Zustand und sperrt die Freigabe bei unzulässiger Planung', () => {
    const { container } = show(B([C()], { plan: { ...EMPTY_PLAN, zv: 0.35, method: 'A1' } }));
    expect(container.querySelector('[data-eval]')!.getAttribute('data-eval-state')).toBe('unzulaessig');
    expect(container.querySelector('[data-eval-label]')!.textContent).toContain('Unzulässige Konfiguration');
    expect(container.querySelector('[data-eval-blocked]')).not.toBeNull();
    expect(container.querySelector('[data-eval-do]')).toBeNull();
  });
  it('Freigabe braucht Name und Bestätigung und wird am Verteiler gespeichert', () => {
    const b = B([C()], { extras: ['haupt'] });
    const { container, rerender } = show(b);
    const btn = () => container.querySelector('[data-eval-do]') as HTMLButtonElement;
    expect(btn().disabled).toBe(true);
    fireEvent.change(container.querySelector('[data-eval-name]')!, { target: { value: 'Max Mustermann' } });
    expect(btn().disabled).toBe(true);
    fireEvent.click(container.querySelector('[data-eval-sure]')!);
    expect(btn().disabled).toBe(false);
    fireEvent.click(btn());
    const saved = distributionStore.get().boards[0];
    expect(saved.release?.name).toBe('Max Mustermann');
    expect(saved.release?.stamp).toBe(boardStamp(saved));
    rerender(<MemoryRouter><BoardEvalCard board={saved} /></MemoryRouter>);
    expect(container.querySelector('[data-eval]')!.getAttribute('data-eval-state')).toBe('geprueft');
    expect(container.querySelector('[data-eval-released]')!.textContent).toContain('prüft nicht, ob die Person Elektrofachkraft ist');
    fireEvent.click(container.querySelector('[data-eval-revoke]')!);
    expect(distributionStore.get().boards[0].release).toBeUndefined();
  });
});

describe('Normen-Register: Art, Stand, Quelle, Status', () => {
  it('jeder Eintrag hat vollständige Angaben; ohne geprüften Ausgabestand gilt er als nicht verifiziert', () => {
    for (const x of NORMS) {
      const m = normMeta(x);
      expect(m.kind.length, x.id).toBeGreaterThan(3);
      expect(m.source.length, x.id).toBeGreaterThan(2);
      if (!x.edition || !x.checked) expect(m.status, x.id).toBe('nicht verifiziert');
    }
    expect(normMeta({ id: 'X', area: 'Elektro', title: 'Testeintrag', status: 'verifiziert' }).status).toBe('nicht verifiziert');
    expect(normMeta({ id: 'X', area: 'Elektro', title: 'Testeintrag', status: 'verifiziert', edition: '2020-01', checked: '2026-12' }).status).toBe('verifiziert');
  });
  it('unterscheidet Gesetz, Unfallversicherung, Netzbetreiber und technische Regel', () => {
    const kind = (id: string) => normMeta(NORMS.find((x) => x.id === id)!).kind;
    expect(kind('NAV § 13')).toBe('gesetzliche Verpflichtung');
    expect(kind('DGUV Vorschrift 3')).toBe('Vorschrift der Unfallversicherung');
    expect(kind('VDE-AR-N 4100')).toBe('Vorgabe des Netzbetreibers');
    expect(kind('DIN VDE 0100-410')).toBe('technische Regel');
    expect(NORMS.filter((x) => x.area === 'Elektro').length).toBeGreaterThanOrEqual(20);
  });
});
