import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BOX_DEFAULTS, boxing, splitLength } from '../calc/boxing';
import BoxingPage from '../modules/BoxingPage';
import { readDraft } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('Verkofferung: Rechnung', () => {
  it('Ecke, 1 Lage: Vorderseite voll, Seite um Plattendicke schmaler, Höhe gestoßen', () => {
    const r = boxing({ ...BOX_DEFAULTS, width: 300, depth: 250, length: 2500, boardLength: 2000, boardWidth: 1250, boardThickness: 12.5 });
    expect(r.faces.map((f) => f.width)).toEqual([300, 237.5]);
    // 2500 = 2000 + 500 → je Fläche zwei Stücke
    const lens = r.parts.map((p) => `${p.name} ${p.length}×${p.width}×${p.qty}`).sort();
    expect(lens).toEqual(['Seitenteil 2000×237.5×1', 'Seitenteil 500×237.5×1', 'Vorderseite 2000×300×1', 'Vorderseite 500×300×1']);
    expect(r.sheets).toBe(1); // alles passt auf eine 2000 × 1250
    // Querstücke: 2500 / 625 = 4 Felder → 3 Ebenen
    expect(r.crossPositions).toBe(3);
    expect(r.items.find((i) => i.key === 'eck')!.qty).toBe(2.5);
  });
  it('An der Wand, 2 Lagen: zwei Seiten, innere Lage kleiner', () => {
    const r = boxing({ ...BOX_DEFAULTS, kind: 'wand', layers: 2, width: 400, depth: 200, length: 1800 });
    const inner = r.faces.filter((f) => f.layer === 1), outer = r.faces.filter((f) => f.layer === 2);
    expect(outer.map((f) => f.width)).toEqual([400, 187.5, 187.5]);
    expect(inner.map((f) => f.width)).toEqual([375, 175, 175]);
    expect(r.frameParts.find((p) => p.group === 'ecke')!.qty).toBe(2);
  });
  it('Metall: UW für Anschlüsse, CW für Ecken und Querstücke', () => {
    const r = boxing({ ...BOX_DEFAULTS, frame: 'metall', barLength: 2750, uwLength: 4000 });
    expect(r.items.some((i) => i.key === 'uw' && i.qty > 0)).toBe(true);
    expect(r.items.some((i) => i.key === 'cw' && i.qty > 0)).toBe(true);
    expect(r.items.some((i) => i.key === 'latte')).toBe(false);
  });
  it('fehlende Maße werden nicht erfunden', () => {
    expect(() => boxing({ ...BOX_DEFAULTS, width: NaN })).toThrow(/Breite/);
    expect(() => boxing({ ...BOX_DEFAULTS, depth: 10 })).toThrow(/zu klein/);
  });
  it('splitLength', () => {
    expect(splitLength(4500, 2000)).toEqual([2000, 2000, 500]);
    expect(splitLength(2000, 2000)).toEqual([2000]);
  });
});

describe('Verkofferung: Seite', () => {
  it('Form und Gerüst wählen, Einkaufsliste, Übergabe an den Gipskarton-Zuschnitt', () => {
    const v = render(<MemoryRouter initialEntries={['/verkofferung']}><Routes><Route path="/verkofferung" element={<BoxingPage />} /><Route path="/zuschnitt" element={<p data-landed>Zuschnitt</p>} /></Routes></MemoryRouter>);
    const q = (sel: string) => v.container.querySelector(sel) as HTMLElement;
    fireEvent.click(q('[data-box-shape="wand-senkrecht"]'));
    expect(q('[data-box-shape="wand-senkrecht"]').getAttribute('aria-pressed')).toBe('true');
    expect(v.container.textContent).toMatch(/Holzlatte/);
    fireEvent.click(q('[data-box-frame="metall"]'));
    expect(v.container.textContent).toMatch(/UW-Profil/);
    expect(v.container.textContent).toMatch(/Revisionsöffnung/);
    fireEvent.click(q('[data-box-to-cut]'));
    const draft = readDraft<{ parts: { name: string }[]; material: string }>('zuschnitt-gipskarton', { parts: [], material: '' });
    expect(draft.material).toMatch(/Gips/);
    expect(draft.parts.some((p) => /Seitenteil/.test(p.name))).toBe(true);
    expect(q('[data-landed]')).not.toBeNull();
  });
});

import { boxing as boxingCalc, BOX_DEFAULTS as BOX_D } from '../calc/boxing';
describe('Verkofferung: Kanten immer anfasen', () => {
  it('Schritt und Kantenlänge sind immer dabei; ungefasste Platte hat mehr Kante', () => {
    const r = boxingCalc(BOX_D);
    expect(r.steps.some((x) => /anfasen/.test(x))).toBe(true);
    expect(r.chamferLength).toBeGreaterThan(0);
    expect(r.chamferLengthAll).toBeGreaterThan(r.chamferLength);
    const m = boxingCalc({ ...BOX_D, frame: 'metall', layers: 2 });
    expect(m.steps.some((x) => /anfasen/.test(x))).toBe(true);
  });
});

describe('Verkofferung: Seite zeigt das Anfasen', () => {
  it('Karte „Kanten anfasen – immer“ mit Kantenlänge', () => {
    const v = render(<MemoryRouter initialEntries={['/verkofferung']}><Routes><Route path="/verkofferung" element={<BoxingPage />} /></Routes></MemoryRouter>);
    expect(v.container.querySelector('[data-box-chamfer]')!.textContent).toContain('Kanten anfasen');
    expect(v.container.querySelector('[data-box-chamfer-len]')!.textContent).toMatch(/\d+,\d m Schnittkante/);
  });
});
