/**
 * Brother P-touch PT-E560BT / PT-E310BT (TZe-Bänder bis 24 mm): Rasterdruck.
 *
 * Quelle der Befehlsfolge und Werte: das offene Linux-Werkzeug ptouch-print (Geräteliste: PT-E560BT USB-ID 04F9:2203,
 * 128 Punkte Druckkopf, 180 dpi, Kennzeichen P700_INIT | USE_INFO_CMD | D460BT_MAGIC, ohne PackBits) und die
 * Brother-Rasterreferenz der PT-Reihe (Statusmeldung 32 Byte). Kein Code übernommen – nur die Protokollwerte.
 *
 * Ablauf je Etikett:
 *   100 × 00, ESC @                       (Puffer leeren, zurücksetzen – einmal je Auftrag)
 *   ESC i a 01                            (Rastermodus)
 *   ESC i z 00 00 bb 00 r0 r1 r2 r3 02 00 (Druckinformation: Bandbreite mm, Zahl der Rasterzeilen, n9 = 02)
 *   ESC i d 01 00 4D 00                   (Rand 1 Punkt, danach „M 00“ = ohne Kompression – so verlangen es die BT-Modelle)
 *   [ESC i K 00]                          (nur bei Kettendruck: nicht schneiden)
 *   je Zeile: 47 10 00 + 16 Byte          (128 Punkte, unkomprimiert)
 *   1A                                    (drucken und ausgeben)
 */
export interface PtTape { mm: number; name: string; /** druckbare Punkte quer zum Band */ px: number; statusWidth: number }
/** Bandbreiten (TZe) mit druckbarer Breite bei 180 dpi; der Drucker meldet 3,5 mm als 4. */
export const PT_TAPES: PtTape[] = [
  { mm: 3.5, name: '3,5 mm', px: 24, statusWidth: 4 },
  { mm: 6, name: '6 mm', px: 32, statusWidth: 6 },
  { mm: 9, name: '9 mm', px: 52, statusWidth: 9 },
  { mm: 12, name: '12 mm', px: 76, statusWidth: 12 },
  { mm: 18, name: '18 mm', px: 120, statusWidth: 18 },
  { mm: 24, name: '24 mm', px: 128, statusWidth: 24 },
];
export const PT_MODELS = ['PT-E560BT', 'PT-E310BT'] as const;
export const PT_DPI = 180;
export const PT_PINS = 128;
const BYTES = PT_PINS / 8;
export const ptTape = (mm: number) => PT_TAPES.find((t) => Math.abs(t.mm - mm) < 0.01);
/** druckbare Breite in mm */
export const printableMm = (t: PtTape) => (t.px * 25.4) / PT_DPI;
const dots = (mm: number) => Math.round((mm * PT_DPI) / 25.4);

/** Wie eine Vorlage (mm) auf das Band passt: Eine Seite muss die Bandbreite haben (± 1 mm), die andere ist die Etikettenlänge. */
export function ptPlan(doc: { w: number; h: number }, tape: PtTape): { error: string } | { drawW: number; drawH: number; rotate: boolean; lengthMm: number } {
  const fits = (across: number) => Math.abs(across - tape.mm) <= 1;
  const rotate = !fits(doc.h) && fits(doc.w);
  if (!fits(doc.h) && !rotate) return { error: `Die Vorlage (${doc.w} × ${doc.h} mm) passt nicht zum ${tape.name}-Band: Eine Seite muss ${String(tape.mm).replace('.', ',')} mm hoch sein.` };
  const lengthMm = rotate ? doc.h : doc.w;
  if (lengthMm < 5) return { error: 'Das Etikett ist kürzer als 5 mm.' };
  if (lengthMm > 1000) return { error: 'Das Etikett ist länger als 1 m.' };
  // gezeichnet wird in der Lage der Vorlage, quer zum Band mit der vollen Bandbreite
  return { drawW: dots(doc.w), drawH: dots(doc.h), rotate, lengthMm };
}

export interface Bits { w: number; h: number; /** 1 = schwarz, zeilenweise */ px: Uint8Array }
/** Bild (Breite = Etikettenlänge, Höhe = quer zum Band) in Rasterzeilen umsetzen: eine Zeile je Bildspalte, mittig auf dem Druckkopf. */
export function ptLines(img: Bits, tape: PtTape): Uint8Array[] {
  const y0 = Math.floor((img.h - tape.px) / 2); // mittiger Ausschnitt der druckbaren Breite
  const q0 = PT_PINS / 2 - Math.ceil(tape.px / 2); // erster Punkt auf dem Kopf (bitweise von vorn)
  const lines: Uint8Array[] = [];
  for (let x = 0; x < img.w; x++) {
    const line = new Uint8Array(BYTES);
    for (let j = 0; j < tape.px; j++) {
      const y = y0 + j;
      if (y < 0 || y >= img.h || !img.px[y * img.w + x]) continue;
      const q = q0 + j;
      line[q >> 3] |= 0x80 >> (q & 7);
    }
    lines.push(line);
  }
  return lines;
}
/** Um 90° drehen (Uhrzeigersinn), damit die Etikettenlänge in der Breite liegt. */
export function ptRotate(b: Bits): Bits {
  const out = new Uint8Array(b.w * b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) out[x * b.h + (b.h - 1 - y)] = b.px[y * b.w + x];
  return { w: b.h, h: b.w, px: out };
}

/** Datenstrom: Kopf einmal, dann je Etikett Rastermodus, Druckinformation, Sonderbefehl, Zeilen, Ausgabe. */
export function ptJob(labels: Uint8Array[][], tape: PtTape, o: { chain?: boolean } = {}): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < 100; i++) out.push(0);
  out.push(0x1b, 0x40);
  for (const lines of labels) {
    const n = lines.length;
    out.push(0x1b, 0x69, 0x61, 0x01);
    out.push(0x1b, 0x69, 0x7a, 0x00, 0x00, tape.statusWidth, 0x00, n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff, 0x02, 0x00);
    out.push(0x1b, 0x69, 0x64, 0x01, 0x00, 0x4d, 0x00);
    if (o.chain) out.push(0x1b, 0x69, 0x4b, 0x00);
    for (const l of lines) { if (l.length !== BYTES) throw new Error('Rasterzeile hat nicht 16 Byte'); out.push(0x47, BYTES, 0x00, ...l); }
    out.push(0x1a);
  }
  return Uint8Array.from(out);
}
/** Statusabfrage: Puffer leeren, zurücksetzen, ESC i S. */
export const ptStatusRequest = (): Uint8Array => Uint8Array.from([...Array.from({ length: 100 }, () => 0), 0x1b, 0x40, 0x1b, 0x69, 0x53]);

const ERR: [number, string][] = [[0x0001, 'Kein Band eingelegt'], [0x0004, 'Schneidemesser blockiert'], [0x0008, 'Akku schwach'], [0x0010, 'Drucker ist belegt'], [0x0100, 'Deckel offen'], [0x0200, 'Druckkopf zu heiß – kurz abkühlen lassen'], [0x0400, 'Band nicht richtig eingelegt']];
export interface PtStatus { width: number; tape: PtTape | undefined; mediaType: number; errors: string[]; type: number }
/** 32-Byte-Statusmeldung (Kopf 80 20 42) lesen. */
export function parsePtStatus(raw: Uint8Array): PtStatus | null {
  for (let i = 0; i + 32 <= raw.length; i++) {
    if (raw[i] !== 0x80 || raw[i + 1] !== 0x20 || raw[i + 2] !== 0x42) continue;
    const d = raw.subarray(i, i + 32), err = d[8] | (d[9] << 8);
    return { width: d[10], tape: PT_TAPES.find((t) => t.statusWidth === d[10]), mediaType: d[11], errors: ERR.filter(([m]) => err & m).map(([, t]) => t), type: d[18] };
  }
  return null;
}
