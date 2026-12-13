// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ThreadsPage from '../modules/ThreadsPage';

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe('Gewinde geführt', () => {
  it('große Knöpfe M3–M12; M8 zeigt Bohrer 6,8 mm, Steigung und Werkzeug – Fachwerte erst unter „Mehr Maße“', () => {
    const { container } = render(<MemoryRouter><ThreadsPage /></MemoryRouter>);
    expect([...container.querySelectorAll('[data-thread-quick]')].map((e) => e.getAttribute('data-thread-quick'))).toEqual(['3', '4', '5', '6', '8', '10', '12']);
    fireEvent.click(container.querySelector('[data-thread-quick="8"]')!);
    expect(container.querySelector('[data-thread-drill]')!.textContent).toBe('6,8 mm');
    const how = container.querySelector('[data-thread-how]')!;
    expect(how.textContent).toContain('Gewindebohrer M8');
    expect(how.textContent).toContain('Steigung 1,25 mm');
    expect(container.querySelector('[data-thread-tool]')!.textContent).toContain('Schlüssel 13');
    expect(how.querySelector('svg')).toBeTruthy();
    // Fachwerte stecken im zugeklappten Bereich
    const more = container.querySelector('[data-thread-more]') as HTMLDetailsElement;
    expect(more.open).toBe(false);
    expect(more.textContent).toContain('Flankendurchmesser');
    expect((container.querySelector('[data-thread-table]') as HTMLDetailsElement).open).toBe(false);
  });
  it('Feingewinde bleibt über „Andere Größe“ erreichbar', () => {
    const { container, getByLabelText } = render(<MemoryRouter><ThreadsPage /></MemoryRouter>);
    fireEvent.change(getByLabelText('Gewindeart'), { target: { value: 'fein' } });
    expect(container.querySelector('[data-thread-quick].on')).toBeNull();
    expect(container.querySelector('[data-thread-how]')!.textContent).toMatch(/M\d+×/);
  });
  it('Schrauben: drei Schritte mit Bild, Abstände zugeklappt', () => {
    const { container } = render(<MemoryRouter initialEntries={['/gewinde?teil=schrauben']}><ThreadsPage /></MemoryRouter>);
    expect(container.querySelector('[data-screw-length]')!.textContent).toBe('Schraube 4,5 × 60 mm nehmen');
    expect(container.querySelector('[data-screw-pilot]')!.textContent).toBe('Im Grundholz 2,5 mm vorbohren');
    expect(container.querySelector('[data-screw-how] svg')).toBeTruthy();
    expect((container.querySelector('[data-screw-more]') as HTMLDetailsElement).open).toBe(false);
  });
});
