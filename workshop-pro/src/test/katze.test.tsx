import { describe, it, expect } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { CatLayer, NightCat, isCatNight } from '../ui/CatLayer';

describe('Katzen-Überraschungen', () => {
  it('„miau" tippen lässt die Katze laufen – aber nicht, wenn man in ein Feld schreibt', () => {
    const { container } = render(<><input data-f /><span className="brand">Logo</span><CatLayer /></>);
    const field = container.querySelector('[data-f]')!;
    for (const k of 'miau') fireEvent.keyDown(field, { key: k });
    expect(container.querySelector('[data-cat="walk"]')).toBeNull();
    for (const k of 'Katze') fireEvent.keyDown(document.body, { key: k });
    expect(container.querySelector('[data-cat="walk"]')).toBeTruthy();
    // Tastenkürzel zählen nicht mit
    expect(container.querySelector('.cat-layer')!.className).toMatch(/no-print/);
  });

  it('fünfmal aufs Logo: Katze schaut hervor, antippen = schnurren', () => {
    const { container } = render(<><span className="brand">Logo</span><CatLayer /></>);
    const logo = container.querySelector('.brand')!;
    for (let i = 0; i < 4; i++) fireEvent.click(logo);
    expect(container.querySelector('[data-cat="peek"]')).toBeNull();
    fireEvent.click(logo);
    const cat = container.querySelector('[data-cat="peek"]')!;
    expect(cat.textContent).toMatch(/Miau! Ich bin Klops/);
    expect(cat.getAttribute('aria-label')).toBe('Klops streicheln');
    act(() => { fireEvent.click(cat); });
    expect(container.querySelector('[data-cat-say]')!.textContent).toMatch(/Klops schnurrt/);
  });

  it('hört auf ihren Namen', () => {
    const { container } = render(<CatLayer />);
    for (const k of 'klops') fireEvent.keyDown(document.body, { key: k });
    expect(container.querySelector('[data-cat="walk"]')).toBeTruthy();
  });

  it('schläft nur spät abends in der Seitenleiste', () => {
    expect(isCatNight(new Date(2026, 0, 1, 23))).toBe(true);
    expect(isCatNight(new Date(2026, 0, 1, 4))).toBe(true);
    expect(isCatNight(new Date(2026, 0, 1, 12))).toBe(false);
    expect(render(<NightCat now={new Date(2026, 0, 1, 12)} />).container.querySelector('[data-cat]')).toBeNull();
    expect(render(<NightCat now={new Date(2026, 0, 1, 23)} />).container.querySelector('[data-cat="sleep"]')).toBeTruthy();
  });
});
