import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from '../modules/DashboardPage';
import { createGuidedProject, projectStore, updateProject } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); });

describe('Startseite: aktuelle Projekte ganz oben', () => {
  it('zeigt offene Projekte mit Namen, Fortschritt und nächstem Schritt – abgeschlossene nicht', () => {
    const a = createGuidedProject('Foyer – Eingang verkleiden', { kind: 'verkleiden', zone: { name: 'Eingang', width: 3000, height: 2500 } });
    const b = createGuidedProject('Altes Projekt', { kind: 'sonstiges' });
    updateProject(b.id, { status: 'abgeschlossen' });
    const { container } = render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    const sec = container.querySelector('[data-recent-projects]')!;
    expect(sec).not.toBeNull();
    // steht vor „Was möchtest du machen?“
    const h2 = [...container.querySelectorAll('h2')].map((h) => h.textContent);
    expect(h2.indexOf('Aktuelle Projekte')).toBeLessThan(h2.indexOf('Was möchtest du machen?'));
    const cards = [...sec.querySelectorAll('[data-project]')].map((c) => c.getAttribute('data-project'));
    expect(cards).toEqual(['Foyer – Eingang verkleiden']);
    expect(sec.textContent).toMatch(/Als Nächstes: Fläche vermessen/);
    expect(sec.querySelector(`a[href="/projekte?id=${a.id}"]`)).not.toBeNull();
    expect(sec.querySelector('[data-new-project]')).not.toBeNull();
  });
});
