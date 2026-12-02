/**
 * Tabellen-Dateien lesen: CSV (Komma, Semikolon oder Tab; UTF-8 oder Windows-1252) und Excel (.xlsx, erstes Blatt).
 * Ohne Fremdbibliothek: .xlsx ist ein ZIP-Archiv (PKWARE APPNOTE) mit XML-Dateien (ECMA-376/Office Open XML).
 * Entpackt wird mit der eingebauten DecompressionStream('deflate-raw') des Browsers bzw. von Electron.
 */

export const MAX_TABLE_BYTES = 5 * 1024 * 1024;

/** CSV nach RFC 4180 (Anführungszeichen, verdoppelte Anführungszeichen, Zeilenumbrüche in Feldern); Trennzeichen wird erkannt. */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, '');
  const first = t.split(/\r?\n/, 1)[0] ?? '';
  const count = (ch: string) => { let n = 0, q = false; for (const c of first) { if (c === '"') q = !q; else if (!q && c === ch) n++; } return n; };
  const sep = [';', '\t', ','].reduce((best, c) => (count(c) > count(best) ? c : best), ';');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Text einer CSV-Datei: UTF-8, sonst Windows-1252 (so speichert Excel unter Windows „CSV (Trennzeichen-getrennt)“). */
export function decodeText(bytes: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('Dieses Programm kann keine Excel-Dateien entpacken. Bitte die Liste in Excel als CSV speichern und die CSV-Datei wählen.');
  const stream = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(data); c.close(); } }).pipeThrough(new DecompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>);
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let len = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); len += value.length; }
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Dateien eines ZIP-Archivs (nur „gespeichert“ und „deflate“, wie in .xlsx üblich). */
export async function unzip(bytes: Uint8Array, wanted: (name: string) => boolean): Promise<Map<string, Uint8Array>> {
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (u32(bytes, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Die Datei ist keine gültige Excel-Datei (.xlsx).');
  const entries = u16(bytes, eocd + 10);
  let p = u32(bytes, eocd + 16);
  if (p === 0xffffffff) throw new Error('Die Excel-Datei ist zu groß. Bitte als CSV speichern.');
  const out = new Map<string, Uint8Array>();
  for (let n = 0; n < entries; n++) {
    if (u32(bytes, p) !== 0x02014b50) throw new Error('Die Excel-Datei ist beschädigt.');
    const method = u16(bytes, p + 10), size = u32(bytes, p + 20), nameLen = u16(bytes, p + 28), extra = u16(bytes, p + 30), comment = u16(bytes, p + 32), local = u32(bytes, p + 42);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extra + comment;
    if (!wanted(name)) continue;
    if (u32(bytes, local) !== 0x04034b50) throw new Error('Die Excel-Datei ist beschädigt.');
    const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const raw = bytes.subarray(start, start + size);
    if (method === 0) out.set(name, raw);
    else if (method === 8) out.set(name, await inflateRaw(raw));
    else throw new Error('Die Excel-Datei ist in einem unbekannten Format gepackt. Bitte als CSV speichern.');
  }
  return out;
}

const xml = (b: Uint8Array | undefined) => (b ? new DOMParser().parseFromString(new TextDecoder().decode(b), 'application/xml') : null);
const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+$/, '').toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const textOf = (el: Element) => [...el.getElementsByTagName('t')].filter((t) => t.parentElement?.tagName !== 'rPh').map((t) => t.textContent ?? '').join('');

/** Erstes Tabellenblatt einer .xlsx-Datei als Zeilen mit Text. Zahlen kommen so, wie Excel sie speichert (z. B. Datum als Tageszahl). */
export async function readXlsx(bytes: Uint8Array): Promise<string[][]> {
  const files = await unzip(bytes, (n) => n === 'xl/workbook.xml' || n === 'xl/_rels/workbook.xml.rels' || n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/[^/]+\.xml$/.test(n));
  const wb = xml(files.get('xl/workbook.xml'));
  const rels = xml(files.get('xl/_rels/workbook.xml.rels'));
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const rid = wb?.getElementsByTagName('sheet')[0]?.getAttribute('r:id');
  const target = rid && rels ? [...rels.getElementsByTagName('Relationship')].find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target') : null;
  if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  const sheet = xml(files.get(sheetPath) ?? [...files.entries()].find(([n]) => n.startsWith('xl/worksheets/'))?.[1]);
  if (!sheet) throw new Error('In der Excel-Datei wurde kein Tabellenblatt gefunden.');
  const shared = [...(xml(files.get('xl/sharedStrings.xml'))?.getElementsByTagName('si') ?? [])].map(textOf);
  const rows: string[][] = [];
  for (const r of [...sheet.getElementsByTagName('row')]) {
    const row: string[] = [];
    let next = 0;
    for (const c of [...r.getElementsByTagName('c')]) {
      const ref = c.getAttribute('r');
      const i = ref ? colIndex(ref) : next;
      next = i + 1;
      const type = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      const val = type === 's' ? shared[Number(v)] ?? '' : type === 'inlineStr' ? textOf(c) : type === 'b' ? (v === '1' ? 'WAHR' : 'FALSCH') : v;
      while (row.length < i) row.push('');
      row[i] = val;
    }
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Datei lesen: .xlsx (ZIP) oder Text (CSV). Altes Excel (.xls) wird verständlich abgelehnt. */
export async function readTableFile(name: string, bytes: Uint8Array): Promise<string[][]> {
  if (bytes.length > MAX_TABLE_BYTES) throw new Error('Die Datei ist größer als 5 MB. Bitte nur die Geräteliste speichern.');
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readXlsx(bytes);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('Das ist das alte Excel-Format (.xls). Bitte in Excel als „.xlsx“ oder „CSV“ speichern.');
  if (/\.(xlsx|xls|ods|numbers)$/i.test(name)) throw new Error('Dieses Dateiformat kann nicht gelesen werden. Bitte als „.xlsx“ oder „CSV“ speichern.');
  return parseCsv(decodeText(bytes));
}
