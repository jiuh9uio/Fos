// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { CATALOG_TYPES, DRIVES, FAMILIES, searchCatalog } from '../data/screwCatalog';
import { drillText, presetOf, rowsOf, screwFields, screwInfo } from '../print/screwPresets';

afterEach(cleanup);

/** Die Hauptarten aus der Liste des Nutzers – jede muss auffindbar sein */
const ASKED = ['Trockenbauschrauben', 'Holzschrauben', 'Spanplattenschrauben', 'Holzbauschrauben', 'Konstruktionsschrauben', 'Schlüsselschrauben', 'Maschinenschrauben', 'Blechschrauben', 'Bohrschrauben', 'Schnellbauschrauben', 'Betonschrauben', 'Rahmenschrauben', 'Fensterbauschrauben', 'Stockschrauben', 'Schlossschrauben', 'Madenschrauben', 'Justierschrauben', 'Distanzschrauben', 'Ringschrauben', 'Hakenschrauben', 'Terrassenschrauben', 'Dielenschrauben', 'Fassadenschrauben', 'Dachschrauben', 'Spenglerschrauben', 'Möbelschrauben', 'Confirmatschrauben', 'Euroschrauben', 'Rückwandschrauben', 'Beschlagschrauben', 'Sockelleistenschrauben', 'Dübelschrauben', 'Gewindefurchende Schrauben', 'Gewindeschneidende Schrauben', 'Kunststoff-Direktverschraubungsschrauben', 'Passschrauben', 'Schulterschrauben', 'Dehnschrauben', 'Flanschschrauben', 'Bundschrauben', 'Verschlussschrauben', 'Hohlschrauben', 'Entlüftungsschrauben', 'Ölablassschrauben', 'Erdungsschrauben', 'Klemmschrauben', 'Abreißschrauben', 'Sicherungsschrauben', 'Rändelschrauben', 'Flügelschrauben', 'Hammerkopfschrauben', 'T-Nutenschrauben', 'Augenschrauben', 'Ankerschrauben', 'Fundamentschrauben', 'Stehbolzen', 'Stellschrauben', 'Spannschrauben', 'Druckschrauben', 'Zugschrauben', 'Anschlagschrauben', 'Befestigungsschrauben', 'Reparaturschrauben', 'Sicherheitsschrauben', 'Gerüstschrauben', 'Sanitärbefestigungsschrauben', 'Heizkörperschrauben', 'Geräteschrauben', 'Elektrodosenschrauben', 'Leiterplattenschrauben', 'Radschrauben', 'Zylinderkopfbefestigungsschrauben'];

/** Größe wählen wie am Bildschirm: Durchmesser antippen, dann die Länge aus der Liste */
function pickSize(root: Element, size: string) {
  const d = size.split('x')[0].replace('.', ',');
  const dia = [...root.querySelectorAll('[data-screw-dia]')].find((b) => [`Ø ${d}`, `M${d}`, `ST ${d}`].includes(b.getAttribute('data-screw-dia')!) && b.getAttribute('aria-pressed') !== 'true');
  if (dia) fireEvent.click(dia);
  fireEvent.click(root.querySelector(`[data-screw-size="${size}"]`)!);
}

describe('Schraubenkatalog', () => {
  it('jede genannte Hauptart gibt es genau einmal, mit mindestens einer Unterart', () => {
    for (const name of ASKED) expect(FAMILIES.filter((f) => f.name === name), name).toHaveLength(1);
    expect(FAMILIES.find((f) => f.name === 'Muttern')!.types.length).toBeGreaterThan(10);
    const ids = new Set(CATALOG_TYPES.map((t) => t.id));
    expect(ids.size).toBe(CATALOG_TYPES.length);
    for (const f of FAMILIES) { expect(f.types.length, f.name).toBeGreaterThan(0); for (const t of f.types) expect(ids.has(t), `${f.name}: ${t}`).toBe(true); }
  });
  it('jede Unterart hat Größen und einen Antrieb; keine Last- oder Momentangaben', () => {
    for (const t of CATALOG_TYPES) {
      // ohne feste Größenreihe nur, wo die Größe ausdrücklich von Hand nach Packung eingetragen wird
      if (!/laut Packung unten (selbst )?eintragen/.test(t.note ?? '')) expect(rowsOf(presetOf(t.id)!).length, t.id).toBeGreaterThan(0);
      expect(t.drives.length, t.id).toBeGreaterThan(0);
      expect(`${t.note ?? ''} ${t.name}`).not.toMatch(/\d\s*(kN|kg|Nm)\b/);
    }
  });
  it('Suche findet Hauptart, Norm und alte DIN-Nummer', () => {
    expect(searchCatalog('betonschraube').map((x) => x.type.id)).toContain('beton');
    expect(searchCatalog('DIN 912').map((x) => x.type.id)).toEqual(['zylinder']);
    expect(searchCatalog('din912').map((x) => x.type.id)).toEqual(['zylinder']);
    expect(searchCatalog('Stoppmutter').map((x) => x.type.id)).toEqual(['mutter-sicher-niedrig', 'mutter-sicher-hoch']);
    expect(searchCatalog('madenschraube').length).toBeGreaterThanOrEqual(4);
  });
  it('Betonschraube: Sechskant oder Torx, Bitgröße wird gewählt – nicht geschätzt', () => {
    const p = presetOf('beton')!;
    expect(p.drives).toEqual(['SW', 'TX']);
    expect(screwFields('schraube', p, [{ d: 7.5, l: 80 }], 'Sechskant mit Bund').zeile3).toBe('');
    expect(screwFields('schraube', p, [{ d: 7.5, l: 80 }], 'Senkkopf', { id: 'TX', n: 40 })).toEqual({ text: '7,5 × 80', zeile2: 'Betonschraube Senkkopf', zeile3: 'TX40' });
    expect(screwFields('schraube', p, [{ d: 10, l: 100 }], 'Sechskant mit Bund', { id: 'SW', n: 13 }).zeile3).toBe('SW 13');
    expect(DRIVES.TX.sizes).toContain(40);
  });
  it('benannte Gewinde (Radschraube) und Blechschrauben werden richtig geschrieben', () => {
    const rad = presetOf('rad-kegel')!, rows = rowsOf(rad);
    expect(rows[0].label).toBe('M12 × 1,5');
    expect(screwFields('schraube', rad, [rows[2].sizes[3]])).toMatchObject({ text: 'M14 × 1,5 × 28', zeile2: 'Radschraube Kegelbund 60°' });
    expect(screwFields('schraube', presetOf('blech-linsen')!, [{ d: 4.2, l: 19 }])).toMatchObject({ text: 'ST 4,2 × 19', zeile2: 'Blechschraube Linsenkopf ISO 7049' });
    expect(screwFields('schraube', presetOf('mutter-sicher-niedrig')!, [{ d: 8 }]).text).toBe('M8');
  });
  it('Oberfläche: suchen → Treffer antippen → Kopf, Antrieb, Bit, Größe → Etikett', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-e62x29']}><PrintPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Schraube suchen'), { target: { value: 'beton' } });
    fireEvent.click(v.container.querySelector('[data-screw-hit="beton"]')!);
    expect(v.container.querySelector('[data-screw-step="art"]')!.textContent).toContain('Betonschrauben');
    fireEvent.click(v.container.querySelector('[data-screw-head="Senkkopf"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-drive="TX"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-bit="40"]')!);
    pickSize(v.container, '7.5x80');
    const val = (l: string) => (v.container.querySelector(`input[aria-label="${l}"]`) as HTMLInputElement).value;
    expect([val('Text'), val('zeile2'), val('zeile3')]).toEqual(['7,5 × 80', 'Betonschraube Senkkopf', 'TX40']);
    expect(v.container.querySelector('[data-screw-note]')!.textContent).toContain('Richtwert');
    // andere Schraube wählen: Muttern
    fireEvent.click(v.container.querySelector('[data-screw-change]')!);
    fireEvent.click(v.container.querySelector('[data-screw-area="Muttern & Scheiben"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="muttern"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-type="mutter-flansch"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-size="10"]')!);
    expect(val('Text')).toBe('M10');
    expect(val('zeile2')).toBe('Flanschmutter EN 1661');
  });
  it('Bibliothek: Suche nach „Betonschraube“ findet die Schrauben-Vorlagen', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Bibliothek durchsuchen'), { target: { value: 'Betonschraube' } });
    const designs = [...v.container.querySelectorAll('[data-lib-grid] [data-lib-design]')].map((e) => e.getAttribute('data-lib-design'));
    expect(designs).toContain('schraube');
    expect(designs).toContain('schrauben-tabelle');
  });
  it('Vorbohren: Holz als Richtwert-Spanne, metrisch aus der Maßtabelle, selbstbohrend ohne, sonst Hersteller', () => {
    expect(drillText(presetOf('spanplatte')!, { d: 4, l: 40 })).toBe('Hartholz Ø 2,5–3 mm, Weichholz meist ohne (Richtwert)');
    expect(drillText(presetOf('spanplatte')!, { d: 6, l: 80 }, true)).toBe('Ø 3,5–4');
    expect(drillText(presetOf('zylinder')!, { d: 8, l: 20 })).toBe('Durchgangsloch Ø 9, Gewinde-Kernloch Ø 6,8');
    expect(drillText(presetOf('schnellbau-fein')!, { d: 3.5, l: 35 })).toContain('ohne Vorbohren');
    expect(drillText(presetOf('beton')!, { d: 7.5, l: 80 })).toBe('Vorbohren laut Hersteller');
    expect(drillText(presetOf('mutter')!, { d: 8 })).toBe('');
  });
  it('Trockenbauschrauben: eigene Hauptart, Suche „trockenbau“ findet sie', () => {
    expect(FAMILIES.find((f) => f.id === 'trockenbau')!.types).toContain('schnellbau-fein');
    expect(searchCatalog('trockenbau').map((x) => x.type.id)).toContain('gipsfaser');
  });
  it('QR-Etikett: Größe, Art, Antrieb sichtbar – alles Weitere im QR-Klartext', () => {
    const p = presetOf('spanplatte')!;
    const f = screwFields('schraube-qr', p, [{ d: 4, l: 40 }], 'Senkkopf', { id: 'TX', n: 20 });
    expect([f.text, f.zeile2, f.zeile3]).toEqual(['4 × 40', 'Spanplattenschraube', 'Senkkopf · TX20']);
    expect(f.info).toBe('Spanplattenschraube Senkkopf · 4 × 40 · Antrieb TX20 · Vorbohren: Hartholz Ø 2,5–3 mm, Weichholz meist ohne (Richtwert)');
    expect(screwInfo(presetOf('zylinder')!, [{ d: 6, l: 20 }])).toBe('Zylinderkopfschraube · M6 × 20 · Antrieb Innensechskant SW 5 · ISO 4762 (früher DIN 912) · Vorbohren: Durchgangsloch Ø 6,6, Gewinde-Kernloch Ø 5');
  });
  it('Dübel: Bohrer = Dübel-Ø, Tiefe als Richtwert, passende Schraube aus der Dübel-Tabelle', () => {
    expect(screwFields('duebel', presetOf('d-spreiz')!, [{ d: 8, l: 40 }])).toEqual({ text: '8 × 40', zeile2: 'Spreizdübel', zeile3: 'Bohrer Ø 8 · Schraube 4,5–6' });
    expect(drillText(presetOf('d-bolzen')!, { d: 10, l: 90 })).toBe('Bohrer Ø 10, Bohrtiefe laut Zulassung');
    expect(drillText(presetOf('duebel')!, { d: 5, l: 50 })).toBe('passt in Dübel Ø 6 oder 8 (Packung maßgeblich)');
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-duebel-e62x29']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-screw-group="beton"]')).toBeNull(); // nur Dübel zur Auswahl
    fireEvent.click(v.container.querySelector('[data-screw-group="kunststoffduebel"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-type="d-universal"]')!);
    pickSize(v.container, '10x50');
    expect((v.container.querySelector('input[aria-label="Text"]') as HTMLInputElement).value).toBe('10 × 50');
    expect(v.container.querySelector('[data-screw-drill]')!.textContent).toContain('Bohrer Ø 10');
  });
  it('Konfigurator: erledigte Schritte klappen zu, oben steht die ganze Auswahl', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-qr-e62x29']}><PrintPage /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-screw-area="Holz"]')!);
    fireEvent.click(document.body.querySelector('[data-screw-dialog] [data-screw-group="spanplatte"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-head="Senkkopf"]')!);
    expect(v.container.querySelector('[data-screw-head]')).toBeNull();
    expect(v.container.querySelector('[data-screw-step="kopf"]')!.textContent).toContain('Senkkopf');
    fireEvent.click(v.container.querySelector('[data-screw-drive="TX"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-bit="20"]')!);
    pickSize(v.container, '4x40');
    expect(v.container.querySelector('[data-screw-summary]')!.textContent).toBe('SpanplattenschraubenSenkkopfTX204 × 40');
    const prev = v.container.querySelector('[data-label-preview]')!.innerHTML;
    expect(prev).toContain('4 × 40'); expect(prev).toContain('TX20');
    fireEvent.click(v.container.querySelector('[data-screw-edit="kopf"]')!);
    fireEvent.click(v.container.querySelector('[data-screw-head="Linsenkopf"]')!);
    expect((v.container.querySelector('input[aria-label="zeile3"]') as HTMLInputElement).value).toBe('Linsenkopf · TX20');
  });
});
