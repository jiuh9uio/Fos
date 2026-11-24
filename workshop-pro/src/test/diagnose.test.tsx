import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DIAG_CATEGORIES, DIAG_TREES, validateTree } from '../data/diagnosis';
import { GUIDES } from '../data/guides';
import DiagnosisPage, { depthFrom } from '../modules/DiagnosisPage';
import { addRoom, roomStore } from '../store/rooms';

afterEach(() => { cleanup(); localStorage.clear(); roomStore.set([]); });
const results = DIAG_TREES.flatMap((t) => t.nodes.flatMap((n) => n.options.flatMap((o) => (o.result ? [{ t, r: o.result }] : []))));

describe('Fehlersuche', () => {
  it('alle Bäume sind gültig, jede Kategorie ist bekannt und jeder Bereich hat Fehlersuchen', () => {
    expect(DIAG_TREES.length).toBeGreaterThanOrEqual(25);
    for (const t of DIAG_TREES) {
      expect(validateTree(t), t.id).toEqual([]);
      expect(DIAG_CATEGORIES as readonly string[], t.id).toContain(t.category);
    }
    for (const c of DIAG_CATEGORIES) expect(DIAG_TREES.some((t) => t.category === c), c).toBe(true);
  });

  it('Anleitungen und Querverweise zeigen auf Vorhandenes', () => {
    for (const { t, r } of results) {
      if (r.guide) expect(GUIDES.some((g) => g.id === r.guide), `${t.id} → ${r.guide}`).toBe(true);
      const m = r.link?.path.match(/^\/diagnose\?baum=(.+)$/);
      if (m) { expect(DIAG_TREES.some((x) => x.id === m[1]), `${t.id} → ${m[1]}`).toBe(true); expect(m[1]).not.toBe(t.id); }
      if (r.link) expect(['/diagnose', '/internet', '/inventar', '/raeume', '/anleitungen'].some((p) => r.link!.path.startsWith(p)), r.link.path).toBe(true);
    }
  });

  it('keine erfundenen Grenzwerte in den Texten (keine Zahl mit bar/°C/Volt/Ampere)', () => {
    const all = DIAG_TREES.flatMap((t) => [t.safety, ...t.nodes.flatMap((n) => [n.question, n.hint ?? '', ...n.options.flatMap((o) => [o.label, o.result?.cause ?? '', o.result?.action ?? ''])])]).join(' ');
    expect(all).not.toMatch(/\d+(,\d+)?\s?(bar|°C|V\b|A\b|mA\b)/);
  });

  it('Ablauf: Bereich → Frage → große Antworten → Ursache mit Anleitung → beim Raum notieren', () => {
    const room = addRoom('Zimmer 104', '1. OG');
    const { container, getByRole, getByText } = render(<MemoryRouter initialEntries={['/diagnose']}><DiagnosisPage /></MemoryRouter>);
    expect(container.querySelector('[data-diag-cat="Internet & Telefon"]')).not.toBeNull();
    fireEvent.click(container.querySelector('[data-tree="licht"]')!);
    const licht = DIAG_TREES.find((t) => t.id === 'licht')!;
    expect(getByText(licht.nodes[0].question)).toBeTruthy();
    expect(container.textContent).toContain(`Schritt 1 von höchstens ${depthFrom(licht, 'li1')}`);
    fireEvent.click(container.querySelector('[data-answer="Nur diese Leuchte"]')!);
    fireEvent.click(container.querySelector('[data-answer="Karte steckt / kein Kartenschalter"]')!);
    fireEvent.click(container.querySelector('[data-answer="Nein"]')!);
    fireEvent.click(container.querySelector('[data-answer="Nein, einfache Leuchte"]')!);
    expect(getByText(/Schalter, Fassung oder Anschlussklemme/)).toBeTruthy();
    expect(getByRole('link', { name: /Anleitung: / }).getAttribute('href')).toBe('/anleitungen?id=lichtschalter');
    fireEvent.change(container.querySelector('select')!, { target: { value: room.id } });
    fireEvent.click(getByRole('button', { name: 'Dringend' }));
    fireEvent.click(getByRole('button', { name: /Beim Raum notieren/ }));
    const t = roomStore.get()[0].tasks[0];
    expect(t.title).toMatch(/^Licht geht nicht an: /);
    expect(t.priority).toBe('dringend');
  });

  it('Querverweis aus einem Ergebnis startet die andere Fehlersuche von vorn', () => {
    const { container, getByRole, getByText } = render(<MemoryRouter initialEntries={['/diagnose?baum=licht']}><DiagnosisPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-answer="Ganzer Raum / mehrere Räume"]')!);
    fireEvent.click(container.querySelector('[data-answer="Ja"]')!);
    fireEvent.click(getByRole('link', { name: /Sicherung fliegt raus/ }));
    expect(getByText(DIAG_TREES.find((t) => t.id === 'ls')!.nodes[0].question)).toBeTruthy();
    expect(container.textContent).toContain('Schritt 1 von');
  });

  it('Suche findet Fehlersuchen über Stichworte in den Fragen', () => {
    const { container, getByLabelText } = render(<MemoryRouter><DiagnosisPage /></MemoryRouter>);
    fireEvent.change(getByLabelText('Störung suchen'), { target: { value: 'Kartenschalter' } });
    expect(container.querySelector('[data-tree="licht"]')).not.toBeNull();
    expect(container.querySelector('[data-tree="motor"]')).toBeNull();
  });
});
