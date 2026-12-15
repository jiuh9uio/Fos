import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProjectsPage from '../modules/ProjectsPage';
import { projectStore, readDraft } from '../store/projects';
import { roomStore } from '../store/rooms';

afterEach(() => { cleanup(); localStorage.clear(); projectStore.set([]); roomStore.set([]); });

const open = () => {
  const v = render(<MemoryRouter initialEntries={['/projekte?neu=1']}><ProjectsPage /></MemoryRouter>);
  const q = (sel: string) => v.container.querySelector(sel) as HTMLElement;
  return { v, q };
};

describe('Neues Projekt: einfach hinschreiben, was man vorhat', () => {
  it('Rohr verkleiden mit Maßen → Koffer-Maße vorausgefüllt, Beschreibung als Notiz', () => {
    const { v, q } = open();
    fireEvent.change(v.getByLabelText('Was hast du vor?'), { target: { value: 'Im Bad das Abwasserrohr verkleiden, 30 x 25 cm, 2,5 m hoch' } });
    expect(q('[data-wish-hit="koffer"]')).not.toBeNull();
    fireEvent.click(q('[data-wish-hit="koffer"]'));
    expect(q('[data-wish-ok]')).not.toBeNull();
    fireEvent.click(v.getByRole('button', { name: /Weiter/ }));
    expect((v.getByLabelText('Breite des Koffers') as HTMLInputElement).value).toMatch(/300/);
    fireEvent.click(v.getByRole('button', { name: /Weiter/ }));
    fireEvent.click(v.getByRole('button', { name: /Projekt anlegen/ }));
    const p = projectStore.get()[0];
    expect(p.notes).toContain('Abwasserrohr');
    expect(readDraft<{ width: number; depth: number; length: number }>('verkofferung', { width: 0, depth: 0, length: 0 })).toMatchObject({ width: 300, depth: 250, length: 2500 });
  });
  it('Raum renovieren: erkannte Arbeiten sind vorausgewählt', () => {
    const { v, q } = open();
    fireEvent.change(v.getByLabelText('Was hast du vor?'), { target: { value: 'Schlafzimmer: neues Laminat und Wände streichen' } });
    fireEvent.click(q('[data-wish-hit="raum"]'));
    expect(q('[data-tile="g-raum"]').getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-tile="raum"]').getAttribute('aria-pressed')).toBe('true');
  });
  it('nichts erkannt → ehrlicher Hinweis, Auswahl bleibt möglich', () => {
    const { v, q } = open();
    fireEvent.change(v.getByLabelText('Was hast du vor?'), { target: { value: 'Irgendwas Neues machen' } });
    expect(q('[data-wish-none]')).not.toBeNull();
    expect(q('[data-tile="g-holz"]')).not.toBeNull();
  });
});
