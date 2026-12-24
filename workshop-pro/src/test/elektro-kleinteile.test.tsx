import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { ELEKTRO_KINDS, elektroFields, elektroTexts } from '../print/elektroParts';
import { ElektroPicker } from '../modules/print/ElektroPicker';
import { fitBandLength, libraryTemplate, maxLenOfId } from '../print/library';
import { fitResolve } from '../print/autoLength';
import { resolve } from '../print/model';
import { FERRULE_DIN } from '../calc/connectors';
import type { Data } from '../print/model';

afterEach(cleanup);

describe('Elektro-Kleinteile: Texte', () => {
  it('Aderendhülse nimmt Querschnitt und Farbe aus der DIN-Farbreihe', () => {
    const t = elektroTexts({ art: 'aeh', choice: '1,5' });
    expect(t).toEqual({ kurz: 'AEH 1,5', lang: 'Aderendhülse 1,5 mm²', detail: 'schwarz' });
    for (const x of FERRULE_DIN) expect(ELEKTRO_KINDS[0].choices.find((c) => c.id === String(x.mm2).replace('.', ','))?.detail).toBe(x.color.name);
  });
  it('Kabelschuh: Farbbereich nur aus den dokumentierten Bereichen, Schraube optional', () => {
    const t = elektroTexts({ art: 'ring', choice: 'blau', extra: 'M6' });
    expect(t.kurz).toBe('RKS blau M6'); expect(t.lang).toBe('Ringkabelschuh blau · M6'); expect(t.detail).toBe('für ca. 1,5–2,5 mm²');
  });
  it('WAGO: Artikelnummer und Deckelfarbe aus den Datenblattangaben', () => {
    expect(elektroTexts({ art: 'wago2273', choice: '2273-203' })).toMatchObject({ lang: 'WAGO 2273-203', detail: '3-Leiter, Deckel orange' });
    expect(elektroTexts({ art: 'wago221', choice: '221-413' }).lang).toBe('WAGO 221-413');
  });
  it('ohne Auswahl bleibt alles leer – nichts wird erfunden', () => {
    expect(elektroTexts({ art: 'aeh' })).toEqual({ kurz: '', lang: '', detail: '' });
    expect(elektroTexts({ art: 'eigen', own: { kurz: ' VK 3 ', lang: '' } }).kurz).toBe('VK 3');
  });
  it('Felder je Etikett-Art: nur Kürzel / nur lang / beides', () => {
    const t = elektroTexts({ art: 'aeh', choice: '0,75' });
    expect(elektroFields(t, 'kurz')).toEqual({ text: 'AEH 0,75' });
    expect(elektroFields(t, 'lang')).toEqual({ text: 'Aderendhülse 0,75 mm²', zeile2: 'grau' });
    expect(elektroFields(t, 'beides')).toEqual({ text: 'AEH 0,75', zeile2: 'Aderendhülse 0,75 mm²', zeile3: 'grau' });
  });
});

describe('Elektro-Kleinteile: Etikett', () => {
  it('Kürzel-Etikett ist 3 cm lang und wird nie länger als 4 cm', () => {
    expect(libraryTemplate('lib-elektro-kurz-band12')!.doc.w).toBe(30);
    expect(maxLenOfId('lib-elektro-kurz-band12')).toBe(40);
    expect(libraryTemplate('lib-elektro-kurz-band12', { bandLen: 200 })!.doc.w).toBe(40);
    const t = libraryTemplate('lib-elektro-kurz-band18')!;
    for (const text of ['AEH 1,5', 'Ein sehr sehr langes Kürzel das nicht passt']) {
      const n = fitBandLength(t.id, { text }); // höchstens 4 cm oder gar keine Länge (dann schrumpft der Text)
      expect(n === undefined || n <= 40).toBe(true);
      expect(fitResolve(t, { text }, true).w).toBeLessThanOrEqual(40);
    }
    expect(fitResolve(t, { text: 'AEH 1,5' }, true, { fixedLen: 90 }).w).toBeLessThanOrEqual(40);
  });
  it('lange Beschriftung wächst mit dem Text; Beides hat drei Zeilen', () => {
    const d: Data = { text: 'Zwillings-Aderendhülse 2 × 0,75 mm²', zeile2: 'Farbe laut Packung' };
    const w = fitResolve(libraryTemplate('lib-elektro-lang-band18')!, d, true).w;
    expect(w).toBeGreaterThan(40);
    const b = resolve(libraryTemplate('lib-elektro-beides-band24')!.doc, { text: 'AEH 1,5', zeile2: 'Aderendhülse 1,5 mm²', zeile3: 'schwarz' });
    expect(b.elements.filter((e) => e.type === 'text' && e.text.trim()).length).toBe(3);
  });
});

describe('Elektro-Auswahl in der Oberfläche', () => {
  const Host = ({ id }: { id: string }) => { const [v, setV] = useState<Data>({}); return <><ElektroPicker templateId={id} values={v} onFill={(d) => setV((o) => ({ ...o, ...d }))} /><output data-vals>{JSON.stringify(v)}</output></>; };
  const vals = (c: HTMLElement) => JSON.parse(c.querySelector('[data-vals]')!.textContent!);
  it('Hülse antippen füllt die Felder, Eigenes bleibt unangetastet', () => {
    const { container } = render(<Host id="lib-elektro-beides-band24" />);
    fireEvent.click(container.querySelector('[data-elektro-art="aeh"]')!);
    fireEvent.click(container.querySelector('[data-elektro-choice="2,5"]')!);
    expect(vals(container)).toEqual({ text: 'AEH 2,5', zeile2: 'Aderendhülse 2,5 mm²', zeile3: 'blau' });
    fireEvent.change(container.querySelector('input[aria-label="Zusatz"]')!, { target: { value: '12 mm lang' } });
    expect(vals(container).zeile3).toBe('blau · 12 mm lang');
  });
  it('nur Kürzel: nur das erste Feld wird gefüllt', () => {
    const { container } = render(<Host id="lib-elektro-kurz-band12" />);
    fireEvent.click(container.querySelector('[data-elektro-art="ring"]')!);
    fireEvent.click(container.querySelector('[data-elektro-choice="rot"]')!);
    fireEvent.click(container.querySelector('[data-elektro-extra="M4"]')!);
    expect(vals(container)).toEqual({ text: 'RKS rot M4', zeile2: '', zeile3: '' }); // übrige Felder bleiben leer
  });
  it('Schrauben-Etiketten zeigen die Elektro-Auswahl nicht', () => {
    const { container } = render(<Host id="lib-schraube-band18" />);
    expect(container.querySelector('[data-elektro-picker]')).toBeNull();
  });
});

describe('Farbpunkte', () => {
  it('Hülsen, Kabelschuhe und WAGO zeigen ihre Farbe; Zwillingshülse (Farbe je Hersteller) keine', () => {
    const Host = ({ id, art }: { id: string; art: string }) => { const [v, setV] = useState<Data>({}); void v; return <ElektroPicker templateId={id} values={{}} onFill={setV} key={art} />; };
    const { container } = render(<Host id="lib-elektro-lang-band18" art="x" />);
    const dots = (art: string) => { fireEvent.click(container.querySelector(`[data-elektro-art="${art}"]`)!); return [...container.querySelectorAll('[data-elektro-choice] .color-dot')].map((d) => d.getAttribute('data-swatch')); };
    const a = dots('aeh'); expect(a).toHaveLength(9); expect(a[3]).toBe('#222222'); // 1,5 mm² schwarz
    expect(dots('ring')).toEqual(['#d32f2f', '#1e63c6', '#f2c200']);
    expect(dots('wago2273')).toHaveLength(5);
    expect(dots('zaeh')).toEqual([]);
  });
});
