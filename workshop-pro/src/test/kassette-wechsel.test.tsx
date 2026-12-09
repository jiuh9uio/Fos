import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { PrintSigns } from '../modules/print/PrintSigns';
import { cassetteCombos, cassetteMatch, cassetteOf, cassetteText, loadedCassette, setCassette } from '../print/cassette';
import { emptyProfile, printerStore, saveProfile } from '../print/printers';

afterEach(() => { cleanup(); localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); });
const pt = () => saveProfile(emptyProfile({ name: 'P-touch', adapter: 'ptouch-win', deviceName: 'Brother PT-E560BT', model: 'PT-E560BT', ptTape: 24, media: { w: 60, h: 24, continuous: true, gap: 0, material: '', ribbon: '' } }));
const now = () => printerStore.get().profiles[0];

describe('Kassette schnell wechseln', () => {
  it('ohne Farbwahl bleibt die Farbe offen; Breite allein ändert nur die Breite', () => {
    const p = pt();
    expect(cassetteOf(p)).toMatchObject({ mm: 24, known: false });
    setCassette(p, { mm: 12 });
    expect(now()).toMatchObject({ ptTape: 12, media: { h: 12 } });
    expect(cassetteOf(now()).known).toBe(false);
    expect(now().consumable).toBeUndefined();
  });
  it('Farbe wählen ordnet die Brother-Kassette zu – nur wenn es sie in der Liste gibt', () => {
    setCassette(pt(), { mm: 12, tape: 'gelb', ink: 'schwarz' });
    expect(cassetteOf(now())).toEqual({ mm: 12, tape: 'gelb', ink: 'schwarz', known: true });
    expect(now().consumable).toBe('brother-tze-631');
    expect(cassetteText(cassetteOf(now()))).toBe('12 mm · Schwarz auf Gelb');
    setCassette(now(), { mm: 24 });
    expect(now().consumable).toBe('brother-tze-651');
    // Grün auf Weiß steht nicht in der hinterlegten Liste: keine Nummer, Farbe bleibt gemerkt
    setCassette(now(), { tape: 'weiss', ink: 'gruen' });
    expect(cassetteMatch({ mm: 24, tape: 'weiss', ink: 'gruen' })).toBeUndefined();
    expect(now().consumable).toBeUndefined();
    expect(loadedCassette()).toMatchObject({ mm: 24, tape: 'weiss', ink: 'gruen', known: true });
  });
  it('im Druckdialog: Breite und Farbe antippen, Kassette steht dabei', () => {
    pt();
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-fach-band12&feld.text=M8']}><PrintPage /></MemoryRouter>);
    const c = v.container, d = document.body;
    expect(d.querySelector('[data-cassette-dialog]')).toBeNull();
    fireEvent.click(c.querySelector('[data-tape-row] [data-cassette-open]')!);
    fireEvent.click(d.querySelector('[data-cassette-dialog] [data-tape="12"]')!);
    expect(c.querySelector('[data-cassette-now]')!.textContent).toBe('12 mm');
    expect(d.querySelector('[data-cassette-code]')).toBeNull();
    fireEvent.click(d.querySelector('[data-cassette-tape-col="gelb"]')!);
    expect(c.querySelector('[data-cassette-now]')!.textContent).toBe('12 mm · Schwarz auf Gelb');
    expect(d.querySelector('[data-cassette-code]')!.textContent).toContain('TZe-631');
    // Schrift in der Bandfarbe ist nicht wählbar; Band auf Schwarz stellt die Schrift auf Weiß
    expect((d.querySelector('[data-cassette-ink-col="gelb"]') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(d.querySelector('[data-cassette-tape-col="schwarz"]')!);
    expect(cassetteOf(now())).toMatchObject({ tape: 'schwarz', ink: 'weiss' });
    expect(d.querySelector('[data-cassette-code]')!.textContent).toContain('TZe-335');
  });
  it('Schilder auf Schriftband übernehmen Breite und Farben der eingelegten Kassette', () => {
    setCassette(pt(), { mm: 18, tape: 'weiss', ink: 'gruen' });
    const v = render(<MemoryRouter><PrintSigns /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-sign="W012"]')!);
    fireEvent.click(v.container.querySelector('[data-sign-tape]')!);
    const on = (sel: string) => v.container.querySelector(`${sel} [aria-pressed="true"]`)?.textContent?.trim();
    expect(on('[data-sign-tape-width]')).toBe('18 mm');
    expect(on('[data-sign-ink]')).toBe('Grün');
    expect(on('[data-sign-tapecol]')).toBe('Weiß');
  });
  it('Schnellwahl: Farbe mit einem Antippen; oben auf der Druckseite; Vorschau in Bandfarbe', () => {
    pt();
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-fach-band12&feld.text=M8']}><PrintPage /></MemoryRouter>), c = v.container;
    const d = document.body;
    // Kassetten-Knopf oben auf der Seite öffnet das kleine Fenster
    fireEvent.click(c.querySelector('[data-cassette-quick] [data-cassette-open]')!);
    expect(d.querySelector('[data-cassette-dialog]')!.getAttribute('aria-label')).toBe('Kassette wechseln');
    fireEvent.click(d.querySelector('[data-cassette-dialog] [data-tape="12"]')!);
    expect(c.querySelector('[data-label-tint]')).toBeNull();
    expect([...d.querySelectorAll('[data-cassette-dialog] [data-cassette-combo]')].map((b) => b.getAttribute('data-cassette-combo'))).toContain('schwarz-auf-gelb');
    fireEvent.click(d.querySelector('[data-cassette-combo="schwarz-auf-gelb"]')!);
    expect(c.querySelector('[data-cassette-quick] [data-cassette-now]')!.textContent).toBe('12 mm · Schwarz auf Gelb');
    expect(cassetteOf(now())).toMatchObject({ mm: 12, tape: 'gelb', ink: 'schwarz' });
    expect(now().consumable).toBe('brother-tze-631');
    expect(c.querySelector('.print-side [data-label-tint]')!.getAttribute('data-label-tint')).toBe('schwarz-auf-gelb');
    // Schwarz auf Weiß braucht keine Einfärbung
    fireEvent.click(d.querySelector('[data-cassette-combo="schwarz-auf-weiss"]')!);
    expect(c.querySelector('[data-label-tint]')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(d.querySelector('[data-cassette-dialog]')).toBeNull();
    expect(cassetteCombos(12).every((x) => !!x.code)).toBe(true);
  });
});
