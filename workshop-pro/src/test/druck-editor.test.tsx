import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import type { LabelTemplate } from '../print/model';
import { emptyProfile, printerStore } from '../print/printers';
import { labelSvg } from '../print/renderSvg';
import { templateStore } from '../print/templates';
import { toTspl } from '../print/tspl';
import { toZpl, zplNotes } from '../print/zpl';

const T: LabelTemplate = { id: 'vorl_t', name: 'Test', group: 'Eigene Vorlagen', source: 'frei', doc: { w: 60, h: 30, elements: [{ id: 'a', type: 'text', x: 2, y: 2, size: 10, text: 'Eins' }, { id: 'b', type: 'text', x: 10, y: 15, size: 10, text: 'Zwei' }] } };
beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); templateStore.set(() => [structuredClone(T)]); });
afterEach(() => cleanup());
const open = () => render(<MemoryRouter initialEntries={['/drucken?reiter=editor']}><PrintPage /></MemoryRouter>);
const els = (v: ReturnType<typeof open>) => v.container.querySelectorAll('[data-el-box]');
const key = (k: string, o: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key: k, ...o });
const xOf = (v: ReturnType<typeof open>, id: string) => parseFloat((v.container.querySelector(`[data-el-box="${id}"]`) as HTMLElement).style.left);

describe('Etiketten-Editor', () => {
  it('Rückgängig und Wiederholen (Knöpfe und Strg+Z/Y)', () => {
    const v = open();
    fireEvent.pointerDown(v.container.querySelector('[data-el-box="a"]')!);
    fireEvent.change(v.getByLabelText('Abstand von links'), { target: { value: '20' } });
    const moved = xOf(v, 'a');
    fireEvent.click(v.container.querySelector('[data-undo]')!);
    expect(xOf(v, 'a')).toBeLessThan(moved);
    key('y', { ctrlKey: true });
    expect(xOf(v, 'a')).toBe(moved);
    key('z', { ctrlKey: true });
    expect(xOf(v, 'a')).toBeLessThan(moved);
  });
  it('Kopieren und Einfügen, Löschen mit Entf', () => {
    const v = open();
    fireEvent.pointerDown(v.container.querySelector('[data-el-box="a"]')!);
    key('c', { ctrlKey: true }); key('v', { ctrlKey: true });
    expect(els(v)).toHaveLength(3);
    key('Delete');
    expect(els(v)).toHaveLength(2);
    fireEvent.click(v.container.querySelector('[data-paste]')!);
    expect(els(v)).toHaveLength(3);
  });
  it('Mehrfachauswahl mit Umschalt, gemeinsam verschieben (Pfeil) und links ausrichten', () => {
    const v = open();
    fireEvent.pointerDown(v.container.querySelector('[data-el-box="a"]')!);
    fireEvent.pointerDown(v.container.querySelector('[data-el-box="b"]')!, { shiftKey: true });
    expect(v.container.textContent).toContain('2 gewählt');
    const a0 = xOf(v, 'a'), b0 = xOf(v, 'b');
    key('ArrowRight');
    expect(xOf(v, 'a')).toBeGreaterThan(a0); expect(xOf(v, 'b')).toBeGreaterThan(b0);
    fireEvent.click(v.container.querySelector('[data-align="l"]')!);
    expect(xOf(v, 'a')).toBe(xOf(v, 'b'));
  });
  it('Ein Element am Etikett ausrichten: rechts bündig', () => {
    const v = open();
    fireEvent.pointerDown(v.container.querySelector('[data-el-box="a"]')!);
    fireEvent.change(v.getByLabelText('Feste Breite'), { target: { value: '20' } });
    fireEvent.click(v.container.querySelector('[data-align="r"]')!);
    expect((v.getByLabelText('Abstand von links') as HTMLInputElement).value).toBe('40');
  });
  it('Größe ziehen: Kreis wird größer; Kreis zeichnet als Ellipse', () => {
    const v = open();
    fireEvent.click(v.container.querySelector('[data-add-ellipse]')!);
    const widthIn = () => { const l = [...v.container.querySelectorAll('input[aria-label="Breite"]')] as HTMLInputElement[]; return Number(l[l.length - 1].value.replace(',', '.')); };
    const w0 = widthIn();
    const h = v.container.querySelector('[data-el-handle]')!;
    fireEvent.pointerDown(h, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(v.container.querySelector('[data-editor-canvas]')!, { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(v.container.querySelector('[data-editor-canvas]')!);
    expect(widthIn()).toBeGreaterThan(w0);
    expect(v.container.querySelector('[data-editor-canvas] ellipse')).toBeTruthy();
  });
  it('Ebenen: Reihenfolge ändern', () => {
    const v = open();
    const order = () => [...v.container.querySelectorAll('[data-layer]')].map((b) => b.getAttribute('data-layer'));
    expect(order()).toEqual(['b', 'a']);
    fireEvent.click(v.getByLabelText('Text „Eins“ nach vorn'));
    expect(order()).toEqual(['a', 'b']);
  });
  it('Größe vom Drucker übernehmen: P-touch mit Schlauch → Schrumpfschlauch-Vorlage', () => {
    printerStore.set(() => ({ profiles: [emptyProfile({ id: 'pt', name: 'P-touch', adapter: 'ptouch-win', ptTape: 8.8 })], defaults: {} }));
    const v = open();
    fireEvent.change(v.getByLabelText('Größe vom Drucker'), { target: { value: 'pt' } });
    expect((v.getByLabelText('Etikettenart') as HTMLSelectElement).value).toBe('schlauch');
    fireEvent.click(v.container.querySelector('[data-save-template]')!);
    expect(templateStore.get()[0].doc).toMatchObject({ h: 8.8, continuous: true, tube: true });
  });
});

describe('Kreis/Ellipse und Schriftart in allen Ausgaben', () => {
  const doc = { w: 50, h: 25, elements: [{ id: 'e', type: 'ellipse' as const, x: 2, y: 2, w: 10, h: 6, thickness: 0.3 }, { id: 'f', type: 'ellipse' as const, x: 20, y: 2, w: 8, h: 8, thickness: 0.3, fill: true }, { id: 't', type: 'text' as const, x: 2, y: 12, size: 10, text: 'Serif', font: 'serif' as const }] };
  it('SVG, ZPL (^GE) und TSPL (ELLIPSE)', () => {
    const svg = labelSvg(doc);
    expect(svg).toContain('<ellipse'); expect(svg).toContain("Times New Roman");
    const z = toZpl(doc, 203, 1);
    expect(z).toContain('^GE80,48,2^FS'); expect(z).toContain('^GE64,64,32^FS');
    expect(zplNotes(doc).join(' ')).toContain('Schriftart');
    const t = toTspl(doc, 203, 1, 2);
    expect(t).toContain('ELLIPSE 16,16,80,48,2'); expect(t).toContain('ELLIPSE 160,16,64,64,32');
  });
});
