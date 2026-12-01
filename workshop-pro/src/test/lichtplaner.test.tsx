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
  it('Verlegeplan: Wände wählen → Draufsicht, Schnittliste, Zuleitungen; Länge übernehmen', () => {
    const { container } = render(<MemoryRouter initialEntries={['/elektro?reiter=licht']}><ElektroPage /></MemoryRouter>);
    expect(container.querySelector('[data-light-plan]')).toBeNull();
    type('Raumlänge', '5'); type('Raumbreite', '4'); type('Leistung je Meter', '9,6');
    fireEvent.click(screen.getByText('Rundum'));
    expect(container.querySelector('[data-light-plan]')).toBeTruthy();
    expect(container.querySelector('[data-light-plan-stats]')!.textContent).toContain('18 m');
    expect(container.querySelectorAll('[data-light-cuts] tbody tr')).toHaveLength(4);
    expect(container.querySelector('[data-light-cuts]')!.textContent).toContain('4,5 m');
    expect(container.querySelectorAll('[data-light-feeds] tbody tr')).toHaveLength(3);
    expect(container.querySelector('[data-light-feeds]')!.textContent).toContain('Abschnitt 1 + 4');
    const power = container.querySelector('[data-light-power]')!;
    expect(power.textContent).toContain('Netzteil'); expect(power.textContent).toContain('≥ 207 W'); expect(power.textContent).toContain('Schalter');
    expect(power.textContent).not.toContain('Dimmer');
    expect(power.textContent).toContain('4,5 m · 2 × 2,5 mm² · 3,6 A'); // Zuleitung B: 1,5 mm² hätte 3,2 % – der Plan nimmt den größeren
    expect(power.textContent).toContain('Abschnitt 4 · 4,5 m · 43 W');
    fireEvent.click(screen.getByLabelText(/mit Dimmer/));
    expect(container.querySelector('[data-light-power]')!.textContent).toContain('≥ 14,4 A');
    const parts = container.querySelector('[data-light-parts]')!.textContent!;
    expect(parts).toContain('LED-Streifen18 m'); expect(parts).toContain('Leitung zweiadrig 2 × 2,5 mm²9 m'); expect(parts).toContain('Eckverbinder2'); expect(parts).toContain('Dimmer');
    fireEvent.click(container.querySelector('[data-take-length]')!);
    expect((screen.getByLabelText('Gesamtlänge des Streifens') as HTMLInputElement).value).toBe('18');
  });
  it('Einbauort wechseln ändert die Bezeichnungen', () => {
    const { container } = render(<MemoryRouter initialEntries={['/elektro?reiter=licht']}><ElektroPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-light-target="boden"]')!);
    expect(screen.getByLabelText('Abstand Streifen → Boden')).toBeTruthy();
    expect(container.textContent).toContain('Lichtband auf dem Boden');
  });
});
