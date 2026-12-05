// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { DESIGNS, LIBRARY, SUBCATS } from '../print/library';
import { printerStore, saveProfile } from '../print/printers';
import { designTemplate } from '../print/quickLabel';
import { LabelShortcuts } from '../modules/print/LabelShortcuts';
import { ptouchProfile } from '../modules/print/PtouchSetup';
import PrintPage from '../modules/PrintPage';

beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); });
afterEach(cleanup);
function Where() { const l = useLocation(); return <p data-where>{l.pathname}{l.search}</p>; }

describe('Unterkategorien der Etiketten', () => {
  it('jede genannte Gestaltung gibt es, gehört zur Kategorie und steht nur in einer Unterkategorie', () => {
    for (const [cat, subs] of Object.entries(SUBCATS)) {
      const all = subs!.flatMap((s) => s.designs);
      expect(new Set(all).size, cat).toBe(all.length);
      for (const id of all) expect(DESIGNS.find((d) => d.id === id)?.cat, id).toBe(cat);
    }
  });
  it('Sprungziel im Format des Druckers: P-touch 12 mm → Band 12 mm bzw. das nächstliegende Band', () => {
    expect(designTemplate('leitung')).toBe('lib-leitung-e50x25'.replace('e50x25', LIBRARY.some((t) => t.id === 'lib-leitung-e62x29') ? 'e62x29' : 'band6'));
    saveProfile(ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 12 }));
    expect(designTemplate('leitung')).toBe('lib-leitung-band12');
    expect(designTemplate('verteiler')).toBe('lib-verteiler-band24');
    expect(designTemplate('gibtsnicht')).toBeUndefined();
  });
  it('„Kabel beschriften“: Knöpfe führen zur Vorlage; „Alle anzeigen“ öffnet die Bibliothek in der Unterkategorie', () => {
    saveProfile(ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 12 }));
    const v = render(<MemoryRouter initialEntries={['/elektro']}><Routes><Route path="/elektro" element={<LabelShortcuts cat="Elektro" sub="kabel" />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
    expect([...v.container.querySelectorAll('[data-label-shortcut]')].map((a) => a.getAttribute('data-label-shortcut'))).toEqual(['leitung', 'kabelfahne', 'klemme', 'netzwerk']);
    fireEvent.click(v.container.querySelector('[data-label-shortcut="kabelfahne"]')!);
    expect(v.container.querySelector('[data-where]')!.textContent).toBe('/drucken?vorlage=lib-kabelfahne-band12');
  });
  it('„only“ zeigt nur die genannten Etiketten (Kühlgeräte ohne Ventil)', () => {
    const v = render(<MemoryRouter><LabelShortcuts cat="Sanitär, Heizung & Kühlung" sub="armaturen" only={['kuehl']} /></MemoryRouter>);
    expect([...v.container.querySelectorAll('[data-label-shortcut]')].map((a) => a.getAttribute('data-label-shortcut'))).toEqual(['kuehl']);
  });
  it('jede Unterkategorie hat für jede Gestaltung ein Sprungziel (ohne Drucker und mit P-touch)', () => {
    const check = () => { for (const subs of Object.values(SUBCATS)) for (const s of subs!) for (const id of s.designs) expect(LIBRARY.some((t) => t.id === designTemplate(id)), id).toBe(true); };
    check();
    saveProfile(ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 12 }));
    check();
  });
  it('Bibliothek: Adresse wählt Kategorie und Unterkategorie; es bleiben nur deren Vorlagen', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek&kat=Elektro&unter=kabel']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-lib-sub="kabel"]')!.className).toContain('active');
    const txt = v.container.textContent!;
    expect(txt).toContain('Kabelfahne');
    expect(txt).not.toContain('Sortimentskasten');
    expect(txt).not.toContain('Leitungsschutzschalter');
    fireEvent.click(v.container.querySelector('[data-lib-sub="verteiler"]')!);
    expect(v.container.textContent).toContain('Leitungsschutzschalter');
  });
});
