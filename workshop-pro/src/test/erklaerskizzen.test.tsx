import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { TORQUE_CALCS } from '../calc/technik';
import { defaultValues } from '../core/calcdef';
import { GUIDES } from '../data/guides';
import { GUIDE_SCENES, GuideScene3D } from '../ui/GuideScenes';
import { Calc3D } from '../ui/Scenes3D';

afterEach(cleanup);

describe('Skizzen mit Erklärung', () => {
  it('jede Übersicht gehört zu einer vorhandenen Anleitung, Nummern sind lückenlos und stehen in Skizze und Legende', () => {
    for (const [id, s] of Object.entries(GUIDE_SCENES)) {
      expect(GUIDES.some((g) => g.id === id), id).toBe(true);
      expect(s.marks.map((m) => m.n)).toEqual(s.marks.map((_, i) => i + 1));
      const { container } = render(<GuideScene3D id={id} />);
      expect(container.querySelectorAll('[data-mark]')).toHaveLength(s.marks.length);
      expect(container.querySelectorAll('.mark-legend li')).toHaveLength(s.marks.length);
      cleanup();
    }
  });

  it('jede Arbeitsanleitung hat eine Übersicht', () => {
    for (const g of GUIDES) expect(GUIDE_SCENES[g.id], g.id).toBeTruthy();
  });

  it('Übersichten nennen keine Drehmoment- oder Druckwerte (Herstellerangabe)', () => {
    for (const s of Object.values(GUIDE_SCENES)) for (const m of s.marks) expect(`${m.title} ${m.text ?? ''}`).not.toMatch(/\d+\s*(Nm|bar)\b/);
  });

  it('Heizkörper tauschen zeigt, wo gelöst und angezogen wird', () => {
    const { container } = render(<GuideScene3D id="heizkoerper-tauschen" />);
    expect(container.textContent).toContain('gelöst und wieder angezogen');
    expect(container.textContent).toContain('gegenhalten');
  });

  it('Drehmoment-Rechner: Schlüssel mit „Hier ziehen“, bei Verlängerung dritte Markierung', () => {
    const a = TORQUE_CALCS.find((c) => c.id === 'anzugsmoment')!, v = TORQUE_CALCS.find((c) => c.id === 'verlaengerung')!;
    const r1 = render(<Calc3D def={a} values={defaultValues(a)} />);
    expect(r1.container.querySelectorAll('[data-mark]')).toHaveLength(2);
    expect(r1.container.textContent).toContain('Hier ziehen');
    cleanup();
    const r2 = render(<Calc3D def={v} values={defaultValues(v)} />);
    expect(r2.container.querySelectorAll('[data-mark]')).toHaveLength(3);
  });
});
