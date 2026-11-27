import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BattenPage, { BATTEN_DEFAULTS, BATTEN_MODULE, sanitizeBattens } from '../modules/BattenPage';
import { shoppingStore } from '../store/shopping';
import { writeDraft } from '../store/projects';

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
    expect(s.width).toBe(2000);
    expect(s.spacing).toBe(d.spacing);
    expect(s.openings).toEqual(d.openings);
  });
});
