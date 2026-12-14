/**
 * Messwerte aus Bluetooth-Meldungen eines Messgeräts lesen, dessen Protokoll nicht veröffentlicht ist
 * (z. B. SOLA CITO, digitales Maßband). Hier wird kein Format geraten oder behauptet: Der Nutzer misst zweimal
 * verschiedene Längen und gibt jeweils ein, was das Display zeigt. Nur Lesarten, die bei BEIDEN Messungen genau
 * den angezeigten Wert ergeben, bleiben übrig („angelernt“). Ohne eindeutiges Ergebnis wird nichts übernommen.
 */

export type NumType = 'u16le' | 'u16be' | 'u32le' | 'u32be' | 'f32le' | 'f32be';
export interface BinDecoder { kind: 'bin'; len: number; /** erstes Byte der Meldung (Kennung) */ head: number; offset: number; type: NumType; /** Messwert in mm = Rohwert × scale */ scale: number }
export interface TextDecoder { kind: 'text'; /** Index der Zahl im Text (0 = erste) */ index: number; scale: number }
export type Decoder = BinDecoder | TextDecoder;

const SIZE: Record<NumType, number> = { u16le: 2, u16be: 2, u32le: 4, u32be: 4, f32le: 4, f32be: 4 };
const TYPES = Object.keys(SIZE) as NumType[];
/** Rohwert → mm: Millimeter, Zehntel-mm, Hundertstel-mm, Zentimeter, Meter, Zoll */
const SCALES = [1, 0.1, 0.01, 10, 1000, 25.4];

function readNum(b: Uint8Array, offset: number, type: NumType): number | null {
  if (offset < 0 || offset + SIZE[type] > b.length) return null;
  const v = new DataView(b.buffer, b.byteOffset + offset, SIZE[type]);
  switch (type) {
    case 'u16le': return v.getUint16(0, true);
    case 'u16be': return v.getUint16(0, false);
    case 'u32le': return v.getUint32(0, true);
    case 'u32be': return v.getUint32(0, false);
    case 'f32le': { const f = v.getFloat32(0, true); return Number.isFinite(f) ? f : null; }
    case 'f32be': { const f = v.getFloat32(0, false); return Number.isFinite(f) ? f : null; }
  }
}

/** Zahlen in einer Textmeldung (z. B. „L=1234mm“ oder „1,234 m“), sofern sie überwiegend aus lesbaren Zeichen besteht. */
export function textNumbers(b: Uint8Array): number[] | null {
  if (!b.length) return null;
  let printable = 0;
  for (const x of b) if ((x >= 32 && x < 127) || x === 10 || x === 13) printable++;
  if (printable / b.length < 0.9) return null;
  const s = String.fromCharCode(...b);
  return (s.match(/-?\d+(?:[.,]\d+)?/g) ?? []).map((t) => Number(t.replace(',', '.')));
}

/** Toleranz: Display zeigt ganze mm (CITO laut Hersteller ±1 mm Genauigkeit) – Lesart muss auf 0,5 mm genau passen. */
const TOL = 0.5;
const near = (a: number, b: number) => Math.abs(a - b) <= TOL;

/** Alle Lesarten einer Meldung, die den angezeigten Wert (mm) ergeben. */
export function candidates(frame: Uint8Array, shownMm: number): Decoder[] {
  if (!(shownMm > 0)) return [];
  const out: Decoder[] = [];
  const nums = textNumbers(frame);
  if (nums) nums.forEach((n, index) => { for (const scale of SCALES) if (near(n * scale, shownMm)) out.push({ kind: 'text', index, scale }); });
  for (const type of TYPES) for (let offset = 0; offset + SIZE[type] <= frame.length; offset++) {
    const raw = readNum(frame, offset, type);
    if (raw === null || raw === 0) continue;
    for (const scale of SCALES) if (near(raw * scale, shownMm)) out.push({ kind: 'bin', len: frame.length, head: frame[0], offset, type, scale });
  }
  return out;
}

const same = (a: Decoder, b: Decoder) => JSON.stringify(a) === JSON.stringify(b);

/** Lesarten, die in irgendeiner der Meldungen einer Messung passen (Gerät kann mehrere Meldungen schicken). */
export function candidatesForMeasurement(frames: Uint8Array[], shownMm: number): Decoder[] {
  const all: Decoder[] = [];
  for (const f of frames) for (const c of candidates(f, shownMm)) if (!all.some((x) => same(x, c))) all.push(c);
  return all;
}

/** Schnittmenge zweier Anlern-Messungen. */
export const intersect = (a: Decoder[], b: Decoder[]) => a.filter((x) => b.some((y) => same(x, y)));

/** Messwert (mm) aus einer Meldung mit angelernter Lesart, sonst null. Unplausible Werte (≤ 0 oder > 100 m) werden verworfen. */
export function decode(frame: Uint8Array, d: Decoder): number | null {
  let mm: number | null = null;
  if (d.kind === 'text') { const n = textNumbers(frame); mm = n && n.length > d.index ? n[d.index] * d.scale : null; }
  else { if (frame.length !== d.len || frame[0] !== d.head) return null; const raw = readNum(frame, d.offset, d.type); mm = raw === null ? null : raw * d.scale; }
  if (mm === null || !(mm > 0) || mm > 100000) return null;
  return Math.round(mm * 10) / 10;
}

const UNIT: Record<number, string> = { 1: 'Millimeter', 0.1: 'Zehntel-Millimeter', 0.01: 'Hundertstel-Millimeter', 10: 'Zentimeter', 1000: 'Meter', 25.4: 'Zoll' };
/** Kurze Beschreibung der Lesart für die Anzeige. */
export function describe(d: Decoder): string {
  if (d.kind === 'text') return `Text, ${d.index + 1}. Zahl, in ${UNIT[d.scale] ?? d.scale}`;
  const t = d.type.startsWith('f') ? 'Kommazahl' : 'Ganzzahl';
  return `${d.len}-Byte-Meldung, Byte ${d.offset + 1}–${d.offset + SIZE[d.type]}, ${t} (${d.type.endsWith('le') ? 'niedriges Byte zuerst' : 'hohes Byte zuerst'}), in ${UNIT[d.scale] ?? d.scale}`;
}
