// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { projectStore, readDraft, writeDraft } from '../store/projects';
import { settingsStore } from '../store/settings';

beforeEach(() => {
  localStorage.clear();
  projectStore.set([]);
  settingsStore.set((s) => ({ ...s, activeProjectId: null, lengthUnit: 'mm' }));
});
afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('Fliesen: Boden ↔ Bau verlinkt', () => {
  it('Boden → Einzelraum: Fliesen verweist auf den Schnellrechner, der den Reiter „Fliesen & Boden“ öffnet', async () => {
    writeDraft('boden', { tab: 'fliesen' });
    window.location.hash = '#/boden';
    const a = render(<App />);
    const link = await a.findByRole('link', { name: /Schnellrechner Fliesen/ }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('#/bau?rechner=fliesen');
    expect(a.container.querySelector('[data-by-area]')?.textContent).toMatch(/\d+ Fliesen/);
    cleanup();

    window.location.hash = '#/bau?rechner=fliesen';
    const b = render(<App />);
    await b.findByRole('tab', { name: 'Fliesen & Boden' }, { timeout: 5000 });
    await waitFor(() => expect(b.getByRole('tab', { name: 'Fliesen & Boden' }).getAttribute('aria-selected')).toBe('true'));
    expect((await b.findByRole('link', { name: /Boden & Terrasse planen/ })).getAttribute('href')).toBe('#/boden?muster=fliesen');
    expect(readDraft<{ calcId?: string }>('bau', {}).calcId).toBe('fliesen');
  });

  it('gespeicherter Haustechnik-Stand mit der alten ID „hebel“ öffnet den Drehmoment-Rechner', async () => {
    writeDraft('haustechnik', { tab: 'moment', calcId: 'hebel', values: { hebel: { f: 300, l: 400 } } });
    window.location.hash = '#/haustechnik';
    const a = render(<App />);
    await waitFor(() => expect(a.container.textContent).toContain('Drehmoment aus Kraft und Hebelarm'), { timeout: 4000 });
    expect(readDraft<{ calcId?: string }>('haustechnik', {}).calcId).toBe('drehmoment-hebel');
  });
});
