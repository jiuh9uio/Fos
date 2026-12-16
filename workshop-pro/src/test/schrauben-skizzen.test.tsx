// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { AREAS, CATALOG_TYPES, DRIVES, FAMILIES, type DriveId } from '../data/screwCatalog';
import { headShape, sketchOf } from '../print/screwSketch';
import { DriveTop, ScrewSketch } from '../ui/ScrewSketch';

afterEach(cleanup);

describe('Schrauben-Skizzen', () => {
  it('jede Unterart (Schraube, Dübel, Mutter, Scheibe) hat eine gezeichnete Skizze', () => {
    for (const t of CATALOG_TYPES) {
      const v = render(<ScrewSketch sketch={sketchOf(t)} label={t.name} drive={t.drives[0]} />);
      const svg = v.container.querySelector('svg.ssk-side')!;
      expect(svg, t.id).not.toBeNull();
      expect(svg.querySelectorAll('path, rect, circle, polygon').length, t.id).toBeGreaterThan(0);
      expect(svg.innerHTML, t.id).not.toContain('NaN');
      cleanup();
    }
  });
  it('jeder wählbare Kopf hat eine eigene Kopfform', () => {
    const heads = new Set(CATALOG_TYPES.flatMap((t) => t.heads ?? []));
    const fehlt = [...heads].filter((h) => headShape(h) === 'keiner' && !h.includes('gewinde'));
    expect(fehlt).toEqual([]);
    expect(headShape('Senkkopf')).toBe('senk');
    expect(headShape('Linsensenkkopf')).toBe('linsensenk');
    expect(headShape('Linsenkopf')).toBe('linsen');
    expect(headShape('Trompetenkopf')).toBe('trompete');
    expect(headShape('Sechskant mit Dichtscheibe')).toBe('sechskant-dicht');
  });
  it('gewählter Kopf ändert die Skizze', () => {
    const sp = CATALOG_TYPES.find((t) => t.id === 'spanplatte')!;
    expect(sketchOf(sp, 'Senkkopf').head).toBe('senk');
    expect(sketchOf(sp, 'Tellerkopf').head).toBe('teller');
    expect(sketchOf(CATALOG_TYPES.find((t) => t.id === 'stift-zapfen')!).tip).toBe('zapfen');
    expect(sketchOf(CATALOG_TYPES.find((t) => t.id === 'bohr-linsen')!).tip).toBe('bohr');
    expect(sketchOf(CATALOG_TYPES.find((t) => t.id === 'd-rahmen')!).part).toBe('duebel-rahmen');
  });
  it('jeder Antrieb mit Werkzeugaufnahme wird von oben gezeichnet', () => {
    for (const d of Object.keys(DRIVES) as DriveId[]) {
      const v = render(<DriveTop drive={d} />);
      const shown = !!v.container.querySelector('svg.ssk-top');
      expect(shown, d).toBe(!['HAND', 'OHNE', 'VK', 'NIX'].includes(d));
      cleanup();
    }
  });
});

describe('Oberkategorien als Fenster', () => {
  it('erst Oberkategorien; antippen öffnet ein Fenster nur mit deren Schrauben; Wahl schließt es', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-e62x29']}><PrintPage /></MemoryRouter>);
    const q = (s: string) => document.body.querySelector(s);
    expect(q('[data-screw-group]')).toBeNull();
    const areas = [...v.container.querySelectorAll('[data-screw-area]')].map((b) => b.getAttribute('data-screw-area'));
    expect(areas).toEqual(AREAS.filter((a) => a !== 'Dübel & Anker'));
    for (const b of v.container.querySelectorAll('[data-screw-area]')) expect(b.querySelector('svg'), b.getAttribute('data-screw-area')!).not.toBeNull();
    fireEvent.click(q('[data-screw-area="Metall & Maschinenbau"]')!);
    const dlg = q('[data-screw-dialog]')!;
    expect(dlg.getAttribute('role')).toBe('dialog');
    const groups = [...dlg.querySelectorAll('[data-screw-group]')].map((b) => b.getAttribute('data-screw-group'));
    expect(groups).toEqual(FAMILIES.filter((f) => f.area === 'Metall & Maschinenbau').map((f) => f.id));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(q('[data-screw-dialog]')).toBeNull();
    fireEvent.click(q('[data-screw-area="Metall & Maschinenbau"]')!);
    fireEvent.click(q('[data-screw-dialog] [data-screw-group="maschine"]')!);
    expect(q('[data-screw-dialog]')).toBeNull();
    expect(q('[data-screw-type="zylinder"] svg')).not.toBeNull();
    fireEvent.click(q('[data-screw-type="zylinder"]')!);
    const facts = q('[data-screw-facts]')!;
    expect(facts.querySelector('svg.ssk-side')).not.toBeNull();
    expect(facts.querySelector('svg.ssk-top')).not.toBeNull(); // Innensechskant von oben
    expect(facts.textContent).toContain('nicht maßstäblich');
  });
  it('Dübel: nur eine Oberkategorie – Arten stehen gleich da, mit Bild', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-duebel-e62x29']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-screw-area]')).toBeNull();
    expect(v.container.querySelector('[data-screw-group="rahmenduebel"] svg')).not.toBeNull();
  });
});
