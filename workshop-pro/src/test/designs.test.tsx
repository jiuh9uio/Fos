// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App';
import { LOOKS, applyLook, contrast, isLook } from '../ui/looks';
import { settingsStore } from '../store/settings';

const css = readFileSync(join(process.cwd(), 'src/ui/styles.css'), 'utf8');
/** Token-Block eines Designs (hell oder dunkel) aus styles.css */
const block = (id: string, dark: boolean) => {
  const sel = dark ? `:root[data-look='${id}'][data-theme='dark'] {` : `:root[data-look='${id}'] {`;
  const i = css.indexOf(sel);
  return i < 0 ? '' : css.slice(i, css.indexOf('}', i));
};
const token = (b: string, name: string) => new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(b)?.[1];

describe('Designs', () => {
  afterEach(() => { cleanup(); window.location.hash = ''; document.documentElement.removeAttribute('data-look'); localStorage.clear(); });

  it('Einstellung wird geprüft gespeichert; Standard ist „Professionell“', () => {
    expect(isLook('werkstatt')).toBe(true);
    expect(isLook('pink')).toBe(false);
    localStorage.setItem('wp.settings', JSON.stringify({ look: 'pink' }));
    expect(settingsStore.get().look).toBe('profi');
    applyLook('ozean');
    expect(document.documentElement.getAttribute('data-look')).toBe('ozean');
    applyLook('profi');
    expect(document.documentElement.hasAttribute('data-look')).toBe(false);
  });

  it('Vorschau-Farben stimmen mit styles.css überein; Schrift überall mindestens 4,5:1', () => {
    for (const l of LOOKS) {
      for (const m of ['light', 'dark'] as const) {
        const c = l[m];
        expect(contrast(c.text, c.bg), `${l.id} ${m} Text`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.muted, c.surface), `${l.id} ${m} grau`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.accent, c.surface), `${l.id} ${m} Akzent`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.accentText, c.accent), `${l.id} ${m} Knopf`).toBeGreaterThanOrEqual(4.5);
        if (l.id === 'profi' || l.id === 'glas') continue;
        const b = block(l.id, m === 'dark');
        expect(b, `${l.id} ${m} fehlt in styles.css`).not.toBe('');
        for (const [k, v] of [['bg', c.bg], ['surface', c.surface], ['border', c.border], ['text', c.text], ['muted', c.muted], ['accent', c.accent], ['accent-text', c.accentText]]) expect(token(b, k), `${l.id} ${m} --${k}`).toBe(v);
        const field = token(b, 'field-border')!;
        expect(contrast(field, c.surface), `${l.id} ${m} Feldrand`).toBeGreaterThanOrEqual(3);
      }
    }
    // „Glas & Verlauf“ schaltet nur das Erscheinungsbild 2.0 ab – ohne dessen Spezifität zu ändern
    expect(css).toContain(":root:where(:not([data-look='glas'])) {");
    expect(css).toContain(":where(html:not([data-look='glas'])) .aurora");
  });

  it('Einstellungen: Design-Kachel anklicken stellt sofort um und merkt es sich', async () => {
    window.location.hash = '#/einstellungen';
    const a = render(<App />);
    const tile = await waitFor(() => { const t = a.container.querySelector('[data-look-pick="werkstatt"]'); expect(t).toBeTruthy(); return t!; }, { timeout: 5000 });
    expect(a.container.querySelectorAll('[data-look-pick]')).toHaveLength(LOOKS.length);
    expect(a.container.querySelector('[data-look-pick="profi"]')!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(tile);
    expect(document.documentElement.getAttribute('data-look')).toBe('werkstatt');
    expect(settingsStore.get().look).toBe('werkstatt');
    expect(tile.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(a.container.querySelector('[data-look-pick="profi"]')!);
    expect(document.documentElement.hasAttribute('data-look')).toBe(false);
  });
});
