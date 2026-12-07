// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { LOOKS, applyLook, contrast, isLook, logoUrl } from '../ui/looks';
import { existsSync } from 'node:fs';
import { pickLook, settingsStore } from '../store/settings';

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

  it('Einstellung wird geprüft gespeichert; Standard ist „Handgemacht“', () => {
    expect(isLook('werkstatt')).toBe(true);
    expect(isLook('pink')).toBe(false);
    localStorage.setItem('wp.settings', JSON.stringify({ look: 'pink' }));
    expect(settingsStore.get().look).toBe('hand');
    // einmalige Umstellung: alter Standard wird „Handgemacht", eine spätere bewusste Wahl von „Professionell" bleibt
    expect(pickLook('profi', undefined)).toBe('hand');
    expect(pickLook('profi', 2)).toBe('profi');
    expect(pickLook('werkstatt', undefined)).toBe('werkstatt');
    expect(pickLook(undefined, 2)).toBe('hand');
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

  it('jedes Design hat ein eigenes Logo; Reiter-Symbol und Startbildschirm wechseln mit', () => {
    const files = LOOKS.map((l) => readFileSync(join(process.cwd(), 'public', logoUrl(l.id).slice(2)), 'utf8'));
    for (const f of files) { expect(f.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">')).toBe(true); expect(f).not.toMatch(/<script|href=["']http/i); }
    expect(new Set(files).size).toBe(LOOKS.length);
    // Bewegung nur, wenn das System sie nicht abgeschaltet hat
    for (const f of files) if (/animation:/.test(f)) expect(f).toContain('prefers-reduced-motion:reduce');
    expect(existsSync(join(process.cwd(), 'public/icon.svg'))).toBe(true);
    const link = document.createElement('link'); link.rel = 'icon'; link.href = './icon.svg'; document.head.appendChild(link);
    applyLook('kontrast');
    expect(link.getAttribute('href')).toBe('./logos/kontrast.svg');
    applyLook('profi');
    expect(link.getAttribute('href')).toBe('./icon.svg');
    link.remove();
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    for (const l of LOOKS.filter((x) => x.id !== 'profi')) expect(html).toContain(l.id);
  });

  it('Einstellungen: Design-Kachel anklicken stellt sofort um und merkt es sich', async () => {
    window.location.hash = '#/einstellungen?zeige=aussehen';
    const a = render(<App />);
    const tile = await waitFor(() => { const t = a.container.querySelector('[data-look-pick="werkstatt"]'); expect(t).toBeTruthy(); return t!; }, { timeout: 5000 });
    expect(a.container.querySelectorAll('[data-look-pick]')).toHaveLength(LOOKS.length);
    expect(a.container.querySelector('[data-look-pick="hand"]')!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(tile);
    expect(document.documentElement.getAttribute('data-look')).toBe('werkstatt');
    expect(settingsStore.get().look).toBe('werkstatt');
    expect(tile.getAttribute('aria-checked')).toBe('true');
    await waitFor(() => expect(a.container.querySelector('[data-brand-logo]')!.getAttribute('src')).toBe('./logos/werkstatt.svg'));
    fireEvent.click(a.container.querySelector('[data-look-pick="profi"]')!);
    expect(document.documentElement.hasAttribute('data-look')).toBe(false);
  });

  it('Windows-Programm: Symbole je Design liegen bei; Haupt-Prozess kennt genau diese Designs', () => {
    for (const l of LOOKS) {
      const ico = readFileSync(join(process.cwd(), 'electron/icons', `${l.id}.ico`));
      expect([...ico.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
      expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(5);
      expect([...readFileSync(join(process.cwd(), 'electron/icons', `${l.id}.png`)).subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
    }
    const main = readFileSync(join(process.cwd(), 'electron/main.cjs'), 'utf8');
    const ids = /const LOOK_IDS = \[([^\]]+)\]/.exec(main)![1].match(/'([a-z]+)'/g)!.map((x) => x.slice(1, -1));
    expect(ids).toEqual(LOOKS.map((l) => l.id));
    expect(main).toContain("shell.writeShortcutLink(lnk, exists ? 'update' : 'create'");
    const pre = readFileSync(join(process.cwd(), 'electron/preload.cjs'), 'utf8');
    expect(pre).toContain("lookIcon: (look) => ipcRenderer.invoke('look-icon'");
    expect(pre).toContain("lookShortcut: (look, create) => ipcRenderer.invoke('look-shortcut'");
  });

  it('Windows-Programm: Design wechseln setzt das Fenstersymbol und passt eine vorhandene Verknüpfung an; Knopf legt sie an', async () => {
    const lookIcon = vi.fn(async () => true);
    const lookShortcutFn = vi.fn(async (_l: string, create: boolean) => (create ? { ok: true, created: true, path: 'C:/x/FacilityOS.lnk' } : { ok: false, reason: 'keine Verknüpfung' }));
    (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { lookIcon, lookShortcut: lookShortcutFn };
    try {
      window.location.hash = '#/einstellungen?zeige=aussehen';
      const a = render(<App />);
      const tile = await waitFor(() => { const t = a.container.querySelector('[data-look-pick="ozean"]'); expect(t).toBeTruthy(); return t!; }, { timeout: 5000 });
      fireEvent.click(tile);
      expect(lookIcon).toHaveBeenLastCalledWith('ozean');
      await waitFor(() => expect(lookShortcutFn).toHaveBeenLastCalledWith('ozean', false));
      expect(a.container.querySelector('[data-look-shortcut-ok]')).toBeNull();
      fireEvent.click(a.container.querySelector('[data-look-shortcut]')!);
      await waitFor(() => expect(a.container.querySelector('[data-look-shortcut-ok]')!.textContent).toContain('angelegt'));
      expect(lookShortcutFn).toHaveBeenLastCalledWith('ozean', true);
    } finally {
      delete (window as unknown as { workshopDesktop?: unknown }).workshopDesktop;
    }
  });
});
