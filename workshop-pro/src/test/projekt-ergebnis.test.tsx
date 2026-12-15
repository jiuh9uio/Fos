import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProjectsPage from '../modules/ProjectsPage';
import { ProjectDetail } from '../modules/ProjectDetail';
import { projectResults } from '../modules/ProjectResult';
import { projectStore, readDraft } from '../store/projects';
import { roomStore } from '../store/rooms';
import { shoppingStore } from '../store/shopping';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); roomStore.set([]); shoppingStore.set([]); });

describe('Projektplaner: Verkofferung', () => {
  it('Raum & Ausbau → Rohr verkleiden: Form und Maße im Assistenten, Teile im Gipskarton-Zuschnitt, Ergebnis im Projekt', () => {
    const v = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    const q = (sel: string) => v.container.querySelector(sel) as HTMLElement;
    fireEvent.click(q('[data-tile="g-raum"]'));
    fireEvent.click(q('[data-tile="koffer"]'));
    fireEvent.click(v.getByRole('button', { name: /Weiter/ }));
    expect(q('[data-koffer-masse]')).not.toBeNull();
    fireEvent.click(q('[data-box-shape="wand-senkrecht"]'));
    fireEvent.click(q('[data-box-frame="metall"]'));
    fireEvent.change(v.getByLabelText('Breite des Koffers'), { target: { value: '400' } });
    fireEvent.click(v.getByRole('button', { name: /Weiter/ }));
    fireEvent.click(v.getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.name).toBe('Rohr verkleiden');
    expect(p.tasks!.map((t) => t.path).slice(0, 3)).toEqual(['/verkofferung', '/zuschnitt?art=gipskarton', '/einkauf']);
    expect(readDraft<{ width: number; frame: string; kind: string }>('verkofferung', { width: 0, frame: '', kind: '' })).toMatchObject({ width: 400, frame: 'metall', kind: 'wand' });
    expect(readDraft<{ parts: unknown[] }>('zuschnitt-gipskarton', { parts: [] }).parts.length).toBeGreaterThan(0);
    // Ergebnis im Projekt: Verkofferung und Gipskarton-Zuschnitt, alles auf einen Zettel
    const blocks = projectResults(p);
    expect(blocks.map((b) => b.id)).toEqual(['verkofferung', 'zuschnitt-gipskarton']);
    cleanup();
    const d = render(<MemoryRouter><ProjectDetail p={projectStore.get()[0]} onBack={() => {}} /></MemoryRouter>);
    expect(d.container.querySelector('[data-result="verkofferung"]')!.textContent).toMatch(/Metallprofilen/);
    // eine Schrittliste: der Ablauf-Überblick ist eingeklappt
    expect(d.container.querySelector('[data-flow-details]')!.hasAttribute('open')).toBe(false);
    fireEvent.click(d.container.querySelector('[data-result-shop]')!);
    const list = shoppingStore.get().find((l) => l.source === 'Projekt-Ergebnis')!;
    expect(list.projectId).toBe(p.id);
    expect(list.items.some((i) => /UW-Profil/.test(i.name))).toBe(true);
    expect(list.items.some((i) => /Gipskarton/.test(i.name) && i.qty > 0)).toBe(true);
  });
  it('Projekt ohne geplante Teile: keine Ergebnis-Karte', () => {
    const p = { id: 'x', name: 'Frei', items: [], notes: '', createdAt: '' } as unknown as Parameters<typeof projectResults>[0];
    expect(projectResults(p)).toEqual([]);
  });
});
