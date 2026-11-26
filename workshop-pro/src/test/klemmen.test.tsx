import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { adviseConnector, crimpColors, ferruleColor } from '../calc/connectors';
import TechnikPage from '../modules/TechnikPage';
import { shoppingStore } from '../store/shopping';
import { search } from '../modules/searchIndex';
import { CATALOG } from '../data/bauCatalog';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); });

describe('Klemmen & Crimpen – Rechnung', () => {
  it('Aderendhülsen nach deutscher Farbreihe', () => {
    expect([0.5, 0.75, 1, 1.5, 2.5, 4, 6].map((q) => ferruleColor(q)?.name)).toEqual(['weiß', 'grau', 'rot', 'schwarz', 'blau', 'grau', 'gelb']);
  });
  it('isolierte Kabelschuhe: rot / blau / gelb, Grenzwert 1,5 zeigt beide', () => {
    expect(crimpColors(1).map((c) => c.name)).toEqual(['rot']);
    expect(crimpColors(1.5).map((c) => c.name)).toEqual(['rot', 'blau']);
    expect(crimpColors(2.5).map((c) => c.name)).toEqual(['blau']);
    expect(crimpColors(6).map((c) => c.name)).toEqual(['gelb']);
    expect(crimpColors(10)).toEqual([]);
  });
  it('starrer Leiter in die Klemme: keine Hülse; flexibel: Hülse', () => {
    expect(adviseConnector({ mm2: 1.5, conductor: 'starr', job: 'klemme' }).suggestions[0].id).toBe('blank');
    const r = adviseConnector({ mm2: 1.5, conductor: 'fein', job: 'klemme' });
    expect(r.suggestions[0].id).toBe('aeh'); expect(r.suggestions[0].color?.name).toBe('schwarz');
  });
  it('Verbinden: 221 für alle Leiter, 2273 nur starr bis 2,5 mm²', () => {
    const starr = adviseConnector({ mm2: 1.5, conductor: 'starr', job: 'verbinden', count: 3 }).suggestions.map((x) => x.title);
    expect(starr[0]).toMatch(/221-413/); expect(starr[1]).toMatch(/2273-203/);
    const fein = adviseConnector({ mm2: 1.5, conductor: 'fein', job: 'verbinden', count: 3 }).suggestions.map((x) => x.id);
    expect(fein).toEqual(['221']);
    expect(adviseConnector({ mm2: 6, conductor: 'fein', job: 'verbinden', count: 2 }).suggestions[0].title).toMatch(/221-612/);
    expect(adviseConnector({ mm2: 1.5, conductor: 'starr', job: 'verbinden', count: 6 }).suggestions.find((x) => x.id === '2273')?.title).toMatch(/2273-208/);
    const viele = adviseConnector({ mm2: 1.5, conductor: 'starr', job: 'verbinden', count: 8 }).suggestions[0];
    expect(viele.count).toBe(2); // 2 × 5-Leiter mit Brücke = 8 Leiter
    expect(adviseConnector({ mm2: 10, conductor: 'starr', job: 'verbinden', count: 2 }).warnings.length).toBe(1);
  });
  it('große Querschnitte: Rohrkabelschuh statt Farbe', () => {
    expect(adviseConnector({ mm2: 16, conductor: 'fein', job: 'crimp' }).suggestions[0].id).toBe('rohr');
  });
  it('Vorschläge finden ihren Artikel im Einkaufskatalog', () => {
    for (const job of ['klemme', 'verbinden', 'crimp'] as const) for (const q of [0.75, 1.5, 2.5, 4]) {
      for (const sg of adviseConnector({ mm2: q, conductor: 'fein', job, count: 3 }).suggestions) if (sg.catalog) expect(CATALOG.some((c) => c.name === sg.catalog!.name), sg.catalog.name).toBe(true);
    }
  });
});

describe('Klemmen & Crimpen – Oberfläche', () => {
  it('über den Reiter erreichbar, Auswahl ändert Empfehlung, auf den Zettel', () => {
    const { container } = render(<MemoryRouter initialEntries={['/haustechnik?reiter=verbinden']}><TechnikPage /></MemoryRouter>);
    expect(container.querySelector('[data-connector]')).not.toBeNull();
    fireEvent.click(container.querySelector('[data-mm2="2.5"]')!);
    fireEvent.click(container.querySelector('[data-conductor="fein"]')!);
    fireEvent.click(container.querySelector('[data-job="crimp"]')!);
    expect(container.querySelector('[data-suggestion="crimp"]')!.textContent).toMatch(/blau/);
    fireEvent.click(container.querySelector('[data-suggestion="crimp"] button')!);
    const l = shoppingStore.get()[0];
    expect(l.items.map((i) => i.name)).toEqual(expect.arrayContaining(['Ringkabelschuh isoliert blau', 'Crimpzange für isolierte Kabelschuhe']));
  });
  it('Suche findet den Berater', () => {
    expect(search('Aderendhülse Farbe').some((e) => e.path === '/haustechnik?reiter=verbinden')).toBe(true);
  });
});
