// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { comboDrive, presetOf, screwFields, snapLength, toolText } from '../print/screwPresets';
import { padNumber, padPress } from '../ui/NumPad';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Schrauben: Länge eintippen und zweiter Antrieb', () => {
  it('gemessene Länge wird auf die nächste übliche Länge gerundet; Mitte rundet auf', () => {
    const L = [40, 50, 60, 70, 80, 100];
    expect(snapLength(L, 65.5)).toBe(70);
    expect(snapLength(L, 64)).toBe(60);
    expect(snapLength(L, 65)).toBe(70);
    expect(snapLength(L, 70)).toBe(70);
    expect(snapLength(L, 12)).toBe(40);
    expect(snapLength(L, 500)).toBe(100);
    expect(snapLength(L, undefined)).toBeUndefined();
    expect(snapLength(L, 0)).toBeUndefined();
    expect(snapLength([], 50)).toBeUndefined();
  });
  it('Zahlenfeld: Ziffern, ein Komma, Löschen, höchstens 6 Zeichen', () => {
    let v = '';
    for (const k of ['6', ',', ',', '5', '5']) v = padPress(v, k);
    expect(v).toBe('6,55');
    expect(padPress(v, 'del')).toBe('6,5');
    expect(padPress('', ',')).toBe('0,');
    expect(padPress('0', '7')).toBe('7');
    expect(padPress('123456', '7')).toBe('123456');
    expect(padNumber('6,55')).toBe(6.55);
    expect(padNumber('')).toBeUndefined();
    expect(padNumber('abc')).toBeUndefined();
  });
  it('zweiter Antrieb nur Sechskant + Torx und nur, wenn die Art beide führt', () => {
    const beton = presetOf('beton')!, sechskant = presetOf('sechskant')!, holz = presetOf('holz-senk')!;
    expect(comboDrive(beton, 'SW')).toBe('TX');
    expect(comboDrive(beton, 'TX')).toBe('SW');
    expect(comboDrive(sechskant, 'SW')).toBeUndefined();
    expect(comboDrive(holz, 'PZ')).toBeUndefined();
    expect(toolText(beton, { d: 10, l: 100 }, { id: 'SW', n: 15, also: { id: 'TX', n: 40 } })).toBe('SW 15 + TX40');
    expect(toolText(beton, { d: 10, l: 100 }, { id: 'SW', n: 15 })).toBe('SW 15');
    expect(screwFields('schraube', beton, [{ d: 10, l: 100 }], 'Sechskant mit Bund', { id: 'SW', n: 15, also: { id: 'TX', n: 40 } }).zeile3).toBe('SW 15 + TX40');
  });
  it('Oberfläche: Betonschraube mit Sechskant und Torx; Länge 6,55 cm eingetippt → 70 mm', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-e62x29']}><PrintPage /></MemoryRouter>);
    const c = v.container, q = (s: string) => c.querySelector(s) as HTMLElement;
    fireEvent.change(v.getByLabelText('Schraube suchen'), { target: { value: 'beton' } });
    fireEvent.click(q('[data-screw-hit="beton"]'));
    fireEvent.click(q('[data-screw-head="Sechskant mit Bund"]'));
    fireEvent.click(q('[data-screw-drive="SW"]'));
    fireEvent.click(q('[data-screw-bit="13"]'));
    // Schritt ist zugeklappt – in der Zeile steht „Torx dazu“
    expect(q('[data-screw-step="antrieb"]').className).toContain('done');
    fireEvent.click(q('[data-screw-also-add="TX"]'));
    expect(q('[data-screw-also="TX"]')).not.toBeNull();
    fireEvent.click(q('[data-screw-bit-also="30"]'));
    expect(q('[data-screw-step="antrieb"]').textContent).toContain('Außensechskant (SW) · SW 13 + Torx (TX) · TX30');
    const val = (l: string) => (c.querySelector(`input[aria-label="${l}"]`) as HTMLInputElement).value;
    expect(val('zeile3')).toBe('SW 13 + TX30');
    // Länge: erst Durchmesser, dann eintippen
    expect(q('[data-len-entry]')).toBeNull();
    fireEvent.click(q('[data-screw-dia="Ø 8"]'));
    expect((q('[data-len-input]') as HTMLInputElement).value).toBe('');
    fireEvent.click(q('[data-len-unit="cm"]'));
    for (const k of ['6', ',', '5', '5']) fireEvent.click(q(`[data-numpad-key="${k}"]`));
    expect(q('[data-len-result]').textContent).toBe('Eingetippt 65,5 mm → nächste übliche Länge: 70 mm');
    fireEvent.click(q('[data-len-take]'));
    expect(val('Text')).toBe('8 × 70');
    expect([...c.querySelectorAll('[data-screw-chip]')].map((x) => x.getAttribute('data-screw-chip'))).toEqual(['8 × 70']);
    expect(localStorage.getItem('wp.schraube.einheit')).toBe('cm');
    // genau nehmen, wenn die Schraube wirklich so lang ist
    for (const k of ['6', ',', '5', '5']) fireEvent.click(q(`[data-numpad-key="${k}"]`) ?? (fireEvent.focus(q('[data-len-input]')), q(`[data-numpad-key="${k}"]`)));
    fireEvent.click(q('[data-len-exact]'));
    expect(val('Text')).toBe('8 × 65,5');
    // zweiten Antrieb wieder weglassen
    fireEvent.click(q('[data-screw-edit="antrieb"]'));
    fireEvent.click(q('[data-screw-also-remove]'));
    expect(val('zeile3')).toBe('SW 13');
  });
  it('Arten ohne Länge (Muttern) behalten die einfache Liste', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-e62x29']}><PrintPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Schraube suchen'), { target: { value: 'Sechskantmutter' } });
    fireEvent.click(v.container.querySelector('[data-screw-hit="mutter"]')!);
    expect(v.container.querySelector('[data-screw-dias]')).toBeNull();
    expect(v.container.querySelector('[data-screw-size="10"]')).not.toBeNull();
  });
});
