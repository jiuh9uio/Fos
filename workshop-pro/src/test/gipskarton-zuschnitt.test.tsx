import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GK_FORMATS, gkCutLength, gkEdges, isGipskarton } from '../calc/cutting/gipskarton';
import { optimizePanels } from '../calc/cutting/panel';
import { GK_USES, suggestGrain } from '../calc/cutting/measureWizard';
import { PanelPage } from '../modules/cutting/PanelPage';
import { applyMeasurement } from '../ui/laser';
import { resetCitoForTest } from '../ui/citoLink';

afterEach(() => { cleanup(); localStorage.clear(); resetCitoForTest(); });

describe('Gipskarton: Erkennung und Formate', () => {
  it('erkennt Gipskarton am Namen, aber keine Holzwerkstoffe', () => {
    expect(isGipskarton('Gipskartonplatte GKB')).toBe(true);
    expect(isGipskarton('GKF 15')).toBe(true);
    expect(isGipskarton('Spanplatte beschichtet')).toBe(false);
    expect(isGipskarton('MDF')).toBe(false);
  });
  it('Formate: Einmann schmal, Zweimann 1250 breit, jedes mit Quelle', () => {
    for (const f of GK_FORMATS) {
      expect(f.source.length).toBeGreaterThan(10);
      expect(f.kind === 'zweimann' ? f.width === 1250 : f.width < 1000).toBe(true);
    }
    expect(GK_FORMATS.some((f) => f.unverified)).toBe(true); // Händler-only-Format ist gekennzeichnet
    expect(suggestGrain(GK_USES[0], 'Gipskartonplatte GKB')).toBe('egal');
  });
});

describe('Gipskarton: Kanten anfasen', () => {
  // Platte 2000 × 1250, Messerschnitt: zwei Streifen über die volle Länge
  const sheets = optimizePanels(
    [{ id: 'a', name: 'Streifen', length: 2000, width: 625, qty: 2, grain: 'laengs' }],
    [{ id: 's', name: 'GK', length: 2000, width: 1250, qty: null }],
    { kerf: 0, trim: 0, minRemnantLength: 300, minRemnantWidth: 150 },
  ).variants[0].sheets;
  it('jeder Streifen behält eine Werkskante', () => {
    const e = gkEdges(sheets[0], true);
    expect(e).toHaveLength(2);
    for (const x of e) { expect(x.factory).toBe(1); expect(x.cut).toBe(3); }
    // je Streifen: 2 kurze Enden (625) + 1 Schnittkante (2000) = 3250 mm
    expect(gkCutLength(sheets, true)).toBe(2 * 3250);
  });
  it('ungefasste Platte: alle Kanten selbst anfasen', () => {
    expect(gkEdges(sheets[0], false).every((x) => x.cut === 4 && x.factory === 0)).toBe(true);
    expect(gkCutLength(sheets, false)).toBe(2 * (2 * 2000 + 2 * 625));
  });
});

describe('Zuschnitt-Seite mit Gipskarton', () => {
  it('Werkstoff Gipskarton: Messer-Einstellungen, Formate wählen, Kantenliste und grüne Werkskanten', () => {
    const v = render(<MemoryRouter><PanelPage /></MemoryRouter>);
    const q = (sel: string) => v.container.querySelector(sel) as HTMLElement;
    const mat = v.container.querySelector('input[list="panel-materials"]') as HTMLInputElement;
    fireEvent.change(mat, { target: { value: 'Gipskartonplatte GKB' } });
    expect(q('[data-gk-note]').textContent).toMatch(/Schnittfuge 0/);
    fireEvent.click(q('[data-gk-format="z2000"]'));
    const lengths = [...v.container.querySelectorAll<HTMLInputElement>('input[aria-label="Länge Rohplatte"]')].map((i) => i.value);
    expect(lengths.join(' ')).toMatch(/2[.\s]?000/);
    expect(q('[data-gk-format="z2000"]').getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-gk-total]').textContent).toMatch(/Selbst anzufasen/);
    expect(v.container.querySelector('[data-factory-edges]')).not.toBeNull();
    fireEvent.click(q('[data-gk-ungefasst]'));
    expect(v.container.querySelector('[data-factory-edges]')).toBeNull();
  });
  it('Mess-Assistent: erst die Platte ausmessen, dann Teile', () => {
    const v = render(<MemoryRouter><PanelPage /></MemoryRouter>);
    const q = (sel: string) => v.container.querySelector(sel) as HTMLElement;
    const stockRows = () => v.container.querySelectorAll('input[aria-label="Bezeichnung Rohplatte"]').length;
    const before = stockRows();
    fireEvent.click(q('[data-measure-start]'));
    fireEvent.click(q('[data-wiz-plate]'));
    fireEvent.click(q('[data-wiz-manual]'));
    expect(q('[data-wiz-step="breite"]').textContent).toMatch(/Platte: Breite/);
    act(() => { applyMeasurement(640); });
    act(() => { applyMeasurement(1180); });
    expect(stockRows()).toBe(before + 1);
    const names = [...v.container.querySelectorAll<HTMLInputElement>('input[aria-label="Bezeichnung Rohplatte"]')].map((i) => i.value);
    expect(names.at(-1)).toMatch(/Gemessene Platte 1[.\s]?180 × 640/);
    // Vorschlag: was von der Beispiel-Teileliste passt auf 1180 × 640?
    expect(q('[data-wiz-step="rest"]').textContent).toMatch(/Was passt auf dein Reststück/);
    expect(Number(q('[data-wiz-rest-fit]').getAttribute('data-wiz-rest-fit'))).toBeGreaterThan(0);
    fireEvent.click(q('[data-wiz-rest-measure]'));
    expect(q('[data-wiz-plate-ok]').textContent).toMatch(/Jetzt die Teile messen/);
    expect(q('[data-wiz-step="breite"]').textContent).not.toMatch(/Platte:/);
  });
});

describe('Zuschnitt als eigener Bereich', () => {
  it('eigener Abschnitt in der Übersicht, Gipskarton-Weg mit eigenem Stand', async () => {
    const { MODULES, SECTIONS, SAVED_ROUTES } = await import('../modules/registry');
    expect(MODULES.find((m) => m.id === 'zuschnitt')!.section).toBe('Zuschnitt');
    expect(SECTIONS.indexOf('Zuschnitt')).toBeLessThan(SECTIONS.indexOf('Holz'));
    expect(SAVED_ROUTES['zuschnitt-gipskarton'].path).toBe('/zuschnitt?art=gipskarton');
    const { default: CuttingPage } = await import('../modules/cutting/CuttingPage');
    const v = render(<MemoryRouter initialEntries={['/zuschnitt']}><CuttingPage /></MemoryRouter>);
    const mat = () => (v.container.querySelector('input[list="panel-materials"]') as HTMLInputElement).value;
    expect(mat()).toMatch(/Spanplatte/);
    fireEvent.click(v.container.querySelector('[data-cut-art="gipskarton"]')!);
    expect(mat()).toBe('Gipskartonplatte GKB');
    expect(v.container.querySelector('[data-gk-total]')).not.toBeNull();
    fireEvent.click(v.container.querySelector('[data-cut-art="platte"]')!);
    expect(mat()).toMatch(/Spanplatte/); // Holzplan bleibt unberührt
    fireEvent.click(v.container.querySelector('[data-cut-art="leiste"]')!);
    expect(v.container.querySelector('[data-cut-art="leiste"]')!.getAttribute('aria-selected')).toBe('true');
  });
});

describe('Reststück: was passt drauf?', () => {
  it('verteilt die Teile auf genau ein Stück und zählt, was passt', async () => {
    const { remnantFit } = await import('../calc/cutting/measureWizard');
    const opt = { kerf: 3, trim: 0, minRemnantLength: 300, minRemnantWidth: 150 };
    const parts = [{ id: 'a', name: 'Fach', length: 500, width: 300, qty: 4, grain: 'egal' as const }, { id: 'b', name: 'Seite', length: 1800, width: 500, qty: 1, grain: 'laengs' as const }];
    const f = remnantFit(parts, 1100, 620, opt);
    expect(f.parts[0]).toMatchObject({ name: 'Fach', placed: 4, needed: 4 }); // 2 × 2 à 500 × 300 mit 3 mm Fuge
    expect(f.parts[1].placed).toBe(0); // Seite ist zu lang
    expect(f.placedCount).toBe(4);
    expect(f.neededCount).toBe(5);
    expect(remnantFit([], 1000, 500, opt).sheet).toBeNull();
  });
});
