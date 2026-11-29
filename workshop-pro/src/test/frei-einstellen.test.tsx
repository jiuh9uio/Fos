import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CabinetPage from '../modules/CabinetPage';
import { DrawerTab, FittingsTab } from '../modules/FurnitureDetails';

afterEach(() => { cleanup(); localStorage.clear(); });
const type = (el: Element, v: string) => { fireEvent.change(el, { target: { value: v } }); fireEvent.blur(el); };

describe('Frei einstellen statt nur automatisch', () => {
  it('Korpus: Fachböden einzeln setzen, einen löschen, zurück auf automatisch', () => {
    const { container, getByRole, getByLabelText, queryByLabelText } = render(<MemoryRouter><CabinetPage /></MemoryRouter>);
    expect(container.querySelectorAll('[data-part="fachboden"]').length).toBe(4);
    fireEvent.click(container.querySelector('[data-poslist-start="fachboeden"]')!);
    expect(getByLabelText('Lage Fachboden 4')).toBeTruthy();
    fireEvent.click(getByRole('button', { name: 'Fachboden 4 entfernen' }));
    expect(container.querySelectorAll('[data-part="fachboden"]').length).toBe(3);
    fireEvent.click(getByRole('button', { name: /Fachboden in die größte Lücke/ }));
    expect(container.querySelectorAll('[data-part="fachboden"]').length).toBe(4);
    fireEvent.click(getByRole('button', { name: 'Wieder automatisch verteilen' }));
    expect(queryByLabelText('Lage Fachboden 1')).toBeNull();
  });
  it('Korpus: ungleiche Türbreiten', () => {
    const { container, getByLabelText } = render(<MemoryRouter><CabinetPage /></MemoryRouter>);
    type(getByLabelText('Türbreite 1'), '300');
    const doors = [...container.querySelectorAll('[data-door]')].map((d) => Number(d.getAttribute('width')));
    expect(doors[0]).toBe(300);
    expect(doors[1]).toBeCloseTo(800 - 4 - 3 - 300);
  });
  it('Scharniere einzeln setzen', () => {
    const { container, getByLabelText, getByText } = render(<MemoryRouter><FittingsTab /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-poslist-start="scharniere"]')!);
    type(getByLabelText('Lage Scharnier 1'), '150');
    expect(getByText(/einzeln gesetzt$/)).toBeTruthy();
    expect(container.textContent).toMatch(/Türunterkante:\s*150 ·/);
  });
  it('Schubkasten: unterste Blende höher', () => {
    const { getByLabelText, container } = render(<MemoryRouter><DrawerTab /></MemoryRouter>);
    type(getByLabelText('Blende 1'), '300');
    expect(container.textContent).toMatch(/abgestuft: 300 \/ 205 \/ 205/);
  });
});
