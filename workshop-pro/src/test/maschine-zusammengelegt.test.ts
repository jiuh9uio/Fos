// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

describe('Kategorie „Maschine“ nur noch bei Werkzeugen & Maschinen (0.157)', () => {
  it('alte Anlage mit Kategorie Maschine wird beim Laden zu Werkzeug, Kennung bleibt', async () => {
    localStorage.clear();
    localStorage.setItem('wp.assets', JSON.stringify({ sites: [], counters: { A: 3 }, assets: [
      { id: 'as_1', kind: 'anlage', code: 'A-0003', name: 'Tischkreissäge', category: 'Maschine', tasks: [], log: [] },
      { id: 'as_2', kind: 'anlage', code: 'A-0001', name: 'Heizung', category: 'Heizung', tasks: [], log: [] },
    ] }));
    vi.resetModules();
    const { assetStore, ASSET_CATEGORIES } = await import('../store/assets');
    const [saw, heat] = assetStore.get().assets;
    expect(saw.kind).toBe('werkzeug');
    expect(saw.code).toBe('A-0003');
    expect(saw.category).toBe('Maschine');
    expect(heat.kind).toBe('anlage');
    expect(ASSET_CATEGORIES.anlage).not.toContain('Maschine');
    expect(ASSET_CATEGORIES.werkzeug).toContain('Maschine');
  });
});
