import { afterEach, describe, expect, it } from 'vitest';
import { createGuidedProject, deleteProject, duplicateProject, projectStore, updateProject } from '../store/projects';
import { createShopList, putOnShoppingList, shoppingStore } from '../store/shopping';
import { projectPhase } from '../calc/project';
import { normalizeName, smartPlan } from '../calc/smartShopping';
import { fold } from '../core/fold';
import { wifiProblem } from '../calc/net/wifi';
import { draftsFor } from '../calc/projectWizard';
import { PLAN_TEMPLATES } from '../calc/floorplan';

afterEach(() => { localStorage.clear(); projectStore.set([]); shoppingStore.set([]); });

describe('Audit 0.63', () => {
  it('geführte Schritte ohne Erklärung bleiben im Ablauf', () => {
    const p = createGuidedProject('T', { kind: 'reparatur', guide: { id: 'g', title: 'Reparatur', steps: ['Ausbauen', 'Einbauen'] } });
    const titles = p.tasks!.filter((t) => t.guided).map((t) => t.title);
    expect(titles).toEqual(expect.arrayContaining(['Ausbauen', 'Einbauen']));
  });
  it('Kopie eines Projekts: Unteraufgaben wieder offen', () => {
    const p = createGuidedProject('T', { kind: 'sonstiges' });
    updateProject(p.id, { tasks: [{ id: 'a', title: 'A', status: 'erledigt', due: '', who: '', sub: [{ id: 's', title: 'x', done: true }] }] });
    const c = duplicateProject(p.id)!;
    expect(c.tasks![0].sub![0].done).toBe(false);
    expect(projectPhase(c.tasks!)).toBe('geplant');
  });
  it('erledigte Raumskizze allein heißt noch nicht „in Arbeit“', () => {
    expect(projectPhase([{ id: '1', title: 'Skizze', status: 'erledigt', due: '', who: '', action: 'skizze' }, { id: '2', title: 'B', status: 'offen', due: '', who: '' }])).toBe('geplant');
  });
  it('Projekt löschen: Listen werden zu „Ohne Projekt“', () => {
    const p = createGuidedProject('T', { kind: 'sonstiges' });
    createShopList('L', { projectId: p.id });
    deleteProject(p.id);
    expect(shoppingStore.get()[0].projectId).toBeNull();
  });
  it('„ohne Projekt“ bleibt beim Aktualisieren ohne Projekt', () => {
    putOnShoppingList('Platten', 'Möbelbau', [{ key: 's', group: 'Platten', detail: '', name: 'Span', qty: 1, unit: 'Stück' }]);
    shoppingStore.set((all) => all.map((l) => ({ ...l, projectId: null })));
    createGuidedProject('aktiv', { kind: 'sonstiges' });
    putOnShoppingList('Platten', 'Möbelbau', [{ key: 's', group: 'Platten', detail: '', name: 'Span', qty: 2, unit: 'Stück' }]);
    expect(shoppingStore.get()[0].projectId).toBeNull();
  });
  it('selbst eingetragener Preis gilt im Gesamtzettel', () => {
    const plan = smartPlan({ lists: [{ title: 'L', items: [{ key: 'k', group: 'x', detail: '', name: 'Kleber', qty: 2, unit: 'Stück', price: 5 }] }], manual: [], stock: [], useStock: false, reorder: false, prices: { 'kleber|stück': 3 } });
    expect(plan.total).toBe(6);
  });
  it('„x“ wird nur zwischen Zahlen zusammengezogen', () => {
    expect(normalizeName('Box Schrauben')).toBe('box schrauben');
    expect(normalizeName('4 x 40 Schraube')).toBe('4x40 schraube');
  });
  it('Suche: „Duebel“ = „Dübel“', () => {
    expect(fold('Duebel')).toBe(fold('Dübel'));
    expect(fold('Küche')).toBe(fold('Kueche'));
  });
  it('offenes WLAN: altes langes Passwort stört nicht', () => {
    expect(wifiProblem({ ssid: 'Gast', password: 'x'.repeat(70), open: true, note: '' })).toBeNull();
  });
  it('Abgehängte Decke: vorhandene Trockenbau-Elemente bleiben', () => {
    const room = { plan: structuredClone(PLAN_TEMPLATES[0].plan), height: 2500, openings: [] };
    const out = draftsFor('abhaengen', room, () => ({ elements: [{ id: 'w1', kind: 'wand' }] }));
    const els = (out[0][1] as { elements: { id: string }[] }).elements.map((e) => e.id);
    expect(els).toEqual(['w1', 'dk-projekt']);
  });
});
