// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ICONS, iconSvg, withIcon } from '../print/icons';
import { LIBRARY } from '../print/library';
import { resolve } from '../print/model';
import { validateDoc } from '../print/validate';
import { ptouchProfile } from '../modules/print/PtouchSetup';
import PrintPage from '../modules/PrintPage';

afterEach(() => { cleanup(); localStorage.clear(); });
const lib = (id: string) => LIBRARY.find((t) => t.id === id)!.doc;

describe('Schaltzeichen auf dem Etikett', () => {
  it('Steckdose, Schalter, Leuchte: gültiges SVG ohne Fremdinhalte', () => {
    expect(ICONS.filter((i) => i.group === 'elektro').map((i) => i.id)).toEqual(['steckdose', 'schalter', 'leuchte']);
    for (const i of ICONS) { const d = new DOMParser().parseFromString(iconSvg(i), 'image/svg+xml'); expect(d.querySelector('parsererror'), i.id).toBeNull(); expect(iconSvg(i)).not.toMatch(/href|script|<image/); }
  });
  it('Band: Etikett wird länger, Inhalt rückt nach rechts, nichts ragt hinaus; ohne Zeichen unverändert', () => {
    const base = lib('lib-verteiler-band24'), d = withIcon(base, 'steckdose');
    expect(withIcon(base, '')).toBe(base);
    const img = d.elements[0];
    if (img.type !== 'image') throw new Error('kein Bild');
    expect(d.w).toBeCloseTo(base.w + img.w + 1.5, 2);
    expect(img.y).toBeGreaterThan(0);
    expect(img.y + img.h).toBeLessThan(24);
    expect(d.elements.slice(1).map((e) => e.x)).toEqual(base.elements.map((e) => Math.round((e.x + img.w + 1.5) * 100) / 100));
    // zweimal anwenden ersetzt das Zeichen statt es zu stapeln
    expect(withIcon(d, 'leuchte').elements.filter((e) => e.type === 'image')).toHaveLength(1);
    const pt = ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 24 });
    expect(validateDoc(resolve(d, { text: 'UV 1', zeile2: 'HV', zeile3: 'Flur' }), pt).filter((i) => i.level === 'fehler')).toEqual([]);
    const pt12 = ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 12 });
    expect(validateDoc(resolve(withIcon(lib('lib-fach-band12'), 'schalter'), { text: 'M8' }), pt12).filter((i) => i.level === 'fehler')).toEqual([]);
  });
  it('festes Etikett: Größe bleibt, Inhalt bleibt innerhalb', () => {
    const base = lib('lib-verteiler-e62x29'), d = withIcon(base, 'leuchte');
    expect([d.w, d.h]).toEqual([base.w, base.h]);
    for (const e of d.elements) { const w = 'w' in e && typeof e.w === 'number' && !('rot' in e && e.rot) ? e.w : 'size' in e && e.type !== 'text' && e.type !== 'table' ? e.size : 0; expect(e.x + w, e.type).toBeLessThanOrEqual(d.w + 0.01); }
  });
  it('Schnelldruck: Zeichen wählen → Bild in der Vorschau; Adresse „zeichen=“ wählt es vor', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-verteiler-band24']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-label-preview] image')).toBeNull();
    fireEvent.click(v.container.querySelector('[data-icon="steckdose"]')!);
    expect(v.container.querySelector('[data-label-preview] image')).not.toBeNull();
    fireEvent.click(v.container.querySelector('[data-icon=""]')!);
    expect(v.container.querySelector('[data-label-preview] image')).toBeNull();
    cleanup();
    const w = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-verteiler-band24&zeichen=leuchte']}><PrintPage /></MemoryRouter>);
    expect(w.container.querySelector('[data-icon="leuchte"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(w.container.querySelector('[data-label-preview] image')).not.toBeNull();
  });
});
