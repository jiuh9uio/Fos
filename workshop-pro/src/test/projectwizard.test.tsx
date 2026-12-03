import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { draftsFor, guidedSteps, roomFigures, type RoomSpec } from '../calc/projectWizard';
import ProjectsPage from '../modules/ProjectsPage';
import { projectStore, readDraft } from '../store/projects';
import { roomStore } from '../store/rooms';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); roomStore.set([]); });
const rect = (w: number, h: number): RoomSpec['plan'] => ({ rooms: [{ id: 'r', name: 'Raum', x: 0, y: 0, w, h }], cutouts: [] });

describe('Projekt-Konfigurator: Logik', () => {
  it('Raum 4,5 × 3,6 m, 2,5 m hoch, Tür 0,9 × 2,0 und Fenster 1,2 × 1,2: alle Flächen', () => {
    const f = roomFigures({ plan: rect(4500, 3600), height: 2500, openings: [{ id: 'a', kind: 'tuer', w: 900, h: 2000, count: 1 }, { id: 'b', kind: 'fenster', w: 1200, h: 1200, count: 1 }] });
    expect(f.floor).toBeCloseTo(16.2, 9);
    expect(f.perimeter).toBeCloseTo(16.2, 9);
    expect(f.wallGross).toBeCloseTo(40.5, 9);
    expect(f.openingArea).toBeCloseTo(1.8 + 1.44, 9);
    expect(f.wall).toBeCloseTo(40.5 - 3.24, 9);
    expect(f.doorWidth).toBeCloseTo(0.9, 9);
    expect(f.openingWidth).toBeCloseTo(2.1, 9);
    expect(f.rectangular).toBe(true);
  });

  it('L-Form: Umfang zählt die Innenecke mit, Fläche ohne Aussparung', () => {
    const f = roomFigures({ plan: { rooms: [{ id: 'r', name: 'R', x: 0, y: 0, w: 4800, h: 3600 }], cutouts: [{ id: 'c', name: 'E', x: 3600, y: 2400, w: 1200, h: 1200 }] }, height: 2500, openings: [] });
    expect(f.floor).toBeCloseTo(4.8 * 3.6 - 1.44, 9);
    expect(f.perimeter).toBeCloseTo(2 * (4.8 + 3.6), 9);
    expect(f.rectangular).toBe(false);
    expect(() => roomFigures({ plan: rect(1000, 1000), height: 2500, openings: [{ id: 'x', kind: 'tuer', w: 900, h: 2000, count: 5 }] })).toThrow(/größer|breiter/);
  });

  it('Schritte: Raum mit Boden und Wänden – Skizze, Boden, Wandfarbe, Einkauf, Vorbereiten, Ausführen', () => {
    const s = guidedSteps({ kind: 'raum', works: ['boden', 'waende'] });
    expect(s.map((x) => x.title)).toEqual(['Raum skizziert', 'Boden planen', 'Wandfarbe berechnen', 'Material einkaufen', 'Raum vorbereiten', 'Ausführen und abnehmen']);
    expect(guidedSteps({ kind: 'technik', sub: 'elektro' }).some((x) => x.path === '/elektro?reiter=pruefung')).toBe(true);
    expect(guidedSteps({ kind: 'reparatur', guide: { id: 'siphon', title: 'Siphon tauschen', steps: ['Wasser auffangen', 'Siphon lösen'] } }).map((x) => x.title)).toContain('Siphon lösen');
  });

  it('Übergabe an die Rechner: Wandfläche in Farbe, Plan in den Bodenplaner, Tapete ohne Öffnungsbreiten', () => {
    const room: RoomSpec = { plan: rect(4500, 3600), height: 2500, openings: [{ id: 'a', kind: 'tuer', w: 900, h: 2000, count: 1 }] };
    const store: Record<string, unknown> = { bau: { calcId: 'beton', values: { beton: { l: 4 } } } };
    const read = (m: string) => store[m];
    const [[id, d]] = draftsFor('waende', room, read);
    expect(id).toBe('bau');
    expect(d).toMatchObject({ calcId: 'farbe', values: { beton: { l: 4 }, farbe: { a: 38.7 } } });
    const boden = draftsFor('boden', room, read);
    expect(boden.map((x) => x[0])).toEqual(['boden-planer', 'boden']);
    expect((boden[0][1] as { plan: unknown }).plan).toEqual(room.plan);
    expect(draftsFor('tapete', room, read)[0][1]).toMatchObject({ calcId: 'tapete', values: { tapete: { u: 15.3, h: 2.5 } } });
    expect(draftsFor('sockel', room, read)[0][1]).toMatchObject({ values: { sockel: { u: 16.2, t: 0.9 } } });
    expect(draftsFor('abhaengen', room, read)[0][1]).toMatchObject({ elements: [{ kind: 'decke', length: 4500, width: 3600 }] });
  });
});

function Where() { const l = useLocation(); return <span data-where>{l.pathname}{l.search}</span>; }

describe('Projekt-Konfigurator: Ablauf', () => {
  it('Raum anlegen: Art → Arbeiten → Bereich → Skizze → Maße → Projekt; „Los“ trägt die Wandfläche in den Farbrechner ein', () => {
    const { container, getByRole, getByText } = render(
      <MemoryRouter initialEntries={['/projekte?neu=1']}><Routes><Route path="/projekte" element={<ProjectsPage />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>,
    );
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
    fireEvent.click(container.querySelector('[data-tile="raum"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    // zuerst: was wird saniert?
    expect(container.querySelector('[data-step="arbeiten"]')).not.toBeNull();
    expect((getByRole('button', { name: /Weiter/ }) as HTMLButtonElement).disabled).toBe(true); // erst etwas auswählen
    fireEvent.click(container.querySelector('[data-tile="b-waende"]')!);
    fireEvent.click(container.querySelector('[data-tile="waende"]')!);
    fireEvent.click(container.querySelector('[data-tile="b-boden"]')!);
    fireEvent.click(container.querySelector('[data-tile="boden"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-step="bereich"]')).not.toBeNull(); // ganzer Raum ist vorgewählt
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-step="skizze"]')).not.toBeNull();
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-figs]')!.textContent).toContain('16,2 m²');
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.kind).toBe('raum');
    expect(p.tasks![0]).toMatchObject({ title: 'Raum skizziert', status: 'erledigt' });
    expect(getByText('So geht es weiter – Raum renovieren')).toBeTruthy();
    // Reihenfolge der Auswahl: zuerst Wände, dann Boden
    fireEvent.click(container.querySelector('[data-next]')!);
    expect(container.querySelector('[data-where]')!.textContent).toBe('/bau');
    expect(readDraft<{ calcId: string; values: Record<string, Record<string, number>> }>('bau', { calcId: '', values: {} })).toMatchObject({ calcId: 'farbe', values: { farbe: { a: 37.26 } } });
    expect(projectStore.get()[0].tasks![1].status).toBe('laeuft');
  });

  it('Raum nur mit Ausstattung (Türen, Silikon): ohne Vermessen direkt zum Projekt', () => {
    const { container, getByRole } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="g-raum"]')!);
    fireEvent.click(container.querySelector('[data-tile="raum"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(container.querySelector('[data-tile="b-oeffnungen"]')!);
    expect((getByRole('button', { name: /Weiter/ }) as HTMLButtonElement).disabled).toBe(true); // Nachfrage: was an Türen/Fenstern?
    fireEvent.click(container.querySelector('[data-tile="tueren"]')!);
    fireEvent.click(container.querySelector('[data-tile="b-bad"]')!); // nur eine Arbeit – direkt gewählt
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-step="fertig"]')).not.toBeNull();
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.room).toBeUndefined();
    expect(p.tasks!.map((t) => t.title).slice(0, 2)).toEqual(['Türen einstellen oder tauschen', 'Silikonfugen erneuern']);
  });

  it('Holz → Regal: Maße im Assistenten, Teile landen automatisch im Plattenzuschnitt', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-tile="g-holz"]')!);
    fireEvent.click(container.querySelector('[data-tile="regal"]')!);
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    expect(container.querySelector('[data-moebel-masse]')).not.toBeNull();
    fireEvent.change(getByLabelText('Breite des Möbels'), { target: { value: '900' } });
    fireEvent.change(getByLabelText('Fachböden'), { target: { value: '3' } });
    fireEvent.click(getByRole('button', { name: /Weiter/ }));
    fireEvent.click(getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.name).toBe('Regal');
    expect(p.tasks!.map((t) => t.path)).toEqual(['/moebelbau', '/zuschnitt', '/einkauf', '/bohren', undefined]);
    expect(readDraft<{ width: number; doors: number }>('moebelbau', { width: 0, doors: -1 })).toMatchObject({ width: 900, doors: 0 });
    const panel = readDraft<{ parts: { name: string; qty: number }[] }>('zuschnitt-platte', { parts: [] });
    expect(panel.parts.length).toBeGreaterThan(0);
    expect(panel.parts.some((x) => /Fachboden/.test(x.name) && x.qty === 3)).toBe(true);
  });
});
