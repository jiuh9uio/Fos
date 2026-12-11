import { describe, expect, it } from 'vitest';
import { fieldsOf, fill, mmToDots, outside, resolve, type LabelDoc } from './model';
import { codeSvg, labelsHtml, labelSvg } from './renderSvg';
import { parseHostStatus, toZpl, zplNotes } from './zpl';
import { toTspl, tsplNotes } from './tspl';

const doc: LabelDoc = { w: 62, h: 29, elements: [
  { id: 't', type: 'text', x: 2, y: 2, size: 12, bold: true, text: '{{name}}' },
  { id: 'c', type: 'text', x: 2, y: 9, size: 8, text: 'Nr. {{code}} · {{nr:4}} · {{datum}}' },
  { id: 'q', type: 'qr', x: 42, y: 5, size: 18, data: 'inv:{{code}}' },
  { id: 'b', type: 'barcode', x: 2, y: 17, w: 36, h: 9, data: '{{code}}', text: true },
  { id: 'l', type: 'line', x: 2, y: 15, w: 36, thickness: 0.3 },
  { id: 'r', type: 'rect', x: 0.5, y: 0.5, w: 61, h: 28, thickness: 0.3 },
] };
const data = { name: 'Bohrmaschine', code: 'W-0042' };
const day = new Date(2026, 11, 1);

describe('Druckmodell', () => {
  it('Platzhalter: Felder, Datum, fortlaufende Nummer; unbekannte Felder bleiben leer', () => {
    expect(fill('{{name}} {{nr:3}} {{datum}} [{{gibtsnicht}}]', data, 4, 10, day)).toBe('Bohrmaschine 014 01.12.2026 []');
    const r = resolve(doc, data, 0, 1, day);
    expect((r.elements[1] as { text: string }).text).toBe('Nr. W-0042 · 0001 · 01.12.2026');
    expect((r.elements[2] as { data: string }).data).toBe('inv:W-0042');
    expect(fieldsOf(doc).sort()).toEqual(['code', 'name']);
  });
  it('Auflösung und Überstand', () => {
    expect(mmToDots(25.4, 203)).toBe(203); expect(mmToDots(62, 300)).toBe(732);
    expect(outside(doc)).toEqual([]);
    expect(outside({ ...doc, w: 40 })).toEqual(expect.arrayContaining(['q', 'r']));
  });
});

describe('Ausgabe als SVG (Vorschau, Windows, PDF)', () => {
  it('echte Millimeter, alle Elemente, gültige Codes', () => {
    const svg = labelSvg(resolve(doc, data, 0, 1, day));
    expect(svg).toContain('width="62mm" height="29mm" viewBox="0 0 62 29"');
    for (const id of ['t', 'c', 'q', 'b', 'l', 'r']) expect(svg).toContain(`data-el="${id}"`);
    expect(svg).toContain('Bohrmaschine');
    expect(codeSvg('qrcode', 'inv:W-0042', 18, 18)).toMatch(/<svg[^>]*width="18"[\s\S]*<path/);
    expect(codeSvg('datamatrix', 'ABC123', 10, 10)).toContain('<path');
    expect(codeSvg('code128', '', 30, 8)).toContain('stroke-dasharray'); // leer → Platzhalterkasten, kein Absturz
  });
  it('Seriendruck: je Etikett eine Seite in Etikettengröße', () => {
    const html = labelsHtml([0, 1, 2].map((i) => resolve(doc, data, i, 1, day)));
    expect(html).toContain('@page{size:62mm 29mm;margin:0}');
    expect(html.match(/<svg xmlns/g)!.length).toBe(3);
    expect(html).toContain('0003');
  });
});

describe('Ausgabe als ZPL (Zebra)', () => {
  it('203 dpi: Rahmen, Maße in Punkten, Felder, Kopien über ^PQ', () => {
    const z = toZpl(resolve(doc, data, 0, 1, day), 203, 3);
    expect(z.startsWith('^XA^CI28^PW496^LL232^LH0,0')).toBe(true);
    expect(z.endsWith('^PQ3,0,1,Y^XZ')).toBe(true);
    expect(z).toContain('^FO16,16^A0N,34,34^FDBohrmaschine^FS');
    expect(z).toMatch(/\^FO336,40\^BQN,2,\d+\^FDMA,inv:W-0042\^FS/);
    expect(z).toMatch(/\^BY\d\^FO16,136\^BCN,72,Y,N,N\^FDW-0042\^FS/);
    expect(z).toContain('^FO16,120^GB288,2,2^FS');
    expect(z).toContain('^FO4,4^GB488,224,2^FS');
  });
  it('Steuerzeichen im Text werden entschärft; Bild und Fettschrift werden gemeldet', () => {
    expect(toZpl({ w: 30, h: 10, elements: [{ id: 'x', type: 'text', x: 0, y: 0, size: 8, text: 'A^XZ~B' }] }, 203)).toContain('^FDA XZ B^FS');
    expect(zplNotes({ w: 30, h: 10, elements: [{ id: 'i', type: 'image', x: 0, y: 0, w: 5, h: 5, src: 'data:' }] })[0]).toMatch(/Windows-Treiber/);
    expect(zplNotes(doc)[0]).toMatch(/Fettschrift/);
  });
  it('Statusabfrage ~HS', () => {
    expect(parseHostStatus('\x02030,0,0,0232,000,0,0,0,000,0,0,0\x03\r\n\x02000,0,0,0,0,2,4,0,00000000,1,000\x03\r\n\x021234,0\x03')).toEqual({ paperOut: false, paused: false, formatsInBuffer: 0, headOpen: false, ribbonOut: false });
    expect(parseHostStatus('\x02030,1,1,0232,002,0,0,0,000,0,0,0\x03\r\n\x02000,0,1,1,0,2,4,0,00000000,1,000\x03')).toEqual({ paperOut: true, paused: true, formatsInBuffer: 2, headOpen: true, ribbonOut: true });
    expect(parseHostStatus('Unsinn')).toBeNull();
  });
});

describe('Ausgabe als TSPL (TSC)', () => {
  it('Maße in mm im Kopf, Elemente in Punkten, Kopien über PRINT', () => {
    const t = toTspl(resolve(doc, data, 0, 1, day), 203, 2).split('\r\n');
    expect(t.slice(0, 5)).toEqual(['SIZE 62 mm,29 mm', 'GAP 2 mm,0 mm', 'DIRECTION 1', 'REFERENCE 0,0', 'CLS']);
    expect(t).toContain('TEXT 16,16,"0",0,3,3,"Bohrmaschine"');
    expect(t.some((l) => /^QRCODE 336,40,M,\d+,A,0,"inv:W-0042"$/.test(l))).toBe(true);
    expect(t.some((l) => /^BARCODE 16,136,"128",72,1,0,\d,\d,"W-0042"$/.test(l))).toBe(true);
    expect(t).toContain('BOX 4,4,492,228,2');
    expect(t.at(-2)).toBe('PRINT 1,2');
  });
  it('Endlosband ohne Abstand; Anführungszeichen entschärft', () => {
    expect(toTspl({ w: 50, h: 20, continuous: true, elements: [{ id: 'x', type: 'text', x: 1, y: 1, size: 8, text: 'Kabel "L1"' }] }, 203)).toMatch(/GAP 0 mm,0 mm[\s\S]*"Kabel 'L1'"/);
    expect(tsplNotes({ w: 30, h: 10, elements: [{ id: 't', type: 'text', x: 0, y: 0, size: 8, text: 'x', align: 'center', w: 20 }] })[0]).toMatch(/linksbündig/);
  });
});

describe('Druckauftrag abbrechen – nur wo es wirklich geht', () => {
  it('laufende Aufträge sind nur auf Netzwerk-/MakeID-Wegen abbrechbar', async () => {
    const { canCancelRunning, cancellable, cancelJob, jobStore } = await import('./queue');
    const { printerStore } = await import('./printers');
    expect(canCancelRunning('zpl-tcp')).toBe(true);
    expect(canCancelRunning('makeid')).toBe(true);
    for (const a of ['windows', 'pdf', 'zpl-win', 'zpl-serial', 'ptouch-serial', 'escpos-win', 'escpos-serial', undefined]) expect(canCancelRunning(a)).toBe(false);
    printerStore.set({ profiles: [{ id: 'p1', adapter: 'zpl-serial' } as never, { id: 'p2', adapter: 'zpl-tcp' } as never], defaults: {} });
    expect(cancellable({ status: 'wartend', profileId: 'p1' })).toBe(true);
    expect(cancellable({ status: 'laeuft', profileId: 'p1' })).toBe(false);
    expect(cancellable({ status: 'laeuft', profileId: 'p2' })).toBe(true);
    expect(cancellable({ status: 'laeuft', profileId: 'weg' })).toBe(false);
    expect(cancellable({ status: 'uebergeben', profileId: 'p2' })).toBe(false);
    // Abbruch kommt zu spät: kein vorgetäuschtes „abgebrochen“, sondern ein ehrlicher Hinweis
    jobStore.set([{ id: 'j1', title: 't', profileId: 'p2', printerName: 'x', docs: [], copies: 1, status: 'laeuft', message: '', notes: [], created: '' } as never]);
    await cancelJob('j1', { cancel: async () => false } as never);
    const j = jobStore.get()[0];
    expect(j.status).toBe('laeuft');
    expect(j.message).toMatch(/nicht mehr möglich/);
    jobStore.set([]); printerStore.set({ profiles: [], defaults: {} });
  });
});
