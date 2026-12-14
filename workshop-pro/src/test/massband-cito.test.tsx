import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { candidates, candidatesForMeasurement, decode, intersect, describe as describeDec, type Decoder } from '../calc/measureDecode';
import { citoStore, handleCitoFrame, learnValue, resetCitoForTest, setCitoConnectedForTest, startLearn } from '../ui/citoLink';
import { applyMeasurement } from '../ui/laser';
import { LinearPage } from '../modules/cutting/LinearPage';
import { PanelPage } from '../modules/cutting/PanelPage';
import { CitoPanel } from '../ui/CitoPanel';
import { fitsOnStock, suggestGrain, PART_USES } from '../calc/cutting/measureWizard';

// Testmeldungen sind erfunden (Beispielformate) – sie behaupten NICHT, so sende der CITO.
const u16le = (head: number, v: number) => new Uint8Array([head, 0x01, v & 0xff, (v >> 8) & 0xff, 0x00, 0x7e]);
const txt = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

afterEach(() => { cleanup(); localStorage.clear(); resetCitoForTest(); citoStore.set({ decoder: null, extraServices: [] }); });

describe('Messwert-Lesart anlernen', () => {
  it('findet Zehntel-mm als Ganzzahl und bestätigt sie mit einer zweiten Messung', () => {
    const a = candidatesForMeasurement([u16le(0xaa, 5230)], 523);
    const b = candidatesForMeasurement([u16le(0xaa, 12000)], 1200);
    const both = intersect(a, b);
    expect(both.length).toBeGreaterThan(0);
    const d = both[0];
    expect(decode(u16le(0xaa, 8765), d)).toBe(876.5);
    expect(decode(u16le(0xbb, 8765), d)).toBeNull(); // andere Kennung → keine Messung
    expect(describeDec(d)).toMatch(/Zehntel-Millimeter/);
  });
  it('liest Textmeldungen in Metern', () => {
    const both = intersect(candidates(txt('L 0,523 m'), 523), candidates(txt('L 1,200 m'), 1200));
    expect(both[0]).toMatchObject({ kind: 'text', scale: 1000 });
    expect(decode(txt('L 2,045 m'), both[0] as Decoder)).toBe(2045);
  });
  it('kein Treffer, wenn der Wert nicht in der Meldung steckt', () => {
    expect(candidates(u16le(0xaa, 5230), 777)).toEqual([]);
  });
});

describe('Maßband: Anlernen und Übernehmen', () => {
  it('zwei Messungen anlernen, danach landet die nächste Messung im Längenfeld', () => {
    setCitoConnectedForTest();
    startLearn();
    handleCitoFrame(u16le(0xaa, 5230), Date.now());
    expect(learnValue(523).ok).toBe(true);
    handleCitoFrame(u16le(0xaa, 12000), Date.now() + 10);
    const r = learnValue(1200, Date.now() + 20);
    expect(r.ok).toBe(true);
    expect(citoStore.get().decoder).not.toBeNull();
    const input = document.createElement('input'); input.dataset.length = ''; document.body.append(input); input.focus();
    let got = 0; input.addEventListener('wp-laser', (e) => { got = (e as CustomEvent<number>).detail; });
    handleCitoFrame(u16le(0xaa, 7500), Date.now() + 2000);
    expect(got).toBe(750);
    input.remove();
  });
  it('lehnt eine zweite Messung mit fast gleicher Länge ab', () => {
    setCitoConnectedForTest(); startLearn();
    handleCitoFrame(u16le(0xaa, 5230)); learnValue(523);
    handleCitoFrame(u16le(0xaa, 5300));
    expect(learnValue(530).ok).toBe(false);
  });
  it('Einrichtungsseite zeigt Bild, Schritte und ehrlichen Hinweis', () => {
    const v = render(<MemoryRouter><CitoPanel /></MemoryRouter>);
    expect(v.container.querySelector('.cito-pic')).not.toBeNull();
    expect(v.container.textContent).toMatch(/kein Protokoll für fremde Programme/);
    expect(v.container.textContent).toMatch(/nicht an einem echten Gerät erprobt/);
  });
});

describe('Zuschnitt: Teile messen', () => {
  it('Leisten: jede Messung wird ein neues Teil', () => {
    const v = render(<MemoryRouter><LinearPage /></MemoryRouter>);
    const rows = () => v.container.querySelectorAll('input[aria-label="Bezeichnung Werkstück"]').length;
    const before = rows();
    fireEvent.click(v.container.querySelector('[data-capture-on]')!);
    act(() => { applyMeasurement(812); applyMeasurement(455); });
    expect(rows()).toBe(before + 2);
    expect(v.container.querySelector('[data-capture-off]')!.textContent).toMatch(/2 neu/);
    fireEvent.click(v.container.querySelector('[data-capture-off]')!);
    expect(applyMeasurement(300)).toBeNull(); // ausgeschaltet → kein neues Teil
    expect(rows()).toBe(before + 2);
  });
  it('Platten: Assistent führt Platte → Breite → Länge → Zweck und rechnet das Teil ein', () => {
    const v = render(<MemoryRouter><PanelPage /></MemoryRouter>);
    const q = (sel: string) => v.container.querySelector(sel) as HTMLElement;
    const rows = () => v.container.querySelectorAll('input[aria-label="Bezeichnung Werkstück"]').length;
    const before = rows();
    fireEvent.click(q('[data-measure-start]'));
    expect(q('[data-wiz-step="platte"]').textContent).toMatch(/richtige Platte/);
    fireEvent.click(q('[data-wiz-next]'));
    // ohne Maßband: Schritt „Maßband verbinden“ mit Ausweg „eintippen“
    expect(q('[data-wiz-step="verbinden"]')).not.toBeNull();
    fireEvent.click(q('[data-wiz-manual]'));
    // gemessene Breite kommt vom Maßband/Laser – geht von allein zur Länge
    act(() => { applyMeasurement(380); });
    expect(q('[data-wiz-step="laenge"]').textContent).toMatch(/380 mm/);
    act(() => { applyMeasurement(720); });
    expect(q('[data-wiz-size]').textContent).toMatch(/720 × 380 mm/);
    fireEvent.click(q('[data-wiz-use="fach"]'));
    expect(q('[data-wiz-fit]').getAttribute('data-wiz-fit')).toBe('ok');
    fireEvent.click(q('[data-wiz-add-more]'));
    expect(rows()).toBe(before + 1);
    expect([...v.container.querySelectorAll<HTMLInputElement>('input[aria-label="Bezeichnung Werkstück"]')].at(-1)!.value).toBe('Fachboden');
    expect(q('[data-wiz-step="breite"]')).not.toBeNull();
    expect(q('[data-wiz-added]').textContent).toMatch(/Fachboden/);
  });
});

describe('Mess-Assistent: passt das Teil auf die Platte?', () => {
  const stocks = [{ name: 'Platte', length: 2800, width: 2070, qty: null }];
  it('prüft mit Besäumzugabe und Faserrichtung', () => {
    expect(fitsOnStock(2790, 500, 'laengs', stocks, 10).ok).toBe(false); // 2800 − 2×10 = 2780
    expect(fitsOnStock(2780, 500, 'laengs', stocks, 10).ok).toBe(true);
    expect(fitsOnStock(2000, 2500, 'egal', stocks, 0)).toMatchObject({ ok: true, rotated: true });
    expect(fitsOnStock(2000, 2500, 'laengs', stocks, 0).text).toMatch(/Richtung egal/);
    expect(fitsOnStock(3000, 3000, 'egal', stocks, 0).ok).toBe(false);
    expect(fitsOnStock(500, 500, 'egal', [{ name: 'x', length: 1000, width: 1000, qty: 0 }]).ok).toBe(false);
  });
  it('Werkstoff ohne Maserung: Richtung egal', () => {
    const seite = PART_USES.find((u) => u.id === 'seite')!;
    expect(suggestGrain(seite, 'MDF')).toBe('egal');
    expect(suggestGrain(seite, 'Multiplex')).toBe('laengs');
    expect(suggestGrain(seite, 'Spanplatte beschichtet')).toBe('laengs');
  });
});
