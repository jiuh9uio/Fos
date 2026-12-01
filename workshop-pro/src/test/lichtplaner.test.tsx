import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ElektroPage from '../modules/ElektroPage';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });

describe('Lichtplaner im Elektro-Modul', () => {
  it('ohne Datenblattwerte keine Zahlen; mit Werten: Schnitt, Netzteil, Abschnitte, Anschlussplan, Helligkeit', () => {
    const { container } = render(<MemoryRouter initialEntries={['/elektro?reiter=licht']}><ElektroPage /></MemoryRouter>);
    expect(container.querySelector('[data-light-section]')).toBeTruthy(); // Geometrie hat Vorgaben
    expect(container.querySelector('[data-light-electric]')).toBeNull();
    expect(container.textContent).toContain('ohne Datenblattwert wird nichts geschätzt');
    type('Leistung je Meter', '9,6'); type('Gesamtlänge des Streifens', '12'); type('LEDs je Meter', '60');
    const el = container.querySelector('[data-light-electric]')!;
    expect(el.textContent).toContain('138 W'); // 115,2 W + 20 %
    expect(el.textContent).toContain('9,6 A');
    expect(el.textContent).toContain('je 4 m');
    expect(container.querySelector('[data-light-wiring]')!.textContent).toContain('Abschnitt 3');
    expect(container.textContent).toContain('230-V-Seite nur durch die Elektrofachkraft');
    expect(container.querySelector('[data-light-lux]')).toBeNull();
    type('Lichtstrom je Meter', '900'); type('Raumlänge', '5'); type('Raumbreite', '4');
    expect(container.querySelector('[data-light-lux]')!.textContent).toContain('ca. 259 lx'); // 10800 lm · 0,6 · 0,8 / 20 m²
  });
  it('Einbauort wechseln ändert die Bezeichnungen', () => {
    const { container } = render(<MemoryRouter initialEntries={['/elektro?reiter=licht']}><ElektroPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-light-target="boden"]')!);
    expect(screen.getByLabelText('Abstand Streifen → Boden')).toBeTruthy();
    expect(container.textContent).toContain('Lichtband auf dem Boden');
  });
});
