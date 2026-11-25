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
    expect(container.querySelectorAll('.anchor-detail [data-mark]').length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector('[data-lever3d]')).not.toBeNull();
    expect(container.textContent).toContain('Oben zieht es aus der Wand');
    fireEvent.click(container.querySelector('[data-product="fis-sieb"]')!);
    expect(getByText('So wird eingeklebt')).toBeTruthy();
    expect(container.querySelector('[data-box="moertel"]')).not.toBeNull();
    fireEvent.click(container.querySelector('[data-product="duopower"]')!);
    expect(getByText('Größe, Bohrer und Schraube')).toBeTruthy();
    fireEvent.click(getByRole('button', { name: '10 × 50' }));
    expect(container.textContent).toContain('Ø 10 mm');
    expect(container.textContent).toContain('mindestens 60 mm tief');
    const input = getByLabelText(/Empfohlene Last laut Datenblatt/) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '0,8' } });
    expect(container.textContent).toMatch(/Passt: Du nutzt \d+ % der empfohlenen Last/);
    fireEvent.change(input, { target: { value: '0,05' } });
    expect(container.textContent).toContain('Zu viel');
  }, 30_000);

  it('Ausladung ändern verändert den Zug; „Ganz vorn“ verdoppelt ihn', () => {
    const { container, getByRole } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Beton' }));
    fireEvent.click(getByRole('button', { name: 'Wandregal' }));
    const zug = () => container.querySelector('[data-lever3d]')!.textContent!.match(/Oben zieht es aus der Wand: ([\d,]+) kg/)![1];
    const before = zug();
    fireEvent.click(getByRole('button', { name: 'Ganz vorn' }));
    expect(parseFloat(zug().replace(',', '.'))).toBeCloseTo(2 * parseFloat(before.replace(',', '.')), 0);
    fireEvent.click(getByRole('button', { name: 'Hängt an der Decke' }));
    expect(container.querySelector('[data-lever3d]')).toBeNull();
    expect(container.textContent).toContain('Über Kopf');
  });

  it('Holz: Schraube direkt, kein Datenblatt-Schritt', () => {
    const { container, getByRole } = render(<MemoryRouter><AnchorAdvisor /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: 'Holz' }));
    expect(container.querySelector('[data-product="holzschraube"]')).not.toBeNull();
    expect(container.textContent).not.toContain('Trägt der Dübel das?');
    expect(container.querySelector('[data-box="duebel"]')).toBeNull();
  });
});
