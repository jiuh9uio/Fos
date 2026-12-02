import { describe, expect, it } from 'vitest';
import { boxOf, fieldsOf, outside, resolve } from '../print/model';
import { CATEGORIES, DESIGNS, FORMATS, LIBRARY, libraryFormat, tapeOfFormat } from '../print/library';
import { safeMm } from '../print/ptouch';
import { labelSvg } from '../print/renderSvg';
import { SOURCE_FIELDS } from '../print/sources';

describe('Etiketten-Bibliothek', () => {
  it('viele Vorlagen, eindeutige Kennungen, jede Kategorie belegt', () => {
    expect(LIBRARY.length).toBeGreaterThan(100);
    expect(new Set(LIBRARY.map((t) => t.id)).size).toBe(LIBRARY.length);
    for (const c of CATEGORIES) expect(LIBRARY.some((t) => t.group === c), c).toBe(true);
    for (const t of LIBRARY) expect(libraryFormat(t), t.id).toBeDefined();
  });
  it('jedes Element liegt auf dem Etikett; bei Bändern nur im bedruckbaren Streifen', () => {
    for (const t of LIBRARY) {
      expect(outside(t.doc), t.id).toEqual([]);
      const f = libraryFormat(t)!;
      if (!f.band) continue;
      const m = (t.doc.h - safeMm(tapeOfFormat(f))) / 2;
      expect(!!t.doc.tube, t.id).toBe(!!f.tube);
      for (const e of t.doc.elements) {
        const b = boxOf(e);
        expect(e.y, `${t.id}/${e.type} oben`).toBeGreaterThanOrEqual(m - 1e-6);
        expect(e.y + b.h, `${t.id}/${e.type} unten`).toBeLessThanOrEqual(t.doc.h - m + 1e-6);
      }
    }
  });
  it('Text bleibt in seiner Breite, Schrift ist lesbar groß (ab 5 pt)', () => {
    for (const t of LIBRARY) for (const e of t.doc.elements) if (e.type === 'text') {
      expect(e.w, t.id).toBeGreaterThan(5);
      expect(e.x + e.w!, t.id).toBeLessThanOrEqual(t.doc.w + 1e-6);
      expect(e.size, `${t.id} ${e.text}`).toBeGreaterThanOrEqual(5);
    }
  });
  it('nur Felder, die die Datenquelle liefert; freie Eingaben haben Beschriftungen', () => {
    for (const t of LIBRARY) {
      // Datenquellen liefern feste Felder; freie Vorlagen dürfen eigene Felder haben (z. B. Tabellenzellen), brauchen dann aber eine Beschriftung
      if (t.source !== 'frei') for (const f of fieldsOf(t.doc)) expect(SOURCE_FIELDS[t.source], `${t.id}: ${f}`).toContain(f);
      if (t.source === 'frei') for (const f of fieldsOf(t.doc)) expect(t.hints?.[f], `${t.id}: Beschriftung für ${f}`).toBeTruthy();
    }
  });
  it('jede Vorlage lässt sich mit Beispieldaten zeichnen (Codes gültig)', () => {
    const sample: Record<string, string> = { text: 'Beispiel 123', zeile2: 'Zeile zwei', zeile3: 'Zeile drei', name: 'Gerät', code: 'G-0001', kennung: 'inv:G-0001', seriennummer: 'SN123456', nummer: '100200', lagerplatz: 'A-01', pruefart: 'Geprüft', pruefdatum: '01.12.2026', pruefer: 'M. Muster', naechste: '01.12.2027', aufgabe: 'Filter wechseln', zuletzt: '01.06.2026', faellig: '01.12.2026', schutz: 'B16 A', rcd: 'FI 1', querschnitt: '1,5 mm²', art: 'Werkzeug', bereich: 'EG', hersteller: 'H', modell: 'M', standort: 'Werkstatt' };
    for (const t of LIBRARY) {
      const svg = labelSvg(resolve(t.doc, sample));
      expect(svg, t.id).not.toContain('Code?');
    }
  });
  it('Formate: Bänder 6–24 mm, Etiketten bis 100 × 150 mm; jedes Design hat mindestens ein Format', () => {
    expect(Object.values(FORMATS).filter((f) => f.band && !f.tube).map((f) => f.h)).toEqual([6, 9, 12, 18, 24]);
    expect(Object.values(FORMATS).filter((f) => f.tube).map((f) => f.h)).toEqual([5.8, 8.8, 11.7, 17.7, 23.6]);
    expect(FORMATS.e100x150).toMatchObject({ w: 100, h: 150 });
    for (const d of DESIGNS) expect(d.formats.length, d.id).toBeGreaterThan(0);
  });
});
