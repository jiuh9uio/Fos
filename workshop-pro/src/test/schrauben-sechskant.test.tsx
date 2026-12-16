import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { AREAS, CATALOG_TYPES, FAMILIES } from '../data/screwCatalog';
import { drillText, presetOf, screwFields } from '../print/screwPresets';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const page = (url: string) => {
  const v = render(<MemoryRouter initialEntries={[url]}><PrintPage /></MemoryRouter>);
  return { v, q: (s: string) => document.body.querySelector(s) as HTMLElement };
};

describe('Sechskant überall wählbar', () => {
  it('jede Art mit Sechskantkopf bietet Außensechskant (SW) an', () => {
    for (const t of CATALOG_TYPES) {
      const heads = [t.head, ...(t.heads ?? [])].join(' ');
      if (/Sechskant/.test(heads) && !/Innensechskant/.test(heads)) expect(t.drives, t.id).toContain('SW');
    }
  });
  it('Sechskant-Holzschraube: Schlüsselweiten stehen sofort zur Wahl, SW 13 landet auf dem Etikett', () => {
    const { v, q } = page('/drucken?vorlage=lib-schraube-e62x29');
    fireEvent.change(v.getByLabelText('Schraube suchen'), { target: { value: 'Schlüsselschraube' } });
    fireEvent.click(q('[data-screw-hit="schluessel"]'));
    expect(q('[data-screw-drive="SW"]').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(q('[data-screw-bit="13"]'));
    expect(q('[data-screw-step="antrieb"]').textContent).toContain('SW 13');
    fireEvent.click(q('[data-screw-dia="Ø 8"]'));
    fireEvent.click(q('[data-screw-size="8x80"]'));
    expect((v.getByLabelText('Text') as HTMLInputElement).value).toBe('8 × 80');
    expect(Object.values(v.getAllByRole('textbox')).map((x) => (x as HTMLInputElement).value).join(' ')).toContain('SW 13');
  });
  it('Spanplattenschraube mit Sechskantkopf: Außensechskant wird vorgewählt', () => {
    const { v, q } = page('/drucken?vorlage=lib-schraube-e62x29');
    fireEvent.change(v.getByLabelText('Schraube suchen'), { target: { value: 'Spanplatte' } });
    fireEvent.click(q('[data-screw-hit="spanplatte"]'));
    fireEvent.click(q('[data-screw-head="Sechskant"]'));
    expect(q('[data-screw-drive="SW"]').getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-screw-bits]')).not.toBeNull();
  });
});

describe('Druckseite: andere Schraube wählen ändert das Etikett', () => {
  it('übernommene Texte der vorigen Schraube werden ersetzt', () => {
    const { v, q } = page('/drucken?vorlage=lib-schraube-e62x29&feld.text=8%20%C3%97%2080&feld.zeile2=Sechskant-Holzschraube%20Sechskant%20DIN%20571&feld.zeile3=SW%2013');
    expect((v.getByLabelText('Text') as HTMLInputElement).value).toBe('8 × 80');
    fireEvent.change(v.getByLabelText('Schraube suchen'), { target: { value: 'Spanplatte' } });
    fireEvent.click(q('[data-screw-hit="spanplatte"]'));
    fireEvent.click(q('[data-screw-dia="Ø 4"]'));
    fireEvent.click(q('[data-screw-size="4x40"]'));
    expect((v.getByLabelText('Text') as HTMLInputElement).value).toBe('4 × 40');
    expect((v.getByLabelText('zeile2') as HTMLInputElement).value).toContain('Spanplattenschraube');
  });
});

describe('Holzdübel, Flachdübel und Winkel', () => {
  it('Dübel-Etikett bietet Holzdübel und Flachdübel an', () => {
    const f = FAMILIES.find((x) => x.id === 'holzduebel')!;
    expect(f.area).toBe('Dübel & Anker');
    expect(f.types).toEqual(['d-holz-riffel', 'd-holz-spiral', 'd-holz-glatt', 'd-flach']);
    const riffel = presetOf('d-holz-riffel')!;
    expect(screwFields('duebel', riffel, [{ d: 8, l: 40 }]).text).toBe('8 × 40');
    expect(drillText(riffel, { d: 8, l: 40 })).toBe('Bohrer Ø 8, in jedes Teil ca. 21 mm tief (Richtwert)');
    expect(drillText(presetOf('d-flach')!, { d: 1, t: 'Größe 10' })).toContain('Größe 10');
  });
  it('eigene Kategorie „Winkel & Verbinder“ beim Schrauben-Etikett, ohne Belastungsangaben', () => {
    expect(AREAS).toContain('Winkel & Verbinder');
    const ids = FAMILIES.filter((f) => f.area === 'Winkel & Verbinder').flatMap((f) => f.types);
    expect(ids).toEqual(expect.arrayContaining(['w-loch', 'w-rippe', 'w-stuhl', 'w-flach', 'w-lochband', 'w-balkenschuh', 'w-t']));
    for (const id of ids) expect(drillText(presetOf(id)!, undefined)).toContain('laut Hersteller');
    const { q } = page('/drucken?vorlage=lib-schraube-e62x29');
    fireEvent.click(q('[data-screw-area="Winkel & Verbinder"]'));
    fireEvent.click(q('[data-screw-dialog] [data-screw-group="winkel"]'));
    fireEvent.click(q('[data-screw-type="w-loch"]'));
    expect(q('[data-screw-step="antrieb"]')).toBeNull();
    fireEvent.click(q('[data-screw-size="70 × 70 × 55"]'));
    expect((document.body.querySelector('input[aria-label="Text"]') as HTMLInputElement).value).toBe('70 × 70 × 55');
  });
});

import { lengthRule } from '../print/screwPresets';
describe('Wie wird die Länge gemessen?', () => {
  it('Senkkopf ganz, Linsensenkkopf bis zur Senkkante, sonst ab unter dem Kopf, ohne Kopf ganz', () => {
    expect(lengthRule(presetOf('spanplatte')!, 'Senkkopf')!.rule).toBe('gesamt');
    expect(lengthRule(presetOf('spanplatte')!, 'Linsensenkkopf')!.rule).toBe('senkkante');
    expect(lengthRule(presetOf('spanplatte')!, 'Linsenkopf')!.rule).toBe('unterKopf');
    expect(lengthRule(presetOf('sechskant')!)!.rule).toBe('unterKopf');
    expect(lengthRule(presetOf('zylinder')!)!.rule).toBe('unterKopf');
    expect(lengthRule(presetOf('gewindestange')!)?.rule ?? 'ohneKopf').toBe('ohneKopf');
    expect(lengthRule(presetOf('d-holz-riffel')!)!.rule).toBe('ohneKopf');
    expect(lengthRule(presetOf('mutter')!)).toBeNull();
  });
  it('in der Auswahl als aufklappbares Bild beim Eintippen der Länge', () => {
    const { v, q } = page('/drucken?vorlage=lib-schraube-e62x29');
    fireEvent.change(v.getByLabelText('Schraube suchen'), { target: { value: 'Spanplatte' } });
    fireEvent.click(q('[data-screw-hit="spanplatte"]'));
    fireEvent.click(q('[data-screw-head="Senkkopf"]'));
    expect(q('[data-len-how="gesamt"]').textContent).toContain('ganze Länge');
    fireEvent.click(q('[data-screw-edit="kopf"]'));
    fireEvent.click(q('[data-screw-head="Zylinderkopf"]'));
    expect(q('[data-len-how="unterKopf"]').textContent).toContain('Unterseite des Kopfes');
  });
});
