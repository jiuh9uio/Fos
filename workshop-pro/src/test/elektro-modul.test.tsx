import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ElektroPage from '../modules/ElektroPage';
import TechnikPage from '../modules/TechnikPage';
import { MODULES } from '../modules/registry';

afterEach(() => { cleanup(); localStorage.clear(); });
const type = (el: Element, v: string) => { fireEvent.change(el, { target: { value: v } }); fireEvent.blur(el); };
const Where = () => <span data-where>{useLocation().pathname + useLocation().search}</span>;

describe('Elektro als eigenes Modul', () => {
  it('steht in der Navigation; Haustechnik hat keine Elektro-Reiter mehr', () => {
    expect(MODULES.some((m) => m.id === 'elektro' && m.path === '/elektro')).toBe(true);
    const { queryByRole } = render(<MemoryRouter initialEntries={['/haustechnik']}><TechnikPage /></MemoryRouter>);
    expect(queryByRole('tab', { name: 'Elektro-Rechner' })).toBeNull();
    expect(queryByRole('tab', { name: 'Sanitär' })).not.toBeNull();
  });
  it('alter Link zur Leitungsdimensionierung landet im Elektro-Modul', async () => {
    const { container } = render(<MemoryRouter initialEntries={['/haustechnik?reiter=leitung']}><Routes><Route path="/haustechnik" element={<TechnikPage />} /><Route path="/elektro" element={<><ElektroPage /><Where /></>} /></Routes></MemoryRouter>);
    await waitFor(() => expect(container.querySelector('[data-where]')?.textContent).toBe('/elektro?reiter=leitung'));
  });
  it('Schnelltest Installation: Werte eintippen → i. O., ein schlechter Wert → n. i. O.', () => {
    const { container, getByLabelText } = render(<MemoryRouter initialEntries={['/elektro']}><ElektroPage /></MemoryRouter>);
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('offen');
    type(getByLabelText('Schleifenimpedanz Zs'), '0,8');
    type(getByLabelText('Isolationswiderstand'), '200');
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('io');
    expect(container.querySelector('[data-io-row="zs"]')!.textContent).toContain('≤ 1,92 Ω');
    type(getByLabelText('RCD-Auslösezeit'), '400');
    expect(container.querySelector('[data-io-row="rcdTime"] [data-io]')!.getAttribute('data-io')).toBe('nio');
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('nio');
  });
  it('Schnelltest Gerät: Schutzklasse II braucht keinen Schutzleiter, 1,5 MΩ ist zu wenig', () => {
    const { container, getByRole, getByLabelText, queryByLabelText } = render(<MemoryRouter initialEntries={['/elektro']}><ElektroPage /></MemoryRouter>);
    fireEvent.click(getByRole('tab', { name: 'Gerät' }));
    type(getByLabelText('Schutzleiterwiderstand'), '0,2');
    expect(container.querySelector('[data-io-row="rpe"] [data-io]')!.getAttribute('data-io')).toBe('io');
    fireEvent.change(getByLabelText('Schutzklasse'), { target: { value: '2' } });
    expect(queryByLabelText('Schutzleiterwiderstand')).toBeNull();
    type(getByLabelText('Isolationswiderstand'), '1,5');
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('nio');
  });
});

describe('Vereinfachtes Protokoll: nur Multimeter + Spannungsprüfer', () => {
  it('Schritte ausfüllen, Spannungsfall wird gerechnet, fehlende Messungen stehen dabei', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/elektro']}><ElektroPage /></MemoryRouter>);
    fireEvent.click(getByRole('tab', { name: 'Nur Multimeter + Spannungsprüfer' }));
    expect(container.querySelector('[data-not-possible]')!.textContent).toMatch(/Isolationswiderstand.*Schleifenimpedanz/);
    fireEvent.click(container.querySelector('[data-wizard-start]')!);
    const next = () => fireEvent.click(container.querySelector('[data-wizard-next]')!);
    expect(container.querySelector('[data-wizard-count]')!.textContent).toBe('Messung 1 von 7');
    expect(container.textContent).toContain('Zweipoliger Spannungsprüfer');
    fireEvent.change(getByLabelText('Spannungsfrei festgestellt'), { target: { value: 'io' } });
    next(); next();
    expect(container.querySelector('[data-measure-art="spannung"]')).not.toBeNull();
    type(getByLabelText('Spannung L–N'), '231');
    next(); next(); next();
    type(getByLabelText('Spannung ohne Last'), '231');
    type(getByLabelText('Spannung mit Last'), '226');
    expect(container.querySelector('[data-check="drop"] [data-io]')!.getAttribute('data-io')).toBe('io');
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('io');
    fireEvent.click(getByRole('button', { name: 'Übersicht' }));
    fireEvent.click(getByRole('button', { name: 'Spannungen' }));
    type(getByLabelText('Spannung L–PE'), '90');
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('nio');
    fireEvent.click(getByRole('button', { name: 'Übersicht' }));
    fireEvent.click(getByLabelText('Drehstrom (400 V)'));
    expect(getByRole('button', { name: 'Drehstrom' })).toBeTruthy();
  });
});

describe('Elektro: Bauteile prüfen', () => {
  it('Heizelement wählen, Typenschild und Messwert eintragen → Sollbereich und Ergebnis; zurück zur Auswahl', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/elektro?reiter=bauteil']}><ElektroPage /></MemoryRouter>);
    expect(container.querySelectorAll('[data-part]').length).toBeGreaterThanOrEqual(16);
    fireEvent.click(container.querySelector('[data-part="heizung"]')!);
    type(getByLabelText('Leistung laut Typenschild'), '2000');
    type(getByLabelText('Widerstand gemessen'), '27');
    expect(container.querySelector('[data-io-row="r"]')!.textContent).toContain('23,8 Ω … 29,1 Ω');
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('io');
    fireEvent.change(getByLabelText('Durchgang Anschluss gegen Gehäuse'), { target: { value: 'ja' } });
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('nio');
    expect(container.querySelector('[data-io-row="g"]')!.textContent).toMatch(/Masseschluss/);
    fireEvent.click(getByRole('button', { name: /Anderes Bauteil/ }));
    fireEvent.click(container.querySelector('[data-part="kondensator"]')!);
    type(getByLabelText('Kapazität laut Aufdruck'), '8');
    type(getByLabelText('Kapazität gemessen'), '5,9');
    expect(container.querySelector('[data-io-row="m"]')!.textContent).toMatch(/Kapazität verloren/);
  });
});

describe('Elektro: Bauteile nach Gerät', () => {
  it('Kombidämpfer: Liste aller Bauteile, Prüfung öffnen, Ergebnis erscheint in der Liste', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/elektro?reiter=bauteil']}><ElektroPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-device="kombidaempfer"]')!);
    expect(container.querySelectorAll('[data-device-part]').length).toBeGreaterThan(20);
    expect(container.querySelector('[data-device-open]')!.textContent).toMatch(/Dampfgenerator-Heizung.*Niveauelektrode/);
    fireEvent.click(container.querySelector('[data-device-part="strom3"]')!);
    type(getByLabelText('Anschlussleistung laut Typenschild'), '18');
    type(getByLabelText('Strom L1'), '25,4'); type(getByLabelText('Strom L2'), '26,3'); type(getByLabelText('Strom L3'), '12,9');
    expect(container.querySelector('[data-io-row="i3"]')!.textContent).toMatch(/22,1 A … 27,1 A|23,4 A … 28,6 A/);
    expect(container.querySelector('[data-io-total]')!.getAttribute('data-io-total')).toBe('nio');
    fireEvent.click(getByRole('button', { name: /Zurück zu: Kombidämpfer/ }));
    expect(container.querySelector('[data-device-part="strom3"]')!.parentElement!.textContent).toContain('n. i. O.');
    // zwei gleichartige Bauteile (Heißluft- und Dampfgenerator-Heizung) behalten getrennte Werte
    const heat = () => [...container.querySelectorAll('[data-device-part="heizung3"]')];
    fireEvent.click(heat()[0]);
    type(getByLabelText('Gesamtleistung dieser Heizung'), '18'); type(getByLabelText('Heizkreis 1'), '900');
    fireEvent.click(getByRole('button', { name: /Zurück zu: Kombidämpfer/ }));
    expect(heat()[0].parentElement!.textContent).toContain('n. i. O.');
    expect(heat()[1].parentElement!.textContent).toContain('offen');
  });
});

describe('Elektro: Ansicht Einfach / Alle Werkzeuge', () => {
  it('Einfach blendet Fachkraft-Reiter aus, Alle zeigt sie; ein Link auf einen Fachkraft-Reiter funktioniert trotzdem', () => {
    const labels = (c: HTMLElement) => c.textContent ?? '';
    const a = render(<MemoryRouter initialEntries={['/elektro']}><ElektroPage /></MemoryRouter>);
    expect(labels(a.container)).toContain('Lichtschalter anschließen');
    expect(labels(a.container)).not.toContain('Verteiler planen');
    fireEvent.click(a.container.querySelector('[data-mode="alle"]')!);
    expect(labels(a.container)).toContain('Verteiler planen');
    fireEvent.click(a.container.querySelector('[data-mode="einfach"]')!);
    cleanup();
    const b = render(<MemoryRouter initialEntries={['/elektro?reiter=verteiler']}><ElektroPage /></MemoryRouter>);
    expect(labels(b.container)).toContain('Verteiler planen');
  });
});
