import { describe, expect, it } from 'vitest';
import { extraSum, flowTemplate, nextFlowStep, projectCost, projectFlow, type FlowInput } from './projectFlow';
import { guidedSteps, KIND_SUBS, PROJECT_KINDS, type ProjectKind } from './projectWizard';

const base: FlowInput = { floorArea: null, hotelRoom: null, sketched: false, saved: [], sources: [], tasks: [], lists: 0, positions: 0, fromStock: 0, material: 0, missingPrices: 0, hours: 0, rate: 0 };
const ids = (kind: ProjectKind, sub?: string, works?: Parameters<typeof projectFlow>[2], guide?: string) => projectFlow(kind, sub, works, guide, base).map((s) => s.id);

describe('Ablauf je Projektart', () => {
  it('Boden im Raum: vermessen, Raum, planen, Zuschnitt, Einkauf, ausführen, Kosten', () => {
    expect(ids('raum', undefined, ['boden'])).toEqual(['aufmass', 'raum', 'w-boden', 'zuschnitt', 'einkauf', 'ausfuehren', 'kosten']);
    // mehrere Arbeiten: je eine eigene Station; nur Ausstattung → nichts vermessen
    expect(ids('raum', undefined, ['boden', 'waende', 'elektro'])).toEqual(['aufmass', 'raum', 'w-boden', 'w-waende', 'w-elektro', 'zuschnitt', 'einkauf', 'ausfuehren', 'kosten']);
    expect(ids('raum', undefined, ['tueren', 'silikon'])).toEqual(['w-tueren', 'w-silikon', 'einkauf', 'ausfuehren', 'kosten']);
  });
  it('Wände streichen: kein Zuschnitt', () => {
    expect(ids('streichen', 'waende')).toEqual(['aufmass', 'raum', 'farbe', 'einkauf', 'vorbereiten', 'ausfuehren', 'kosten']);
    expect(ids('raum', undefined, ['waende'])).not.toContain('zuschnitt');
  });
  it('Heizkörper tauschen nach Anleitung: kein Raum vermessen', () => {
    const s = ids('reparatur', 'anleitung', undefined, 'heizkoerper-tauschen');
    expect(s).toEqual(['anleitung', 'einkauf', 'ausfuehren', 'kosten']);
    expect(projectFlow('reparatur', 'anleitung', undefined, 'heizkoerper-tauschen', base)[0].href).toBe('/anleitungen?id=heizkoerper-tauschen');
  });
  it('Elektrogerät reparieren: sicher, Fehler, nachschlagen, Klemmen, Teile, reparieren, prüfen, Kosten', () => {
    expect(ids('reparatur', 'geraet')).toEqual(['sicher', 'fehler', 'geraet', 'klemmen', 'einkauf', 'ausfuehren', 'pruefen', 'kosten']);
  });
  it('Möbel: planen, Beschläge, Zuschnitt, Einkauf, Bohren, Zusammenbauen, Kosten', () => {
    expect(ids('moebel', 'korpus')).toEqual(['planen', 'beschlaege', 'zuschnitt', 'einkauf', 'bohren', 'ausfuehren', 'kosten']);
    expect(ids('moebel', 'schubkasten')).not.toContain('beschlaege');
  });
  it('jede Projektart und Unterart hat einen Ablauf, der mit den Kosten endet; nie doppelte Schritte', () => {
    for (const k of PROJECT_KINDS) for (const sub of [undefined, ...(KIND_SUBS[k.id] ?? []).map((x) => x.id)]) {
      const s = ids(k.id, sub, k.id === 'raum' ? ['boden', 'waende'] : undefined);
      expect(s.at(-1), `${k.id}/${sub}`).toBe('kosten');
      expect(new Set(s).size).toBe(s.length);
    }
  });
  it('Stand aus den Aufgaben: geführte Schritte abhaken macht den passenden Ablaufschritt fertig', () => {
    const steps = guidedSteps({ kind: 'reparatur', sub: 'geraet' });
    const tasks = steps.map((t) => ({ title: t.title, done: /Sicher|Fehler/.test(t.title), path: t.path }));
    const s = projectFlow('reparatur', 'geraet', undefined, undefined, { ...base, tasks });
    expect(s.filter((x) => x.state === 'fertig').map((x) => x.id)).toEqual(['sicher', 'fehler']);
    expect(nextFlowStep(s)!.id).toBe('geraet');
    expect(s.find((x) => x.id === 'fehler')!.href).toBe('/diagnose');
  });
  it('Stand aus Daten: Fläche, Raum, Liste aus dem Bodenrechner, Kosten', () => {
    const s = projectFlow('raum', undefined, ['boden'], undefined, { ...base, floorArea: 41.5, hotelRoom: { name: 'Wohnung 4.1', floor: '4. OG' }, sketched: true, sources: ['Boden'], lists: 1, positions: 6, fromStock: 2, material: 812.4, hours: 10, rate: 45 });
    expect(s.filter((x) => x.state === 'fertig').map((x) => x.id)).toEqual(['aufmass', 'raum', 'w-boden', 'zuschnitt', 'einkauf', 'kosten']);
    expect(s[0].text).toContain('41,5 m²');
    expect(s.find((x) => x.id === 'einkauf')!.text).toBe('6 Positionen, 2 aus dem Lager');
    expect(s.find((x) => x.id === 'kosten')!.text).toContain('1.262,40 €');
  });
  it('Kosten: Material + Stunden × Satz, Unsinn zählt nicht', () => {
    expect(projectCost(100, 2, 50)).toEqual({ material: 100, labor: 100, extra: 0, total: 200 });
    expect(projectCost(NaN, -1, 50)).toEqual({ material: 0, labor: 0, extra: 0, total: 0 });
    expect(projectCost(100, 2, 50, 80)).toEqual({ material: 100, labor: 100, extra: 80, total: 280 });
    expect(extraSum([{ id: 'a', text: 'Container', amount: 250 }, { id: 'b', text: 'leer', amount: NaN }, { id: 'c', text: 'minus', amount: -5 }])).toBe(250);
    expect(flowTemplate(undefined).map((t) => t.id)).toEqual(['ausfuehren', 'einkauf', 'kosten']);
  });
});
