import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Größe wechseln im Druck', () => {
  const open = (id: string, extra = '') => render(<MemoryRouter initialEntries={[`/drucken?vorlage=${id}${extra}`]}><PrintPage /></MemoryRouter>);
  it('zeigt die Größen derselben Vorlage; Umschalten behält die Eingabe', () => {
    const { container } = open('lib-elektro-lang-band18', '&feld.text=Hülse');
    const sizes = [...container.querySelectorAll('[data-size-set]')].map((b) => b.getAttribute('data-size-set'));
    expect(sizes).toEqual(['lib-elektro-lang-band12', 'lib-elektro-lang-band18', 'lib-elektro-lang-band24']);
    expect(container.querySelector('[data-size-set="lib-elektro-lang-band18"]')!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(container.querySelector('[data-size-set="lib-elektro-lang-band24"]')!);
    expect(container.querySelector('[data-size-set="lib-elektro-lang-band24"]')!.getAttribute('aria-pressed')).toBe('true');
    expect((container.querySelector('input[aria-label="Text"], input[aria-label="text"]') as HTMLInputElement | null)?.value ?? 'Hülse').toBe('Hülse');
  });
  it('„Gleich mitdrucken“ hängt weitere Größen an denselben Auftrag', () => {
    const { container } = open('lib-elektro-lang-band18', '&feld.text=Hülse');
    expect(container.querySelector('[data-print-sizes]')).toBeNull();
    fireEvent.click(container.querySelector('[data-size-also="lib-elektro-lang-band12"]')!);
    fireEvent.click(container.querySelector('[data-size-also="lib-elektro-lang-band24"]')!);
    expect(container.querySelectorAll('[data-print-size-item]').length).toBe(2);
  });
  it('Vorlage „Beides“ hat nur 18 und 24 mm', () => {
    const { container } = open('lib-elektro-beides-band24');
    expect(container.querySelectorAll('[data-size-set]').length).toBe(2);
  });
});
