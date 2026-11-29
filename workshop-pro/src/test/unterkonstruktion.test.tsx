import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BattenPage, { BATTEN_DEFAULTS, BATTEN_MODULE, sanitizeBattens } from '../modules/BattenPage';
import { shoppingStore } from '../store/shopping';
import { readDraft, writeDraft } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); });

const page = () => render(<MemoryRouter><BattenPage /></MemoryRouter>);

describe('Unterkonstruktion – Oberfläche', () => {
  it('Breite ändern → Skizze und Zuschnittliste, dann auf den Einkaufszettel', () => {
    const { container } = page();
    expect(container.querySelector('[data-sketch="survey"]')).not.toBeNull();
    fireEvent.change(screen.getByLabelText('Breite der Fläche'), { target: { value: '3600' } });
    const sketch = container.querySelector('[data-sketch="result"]')!;
    expect(sketch).not.toBeNull();
    expect(sketch.getAttribute('aria-label')).toMatch(/3\.?600 × 2\.?500/);
    expect(sketch.querySelectorAll('[data-piece="trag"]').length).toBeGreaterThan(5);
    expect(sketch.querySelectorAll('circle.bt-fix').length).toBeGreaterThan(10);
    const rows = container.querySelectorAll('[data-cutlist] tbody tr');
    expect(rows.length).toBeGreaterThan(0);
    // Breite 3600, Tür 1000 breit bei 1000 → rechts 3600 − 2000 − 48 = 1552
    expect(container.querySelector('[data-cutlist]')!.textContent).toMatch(/1\.?552 mm/);
    expect(container.querySelector('[data-bars]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Auf den Einkaufszettel/ }));
    const l = shoppingStore.get()[0];
    expect(l.source).toBe('Unterkonstruktion');
    expect(l.items.some((i) => i.group === 'Platten & Holz' && /^Latte 24 × 48 mm/.test(i.name))).toBe(true);
    expect(l.items.some((i) => i.group === 'Platten & Holz' && /Paneele/.test(i.name))).toBe(true);
    expect(l.items.some((i) => i.group === 'Schrauben, Dübel & Beschläge' && i.qty > 0)).toBe(true);
    expect(container.querySelector('[data-shopped]')).not.toBeNull();
  });
  it('Konterlattung zeigt zweite Lage; Holzwand ohne Dübel', () => {
    const { container } = page();
    fireEvent.click(screen.getByLabelText(/Mit Konterlattung/));
    expect(container.querySelectorAll('[data-piece="konter"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('circle.bt-screw').length).toBeGreaterThan(0);
    fireEvent.click(container.querySelector('[data-wall="holz"]')!);
    expect(container.textContent).toMatch(/kein Dübel nötig/);
  });
  it('Öffnung außerhalb der Fläche wird gemeldet', () => {
    page();
    fireEvent.change(screen.getByLabelText('Abstand links Öffnung 1'), { target: { value: '2500' } });
    expect(screen.getAllByRole('alert')[0].textContent).toMatch(/außerhalb/);
    expect(document.querySelector('[data-cutlist]')).toBeNull();
  });
  it('übernimmt einen Entwurf { width, height, openings } aus dem Projekt', () => {
    writeDraft(BATTEN_MODULE, { width: 4200, height: 2600, openings: [{ kind: 'fenster', width: 1200, height: 1000, x: 1500, y: 900 }] });
    const { container } = page();
    expect((screen.getByLabelText('Breite der Fläche') as HTMLInputElement).value).toBe('4200');
    expect(container.querySelectorAll('[data-opening]')).toHaveLength(1);
    expect((screen.getByLabelText('Art der Öffnung 1') as HTMLSelectElement).value).toBe('fenster');
    expect(container.querySelector('[data-cutlist]')).not.toBeNull();
  });
  it('sanitize: Teilobjekt behält Standardwerte', () => {
    const d = BATTEN_DEFAULTS;
    expect(sanitizeBattens({}, d)).toEqual(d);
    const s = sanitizeBattens({ width: 2000 }, d);
    expect(s.walls).toHaveLength(1);
    expect(s.walls[0].width).toBe(2000);
    expect(s.spacing).toBe(d.spacing);
    expect(s.walls[0].openings).toEqual(d.walls[0].openings);
    expect(d.walls[0].width).toBe(3000); // Standardwerte unverändert
  });
  it('sanitize: alter Stand mit width/height/openings wird zu Wand 1', () => {
    const old = { width: 4000, height: 2700, openings: [{ id: 'x', kind: 'fenster', width: 800, height: 900, x: 500, y: 1000 }], spacing: 400, panelDir: 'waagerecht' };
    const s = sanitizeBattens(old, BATTEN_DEFAULTS);
    expect(s.walls).toEqual([{ id: 'wand-1', name: 'Wand 1', width: 4000, height: 2700, openings: [{ id: 'x', kind: 'fenster', width: 800, height: 900, x: 500, y: 1000 }] }]);
    expect(s.spacing).toBe(400);
    expect(s.panelDir).toBe('waagerecht');
    expect('width' in s).toBe(false);
  });
  it('sanitize: mehrere Wände mit Anschluss; Maße auf oberster Ebene überschreiben Wand 1', () => {
    const raw = {
      walls: [
        { id: 'a', name: 'Fensterwand', width: 3000, height: 2500, openings: [], join: 'aussen' },
        { id: 'b', name: 'Tür', width: 2000, height: 2500, openings: [], join: 'aussen' },
        { id: 'b', width: 1000, height: 2500, join: 'quatsch' },
        { id: 'd', name: 'D', width: 1500, height: 2500, openings: [], join: 'getrennt' },
        null,
      ],
      width: 3300,
    };
    const s = sanitizeBattens(raw, BATTEN_DEFAULTS);
    expect(s.walls).toHaveLength(4);
    expect(s.walls[0]).toMatchObject({ id: 'a', name: 'Fensterwand', width: 3300 });
    expect(s.walls[0].join).toBeUndefined();
    expect(s.walls.map((w) => w.join)).toEqual([undefined, 'aussen', 'innen', 'getrennt']);
    expect(new Set(s.walls.map((w) => w.id)).size).toBe(4);
    expect(s.walls[2].name).toBe('Wand 3');
  });
});

describe('Unterkonstruktion – mehrere Wände', () => {
  it('Wand hinzufügen (Höhe übernommen), Anschluss wählen, alles wird summiert und gespeichert', () => {
    const { container } = page();
    const piecesOne = Number(/(\d+) Stück/.exec(screen.getByText('Zuzuschneidende Lattenstücke').parentElement!.textContent!)![1]);
    fireEvent.change(screen.getByLabelText('Höhe der Fläche'), { target: { value: '2600' } });
    fireEvent.click(screen.getByRole('button', { name: /^Wand$/ }));
    expect(container.querySelectorAll('[data-wall-tab]')).toHaveLength(2);
    // neue Wand ist gewählt: Höhe übernommen, keine Öffnungen
    expect((screen.getByLabelText('Höhe der Fläche') as HTMLInputElement).value).toBe('2600');
    expect(container.querySelectorAll('[data-opening]')).toHaveLength(0);
    expect((screen.getByLabelText('Name der Wand') as HTMLInputElement).value).toBe('Wand 2');
    expect(container.querySelector('[data-join="innen"]')!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(container.querySelector('[data-join="aussen"]')!);
    expect(container.querySelector('[data-join="aussen"]')!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(screen.getByLabelText('Name der Wand'), { target: { value: 'Fensterseite' } });
    // Ergebnis: Zuschnitt je Wand + Summe, 3D-Skizze mit zwei Wänden
    expect(container.querySelectorAll('[data-cut-wall="0"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-cut-wall="1"]').length).toBeGreaterThan(0);
    expect(container.querySelector('[data-cutlist]')!.textContent).toMatch(/Fensterseite/);
    expect(container.querySelector('[data-cutlist-total]')).not.toBeNull();
    const piecesTwo = Number(/(\d+) Stück/.exec(screen.getByText('Zuzuschneidende Lattenstücke').parentElement!.textContent!)![1]);
    expect(piecesTwo).toBeGreaterThan(piecesOne);
    const total = [...container.querySelectorAll('[data-cutlist-total] tbody tr')].reduce((a, tr) => a + Number(/(\d+) ×/.exec(tr.textContent!)![1]), 0);
    expect(total).toBe(piecesTwo);
    const cutsInBars = [...container.querySelectorAll('[data-bars] .bt-cut')].length;
    expect(cutsInBars).toBe(piecesTwo);
    const r3 = container.querySelector('[data-3d="result"]')!;
    expect(r3.querySelectorAll('[data-wall3d]')).toHaveLength(2);
    expect(container.querySelector('[data-3d="survey"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-sketch="result"]')).toHaveLength(2);
    expect(container.textContent).toMatch(/eigenen Randlatten/);
    // gespeichert
    const st = readDraft<{ walls: unknown[] }>(BATTEN_MODULE, { walls: [] });
    expect(st.walls[1]).toMatchObject({ name: 'Fensterseite', join: 'aussen', height: 2600 });
  });
  it('Duplizieren und Entfernen (nicht die letzte Wand)', () => {
    const { container } = page();
    const remove = screen.getByRole('button', { name: /Entfernen/ });
    expect((remove as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Duplizieren/ }));
    expect(container.querySelectorAll('[data-wall-tab]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-opening]')).toHaveLength(1);
    expect((screen.getByLabelText('Name der Wand') as HTMLInputElement).value).toBe('Wand 1 (Kopie)');
    fireEvent.click(screen.getByRole('button', { name: /Entfernen/ }));
    expect(container.querySelectorAll('[data-wall-tab]')).toHaveLength(1);
    expect((screen.getByRole('button', { name: /Entfernen/ }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('Fehler einer Wand nennen die Wand', () => {
    const { container } = page();
    fireEvent.click(screen.getByRole('button', { name: /^Wand$/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Fenster$/ }));
    fireEvent.change(screen.getByLabelText('Abstand links Öffnung 1'), { target: { value: '2500' } });
    expect(screen.getAllByRole('alert')[0].textContent).toMatch(/Wand 2: Fenster 1 liegt/);
    expect(container.querySelector('[data-cutlist]')).toBeNull();
  });
});
