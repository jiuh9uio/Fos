// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CablePanel } from '../modules/CablePanel';

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe('Leitung auslegen: ruhiger', () => {
  it('Bild und zwei Hauptwerte, Prüfwerte und Vergleich zugeklappt, Warnhinweise bleiben sichtbar', () => {
    const { container } = render(<MemoryRouter><CablePanel /></MemoryRouter>);
    expect(container.querySelector('[data-cable-pic]')!.getAttribute('aria-label')).toBe('Bild: Sicherung B16 A, Leitung 2,5 mm² über 20 m, Verbraucher 16 A');
    const more = container.querySelector('[data-cable-more]') as HTMLDetailsElement;
    expect(more.open).toBe(false);
    expect(more.querySelector('table')).toBeTruthy();
    expect(more.textContent).toContain('Schleifenimpedanz Zs');
    const outside = [...container.querySelectorAll('.stat')].filter((e) => !e.closest('details'));
    expect(outside).toHaveLength(2);
    expect(container.querySelector('[data-cable-verdict]')).toBeTruthy();
    expect(container.textContent).toContain('Bemessungsvorschlag für die Elektrofachkraft, kein Nachweis');
  });
});
