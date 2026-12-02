import { describe, expect, it } from 'vitest';
import { consumableOf } from '../print/consumables';
import { exampleData } from '../print/examples';
import { LIBRARY, libraryFormat } from '../print/library';
import { resolve, type LabelDoc } from '../print/model';
import { emptyProfile } from '../print/printers';
import { codeModules } from '../print/renderSvg';
import { validateDoc, validateJob } from '../print/validate';

const PT = (mm = 12) => emptyProfile({ adapter: 'ptouch-win', deviceName: 'PT', model: 'PT-E560BT', ptTape: mm, device: 'pt-e560bt' });
const WIN = (w = 50, h = 25, dpi = 300) => emptyProfile({ adapter: 'windows', deviceName: 'X', dpi, media: { w, h, continuous: false, gap: 2, material: '', ribbon: '' } });
const band = (els: LabelDoc['elements'], h = 12): LabelDoc => ({ w: 60, h, continuous: true, elements: els });
const lv = (doc: LabelDoc, p = PT(), c?: string) => validateDoc(doc, p, c ? consumableOf(c) : undefined);
const has = (list: { level: string; text: string }[], level: string, part: string) => list.some((i) => i.level === level && i.text.includes(part));

describe('Prüfung vor dem Druck', () => {
  it('Code-Module: QR v1 = 21, DataMatrix 12×12, Code 128 mit Start/Stopp', () => {
    expect(codeModules('qrcode', 'inv:G-0001')).toBe(21);
    expect(codeModules('datamatrix', 'G-0001')).toBe(12);
    expect(codeModules('code128', 'SN123456')).toBe(101);
  });
  it('Etikettenrand: über den Rand → Fehler', () => {
    expect(has(lv(band([{ id: 'a', type: 'text', x: 1, y: 11, size: 10, text: 'X', w: 20 }])), 'fehler', 'Etikettenrand')).toBe(true);
  });
  it('P-touch 12 mm: außerhalb des Druckkopfs → Fehler; im Randbereich → Warnung; Mitte → nichts', () => {
    const t = (y: number) => lv(band([{ id: 'a', type: 'text', x: 1, y, size: 5, text: 'Kurz', w: 20 }]));
    expect(has(t(0.3), 'fehler', 'außerhalb des Druckkopfs')).toBe(true);
    expect(has(t(0.8), 'warnung', 'Randbereich')).toBe(true);
    expect(t(4).filter((i) => i.level !== 'hinweis')).toEqual([]);
  });
  it('MakeID D50: Etikett 50 mm breit, Druckbreite 48 mm → Rand fehlt', () => {
    const p = { ...WIN(50, 20), device: 'makeid-d50' };
    const d = (x: number): LabelDoc => ({ w: 50, h: 20, elements: [{ id: 'a', type: 'text', x, y: 5, size: 12, text: 'AB', w: 10 }] });
    expect(has(validateDoc(d(0.5), p), 'fehler', 'höchstens 48 mm')).toBe(true);
    expect(validateDoc(d(2), p).some((i) => i.text.includes('48 mm'))).toBe(false);
  });
  it('QR-Größe nach Druckpunkten je Modul (180 dpi): zu klein → Fehler, knapp → Warnung, groß → in Ordnung', () => {
    const q = (size: number) => lv(band([{ id: 'q', type: 'qr', x: 20, y: (24 - size) / 2, size, data: 'inv:G-0001' }], 24), PT(24));
    expect(has(q(5), 'fehler', 'nicht verlässlich druckbar')).toBe(true);
    expect(has(q(5), 'warnung', '0,25 mm')).toBe(true);
    expect(has(q(8), 'warnung', 'Richtwert mindestens 3')).toBe(true);
    expect(q(14).filter((i) => i.level !== 'hinweis')).toEqual([]);
  });
  it('Ruhezone: Text zu nah am QR-Code → Warnung; Rand zu knapp → Hinweis', () => {
    const els: LabelDoc['elements'] = [{ id: 'q', type: 'qr', x: 2, y: 2, size: 14, data: 'inv:G-0001' }, { id: 't', type: 'text', x: 16.5, y: 6, size: 10, text: 'Werkzeug', w: 40 }];
    expect(has(validateDoc({ w: 62, h: 29, elements: els }, WIN(62, 29)), 'warnung', 'Ruhezone')).toBe(true);
    els[1] = { ...els[1], x: 26 };
    const r = validateDoc({ w: 62, h: 29, elements: els }, WIN(62, 29));
    expect(r.some((i) => i.text.includes('Ruhezone'))).toBe(false);
    expect(has(r, 'hinweis', 'Etikettenrand')).toBe(true);
    // Strichcode: 10 Module Ruhezone
    expect(has(validateDoc({ w: 62, h: 29, elements: [{ id: 'b', type: 'barcode', x: 1, y: 5, w: 40, h: 10, data: 'SN123456' }, { id: 't', type: 'text', x: 41.5, y: 6, size: 10, text: 'X' }] }, WIN(62, 29)), 'warnung', 'Ruhezone')).toBe(true);
  });
  it('Code ohne Inhalt → Fehler', () => {
    expect(has(validateDoc({ w: 50, h: 25, elements: [{ id: 'q', type: 'qr', x: 2, y: 2, size: 20, data: ' ' }] }, WIN()), 'fehler', 'ohne Inhalt')).toBe(true);
  });
  it('Kontrast aus der eingelegten Kassette', () => {
    const d = band([{ id: 'q', type: 'qr', x: 20, y: 1.2, size: 9.5, data: 'inv:G-0001' }]);
    expect(has(lv(d, PT(), 'brother-tze-335'), 'warnung', 'umgekehrten Code')).toBe(true);
    expect(has(lv(d, PT(), 'brother-tze-531'), 'warnung', 'wenig Kontrast')).toBe(true);
    expect(has(lv(d, PT(), 'brother-tze-131'), 'hinweis', 'transparentes Band')).toBe(true);
    expect(lv(d, PT(), 'brother-tze-231').some((i) => i.text.includes('Kontrast'))).toBe(false);
  });
  it('Schriftgröße nach Auflösung und Stauchung', () => {
    expect(has(lv(band([{ id: 't', type: 'text', x: 2, y: 4, size: 4, text: 'klein', w: 30 }])), 'warnung', 'kaum lesbar')).toBe(true);
    expect(lv(band([{ id: 't', type: 'text', x: 2, y: 4, size: 6, text: 'gut', w: 30 }])).some((i) => i.text.includes('lesbar'))).toBe(false);
    expect(has(lv(band([{ id: 't', type: 'text', x: 2, y: 3, size: 12, text: 'Ein sehr langer Text, der nicht passt', w: 30 }])), 'warnung', 'gestaucht')).toBe(true);
  });
  it('Ausrichtung: gleiche Größe, aber gedreht → Warnung', () => {
    expect(has(validateDoc({ w: 25, h: 50, elements: [] }, WIN(50, 25)), 'warnung', 'gedreht')).toBe(true);
  });
  it('Auftrag: gleiche Meldungen nur einmal, Fehler zuerst', () => {
    const d = band([{ id: 't', type: 'text', x: 2, y: 4, size: 4, text: 'x', w: 30 }, { id: 'u', type: 'text', x: 1, y: 11, size: 10, text: 'X', w: 20 }]);
    const r = validateJob([d, d], PT());
    expect(r[0].level).toBe('fehler'); expect(r.filter((i) => i.text.includes('kaum lesbar'))).toHaveLength(1);
  });
  it('jede Bibliotheks-Vorlage ist auf ihrem passenden Material ohne Fehler druckbar', () => {
    const bad: string[] = [];
    for (const t of LIBRARY) {
      const f = libraryFormat(t)!, doc = resolve(t.doc, exampleData(t));
      const p = f.band ? PT(f.h) : WIN(f.w, f.h, 300);
      for (const i of validateDoc(doc, p)) if (i.level === 'fehler') bad.push(`${t.id}: ${i.text}`);
    }
    expect(bad).toEqual([]);
  });
});
