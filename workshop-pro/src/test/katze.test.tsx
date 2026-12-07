import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import type { CatSceneId } from '../ui/CatLayer';
import { CAT_MODE_KEY, catMode, CatLayer, CatScene, NightCat, isCatNight, CAT_SCENES, catSceneFor } from '../ui/CatLayer';

describe('Katzen-Überraschungen', () => {
  afterEach(() => cleanup());
  beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute('data-katze'); });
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

  it('fünfmal auf einen Bereich der Seitenleiste: Klops macht dort etwas Passendes', () => {
    const { container } = render(<>
      <div className="nav-section"><button className="nav-heading">Sanitär & Heizung</button><ul><li><a href="#x">Heizkörper</a></li></ul></div>
      <div className="nav-section"><button className="nav-heading">Protokolle</button></div>
      <CatLayer />
    </>);
    const heads = container.querySelectorAll('.nav-heading');
    for (let i = 0; i < 5; i++) fireEvent.click(heads[1]);
    expect(container.querySelector('[data-cat="scene"]')).toBeNull(); // Bereich ohne Auftritt
    for (let i = 0; i < 4; i++) fireEvent.click(heads[0]);
    expect(container.querySelector('[data-cat="scene"]')).toBeNull();
    fireEvent.click(container.querySelector('a')!); // Eintrag im Bereich zählt mit
    const sc = container.querySelector('[data-cat="scene"]')!;
    expect(sc.querySelector('[data-cat-scene="heizung"]')).toBeTruthy();
    expect(sc.textContent).toMatch(/warm/);
    fireEvent.click(sc);
    expect(container.querySelector('[data-cat="scene"]')).toBeNull();
  });

  it('jeder Auftritt hat ein eigenes Bild und einen Spruch', () => {
    expect(CAT_SCENES.length).toBe(7);
    for (const c of CAT_SCENES) {
      const { container } = render(<CatScene id={c.id} />);
      expect(container.querySelector(`[data-cat-scene="${c.id}"]`)!.children.length).toBeGreaterThan(1);
      expect(c.say.length).toBeGreaterThan(5);
    }
    // Klops trägt etwas Passendes: Brille beim Lesen, Sonnenbrille auf der Motorhaube, Helm auf der Baustelle, Schlafmütze auf der Heizung
    const wear = (id: CatSceneId) => render(<CatScene id={id} />).container.querySelector('[data-cat-wear]')?.getAttribute('data-cat-wear');
    expect([wear('wissen'), wear('fahrzeug'), wear('boden'), wear('heizung'), wear('holz')]).toEqual(['brille', 'sonnenbrille', 'helm', 'muetze', undefined]);
    expect(catSceneFor('Elektro')?.id).toBe('elektro');
    expect(catSceneFor('System')).toBeUndefined();
  });

  it('geheimer Katzenmodus: „katzenmodus" tippen schaltet ein und wieder aus, bleibt gemerkt', () => {
    const { container } = render(<><CatLayer /><NightCat now={new Date(2026, 0, 1, 12)} /></>);
    expect(container.querySelector('[data-cat="home"]')).toBeNull();
    act(() => { for (const k of 'katzenmodus') fireEvent.keyDown(document.body, { key: k }); });
    expect(document.documentElement.hasAttribute('data-katze')).toBe(true);
    expect(localStorage.getItem(CAT_MODE_KEY)).toBe('1');
    expect(container.querySelector('[data-cat-note]')!.textContent).toMatch(/Katzenmodus an/);
    expect(container.querySelector('[data-cat="home"]')).toBeTruthy(); // Klops wohnt in der Seitenleiste
    // jedes Tippen hinterlässt einen Pfotenabdruck
    act(() => { document.dispatchEvent(new MouseEvent('pointerdown', { clientX: 50, clientY: 60 })); });
    expect(container.querySelectorAll('[data-cat-paw]').length).toBe(1);
    act(() => { for (const k of 'katzenmodus') fireEvent.keyDown(document.body, { key: k }); });
    expect(document.documentElement.hasAttribute('data-katze')).toBe(false);
    expect(localStorage.getItem(CAT_MODE_KEY)).toBeNull();
    expect(container.querySelectorAll('[data-cat-paw]').length).toBe(0);
  });

  it('Katzenmodus auch ohne Tastatur: zehnmal schnell aufs Logo', () => {
    const { container } = render(<><span className="brand">Logo</span><CatLayer /></>);
    const logo = container.querySelector('.brand')!;
    act(() => { for (let i = 0; i < 9; i++) fireEvent.click(logo); });
    expect(catMode.get()).toBe(false);
    act(() => { fireEvent.click(logo); });
    expect(catMode.get()).toBe(true);
    act(() => { catMode.set(false); });
  });

  it('schläft nur spät abends in der Seitenleiste', () => {
    expect(isCatNight(new Date(2026, 0, 1, 23))).toBe(true);
    expect(isCatNight(new Date(2026, 0, 1, 4))).toBe(true);
    expect(isCatNight(new Date(2026, 0, 1, 12))).toBe(false);
    expect(render(<NightCat now={new Date(2026, 0, 1, 12)} />).container.querySelector('[data-cat]')).toBeNull();
    expect(render(<NightCat now={new Date(2026, 0, 1, 23)} />).container.querySelector('[data-cat="sleep"]')).toBeTruthy();
  });
});
