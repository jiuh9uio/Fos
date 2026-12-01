/**
 * Brother QL: Rasterdruck nach Brothers „Raster Command Reference“ der QL-Reihe.
 * Rollenmaße, Druckbereich und Modell-Eigenheiten sind die Werte aus dem offenen Projekt brother_ql (pklaus/brother_ql, Dateien labels.py und models.py),
 * die ihrerseits aus Brothers Befehlsreferenz stammen. Es wird kein Code daraus verwendet. Auflösung 300 dpi.
 * Nur QL-Drucker (DK-Rollen). P-touch (TZe-Bänder) und TD-Drucker nutzen eine andere Variante und laufen weiter über den Windows-Treiber.
 */
export interface QlLabel { id: string; name: string; /** Rolle in mm; Länge 0 = Endlosrolle */ w: number; h: number; /** Punkte gesamt */ tw: number; th: number; /** druckbare Punkte */ pw: number; ph: number; /** Abstand vom rechten Rand in Punkten */ right: number; /** Vorschub-Rand in Punkten (Endlos 35) */ feed: number; round?: boolean; wide?: boolean }
const L = (id: string, name: string, w: number, h: number, tw: number, th: number, pw: number, ph: number, right: number, feed = 0, x: Partial<QlLabel> = {}): QlLabel => ({ id, name, w, h, tw, th, pw, ph, right, feed, ...x });
export const QL_LABELS: QlLabel[] = [
  L('12', '12 mm endlos', 12, 0, 142, 0, 106, 0, 29, 35),
  L('29', '29 mm endlos', 29, 0, 342, 0, 306, 0, 6, 35),
  L('38', '38 mm endlos', 38, 0, 449, 0, 413, 0, 12, 35),
  L('50', '50 mm endlos', 50, 0, 590, 0, 554, 0, 12, 35),
  L('54', '54 mm endlos', 54, 0, 636, 0, 590, 0, 0, 35),
  L('62', '62 mm endlos', 62, 0, 732, 0, 696, 0, 12, 35),
  L('102', '102 mm endlos', 102, 0, 1200, 0, 1164, 0, 12, 35, { wide: true }),
  L('103', '103 mm endlos', 104, 0, 1224, 0, 1200, 0, 12, 35, { wide: true }),
  L('17x54', '17 × 54 mm', 17, 54, 201, 636, 165, 566, 0),
  L('17x87', '17 × 87 mm', 17, 87, 201, 1026, 165, 956, 0),
  L('23x23', '23 × 23 mm', 23, 23, 272, 272, 202, 202, 42),
  L('29x42', '29 × 42 mm', 29, 42, 342, 495, 306, 425, 6),
  L('29x90', '29 × 90 mm', 29, 90, 342, 1061, 306, 991, 6),
  L('39x90', '38 × 90 mm', 38, 90, 449, 1061, 413, 991, 12),
  L('39x48', '39 × 48 mm', 39, 48, 461, 565, 425, 495, 6),
  L('52x29', '52 × 29 mm', 52, 29, 614, 341, 578, 271, 0),
  L('60x86', '60 × 86 mm', 60, 87, 708, 1024, 672, 954, 18),
  L('62x29', '62 × 29 mm', 62, 29, 732, 341, 696, 271, 12),
  L('62x100', '62 × 100 mm', 62, 100, 732, 1179, 696, 1109, 12),
  L('102x51', '102 × 51 mm', 102, 51, 1200, 596, 1164, 526, 12, 0, { wide: true }),
  L('102x152', '102 × 152 mm', 102, 153, 1200, 1804, 1164, 1660, 12, 0, { wide: true }),
  L('103x164', '103 × 164 mm', 104, 164, 1224, 1941, 1200, 1822, 12, 0, { wide: true }),
  L('d12', 'rund 12 mm', 12, 12, 142, 142, 94, 94, 113, 35, { round: true }),
  L('d24', 'rund 24 mm', 24, 24, 284, 284, 236, 236, 42, 0, { round: true }),
  L('d58', 'rund 58 mm', 58, 58, 688, 688, 618, 618, 51, 0, { round: true }),
];
export interface QlModel { id: string; /** kürzeste Etikettenlänge in Punkten */ minLen: number; bytesPerRow: number; extraRight: number; modeSetting: boolean; cutting: boolean; expanded: boolean; twoColor: boolean; invalidate: number }
const M = (id: string, minLen: number, x: Partial<QlModel> = {}): QlModel => ({ id, minLen, bytesPerRow: 90, extraRight: 0, modeSetting: true, cutting: true, expanded: true, twoColor: false, invalidate: 200, ...x });
const WIDE = { bytesPerRow: 162, extraRight: 44 };
export const QL_MODELS: QlModel[] = [
  M('QL-500', 295, { modeSetting: false, expanded: false, cutting: false }), M('QL-550', 295, { modeSetting: false }), M('QL-560', 295, { modeSetting: false }),
  M('QL-570', 150, { modeSetting: false }), M('QL-580N', 150), M('QL-650TD', 295), M('QL-700', 150, { modeSetting: false }), M('QL-710W', 150), M('QL-720NW', 150),
  M('QL-800', 150, { twoColor: true, invalidate: 400 }), M('QL-810W', 150, { twoColor: true, invalidate: 400 }), M('QL-820NWB', 150, { twoColor: true, invalidate: 400 }),
  M('QL-1050', 295, WIDE), M('QL-1060N', 295, WIDE), M('QL-1100', 301, WIDE), M('QL-1110NWB', 301, WIDE), M('QL-1115NWB', 301, WIDE),
];
export const qlModel = (id: string) => QL_MODELS.find((m) => m.id === id);
export const qlLabel = (id: string) => QL_LABELS.find((l) => l.id === id);
export const labelsFor = (m: QlModel) => QL_LABELS.filter((l) => !l.wide || m.bytesPerRow === 162);
export const QL_DPI = 300;
const dots = (mm: number) => Math.round((mm * QL_DPI) / 25.4);

export interface Bits { w: number; h: number; /** 1 = schwarz, zeilenweise */ px: Uint8Array }
/** Um 90° im Uhrzeigersinn drehen. */
export function rotate90(b: Bits): Bits {
  const out = new Uint8Array(b.w * b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) out[x * b.h + (b.h - 1 - y)] = b.px[y * b.w + x];
  return { w: b.h, h: b.w, px: out };
}
/** Mittigen Ausschnitt nehmen (der Drucker kann nicht bis an den Rand drucken). */
export function cropCenter(b: Bits, w: number, h: number): Bits {
  const x0 = Math.floor((b.w - w) / 2), y0 = Math.floor((b.h - h) / 2), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sx = x + x0, sy = y + y0; out[y * w + x] = sx >= 0 && sy >= 0 && sx < b.w && sy < b.h ? b.px[sy * b.w + sx] : 0; }
  return { w, h, px: out };
}

/** Wie eine Vorlage (mm) auf die Rolle passt: Bildgröße zum Zeichnen, ob gedreht wird, Ausschnitt für den Druckbereich. */
export function qlPlan(doc: { w: number; h: number }, label: QlLabel, model: QlModel): { error: string } | { drawW: number; drawH: number; rotate: boolean; cropW: number; cropH: number; lengthMm: number } {
  const fits = (across: number) => Math.abs(across - label.w) <= 1;
  const rotate = !fits(doc.w) && fits(doc.h);
  if (!fits(doc.w) && !rotate) return { error: `Die Vorlage (${doc.w} × ${doc.h} mm) passt nicht auf die Rolle „${label.name}“: Eine Seite muss ${label.w} mm breit sein.` };
  const along = rotate ? doc.w : doc.h;
  if (label.h > 0 && Math.abs(along - label.h) > 1.5) return { error: `Die Vorlage (${doc.w} × ${doc.h} mm) passt nicht zum Etikett ${label.name}.` };
  const totalH = label.h > 0 ? label.th : dots(along);
  const cropH = label.h > 0 ? label.ph : totalH - 2 * label.feed;
  if (label.h === 0 && totalH < model.minLen) return { error: `Das Etikett ist mit ${along} mm zu kurz – der ${model.id} braucht mindestens ${Math.ceil((model.minLen * 25.4) / QL_DPI)} mm.` };
  if (cropH < 8) return { error: 'Das Etikett ist zu kurz.' };
  // gezeichnet wird in der Lage der Vorlage; gedreht wird danach
  return { drawW: rotate ? totalH : label.tw, drawH: rotate ? label.tw : totalH, rotate, cropW: label.pw, cropH, lengthMm: along };
}
/** Gezeichnetes Bild in den Druckbereich bringen (drehen, Ränder abschneiden). */
export function qlFit(drawn: Bits, plan: { rotate: boolean; cropW: number; cropH: number }): Bits { return cropCenter(plan.rotate ? rotate90(drawn) : drawn, plan.cropW, plan.cropH); }

export interface QlOptions { cut?: boolean; redTape?: boolean; copies?: number }
/** Vollständiger Druckdatenstrom für mehrere Etiketten (jedes als eigene Seite). */
export function qlJob(pages: Bits[], label: QlLabel, model: QlModel, o: QlOptions = {}): Uint8Array {
  const out: number[] = [];
  const two = !!o.redTape && model.twoColor, cut = o.cut !== false && model.cutting, devW = model.bytesPerRow * 8, right = label.right + model.extraRight;
  if (model.modeSetting) out.push(0x1b, 0x69, 0x61, 0x01);
  for (let i = 0; i < model.invalidate; i++) out.push(0);
  out.push(0x1b, 0x40);
  if (model.modeSetting) out.push(0x1b, 0x69, 0x61, 0x01);
  const all = pages.flatMap((p) => Array.from({ length: Math.max(1, Math.min(99, Math.round(o.copies ?? 1))) }, () => p));
  all.forEach((p, n) => {
    if (p.w !== label.pw) throw new Error(`Bildbreite ${p.w} passt nicht zum Druckbereich ${label.pw}`);
    // Druckinformation: Art, Breite, Länge gültig (0x02|0x04|0x08), Qualität vor Tempo (0x40), Wiederaufnahme (0x80)
    out.push(0x1b, 0x69, 0x7a, 0xce, label.h > 0 ? 0x0b : 0x0a, label.w & 0xff, label.h & 0xff, p.h & 0xff, (p.h >> 8) & 0xff, (p.h >> 16) & 0xff, (p.h >> 24) & 0xff, n === 0 ? 0 : 1, 0);
    if (model.cutting) { out.push(0x1b, 0x69, 0x4d, cut ? 0x40 : 0x00); if (cut) out.push(0x1b, 0x69, 0x41, 0x01); }
    if (model.expanded) out.push(0x1b, 0x69, 0x4b, (cut ? 0x08 : 0) | (two ? 0x01 : 0));
    out.push(0x1b, 0x69, 0x64, label.feed & 0xff, (label.feed >> 8) & 0xff);
    const row = new Uint8Array(model.bytesPerRow);
    for (let y = 0; y < p.h; y++) {
      row.fill(0);
      // die Zeile wird spiegelverkehrt gesendet; das Bild sitzt um „right“ Punkte vom Rand
      for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x]) { const q = p.w + right - 1 - x; if (q >= 0 && q < devW) row[q >> 3] |= 0x80 >> (q & 7); }
      if (two) { out.push(0x77, 0x01, model.bytesPerRow, ...row); out.push(0x77, 0x02, model.bytesPerRow); for (let i = 0; i < model.bytesPerRow; i++) out.push(0); }
      else out.push(0x67, 0x00, model.bytesPerRow, ...row);
    }
    out.push(0x1a);
  });
  return Uint8Array.from(out);
}
/** Statusabfrage: Puffer leeren, zurücksetzen, Status anfordern. */
export const qlStatusRequest = (model?: QlModel): Uint8Array => Uint8Array.from([...Array.from({ length: model?.invalidate ?? 400 }, () => 0), 0x1b, 0x40, 0x1b, 0x69, 0x53]);

const ERR1 = ['Keine Rolle eingelegt', 'Rolle zu Ende', 'Schneidemesser blockiert', '', 'Drucker ist belegt', 'Drucker ausgeschaltet', '', 'Lüfter gestört'];
const ERR2 = ['Falsche Rolle eingelegt', 'Speicher voll', 'Übertragungsfehler', '', 'Deckel offen', '', 'Rolle lässt sich nicht einziehen', 'Systemfehler'];
export interface QlStatus { mediaW: number; mediaLen: number; media: 'keine' | 'endlos' | 'gestanzt' | 'unbekannt'; errors: string[]; /** 0 Antwort auf Abfrage · 1 Druck abgeschlossen · 2 Fehler · 5 Hinweis · 6 Phasenwechsel */ type: number; printing: boolean }
/** Alle 32-Byte-Statusmeldungen aus einer Antwort lesen (Kopf 80 20 42). */
export function parseQlStatus(raw: Uint8Array): QlStatus[] {
  const out: QlStatus[] = [];
  for (let i = 0; i + 32 <= raw.length; i++) {
    if (raw[i] !== 0x80 || raw[i + 1] !== 0x20 || raw[i + 2] !== 0x42) continue;
    const d = raw.subarray(i, i + 32), errors: string[] = [];
    for (let b = 0; b < 8; b++) { if (d[8] & (1 << b) && ERR1[b]) errors.push(ERR1[b]); if (d[9] & (1 << b) && ERR2[b]) errors.push(ERR2[b]); }
    out.push({ mediaW: d[10], mediaLen: d[17], media: d[11] === 0x0a ? 'endlos' : d[11] === 0x0b ? 'gestanzt' : d[11] === 0 ? 'keine' : 'unbekannt', errors, type: d[18], printing: d[19] === 1 });
    i += 31;
  }
  return out;
}
/** Zur gemeldeten Rolle die passende aus der Liste (Breite und Länge in mm). */
export function labelFromStatus(s: QlStatus, model: QlModel): QlLabel | undefined {
  if (s.media !== 'endlos' && s.media !== 'gestanzt') return undefined;
  return labelsFor(model).find((l) => !l.round && l.w === s.mediaW && (s.media === 'endlos' ? l.h === 0 : l.h === s.mediaLen))
    ?? labelsFor(model).find((l) => l.w === s.mediaW && (s.media === 'endlos' ? l.h === 0 : l.h === s.mediaLen));
}
/** Stimmt die eingelegte Rolle mit der im Profil gewählten überein? */
export const sameMedia = (s: QlStatus, l: QlLabel) => s.mediaW === l.w && (l.h === 0 ? s.media === 'endlos' : s.media === 'gestanzt' && s.mediaLen === l.h);
export const toBase64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
export const fromLatin1 = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
