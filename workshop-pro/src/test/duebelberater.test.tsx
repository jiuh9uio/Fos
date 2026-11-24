import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WALLS } from '../data/fischerAnchors';
import { AnchorAdvisor } from '../modules/AnchorAdvisor';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('Dübel-Berater (Oberfläche)', () => {
  it('Wand wählen → Beispiel → Vorschläge mit Skizze → Einkleben → Datenblattwert prüfen', () => {
    const { container, getByRole, getByText, getByLabelText } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    expect(container.querySelectorAll('.pick')).toHaveLength(WALLS.length);
    fireEvent.click(getByRole('button', { name: 'Hohlstein / Lochziegel' }));
    fireEvent.click(getByRole('button', { name: 'Hängeschrank' }));
    expect(getByText('Das passt in deine Wand')).toBeTruthy();
    expect(container.querySelector('[data-product="duopower"]')).not.toBeNull();
    expect(container.querySelector('[data-product="sx-plus"]')).toBeNull();
    expect(container.querySelectorAll('.anchor-3d [data-mark]').length).toBeGreaterThanOrEqual(3);
    fireEvent.click(container.querySelector('[data-product="fis-sieb"]')!);
    expect(getByText('So wird eingeklebt')).toBeTruthy();
    expect(container.querySelector('[data-box="moertel"]')).not.toBeNull();
    const input = getByLabelText(/Empfohlene Last laut Datenblatt/) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '0,8' } });
    expect(container.textContent).toMatch(/Passt: Du nutzt \d+ % der empfohlenen Last/);
    fireEvent.change(input, { target: { value: '0,05' } });
    expect(container.textContent).toContain('Zu viel');
  });

  it('Holz: Schraube direkt, kein Datenblatt-Schritt', () => {
    const { container, getByRole } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Holz' }));
    expect(container.querySelector('[data-product="holzschraube"]')).not.toBeNull();
    expect(container.textContent).not.toContain('Trägt der Dübel das?');
    expect(container.querySelector('[data-box="duebel"]')).toBeNull();
  });
});
