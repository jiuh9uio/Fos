import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { taskZone } from '../calc/projectWizard';
import ProjectsPage from '../modules/ProjectsPage';
import { createGuidedProject, projectStore, updateProject } from '../store/projects';

// jsdom kennt keine SVG-Bildschirmmatrix: 1 Bildpunkt = 1 mm
beforeAll(() => {
  (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) });
});
afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); });

const room = { plan: { rooms: [{ id: 'r', name: 'Raum', x: 0, y: 0, w: 4500, h: 3600 }], cutouts: [] }, height: 2500, openings: [] };

describe('Aufgaben in der Raumskizze', () => {
  it('Zuordnung: Wandfarbe/Tapete → Wände, Boden → Boden, Decke → Decke, Sockel → Sockel', () => {
    expect([taskZone('waende'), taskZone('tapete'), taskZone('boden'), taskZone('decke'), taskZone('sockel'), taskZone(undefined)]).toEqual(['waende', 'waende', 'boden', 'decke', 'sockel', null]);
  });

  it('Aufgabe antippen hebt den Bereich hervor; eigene Aufgabe mit Tipp in die Skizze markieren', () => {
    const p = createGuidedProject('Zimmer 104', { kind: 'raum', works: ['waende', 'boden'] }, { room });
    updateProject(p.id, { tasks: [...projectStore.get()[0].tasks!, { id: 'eigen', title: 'Silikon erneuern', status: 'offen', due: '', who: '', category: 'Bad' }] });
    const { container, getByLabelText, getByRole } = render(<MemoryRouter initialEntries={[`/projekte?id=${p.id}`]}><ProjectsPage /></MemoryRouter>);
    const svg = () => container.querySelector('.rtm-svg') as SVGSVGElement;
    fireEvent.click(container.querySelector('[data-chip="Wandfarbe berechnen"]')!);
    expect(svg().getAttribute('data-zone')).toBe('waende');
    expect(container.querySelectorAll('.rtm-wall.on').length).toBe(4);
    fireEvent.click(container.querySelector('[data-chip="Boden planen"]')!);
    expect(container.querySelector('.rtm-floor.on')).not.toBeNull();
    // eigene Aufgabe: aus der Aufgabenliste „Im Raum markieren“ → Tipp in die Skizze setzt die Nadel
    fireEvent.click(getByLabelText('Silikon erneuern im Raum zeigen'));
    expect(container.querySelector('.rtm.placing')).not.toBeNull();
    fireEvent.pointerDown(svg(), { clientX: 4200, clientY: 300 });
    expect(projectStore.get()[0].tasks!.find((t) => t.id === 'eigen')!.mark).toEqual({ x: 4200, y: 300 });
    expect(container.querySelector('[data-pin="Silikon erneuern"]')).not.toBeNull();
    expect(container.querySelector('.rtm.placing')).toBeNull();
    // Markierung entfernen
    fireEvent.click(getByRole('button', { name: /Markierung entfernen/ }));
    expect(projectStore.get()[0].tasks!.find((t) => t.id === 'eigen')!.mark).toBeNull();
    expect(within(container.querySelector('.rtm-chips') as HTMLElement).getAllByRole('button').length).toBe(projectStore.get()[0].tasks!.length);
  });
});
