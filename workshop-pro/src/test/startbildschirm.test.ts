// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bootDone, bootFailed, bootStep, bootVersion } from '../ui/bootScreen';

const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
const mount = () => { document.body.innerHTML = html.slice(html.indexOf('<div id="boot"'), html.indexOf('<div id="root">')); };
afterEach(() => { document.body.innerHTML = ''; vi.useRealTimers(); });

describe('Startbildschirm', () => {
  it('steht ohne Skript in index.html: Name, Balken, erster Schritt, Hinweis nach 20 s', () => {
    expect(html).toContain('id="boot"');
    expect(html).toContain('Programm wird geladen …');
    expect(html).toMatch(/setTimeout\([\s\S]*boot-err[\s\S]*20000\)/);
    expect(html.indexOf('id="boot"')).toBeLessThan(html.indexOf('src="/src/main.tsx"'));
  });

  it('ohne Startbildschirm (Tests, eingebettet) tun die Funktionen nichts', () => {
    expect(() => { bootStep('x', 50); bootVersion('1'); bootDone(); bootFailed('y'); }).not.toThrow();
  });

  it('zeigt Schritt, Version und Fortschritt; „Fertig“ blendet aus und entfernt ihn', () => {
    vi.useFakeTimers();
    mount();
    bootVersion('9.9.9');
    bootStep('Oberfläche wird aufgebaut …', 90);
    expect(document.getElementById('boot-ver')!.textContent).toBe('Version 9.9.9');
    expect(document.getElementById('boot-step')!.textContent).toBe('Oberfläche wird aufgebaut …');
    expect(document.getElementById('boot-bar')!.style.width).toBe('90%');
    bootStep('x', 250);
    expect(document.getElementById('boot-bar')!.style.width).toBe('100%');
    bootDone(0);
    expect(document.getElementById('boot-step')!.textContent).toBe('Fertig');
    vi.advanceTimersByTime(100);
    expect(document.getElementById('boot')!.classList.contains('done')).toBe(true);
    vi.advanceTimersByTime(500);
    expect(document.getElementById('boot')).toBeNull();
  });

  it('Startfehler: Meldung bleibt sichtbar statt leerer Seite', () => {
    mount();
    bootFailed('Datei fehlt');
    const e = document.getElementById('boot-err')!;
    expect(e.style.display).toBe('block');
    expect(e.textContent).toContain('Datei fehlt');
    expect(e.textContent).toContain('deine Daten bleiben erhalten');
  });
});
