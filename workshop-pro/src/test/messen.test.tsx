import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import MeasurePage from '../modules/MeasurePage';
import { MODULES } from '../modules/registry';
import { measurementStore } from '../store/measurements';
import { readDraft } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); measurementStore.set([]); });
const type = (el: Element, v: string) => { fireEvent.change(el, { target: { value: v } }); fireEvent.blur(el); };
const Where = () => <span data-where>{useLocation().pathname + useLocation().search}</span>;
const page = () => render(<MemoryRouter initialEntries={['/messen']}><Routes><Route path="/messen" element={<MeasurePage />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>);

describe('Modul Messen', () => {
  it('steht im Menü; jede Seite hat einen Drucken-Knopf im Kopf', () => {
    expect(MODULES.some((m) => m.id === 'messen' && m.path === '/messen')).toBe(true);
    const { container } = page();
    expect(container.querySelector('[data-print-page]')).not.toBeNull();
  });
  it('Wand messen: Fläche, Skizze, nur Wand-Rechner als Ziel; Übertragen in die Unterkonstruktion', () => {
    const { container, getByLabelText, getByRole } = page();
    type(getByLabelText('Bezeichnung'), 'Flur links'); type(getByLabelText('Breite'), '4200'); type(getByLabelText('Höhe'), '2500');
    fireEvent.click(getByRole('button', { name: 'Tür' }));
    // Neue Öffnung ist leer: ohne gemessene Maße gibt es kein Ergebnis, sondern die Bitte um Eingabe
    expect(container.querySelector('[data-measure-result]')).toBeNull();
    expect(container.textContent).toMatch(/Türen und Fenster brauchen Breite, Höhe/);
    type(getByLabelText('Breite Öffnung 1'), '885'); type(getByLabelText('Höhe Öffnung 1'), '2010');
    expect(container.querySelector('[data-measure-result]')!.textContent).toMatch(/10,5 m².*ohne Öffnungen 8,72 m²/);
    expect(container.querySelector('[data-measure-sketch]')).not.toBeNull();
    const targets = [...container.querySelectorAll('[data-target]')].map((t) => t.getAttribute('data-target'));
    expect(targets).toEqual(['verkleiden', 'trennwand', 'wandfarbe', 'wandfliesen', 'wandtapete']);
    fireEvent.click(container.querySelector('[data-target="verkleiden"]')!);
    expect(container.querySelector('[data-where]')!.textContent).toBe('/unterkonstruktion');
    const d = readDraft<{ walls: { name: string; width: number; height: number; openings: unknown[] }[] }>('unterkonstruktion', { walls: [] });
    expect(d.walls.find((w) => w.name === 'Flur links')).toMatchObject({ width: 4200, height: 2500 });
    expect(measurementStore.get()[0]).toMatchObject({ kind: 'wand', name: 'Flur links', a: 4200, b: 2500 });
  });
  it('Boden messen: Diagonalen-Kontrolle, nur Boden-Rechner; Übertragen in den Bodenplaner', () => {
    const { container, getByLabelText } = page();
    fireEvent.click(container.querySelector('[data-measure-kind="boden"]')!);
    type(getByLabelText('Länge'), '4500'); type(getByLabelText('Breite'), '3600'); type(getByLabelText('Diagonale 1'), '5763'); type(getByLabelText('Diagonale 2'), '5830');
    expect(container.textContent).toMatch(/nicht rechtwinklig/);
    expect([...container.querySelectorAll('[data-target]')].map((t) => t.getAttribute('data-target'))).toEqual(['boden', 'terrasse', 'abhaengen', 'bodenfarbe', 'sockel']);
    fireEvent.click(container.querySelector('[data-target="boden"]')!);
    expect(container.querySelector('[data-where]')!.textContent).toBe('/boden');
    expect(readDraft<{ plan: { rooms: { w: number; h: number }[] } }>('boden-planer', { plan: { rooms: [] } }).plan.rooms[0]).toMatchObject({ w: 4500, h: 3600 });
  });
  it('Raum: braucht die Raumhöhe, bietet Boden- und Wand-Rechner; speichern und wieder öffnen', () => {
    const { container, getByLabelText, getByRole } = page();
    fireEvent.click(container.querySelector('[data-measure-kind="raum"]')!);
    type(getByLabelText('Bezeichnung'), 'Büro'); type(getByLabelText('Länge'), '5000'); type(getByLabelText('Breite'), '4000');
    expect(container.textContent).toContain('Bitte die Raumhöhe eintragen.');
    expect(container.querySelector('[data-target]')).toBeNull();
    type(getByLabelText('Raumhöhe'), '2500');
    expect(container.querySelectorAll('[data-target]').length).toBe(8);
    expect(container.querySelector('[data-measure-result]')!.textContent).toMatch(/20 m².*45 m²/);
    fireEvent.click(container.querySelector('[data-measure-save]')!);
    expect(container.querySelector('[data-measure-msg]')!.textContent).toContain('Büro');
    fireEvent.click(container.querySelector('[data-measure-kind="wand"]')!);
    fireEvent.click(getByRole('button', { name: /Büro.*Raum · 5\.000 × 4\.000/ }));
    expect((getByLabelText('Raumhöhe') as HTMLInputElement).value).toBe('2500');
  });
});

import BattenPage from '../modules/BattenPage';
import DrywallPage from '../modules/DrywallPage';
import { saveMeasurement } from '../store/measurements';
import { emptyMeasurement } from '../calc/measure';

describe('Aus Aufmaß übernehmen – direkt im Rechner', () => {
  it('Unterkonstruktion zeigt nur Wand-Aufmaße und übernimmt Maße samt Öffnung an gemessener Stelle', () => {
    saveMeasurement({ ...emptyMeasurement('wand'), name: 'Küche Nord', a: 4000, b: 2500, openings: [{ id: 'f', kind: 'fenster', w: 1200, h: 1300, count: 1, x: 600, y: 950 }] });
    saveMeasurement({ ...emptyMeasurement('boden'), name: 'Küche Boden', a: 4000, b: 3000 });
    const { container } = render(<MemoryRouter><BattenPage /></MemoryRouter>);
    const picker = container.querySelector('[data-measure-picker]')!;
    expect(picker.textContent).toContain('Küche Nord'); expect(picker.textContent).not.toContain('Küche Boden');
    fireEvent.click(picker.querySelector('[data-take]')!);
    expect(picker.querySelector('[data-measure-taken]')!.textContent).toContain('Küche Nord');
    const d = readDraft<{ walls: { name: string; width: number; openings: { x: number; y: number }[] }[] }>('unterkonstruktion', { walls: [] });
    expect(d.walls.find((w) => w.name === 'Küche Nord')).toMatchObject({ width: 4000, openings: [{ x: 600, y: 950 }] });
    // die Seite zeigt die übernommene Wand sofort
    expect(container.textContent).toContain('Küche Nord');
  });
  it('Trockenbau: Wand als Wand, Boden als Decke – nie umgekehrt', () => {
    const w = saveMeasurement({ ...emptyMeasurement('wand'), name: 'Flur', a: 3200, b: 2500 });
    const b = saveMeasurement({ ...emptyMeasurement('boden'), name: 'Bad', a: 2400, b: 1800 });
    const { container } = render(<MemoryRouter><DrywallPage /></MemoryRouter>);
    expect([...container.querySelectorAll('[data-take]')].map((x) => x.getAttribute('data-take')).sort()).toEqual([`${b.id}:abhaengen`, `${w.id}:trennwand`].sort());
    fireEvent.click(container.querySelector(`[data-take="${b.id}:abhaengen"]`)!);
    expect(readDraft<{ elements: { kind: string; length: number; width?: number }[] }>('trockenbau', { elements: [] }).elements.at(-1)).toMatchObject({ kind: 'decke', length: 2400, width: 1800 });
  });
});
