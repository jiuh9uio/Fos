import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BattenPage from '../modules/BattenPage';
import { readDraft } from '../store/projects';
import { shoppingStore } from '../store/shopping';

afterEach(() => { cleanup(); localStorage.clear(); shoppingStore.set([]); });
type D = { material: string; section: string; fixCount: number; stocks: number[]; walls: { positions?: number[]; spacing?: number }[] };
const draft = () => readDraft<D>('unterkonstruktion', {} as D);

describe('Unterkonstruktion individuell anpassen', () => {
  it('Material wechseln: CD-Profil 60 × 27 mit eigenen Lieferlängen; Einkauf heißt „CD-Profil“', () => {
    const { container, getByRole } = render(<MemoryRouter><BattenPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-material="stahl"]')!);
    expect(draft()).toMatchObject({ material: 'stahl', section: 'cd60', stocks: [2600, 3000, 4000] });
    fireEvent.click(getByRole('button', { name: /Einkaufszettel/ }));
    expect(shoppingStore.get()[0].items.some((i) => i.name.startsWith('CD-Profil 27 × 60 mm'))).toBe(true);
  });
  it('Alu: Maß laut Hersteller eintragen', () => {
    const { container, getByLabelText } = render(<MemoryRouter><BattenPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-material="alu"]')!);
    expect((getByLabelText('Lattenquerschnitt') as HTMLSelectElement).value).toBe('eigen');
    expect(getByLabelText('Lattendicke')).toBeTruthy();
  });
  it('Befestigungen je Latte mit Plus/Minus, zurück auf automatisch', () => {
    const { getByRole, container } = render(<MemoryRouter><BattenPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Mehr Befestigungen' }));
    const n = draft().fixCount;
    expect(n).toBeGreaterThanOrEqual(3);
    fireEvent.click(getByRole('button', { name: 'Mehr Befestigungen' }));
    expect(draft().fixCount).toBe(n + 1);
    fireEvent.click(getByRole('button', { name: 'Automatisch' }));
    expect(draft().fixCount).toBe(0);
    expect(container.querySelector('[data-fixcount]')!.textContent).toContain('auto');
  });
  it('Latten einzeln setzen: Lagen übernehmen, eine entfernen, Abstand nur für diese Wand', () => {
    const { container, getByRole, getByLabelText } = render(<MemoryRouter><BattenPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-own-start]')!);
    const before = draft().walls[0].positions!.length;
    expect(before).toBeGreaterThan(2);
    fireEvent.click(getByRole('button', { name: 'Latte 2 entfernen' }));
    expect(draft().walls[0].positions!.length).toBe(before - 1);
    fireEvent.click(getByRole('button', { name: /Wieder automatisch verteilen/ }));
    expect(draft().walls[0].positions).toBeUndefined();
    fireEvent.change(getByLabelText('Lattenabstand dieser Wand'), { target: { value: '300' } });
    expect(draft().walls[0].spacing).toBe(300);
  });
});

describe('Gewicht und Befestigungs-Check', () => {
  it('Gipskarton 12,5 mm gewählt, Datenblattwert zu klein → Warnung „zu wenig“ mit Mindestanzahl; mehr Befestigungen → passt', () => {
    const { container, getByLabelText } = render(<MemoryRouter><BattenPage /></MemoryRouter>);
    fireEvent.change(getByLabelText('Verkleidung für das Gewicht'), { target: { value: 'gipskarton' } });
    expect(container.querySelector('[data-fixcheck="unbekannt"]')).not.toBeNull();
    fireEvent.change(getByLabelText('Zulässige Last je Befestigung'), { target: { value: '0,01' } });
    expect(container.querySelector('[data-fixcheck="zuwenig"]')!.textContent).toMatch(/Mindestens \d+ Befestigungen/);
    fireEvent.change(getByLabelText('Zulässige Last je Befestigung'), { target: { value: '1' } });
    expect(container.querySelector('[data-fixcheck="ok"]')).not.toBeNull();
  });
});
