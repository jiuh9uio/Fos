import { describe, expect, it } from 'vitest';
import { MODULES } from '../modules/registry';
import { GUIDE_TRADES, guideErrors, GUIDES } from './guides';

describe('Arbeitsanleitungen', () => {
  it('jede Anleitung ist vollständig und eindeutig', () => {
    expect(new Set(GUIDES.map((g) => g.id)).size).toBe(GUIDES.length);
    for (const g of GUIDES) expect(guideErrors(g), g.id).toEqual([]);
  });
  it('jedes Gewerk hat mindestens eine Anleitung', () => {
    for (const t of GUIDE_TRADES) expect(GUIDES.some((g) => g.trade === t), t).toBe(true);
  });
  it('Elektroanleitungen sind als Fachkraft-Arbeit gekennzeichnet und schalten zuerst frei', () => {
    for (const g of GUIDES.filter((x) => x.trade === 'Elektro')) {
      expect(g.qualification).toContain('Elektrofachkräfte');
      // Freischalten steht am Anfang; davor darf höchstens ein Planungsschritt ohne Eingriff liegen
      expect(g.steps.slice(0, 2).some((x) => x.title.includes('Freischalten')), g.id).toBe(true);
      expect(g.steps[g.steps.length - 1].title).toContain('Prüfen');
    }
  });
  it('Verweise zeigen auf vorhandene Module', () => {
    const paths = MODULES.map((m) => m.path);
    for (const g of GUIDES) for (const s of g.steps) if (s.link) expect(paths, `${g.id}: ${s.link.path}`).toContain(s.link.path.split('?')[0]);
  });
  it('enthält keine Zahlenwerte für Anzugsmomente oder Drücke', () => {
    for (const g of GUIDES) for (const s of g.steps) expect(`${s.text} ${s.warn ?? ''}`).not.toMatch(/\d+\s*(Nm|bar)\b/);
  });
});
