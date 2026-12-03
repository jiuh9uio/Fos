// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { buildImport, findHeaderRow, guessMapping, parseDate, parsePrice } from '../calc/inventoryImport';
import { decodeText, parseCsv, readTableFile, readXlsx } from '../core/tableFile';
import { addAsset, assetStore } from '../store/assets';

const fixture = () => new Uint8Array(readFileSync(join(process.cwd(), 'src/test/fixtures/geraeteliste.xlsx')));

/** Kleines ZIP von Hand (deflate), um auch Inline-Text und fehlende Zellbezüge zu prüfen. */
function zip(files: Record<string, string>): Uint8Array {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], cd: Uint8Array[] = [];
  let off = 0;
  const le = (n: number, len: number) => { const b = new Uint8Array(len); for (let i = 0; i < len; i++) b[i] = (n >>> (8 * i)) & 255; return b; };
  const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
  for (const [name, text] of Object.entries(files)) {
    const n = enc.encode(name), raw = enc.encode(text), data = new Uint8Array(deflateRawSync(raw));
    const local = cat(le(0x04034b50, 4), le(20, 2), le(0, 2), le(8, 2), le(0, 4), le(0, 4), le(data.length, 4), le(raw.length, 4), le(n.length, 2), le(0, 2), n, data);
    cd.push(cat(le(0x02014b50, 4), le(20, 2), le(20, 2), le(0, 2), le(8, 2), le(0, 4), le(0, 4), le(data.length, 4), le(raw.length, 4), le(n.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4), n));
    parts.push(local); off += local.length;
  }
  const c = cat(...cd);
  return cat(...parts, c, le(0x06054b50, 4), le(0, 2), le(0, 2), le(cd.length, 2), le(cd.length, 2), le(c.length, 4), le(off, 4), le(0, 2));
}

describe('Tabellen lesen', () => {
  it('CSV: Semikolon, Anführungszeichen, Zeilenumbruch im Feld, BOM; Komma- und Tab-Trennung', () => {
    expect(parseCsv('﻿Name;Marke\r\n"Säge; groß";"Ma""kita"\n"zwei\nZeilen";X\n\n')).toEqual([['Name', 'Marke'], ['Säge; groß', 'Ma"kita'], ['zwei\nZeilen', 'X']]);
    expect(parseCsv('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('CSV aus Excel unter Windows (Windows-1252) wird mit Umlauten gelesen', () => {
    expect(decodeText(new Uint8Array([0x53, 0xe4, 0x67, 0x65]))).toBe('Säge');
    expect(decodeText(new TextEncoder().encode('Säge'))).toBe('Säge');
  });

  it('echte .xlsx (mit openpyxl erzeugt): Text, Zahl, Datum als Tageszahl, leere Zelle', async () => {
    const rows = await readXlsx(fixture());
    expect(rows[0]).toEqual(['Geräteliste Werkstatt']);
    expect(rows[1][1]).toBe('Bezeichnung');
    expect(rows[2].slice(0, 3)).toEqual(['INV-001', 'Akku-Bohrschrauber GSR 18V-55', 'Bosch']);
    expect(parseDate(rows[2][7])).toBe('2023-04-17');
    expect(Number(rows[2][8])).toBeCloseTo(199.9, 6);
    expect(rows[4][4] ?? '').toBe('');
  });

  it('selbst gepackte .xlsx: Inline-Text, Zellen ohne Bezug, Blatt über Beziehung gefunden', async () => {
    const x = zip({
      'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="A" r:id="rId7"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId7" Target="worksheets/blatt.xml"/></Relationships>',
      'xl/worksheets/blatt.xml': '<worksheet><sheetData><row><c t="inlineStr"><is><t>Name</t></is></c><c t="inlineStr"><is><t>Marke</t></is></c></row><row><c r="B2" t="str"><v>Makita</v></c></row></sheetData></worksheet>',
    });
    expect(await readXlsx(x)).toEqual([['Name', 'Marke'], ['', 'Makita']]);
  });

  it('altes .xls und Unsinn werden verständlich abgelehnt', async () => {
    await expect(readTableFile('a.xls', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).rejects.toThrow(/alte Excel-Format/);
    await expect(readTableFile('a.xlsx', new Uint8Array([0x50, 0x4b, 1, 2, 3]))).rejects.toThrow(/keine gültige Excel-Datei/);
    await expect(readTableFile('a.ods', new Uint8Array([1, 2]))).rejects.toThrow(/nicht gelesen/);
  });
});

describe('Import-Logik', () => {
  beforeEach(() => { localStorage.clear(); assetStore.set(() => ({ sites: [], assets: [], counters: {} })); });

  it('Datum und Preis in deutschen und anderen Schreibweisen', () => {
    expect(parseDate('17.04.2023')).toBe('2023-04-17');
    expect(parseDate('2023-04-17')).toBe('2023-04-17');
    expect(parseDate('45033')).toBe('2023-04-17');
    expect(parseDate('31.02.2023')).toBeNull();
    expect(parseDate('04/17/2023')).toBeNull();
    expect(parsePrice('1.234,56 €')).toBe(1234.56);
    expect(parsePrice('89,00')).toBe(89);
    expect(parsePrice('1,234.50')).toBe(1234.5);
    expect(parsePrice('199.9')).toBe(199.9);
    expect(parsePrice('1.500')).toBe(1500);
    expect(parsePrice('kostenlos')).toBeNull();
  });

  it('Überschrift unter einer Titelzeile gefunden, Spalten deutsch und englisch erkannt', async () => {
    const rows = await readXlsx(fixture());
    const h = findHeaderRow(rows);
    expect(h).toBe(1);
    expect(guessMapping(rows[h])).toEqual({ name: 1, manufacturer: 2, model: 3, serial: 4, inventoryNo: 0, location: 5, person: 6, purchaseDate: 7, price: 8 });
    expect(guessMapping(['Brand', 'Product name', 'Serial number', 'Article number', 'Assigned to'])).toEqual({ manufacturer: 0, name: 1, serial: 2, model: 3, person: 4 });
  });

  it('Werkzeug, Akku, Ladegerät erkannt; Daten übernommen; Unbekanntes als Hinweis; Leerzeilen weg', async () => {
    const rows = await readXlsx(fixture());
    const items = buildImport(rows, 1, guessMapping(rows[1]), [], 'werkzeug').filter((i) => !i.skip);
    expect(items.map((i) => i.extra.category)).toEqual(['Elektrowerkzeug', 'Akku', 'Ladegerät', 'Sonstiges']);
    expect(items[0].extra).toMatchObject({ manufacturer: 'Bosch', model: '06019H5200', serial: '123456789', location: 'Bus 1', purchaseDate: '2023-04-17', price: 199.9, power: 'akku' });
    expect(items[0].extra.notes).toBe('Zugewiesen an: Max');
    expect(items[0].extra.inventoryNo).toBe('INV-001');
    expect(items[1].extra).toMatchObject({ voltage: 18, capacityAh: 5, price: 89 });
    expect(items[3].notes).toEqual(['Kaufdatum „irgendwann“ nicht erkannt']);
    expect(items[3].extra.purchaseDate).toBeUndefined();
  });

  it('Doppelte Seriennummer (im Inventar oder in der Liste) wird übersprungen, nichts überschrieben', () => {
    const old = addAsset('werkzeug', 'Alt', null, { manufacturer: 'Bosch', serial: '123 456' });
    const rows = [['Name', 'Hersteller', 'Seriennummer'], ['Neu', 'bosch', '123456'], ['B', 'Bosch', '9'], ['C', 'Bosch', '9'], ['D', 'Makita', '9']];
    const r = buildImport(rows, 0, guessMapping(rows[0]), assetStore.get().assets, 'werkzeug');
    expect(r.map((i) => i.skip ?? 'ok')).toEqual(['Seriennummer 123456 ist schon im Inventar', 'ok', 'Seriennummer 9 ist schon im Inventar', 'ok']);
    expect(assetStore.get().assets.find((a) => a.id === old.id)!.name).toBe('Alt');
  });

  it('ohne Bezeichnungsspalte: Name aus Marke, Art und Modell', () => {
    const rows = [['Marke', 'Geräteart', 'Modell'], ['Makita', 'Kappsäge', 'LS1019']];
    expect(buildImport(rows, 0, guessMapping(rows[0]), [], 'werkzeug')[0].name).toBe('Makita Kappsäge LS1019');
  });
});

describe('Import-Oberfläche', () => {
  beforeEach(() => { localStorage.clear(); assetStore.set(() => ({ sites: [], assets: [], counters: {} })); });
  afterEach(() => { cleanup(); window.location.hash = ''; });

  it('Datei wählen → Zuordnung vorgeschlagen → Vorschau → übernehmen → Rückgängig', async () => {
    window.location.hash = '#/inventar?neu=werkzeug';
    const a = render(<App />);
    fireEvent.click(await a.findByRole('button', { name: /Liste importieren/ }, { timeout: 5000 }));
    const input = a.container.querySelector('[data-import-file]') as HTMLInputElement;
    const csv = 'Bezeichnung;Hersteller;Seriennummer;Kaufpreis\nAkku-Schlagschrauber;Makita;S1;149,90\nAkku 18 V 3,0 Ah;Makita;;\nLadegerät DC18RC;Makita;;\n';
    const file = new File([csv], 'liste.csv', { type: 'text/csv' });
    Object.defineProperty(file, 'arrayBuffer', { value: async () => new TextEncoder().encode(csv).buffer });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(a.container.querySelector('[data-import-mapping]')).toBeTruthy());
    expect((a.container.querySelector('[data-map="manufacturer"]') as HTMLSelectElement).value).toBe('1');
    expect(a.container.querySelector('[data-import-preview]')!.textContent).toContain('Akku-Schlagschrauber');
    fireEvent.change(a.container.querySelector('[data-import-system]')!, { target: { value: 'Makita LXT 18 V' } });
    const run = a.container.querySelector('[data-import-run]') as HTMLButtonElement;
    expect(run.textContent).toContain('3 Einträge');
    fireEvent.click(run);
    await waitFor(() => expect(a.container.querySelector('[data-import-done]')).toBeTruthy());
    const list = assetStore.get().assets;
    expect(list.map((x) => [x.code, x.category])).toEqual([['W-0001', 'Elektrowerkzeug'], ['W-0002', 'Akku'], ['W-0003', 'Ladegerät']]);
    expect(list[0].price).toBe(149.9);
    expect(list.map((x) => x.batterySystem)).toEqual(['Makita LXT 18 V', 'Makita LXT 18 V', 'Makita LXT 18 V']);
    const confirm = window.confirm; window.confirm = () => true;
    fireEvent.click(a.container.querySelector('[data-import-undo]')!);
    window.confirm = confirm;
    expect(assetStore.get().assets).toHaveLength(0);
  });

  it('Lesefehler wird angezeigt', async () => {
    window.location.hash = '#/inventar';
    const a = render(<App />);
    fireEvent.click(await a.findByRole('tab', { name: /Messgeräte/ }, { timeout: 5000 }));
    fireEvent.click(a.getByRole('button', { name: /Liste importieren/ }));
    const bad = new File(['x'], 'alt.xls');
    Object.defineProperty(bad, 'arrayBuffer', { value: async () => new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]).buffer });
    fireEvent.change(a.container.querySelector('[data-import-file]')!, { target: { files: [bad] } });
    expect((await a.findByRole('alert')).textContent).toMatch(/alte Excel-Format/);
  });
});
