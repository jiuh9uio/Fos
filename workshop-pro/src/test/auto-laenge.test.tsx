import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { autoLength, canAutoLength, fitResolve } from '../print/autoLength';
import { libraryTemplate, squeezeOf } from '../print/library';
import { BUILTIN } from '../print/templates';
import { resolve } from '../print/model';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const std = (id: string) => BUILTIN.find((t) => t.id === id)!;

describe('Automatische Etikettenlänge', () => {
  it('kurzer Text: Standard-Band 12 mm wird kürzer als die Vorlage (60 mm), nichts wird gestaucht', () => {
    const t = std('std-pt12');
    const d = fitResolve(t, { text: 'Werkstatt' }, true);
    expect(d.w).toBeLessThan(60);
    expect(d.w).toBeGreaterThanOrEqual(15);
    expect(squeezeOf(d)).toBe(1);
    expect(d.h).toBe(12);
  });
  it('langer Text: Etikett wird länger', () => {
    const t = std('std-pt12');
    const d = fitResolve(t, { text: 'Werkzeugschrank Akkus und Ladegeräte Fach unten' }, true);
    expect(d.w).toBeGreaterThan(60);
    expect(squeezeOf(d)).toBe(1);
  });
  it('ausgeschaltet bleibt die feste Länge der Vorlage', () => {
    expect(fitResolve(std('std-pt12'), { text: 'A' }, false).w).toBe(60);
  });
  it('zwei Zeilen auf 24 mm: Länge richtet sich nach der längeren Zeile', () => {
    const d = fitResolve(std('std-pt24'), { text: 'Kurz', zeile2: 'Eine deutlich längere zweite Zeile' }, true);
    const e = fitResolve(std('std-pt24'), { text: 'Kurz', zeile2: 'Kurz' }, true);
    expect(d.w).toBeGreaterThan(e.w);
    expect(squeezeOf(d)).toBe(1);
  });
  it('feste Längen bleiben: Sicherungsbeschriftung (18 mm Teilungseinheit), Kabelfahne, Etiketten mit QR-Code', () => {
    expect(canAutoLength(std('std-sicherung'))).toBe(false);
    expect(canAutoLength(std('std-kabel'))).toBe(false);
    expect(canAutoLength(std('std-werkzeug'))).toBe(false);
    expect(canAutoLength(libraryTemplate('lib-magazin-band12')!)).toBe(false);
    expect(canAutoLength(libraryTemplate('lib-frei1-band12')!)).toBe(true);
  });
  it('Bibliothek: Freitext 12 mm wird nur so lang wie nötig', () => {
    const t = libraryTemplate('lib-frei1-band12')!;
    const a = fitResolve(t, { text: 'Werkstatt' }, true), b = fitResolve(t, { text: 'Werkzeugschrank mit Akkus und Ladegeräten' }, true);
    expect(a.w).toBeLessThan(b.w);
    expect(squeezeOf(a)).toBe(1);
    expect(squeezeOf(b)).toBe(1);
    expect(a.w).toBeLessThan(t.doc.w);
  });
  it('mit Symbol links bleibt der Text ungestaucht', () => {
    const t = libraryTemplate('lib-frei1-band12')!;
    const d = fitResolve(t, { text: 'L1' }, true, { icon: 'steckdose' });
    expect(squeezeOf(d)).toBe(1);
  });
  it('leerer Text: nichts wird verändert', () => {
    const d = resolve(std('std-pt12').doc, {});
    expect(autoLength(d)).toBe(d);
  });
});

describe('Eigene Beschriftung (freier Modus)', () => {
  const open = () => render(<MemoryRouter initialEntries={['/drucken?frei=1']}><PrintPage /></MemoryRouter>);
  it('Startseite verweist auf die eigene Beschriftung', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-free-start]')).toBeTruthy();
  });
  it('1, 2 oder 3 Zeilen: Felder und passende Bandbreiten', () => {
    const v = open();
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    fireEvent.click(q('[data-free-band="12"]'));
    expect(v.container.querySelectorAll('[data-free-item] .sym-input input')).toHaveLength(1);
    expect((q('[data-free-lines="3"]') as HTMLButtonElement).disabled).toBe(true); // 3 Zeilen erst ab 18 mm
    fireEvent.click(q('[data-free-lines="2"]'));
    expect(v.container.querySelectorAll('[data-free-item] .sym-input input')).toHaveLength(2);
    fireEvent.click(q('[data-free-band="18"]'));
    fireEvent.click(q('[data-free-lines="3"]'));
    expect(v.container.querySelectorAll('[data-free-item] .sym-input input')).toHaveLength(3);
    fireEvent.click(q('[data-free-band="6"]')); // 6 mm: nur eine Zeile
    expect(v.container.querySelectorAll('[data-free-item] .sym-input input')).toHaveLength(1);
  });
  it('mehrere Etiketten in einem Auftrag, jedes mit eigener Länge; Sonderzeichen gibt es', () => {
    const v = open();
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    expect(q('[data-free-example]')).toBeTruthy();
    fireEvent.click(q('[data-free-band="12"]'));
    fireEvent.change(v.getByLabelText('Erste Zeile (Etikett 1)'), { target: { value: 'L1' } });
    fireEvent.click(q('[data-free-add]'));
    fireEvent.change(v.getByLabelText('Erste Zeile (Etikett 2)'), { target: { value: 'Werkzeugschrank mit Akkus und Ladegeräten' } });
    const docs = [...v.container.querySelectorAll('[data-free-doc]')].map((e) => Number(e.getAttribute('data-free-doc')));
    expect(docs).toHaveLength(2);
    expect(docs[1]).toBeGreaterThan(docs[0]);
    expect(v.container.querySelector('[data-free-list]')!.textContent).toContain('2 Etiketten');
    expect(q('[data-sym-toggle]')).toBeTruthy();
    fireEvent.click(q('[data-free-remove]'));
    expect(v.container.querySelectorAll('[data-free-item]')).toHaveLength(1);
  });
});

describe('Schnelldruck: Länge automatisch', () => {
  it('Schalter ist da und Standard ist „automatisch“', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=std-pt12']}><PrintPage /></MemoryRouter>);
    const box = v.container.querySelector('[data-auto-len]') as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.change(v.container.querySelector('main input[type="text"], input[type="text"]')!, { target: { value: 'Hi' } });
    expect(v.container.textContent).toMatch(/Gedruckt wird \d+(\.\d+)? × 12 mm/);
    expect(v.container.textContent).not.toContain('Gedruckt wird 60 × 12 mm');
    fireEvent.click(box);
    expect(v.container.textContent).toContain('Gedruckt wird 60 × 12 mm');
  });
});
