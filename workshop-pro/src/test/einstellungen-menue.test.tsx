import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, waitFor, cleanup } from '@testing-library/react';
import App from '../App';

afterEach(() => { cleanup(); window.location.hash = '#/'; });

describe('Einstellungen als geführte Übersicht', () => {
  it('zeigt zuerst nur Kacheln und öffnet einen Bereich mit Rückweg', async () => {
    window.location.hash = '#/einstellungen';
    const a = render(<App />);
    const menu = await waitFor(() => { const m = a.container.querySelector('[data-settings-menu]'); expect(m).toBeTruthy(); return m!; }, { timeout: 5000 });
    expect(menu.querySelectorAll('[data-settings-area]').length).toBe(7);
    expect(a.container.querySelector('[data-look-pick]')).toBeNull();
    fireEvent.click(menu.querySelector('[data-settings-area="aussehen"]')!);
    await waitFor(() => expect(a.container.querySelector('[data-look-pick]')).toBeTruthy());
    expect(window.location.hash).toContain('zeige=aussehen');
    fireEvent.click(a.container.querySelector('[data-settings-back]')!);
    await waitFor(() => expect(a.container.querySelector('[data-settings-menu]')).toBeTruthy());
  });

  it('Drucken: erst Kacheln, nach der Wahl der Inhalt mit Rückweg zur Übersicht', async () => {
    window.location.hash = '#/drucken';
    const a = render(<App />);
    const menu = await waitFor(() => { const m = a.container.querySelector('[data-area-menu]'); expect(m).toBeTruthy(); return m!; }, { timeout: 5000 });
    expect(menu.querySelectorAll('[role="tab"]').length).toBe(7);
    fireEvent.click(menu.querySelector('[data-area="auftraege"]')!);
    await waitFor(() => expect(window.location.hash).toContain('reiter=auftraege'));
    expect(a.container.querySelector('[data-area-menu]')).toBeNull();
    fireEvent.click(a.container.querySelector('[data-area-back]')!);
    expect(a.container.querySelector('[data-area-menu]')).toBeTruthy();
  });

  it('Gezielter Sprung (Adresse mit Zusatz) zeigt gleich den Inhalt', async () => {
    window.location.hash = '#/drucken?reiter=drucker';
    const a = render(<App />);
    await waitFor(() => expect(a.container.querySelector('[data-area-back]')).toBeTruthy(), { timeout: 5000 });
    expect(a.container.querySelector('[data-area-menu]')).toBeNull();
    expect(a.container.querySelector('[role="tab"][aria-selected="true"]')!.textContent).toBe('Mein Drucker');
  });
});
