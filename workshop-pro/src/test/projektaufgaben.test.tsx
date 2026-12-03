import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { groupByCategory, nextTask, projectPhase, type ProjectTask } from '../calc/project';
import { guidedSteps } from '../calc/projectWizard';
import ProjectsPage from '../modules/ProjectsPage';
import { createGuidedProject, createProject, projectStore } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); });
const t = (title: string, category?: string, status: ProjectTask['status'] = 'offen'): ProjectTask => ({ id: title, title, status, due: '', who: '', category });

describe('Projekte gliedern: Bereiche, Stand, Unteraufgaben', () => {
  it('Bereiche in Ablaufreihenfolge, eigene dahinter, „Sonstiges“ zuletzt; ohne Bereich = Sonstiges', () => {
    const g = groupByCategory([t('x'), t('Montage', 'Ausführung'), t('Kabel', 'Elektro'), t('Aufmaß', 'Planung'), t('Farbe', 'Material')]);
    expect(g.map((x) => x.category)).toEqual(['Planung', 'Material', 'Ausführung', 'Elektro', 'Sonstiges']);
  });

  it('Stand: nichts begonnen → geplant; etwas in Arbeit oder Unteraufgabe abgehakt → läuft; alles erledigt oder abgeschlossen → fertig', () => {
    expect(projectPhase([t('a'), t('b')])).toBe('geplant');
    expect(projectPhase([t('a', '', 'laeuft'), t('b')])).toBe('laeuft');
    expect(projectPhase([{ ...t('a'), sub: [{ id: '1', title: 's', done: true }] }])).toBe('laeuft');
    expect(projectPhase([t('a', '', 'erledigt')])).toBe('fertig');
    expect(projectPhase([], true)).toBe('fertig');
    expect(projectPhase([])).toBe('geplant');
    expect(nextTask([t('a', '', 'erledigt'), t('b'), t('c', '', 'laeuft')])?.title).toBe('c');
  });

  it('geführte Schritte bekommen sinnvolle Bereiche', () => {
    const s = guidedSteps({ kind: 'raum', works: ['waende'] });
    expect(Object.fromEntries(s.map((x) => [x.title, x.category]))).toMatchObject({ 'Raum skizziert': 'Planung', 'Wandfarbe berechnen': 'Planung', 'Material einkaufen': 'Material', 'Raum vorbereiten': 'Vorbereitung', 'Ausführen und abnehmen': 'Abnahme' });
    expect(guidedSteps({ kind: 'technik', sub: 'elektro' }).find((x) => x.path === '/elektro?reiter=pruefung')?.category).toBe('Abnahme');
  });

  it('im Projekt: Aufgabe mit eigenem Bereich anlegen, Unteraufgaben abhaken → Aufgabe erledigt; Ansicht nach Stand', () => {
    const p = createProject('Zimmer 104 renovieren');
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={[`/projekte?id=${p.id}`]}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Eigener Bereich/ }));
    fireEvent.change(getByLabelText('Eigener Bereich'), { target: { value: 'Bad' } });
    fireEvent.change(getByLabelText('Neue Aufgabe'), { target: { value: 'Silikon erneuern' } });
    fireEvent.click(getByRole('button', { name: /^Aufgabe$/ }));
    const task = () => projectStore.get()[0].tasks![0];
    expect(task()).toMatchObject({ title: 'Silikon erneuern', category: 'Bad' });
    expect(container.querySelector('[data-group="Bad"]')).not.toBeNull();
    const row = container.querySelector('[data-task="Silikon erneuern"]') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: /Unteraufgaben/ }));
    for (const s of ['Alte Fuge entfernen', 'Neu verfugen']) {
      fireEvent.change(getByLabelText('Unteraufgabe zu Silikon erneuern'), { target: { value: s } });
      fireEvent.click(within(row).getByRole('button', { name: /Dazu/ }));
    }
    fireEvent.click(getByLabelText('Alte Fuge entfernen erledigt'));
    expect(task().status).toBe('laeuft');
    fireEvent.click(getByLabelText('Neu verfugen erledigt'));
    expect(task().status).toBe('erledigt');
    fireEvent.click(getByRole('button', { name: 'Nach Stand' }));
    expect(container.querySelector('[data-group="Erledigt"]')).not.toBeNull();
  });

  it('Projektliste: Filter nach Art und Stand, Fortschritt und nächster Schritt', () => {
    createGuidedProject('Regal Lobby', { kind: 'moebel', sub: 'regal' });
    const r = createGuidedProject('Zimmer 12', { kind: 'raum', works: ['waende'] });
    projectStore.set((l) => l.map((p) => (p.id === r.id ? { ...p, status: 'abgeschlossen' as const } : p)));
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte']}><ProjectsPage /></MemoryRouter>);
    expect(container.querySelectorAll('[aria-label="Projektname"]')).toHaveLength(2);
    fireEvent.click(getByRole('button', { name: /^Möbel & Einbauten/ }));
    expect(container.querySelectorAll('[aria-label="Projektname"]')).toHaveLength(1);
    expect(container.textContent).toContain('Als Nächstes: Maße festlegen');
    fireEvent.click(getByRole('button', { name: /^Alle Arten/ }));
    fireEvent.click(getByRole('button', { name: /^Fertig/ }));
    expect((container.querySelector('[aria-label="Projektname"]') as HTMLInputElement).value).toBe('Zimmer 12');
  });
});
