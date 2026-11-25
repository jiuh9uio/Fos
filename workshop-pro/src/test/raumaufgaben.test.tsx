import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { taskZone } from '../calc/projectWizard';
import { yawFacing } from '../modules/Room3D';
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

  it('3D: Drehung so, dass die Innenseite einer Wand zum Betrachter zeigt', () => {
    for (const n of [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0.6, y: -0.8 }]) {
      const yaw = yawFacing(n);
      expect(n.x * Math.sin(yaw) + n.y * Math.cos(yaw)).toBeCloseTo(1, 9);
    }
  });

  it('Aufgabe antippen hebt den Bereich hervor; eigene Aufgabe mit Tipp in die Skizze markieren', () => {
    const p = createGuidedProject('Zimmer 104', { kind: 'raum', works: ['waende', 'boden'] }, { room });
    updateProject(p.id, { tasks: [...projectStore.get()[0].tasks!, { id: 'eigen', title: 'Silikon erneuern', status: 'offen', due: '', who: '', category: 'Bad' }] });
    const { container, getByLabelText, getByRole } = render(<MemoryRouter initialEntries={[`/projekte?id=${p.id}`]}><ProjectsPage /></MemoryRouter>);
    // 3D-Ansicht (Standard): Wände leuchten, Boden leuchtet
    const s3 = () => container.querySelector('.r3-svg') as SVGSVGElement;
    fireEvent.click(container.querySelector('[data-chip="Wandfarbe berechnen"]')!);
    expect(s3().getAttribute('data-zone')).toBe('waende');
    expect(container.querySelectorAll('.r3-wall.glow').length).toBe(4);
    expect(container.querySelectorAll('.r3-wall.cut').length).toBeGreaterThan(0); // vordere Wände aufgeschnitten
    fireEvent.click(container.querySelector('[data-chip="Boden planen"]')!);
    expect(container.querySelector('.r3-floor.glow')).not.toBeNull();
    // Tipp in die 3D-Ansicht setzt eine Nadel im Raum
    fireEvent.click(getByLabelText('Silikon erneuern im Raum zeigen'));
    fireEvent.pointerDown(s3(), { clientX: 10, clientY: 10 });
    fireEvent.pointerUp(s3(), { clientX: 10, clientY: 10 });
    const m3 = projectStore.get()[0].tasks!.find((t) => t.id === 'eigen')!.mark!;
    expect(m3.x).toBeGreaterThanOrEqual(0); expect(m3.x).toBeLessThanOrEqual(4500);
    expect(m3.y).toBeGreaterThanOrEqual(0); expect(m3.y).toBeLessThanOrEqual(3600);
    expect(container.querySelector('[data-pin3d="Silikon erneuern"]')).not.toBeNull();
    fireEvent.click(getByRole('button', { name: /Markierung entfernen/ }));
    // Grundriss-Ansicht
    fireEvent.click(getByRole('button', { name: 'Grundriss' }));
    const svg = () => container.querySelector('.rtm-svg') as SVGSVGElement;
    fireEvent.click(container.querySelector('[data-chip="Wandfarbe berechnen"]')!);
    expect(svg().getAttribute('data-zone')).toBe('waende');
    expect(container.querySelectorAll('.rtm-wall.on').length).toBe(4);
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
