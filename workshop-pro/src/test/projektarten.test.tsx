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
    expect(paths).toEqual(expect.arrayContaining(['/diagnose', '/elektro?reiter=verbinden', '/elektro?reiter=pruefung']));
  });
  it('Elektro: Steckdose bringt Anleitung, Klemmen-Berater, Prüfung; Leitung bringt Leitungsberechnung', () => {
    const g = GUIDES.find((x) => x.id === 'steckdose')!;
    const st = guidedSteps({ kind: 'elektro', sub: 'steckdose', guide: { id: g.id, title: g.title, steps: g.steps.map((s) => s.title) } });
    expect(st.filter((s) => /freischalt/i.test(s.title)).length).toBe(1); // nicht doppelt
    expect(guidedSteps({ kind: 'elektro', sub: 'leitung' })[0].title).toBe('Freischalten und sichern');
    expect(st.map((s) => s.path)).toEqual(expect.arrayContaining(['/anleitungen?id=steckdose', '/elektro?reiter=verbinden', '/elektro?reiter=pruefung']));
    expect(guidedSteps({ kind: 'elektro', sub: 'leitung' }).some((s) => s.path === '/elektro?reiter=leitung')).toBe(true);
  });
  it('Trockenbau: Unterart bestimmt die Schritte', () => {
    expect(guidedSteps({ kind: 'trockenbau', sub: 'decke' })[0].title).toBe('Decke eingeben');
    expect(guidedSteps({ kind: 'trockenbau', sub: 'vorsatz' }).map((s) => s.title)).toContain('Unterkonstruktion stellen');
  });
});

describe('Konfigurator: Wände und Decke streichen (unter Raum renovieren)', () => {
  it('Raum → Wände streichen + Decke streichen → Skizze → Maße → Projekt mit Farb-Schritten', () => {
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    // nur die Projektarten, die sich nicht überschneiden
    // Einstieg nach Gewerk
    expect([...container.querySelectorAll('[data-tile^="g-"]')].map((x) => x.getAttribute('data-tile'))).toEqual(['g-raum', 'g-holz', 'g-metall', 'g-sanitaer', 'g-heizung', 'g-elektro', 'g-aussen', 'g-sonst']);
    expect(container.querySelector('[data-tile="streichen"]')).toBeNull();
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
    fireEvent.click(container.querySelector('[data-tile="raum"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="b-waende"]')!);
    fireEvent.click(container.querySelector('[data-tile="waende"]')!);
    fireEvent.click(container.querySelector('[data-tile="b-decke"]')!);
    fireEvent.click(container.querySelector('[data-tile="decke"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Bereich
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Skizze
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Maße
    fireEvent.click(getByRole('button', { name: /Weiter/ })); // Fertig
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.kind).toBe('raum');
    expect(p.room).toBeTruthy();
    expect(p.tasks!.map((t) => t.action).filter(Boolean)).toEqual(['skizze', 'waende', 'decke']);
    fireEvent.click(container.querySelector('[data-next]')!);
    expect(readDraft<{ calcId: string }>('bau', { calcId: '' }).calcId).toBe('farbe');
  });

  it('Reparatur: „Elektrogerät“ zeigt keine Anleitungsliste, „Nach Anleitung“ schon', () => {
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    // Elektro → Gerät reparieren: keine Anleitungsliste; Sanitär → nur Sanitär-Anleitungen
    fireEvent.click(container.querySelector('[data-tile="g-elektro"]')!);
    fireEvent.click(container.querySelector('[data-tile="geraet"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-guide]')).toBeNull();
    fireEvent.click(getByRole('button', { name: /Zurück/ }));
    fireEvent.click(container.querySelector('[data-tile="g-sanitaer"]')!);
    fireEvent.click(container.querySelector('[data-tile="sanitaer-reparatur"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-guide="silikonfuge"]')).not.toBeNull();
    expect(container.querySelector('[data-guide="steckdose"]')).toBeNull();
  });
});

describe('Konfigurator: Trockenbau im Raum', () => {
  it('Wände → Vorsatzschale wird ein eigener Schritt', () => {
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
    fireEvent.click(container.querySelector('[data-tile="raum"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="b-waende"]')!);
    fireEvent.click(container.querySelector('[data-tile="vorsatz"]')!);
    for (let i = 0; i < 4; i++) fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.tasks!.map((t) => t.title)).toContain('Vorsatzschale planen');
  });
});

describe('Konfigurator: Wand verkleiden (nur ein Bereich)', () => {
  it('Bereich mit Maßen, Beschreibung als Notiz, „Los“ übergibt die Maße an die Unterkonstruktion', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
    fireEvent.click(container.querySelector('[data-tile="verkleiden-innen"]')!);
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
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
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

describe('Konfigurator: Elektro im Raum', () => {
  it('Raum → Elektro → Steckdosen/Schalter zählen, Preisklasse, Farbe → Stückliste landet im Einkauf des Projekts', async () => {
    const { shoppingStore } = await import('../store/shopping');
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
    fireEvent.click(container.querySelector('[data-tile="raum"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="b-elektro"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-step="elektro"]')).not.toBeNull();
    expect((getByRole('button', { name: /Weiter/ }) as HTMLButtonElement).disabled).toBe(true); // noch nichts gewählt
    fireEvent.click(getByRole('button', { name: 'Doppelsteckdose mehr' }));
    fireEvent.click(getByRole('button', { name: 'Doppelsteckdose mehr' }));
    fireEvent.click(getByRole('button', { name: 'Wechselschaltung mehr' }));
    fireEvent.click(container.querySelector('[data-tier="hochwertig"]')!);
    fireEvent.change(container.querySelector('[data-elektro] select')!, { target: { value: 'Anthrazit' } });
    expect(container.querySelector('[data-ek-bom]')!.textContent).toContain('4 Stück Steckdose mit Schutzkontakt');
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.elektro).toMatchObject({ tier: 'hochwertig', color: 'Anthrazit', items: { steckdose2: 2, wechsel: 1 } });
    const list = shoppingStore.get().find((l) => l.projectId === p.id)!;
    expect(list.source).toBe('Elektro');
    expect(list.items.find((i) => i.name.startsWith('Abdeckrahmen 2-fach'))!.qty).toBe(2);
    expect(list.items[0].detail).toContain('Hochwertig · Anthrazit');
  });
});
