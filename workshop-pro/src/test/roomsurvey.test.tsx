import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { defaultSurvey, surveyPolygon, wallAreaByHeights, type Survey } from '../calc/roomSurvey';
import { roomFigures } from '../calc/projectWizard';
import { surveyPlan } from '../modules/RoomSurvey';
import ProjectsPage from '../modules/ProjectsPage';
import { projectStore } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); });
const sv = (walls: number[], diags: number[], extra: Partial<Survey> = {}): Survey => ({ walls, diags, flips: walls.map(() => false), check: 0, heights: [], ...extra });

describe('Genaues Raumaufmaß', () => {
  it('rechtwinkliger Raum 4,5 × 3,6 m: Diagonale √(4,5² + 3,6²) ergibt überall 90°', () => {
    const r = surveyPolygon(defaultSurvey(4));
    r.angles.forEach((a) => expect(a).toBeCloseTo(90, 1));
    expect(r.area / 1e6).toBeCloseTo(16.2, 2);
  });

  it('schiefer Raum: längere Diagonale → Ecke A über 90°, Summe der Winkel 360°, Kontrollmaß zeigt Abweichung', () => {
    const r = surveyPolygon(sv([4500, 3600, 4520, 3580], [5830], { check: 5700 }));
    expect(r.angles.reduce((s, a) => s + a, 0)).toBeCloseTo(360, 6);
    expect(Math.max(...r.angles.map((a) => Math.abs(a - 90)))).toBeGreaterThan(0.3);
    // Wandlängen bleiben exakt erhalten
    r.pts.forEach((p, i) => { const q = r.pts[(i + 1) % 4]; expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeCloseTo([4500, 3600, 4520, 3580][i], 6); });
    expect(r.checkDiff).toBeCloseTo(5700 - r.checkComputed!, 9);
  });

  it('Dreieck 3-4-5 ergibt einen rechten Winkel; unmögliche Maße werden verständlich abgelehnt', () => {
    const r = surveyPolygon(sv([3000, 4000, 5000], []));
    expect(r.angles.some((a) => Math.abs(a - 90) < 1e-6)).toBe(true);
    expect(() => surveyPolygon(sv([4500, 3600, 4500, 3600], [9000]))).toThrow(/passen nicht zusammen/);
    expect(() => surveyPolygon(sv([4500, 3600, 4500, 3600], []))).toThrow(/1 Diagonalen/);
  });

  it('L-Form mit einspringender Ecke: Fläche und 270°-Winkel', () => {
    // L: A(0,0) B(4,0) C(4,2) D(2,2) E(2,4) F(0,4) – Diagonalen von A: C, D, E
    const d = (x: number, y: number) => Math.hypot(x, y);
    const base = sv([4000, 2000, 2000, 2000, 2000, 4000], [d(4000, 2000), d(2000, 2000), d(2000, 4000)]);
    const plain = surveyPolygon(base);
    expect(plain.area / 1e6).toBeCloseTo(12, 6);
    expect(plain.angles.filter((a) => Math.abs(a - 270) < 1e-6)).toHaveLength(1);
  });

  it('Höhe je Wand: Wandfläche aus den einzelnen Höhen; Grundriss geht in die Raumflächen ein', () => {
    expect(wallAreaByHeights([4000, 3000], [2500, 2400])).toBeCloseTo(10 + 7.2, 9);
    expect(wallAreaByHeights([4000, 3000], [2500])).toBeNull();
    const s = sv([4500, 3600, 4500, 3600], [Math.hypot(4500, 3600)], { heights: [2500, 2450, 2400, 2450] });
    const f = roomFigures({ plan: surveyPlan(surveyPolygon(s)), height: 2500, openings: [], survey: s });
    expect(f.floor).toBeCloseTo(16.2, 3);
    expect(f.wallGross).toBeCloseTo(4.5 * 2.5 + 3.6 * 2.45 + 4.5 * 2.4 + 3.6 * 2.45, 6);
    expect(f.rectangular).toBe(false);
  });

  it('Oberfläche: im Konfigurator „Genau“ wählen, Diagonale ändern – Winkel und Fläche ändern sich', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
    fireEvent.click(container.querySelector('[data-tile="raum"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="b-boden"]')!);
    fireEvent.click(container.querySelector('[data-tile="boden"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Bereich: ganzer Raum
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-exact]')!);
    // „Genau“ führt sofort Maß für Maß
    expect(container.querySelector('[data-guided-survey="form"]')).not.toBeNull();
    fireEvent.click(container.querySelector('[data-shape="rechteck"]')!);
    expect(container.querySelector('.gs-label')!.textContent).toBe('Wand von A nach B');
    const go = (v: string) => { fireEvent.change(container.querySelector('.gs-ask input')!, { target: { value: v } }); fireEvent.click(getByRole('button', { name: /Nächstes Maß|Fertig|Überspringen/ })); };
    for (const v of ['4500', '3600', '4500', '3600', '5762', '', '2500']) go(v);
    fireEvent.click(container.querySelector('[data-survey-done]')!);
    expect(container.querySelector('.rs-svg')).not.toBeNull();
    const diag = getByLabelText('Diagonale A–C') as HTMLInputElement;
    fireEvent.change(diag, { target: { value: '5900' } });
    fireEvent.blur(diag);
    expect(container.querySelectorAll('.rs-ang.off').length).toBeGreaterThan(0);
    fireEvent.change(diag, { target: { value: '9000' } });
    fireEvent.blur(diag);
    expect(container.textContent).toContain('passen nicht zusammen');
    expect((getByRole('button', { name: /Weiter/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
