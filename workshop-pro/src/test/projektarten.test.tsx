import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { guidedSteps, KIND_SUBS, PROJECT_KINDS } from '../calc/projectWizard';
import { PICS } from '../modules/projectPics';
import ProjectsPage from '../modules/ProjectsPage';
import { projectStore, readDraft } from '../store/projects';
import { roomStore } from '../store/rooms';
import { GUIDES } from '../data/guides';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); roomStore.set([]); });

describe('Projektarten', () => {
  it('jede Art und Unterart hat ein Bild', () => {
    for (const k of PROJECT_KINDS) expect(PICS[k.id], k.id).toBeTruthy();
    for (const [k, subs] of Object.entries(KIND_SUBS)) for (const s of subs!) expect(PICS[`${k}:${s.id}`], `${k}:${s.id}`).toBeTruthy();
  });
  it('Möbel: Schrank führt über Korpus, Lochreihe und Zuschnitt', () => {
    const paths = guidedSteps({ kind: 'moebel', sub: 'korpus' }).map((s) => s.path);
    expect(paths.slice(0, 3)).toEqual(['/moebelbau', '/moebelbau?teil=beschlaege', '/zuschnitt']);
  });
  it('Elektrogerät reparieren: Fehlersuche, Klemmen & Aderendhülsen, Prüfung', () => {
    const paths = guidedSteps({ kind: 'reparatur', sub: 'geraet' }).map((s) => s.path);
    expect(paths).toEqual(expect.arrayContaining(['/diagnose', '/haustechnik?reiter=verbinden', '/pruefung']));
  });
  it('Elektro: Steckdose bringt Anleitung, Klemmen-Berater, Prüfung; Leitung bringt Leitungsberechnung', () => {
    const g = GUIDES.find((x) => x.id === 'steckdose')!;
    const st = guidedSteps({ kind: 'elektro', sub: 'steckdose', guide: { id: g.id, title: g.title, steps: g.steps.map((s) => s.title) } });
    expect(st.filter((s) => /freischalt/i.test(s.title)).length).toBe(1); // nicht doppelt
    expect(guidedSteps({ kind: 'elektro', sub: 'leitung' })[0].title).toBe('Freischalten und sichern');
    expect(st.map((s) => s.path)).toEqual(expect.arrayContaining(['/anleitungen?id=steckdose', '/haustechnik?reiter=verbinden', '/pruefung']));
    expect(guidedSteps({ kind: 'elektro', sub: 'leitung' }).some((s) => s.path === '/haustechnik?reiter=leitung')).toBe(true);
  });
  it('Trockenbau: Unterart bestimmt die Schritte', () => {
    expect(guidedSteps({ kind: 'trockenbau', sub: 'decke' })[0].title).toBe('Decke eingeben');
    expect(guidedSteps({ kind: 'trockenbau', sub: 'vorsatz' }).map((s) => s.title)).toContain('Unterkonstruktion stellen');
  });
});

describe('Konfigurator: Wand streichen', () => {
  it('Was? → Decke und Wände → Raum skizzieren → Maße → Projekt mit Farb-Schritten und Raum', () => {
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    expect(container.querySelectorAll('.pw-pic svg').length).toBe(PROJECT_KINDS.length);
    fireEvent.click(container.querySelector('[data-tile="streichen"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect((getByRole('button', { name: /Weiter/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(container.querySelector('[data-tile="beides"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Bereich
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Skizze
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Maße
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Fertig
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.kind).toBe('streichen');
    expect(p.room).toBeTruthy();
    expect(p.name).toMatch(/Wände und Decke streichen/);
    expect(p.tasks!.map((t) => t.action).filter(Boolean)).toEqual(['skizze', 'waende', 'decke']);
    fireEvent.click(container.querySelector('[data-next]')!);
    expect(readDraft<{ calcId: string }>('bau', { calcId: '' }).calcId).toBe('farbe');
  });

  it('Reparatur: „Elektrogerät“ zeigt keine Anleitungsliste, „Nach Anleitung“ schon', () => {
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="reparatur"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="geraet"]')!);
    expect(container.querySelector('[data-guide]')).toBeNull();
    fireEvent.click(container.querySelector('[data-tile="anleitung"]')!);
    expect(container.querySelector('[data-guide]')).not.toBeNull();
  });
});

describe('Konfigurator: Trockenbau', () => {
  it('fragt nach der Art und übernimmt sie', () => {
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="trockenbau"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="vorsatz"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.name).toBe('Vorsatzschale');
    expect(p.tasks![0].title).toBe('Vorsatzschale eingeben');
  });
});

describe('Konfigurator: Wand verkleiden (nur ein Bereich)', () => {
  it('Bereich mit Maßen, Beschreibung als Notiz, „Los“ übergibt die Maße an die Unterkonstruktion', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="verkleiden"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.change(getByLabelText('Bereich'), { target: { value: 'Eingang' } });
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.change(getByLabelText('Beschreibung'), { target: { value: 'Eingang mit Paneelen beplanken' } });
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.kind).toBe('verkleiden');
    expect(p.name).toBe('Eingang verkleiden');
    expect(p.notes).toBe('Eingang mit Paneelen beplanken');
    expect(p.zone).toMatchObject({ name: 'Eingang', width: 3000, height: 2500 });
    expect(p.tasks![0].path).toBe('/unterkonstruktion');
    fireEvent.click(container.querySelector('[data-next]')!);
    // eine Wand „Eingang“ mit den Maßen – ohne Beispiel-Tür
    expect(readDraft<{ walls?: unknown[] }>('unterkonstruktion', {}).walls).toEqual([{ id: 'wand-1', name: 'Eingang', width: 3000, height: 2500, openings: [] }]);
  });
  it('Raum: „nur ein Bereich“ verlangt einen Namen und setzt ihn vor den Projektnamen', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="raum"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="b-waende"]')!);
    fireEvent.click(container.querySelector('[data-tile="waende"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-scope="zone"]')!);
    expect((getByRole('button', { name: /Weiter/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(getByLabelText('Bereich'), { target: { value: 'Fensterwand' } });
    expect((getByRole('button', { name: /Weiter/ }) as HTMLButtonElement).disabled).toBe(false);
  });
});
