// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { batteryOverview, EMPTY_ENTRY, entryAsset, entryName, entryProblem, sameSystem, systemSuggestions, type ToolEntry } from '../calc/toolBatteries';
import { addAsset, assetStore } from '../store/assets';
import { TASKS } from '../modules/registry';

const entry = (p: Partial<ToolEntry>): ToolEntry => ({ ...EMPTY_ENTRY, ...p });

describe('Werkzeuge und Akkus: Logik', () => {
  beforeEach(() => { localStorage.clear(); assetStore.set(() => ({ sites: [], assets: [], counters: {} })); });

  it('Name aus Marke, Art und Modell; Akku mit Spannung und Kapazität', () => {
    expect(entryName(entry({ brand: ' Makita ', type: 'Akku-Bohrschrauber', model: 'DDF485' }))).toBe('Makita Akku-Bohrschrauber DDF485');
    expect(entryName(entry({ kind: 'akku', brand: 'Makita', system: 'Makita LXT 18 V', voltage: 18, capacityAh: 5 }))).toBe('Makita Akku 18 V 5 Ah');
    expect(entryName(entry({ kind: 'akku', brand: '', system: 'Milwaukee M18', capacityAh: 2.5 }))).toBe('Milwaukee Akku 2,5 Ah');
    expect(entryName(entry({ kind: 'ladegeraet', brand: 'Makita', model: 'DC18RC' }))).toBe('Makita Ladegerät DC18RC');
  });

  it('Eingaben werden verständlich geprüft', () => {
    expect(entryProblem(entry({ brand: 'Makita' }))).toMatch(/was es ist/);
    expect(entryProblem(entry({ type: 'Stichsäge' }))).toMatch(/Marke/);
    expect(entryProblem(entry({ kind: 'akku', brand: 'Makita' }))).toMatch(/Akku-System/);
    expect(entryProblem(entry({ kind: 'akku', brand: 'Makita', system: 'LXT', capacityAh: 300 }))).toMatch(/Kapazität/);
    expect(entryProblem(entry({ kind: 'akku', brand: 'Makita', system: 'LXT', count: 0 }))).toMatch(/Anzahl/);
    expect(entryProblem(entry({ brand: 'Makita', type: 'Hammer', power: 'ohne' }))).toBeNull();
  });

  it('Inventar-Felder: Kategorie je Art, Akku-System nur bei Akku-Geräten, Anzahl nur bei Akkus/Ladegeräten', () => {
    expect(entryAsset(entry({ brand: 'Bosch', type: 'Stichsäge', power: 'kabel', system: 'Bosch 18 V' })).extra).toEqual({ category: 'Elektrowerkzeug', manufacturer: 'Bosch', model: '', location: '', power: 'kabel' });
    expect(entryAsset(entry({ brand: 'Knipex', type: 'Zange', power: 'ohne' })).extra.category).toBe('Handwerkzeug');
    const a = entryAsset(entry({ kind: 'akku', brand: 'Makita', system: 'Makita LXT 18 V', voltage: 18, capacityAh: 5, count: 3, serial: 'X' }));
    expect(a.count).toBe(3);
    expect(a.extra).toMatchObject({ category: 'Akku', batterySystem: 'Makita LXT 18 V', voltage: 18, capacityAh: 5 });
    expect(a.extra.serial).toBeUndefined();
    expect(entryAsset(entry({ brand: 'Makita', type: 'Bohrschrauber', count: 4 })).count).toBe(1);
  });

  it('gleiches System trotz Schreibweise; Übersicht je System mit Hinweisen', () => {
    expect(sameSystem('Makita LXT 18 V', 'makita  lxt 18v')).toBe(true);
    expect(sameSystem('Makita LXT 18 Volt', 'Makita LXT 18 V')).toBe(true);
    expect(sameSystem('Makita LXT 18 V', 'Makita XGT 40 V max')).toBe(false);
    const x = (n: string, e: Parameters<typeof addAsset>[3]) => addAsset('werkzeug', n, null, e);
    x('Akku 1', { category: 'Akku', batterySystem: 'Makita LXT 18 V', capacityAh: 5 });
    x('Akku 2', { category: 'Akku', batterySystem: 'makita lxt 18v', capacityAh: 3 });
    x('Akku 3', { category: 'Akku', batterySystem: 'Makita LXT 18 V' });
    x('Schrauber', { category: 'Elektrowerkzeug', power: 'akku', batterySystem: 'Makita LXT 18 V' });
    x('M12-Ratsche', { category: 'Elektrowerkzeug', power: 'akku', batterySystem: 'Milwaukee M12' });
    x('Säge', { category: 'Elektrowerkzeug', power: 'kabel' });
    x('Lampe', { category: 'Elektrowerkzeug', power: 'akku' });
    const o = batteryOverview(assetStore.get().assets);
    expect(o.groups.map((g) => g.system)).toEqual(['Makita LXT 18 V', 'Milwaukee M12']);
    const lxt = o.groups[0];
    expect([lxt.batteries.length, lxt.tools.length, lxt.chargers.length, lxt.totalAh, lxt.unknownAh]).toEqual([3, 1, 0, 8, 1]);
    expect(lxt.hints).toEqual(['Noch kein Ladegerät für dieses System eingetragen.']);
    expect(o.groups[1].hints).toEqual(['Noch kein Akku für dieses System eingetragen.']);
    expect(o.withoutSystem.map((a) => a.name)).toEqual(['Lampe']);
    // Vorschläge: zuerst die schon benutzten, ohne Doppelte
    const s = systemSuggestions(assetStore.get().assets, 'Makita');
    expect(s.slice(0, 2)).toEqual(['Makita LXT 18 V', 'Milwaukee M12']);
    expect(s.filter((v) => sameSystem(v, 'Makita LXT 18 V'))).toHaveLength(1);
    expect(s).toContain('Makita XGT 40 V max');
  });

  it('Startseite: „Werkzeug oder Akku hinzufügen“ unter Verwalten', () => {
    const g = TASKS.find((t) => t.id === 'verwalten')!.goals.find((x) => x.label === 'Werkzeug oder Akku hinzufügen');
    expect(g?.path).toBe('/inventar?neu=werkzeug');
  });
});

describe('Werkzeuge und Akkus: Oberfläche', () => {
  beforeEach(() => { localStorage.clear(); assetStore.set(() => ({ sites: [], assets: [], counters: {} })); });
  afterEach(() => { cleanup(); window.location.hash = ''; });

  it('Verknüpfung öffnet den Assistenten; Werkzeug und drei Akkus anlegen; Übersicht nach System', async () => {
    window.location.hash = '#/inventar?neu=werkzeug';
    const a = render(<App />);
    const wiz = await waitFor(() => { const w = a.container.querySelector('[data-tool-wizard]'); expect(w).toBeTruthy(); return w!; }, { timeout: 5000 });
    expect(a.container.textContent).not.toMatch(/\{\{/);
    fireEvent.change(a.getByPlaceholderText('z. B. Makita'), { target: { value: 'Makita' } });
    fireEvent.change(a.getByPlaceholderText('z. B. Akku-Bohrschrauber'), { target: { value: 'Akku-Bohrschrauber' } });
    fireEvent.change(a.getByPlaceholderText('z. B. Makita LXT 18 V'), { target: { value: 'Makita LXT 18 V' } });
    expect(wiz.querySelector('[data-entry-preview]')!.textContent).toContain('Makita Akku-Bohrschrauber');
    fireEvent.click(wiz.querySelector('[data-entry-save]')!);
    await waitFor(() => expect(a.container.querySelector('[data-entry-added]')!.textContent).toContain('W-0001 Makita Akku-Bohrschrauber'));
    // Marke und System bleiben stehen
    fireEvent.click(wiz.querySelector('[data-entry-kind="akku"]')!);
    expect((a.getByPlaceholderText('z. B. Makita') as HTMLInputElement).value).toBe('Makita');
    expect((a.getByPlaceholderText('z. B. Makita LXT 18 V') as HTMLInputElement).value).toBe('Makita LXT 18 V');
    fireEvent.change(a.getByLabelText('Kapazität'), { target: { value: '5' } });
    fireEvent.change(a.getByLabelText('Anzahl'), { target: { value: '3' } });
    fireEvent.click(wiz.querySelector('[data-entry-save]')!);
    await waitFor(() => expect(assetStore.get().assets.length).toBe(4));
    expect(new Set(assetStore.get().assets.map((x) => x.code)).size).toBe(4);
    const ov = await waitFor(() => { const o = a.container.querySelector('[data-system="Makita LXT 18 V"]'); expect(o).toBeTruthy(); return o!; });
    expect(ov.textContent).toContain('3 Akkus');
    expect(ov.textContent).toContain('zusammen 15 Ah');
    expect(ov.textContent).toContain('1 Gerät');
    expect(ov.textContent).toContain('Noch kein Ladegerät');
  });

  it('Fehler werden angezeigt statt still nichts zu tun', async () => {
    window.location.hash = '#/inventar?neu=werkzeug';
    const a = render(<App />);
    const wiz = await waitFor(() => { const w = a.container.querySelector('[data-tool-wizard]'); expect(w).toBeTruthy(); return w!; }, { timeout: 5000 });
    fireEvent.click(wiz.querySelector('[data-entry-save]')!);
    expect((await a.findByRole('alert')).textContent).toMatch(/was es ist/);
    expect(assetStore.get().assets).toHaveLength(0);
  });
});

// zuletzt: lädt die Module neu (danach würde die Oberfläche einen anderen Speicher sehen)
describe('Werkzeuge und Akkus: Laden', () => {
  it('Akku-Felder überstehen Speichern und Laden; ungültige Werte fallen weg', async () => {
    localStorage.setItem('wp.assets', JSON.stringify({ sites: [], counters: {}, assets: [
      { id: 'a', kind: 'werkzeug', code: 'W-0001', name: 'A', category: 'Akku', batterySystem: 'M18', voltage: 18, capacityAh: 'x', power: 'strom' },
    ] }));
    vi.resetModules();
    const fresh = await import('../store/assets');
    const a = fresh.assetStore.get().assets.find((x) => x.id === 'a')!;
    expect([a.batterySystem, a.voltage, a.capacityAh, a.power]).toEqual(['M18', 18, undefined, undefined]);
  });
});
