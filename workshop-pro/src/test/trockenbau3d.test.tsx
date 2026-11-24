import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DRYWALL_DEFAULTS, studPositions, type WallElement } from '../calc/drywall';
import DrywallPage from '../modules/DrywallPage';
import { Ceiling3D, Wall3D } from '../ui/Dry3D';

afterEach(() => { cleanup(); localStorage.clear(); });
const wall: WallElement = { id: 'w', kind: 'wand', name: 'Wand', length: 4000, height: 2500, sides: 2, layers: 1, doors: [], insulation: true };

describe('Räumliche Trockenbau-Skizze', () => {
  it('zeigt Maße und Ständerzahl; sichtbar sind nur Ständer im offenen Teil', () => {
    const studs = studPositions(4000, 625);
    const { container } = render(<Wall3D e={wall} studs={studs} boardWidth={1250} spacing={625} />);
    const text = container.textContent ?? '';
    expect(text).toContain('Länge 4 m');
    expect(text).toContain('Höhe 2,5 m');
    expect(text).toContain(`${studs.length} Ständer`);
    const shown = container.querySelectorAll('[data-stud3d]').length;
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(studs.length);
  });
  it('Tür und Decke werden gezeichnet', () => {
    const a = render(<Wall3D e={{ ...wall, doors: [{ width: 885, height: 2010 }] }} boardWidth={1250} spacing={625} />);
    expect(a.container.querySelectorAll('[data-door3d]')).toHaveLength(1);
    const b = render(<Ceiling3D e={{ id: 'd', kind: 'decke', name: 'Decke', length: 5000, width: 4000, layers: 1 }} s={DRYWALL_DEFAULTS} />);
    expect(b.container.querySelectorAll('[data-main3d]')).toHaveLength(5);
    expect(b.container.querySelectorAll('[data-carrier3d]')).toHaveLength(11);
    expect(b.container.textContent).toContain('Breite 4 m');
  });
  it('Seite führt in Schritten: erst Bauteil wählen, dann Maße, Platten, Einkaufsliste', () => {
    const { container, getByRole, getByText } = render(<MemoryRouter><DrywallPage /></MemoryRouter>);
    expect(getByText('Was baust du?')).toBeTruthy();
    expect(container.querySelector('.shop-card')).toBeNull();
    fireEvent.click(getByRole('button', { name: 'Abgehängte Decke' }));
    expect(getByText(/Maße eintragen/)).toBeTruthy();
    expect(getByText('Platten wählen')).toBeTruthy();
    expect(container.querySelector('.shop-card')).not.toBeNull();
    expect(container.querySelector('.d3 [data-main3d]')).not.toBeNull();
  });
});
