import { describe, expect, it } from 'vitest';
import { nextFlowStep, projectCost, projectFlow, type FlowInput } from './projectFlow';

const base: FlowInput = { roomProject: true, floorArea: null, hotelRoom: null, sketched: false, planned: [], cutRelevant: true, cutDone: false, lists: 0, positions: 0, fromStock: 0, material: 0, missingPrices: 0, hours: 0, rate: 0 };

describe('Projekt-Ablauf', () => {
  it('neues Raumprojekt: alles offen, Weiter mit Vermessen', () => {
    const s = projectFlow(base);
    expect(s.map((x) => x.state)).toEqual(['offen', 'offen', 'offen', 'offen', 'offen', 'offen']);
    expect(nextFlowStep(s)!.id).toBe('aufmass');
  });
  it('durchgelaufen: Fläche, Raum, Planung, Zuschnitt, Einkauf mit Lager, Kosten', () => {
    const s = projectFlow({ ...base, floorArea: 41.5, hotelRoom: { name: 'Wohnung 4.1', floor: '4. OG' }, sketched: true, planned: ['Boden'], cutDone: true, lists: 1, positions: 6, fromStock: 2, material: 812.4, hours: 10, rate: 45 });
    expect(s.every((x) => x.state === 'fertig')).toBe(true);
    expect(s[0].text).toContain('41,5 m²');
    expect(s[4].text).toBe('6 Positionen, 2 aus dem Lager');
    expect(s[5].text).toContain('1.262,40 €');
    expect(nextFlowStep(s)).toBeNull();
  });
  it('Reparatur ohne Raum: Aufmaß, Raum und Zuschnitt entfallen', () => {
    const s = projectFlow({ ...base, roomProject: false, cutRelevant: false });
    expect(s.filter((x) => x.state === 'entfaellt').map((x) => x.id)).toEqual(['aufmass', 'raum', 'zuschnitt']);
    expect(nextFlowStep(s)!.id).toBe('planen');
  });
  it('Kosten: Material + Stunden × Satz, Unsinn zählt nicht', () => {
    expect(projectCost(100, 2, 50)).toEqual({ material: 100, labor: 100, total: 200 });
    expect(projectCost(NaN, -1, 50)).toEqual({ material: 0, labor: 0, total: 0 });
  });
});
