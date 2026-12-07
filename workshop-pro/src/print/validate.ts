/**
 * Prüfung vor dem Druck: passt die Vorlage zu Drucker und Material, liegt alles im Druckbereich, sind Codes lesbar?
 *
 * Normwerte (Ruhezone): QR-Code 4 Module (ISO/IEC 18004), DataMatrix 1 Modul (ISO/IEC 16022), Code 128 10 Module (ISO/IEC 15417).
 * Richtwerte (keine Norm, als solche ausgewiesen): mindestens 3 Druckpunkte je Modul (unter 2 nicht verlässlich druckbar),
 * Modul mindestens 0,25 mm für Handy-Kameras, Schrift mindestens 12 Druckpunkte hoch, Stauchung höchstens 30 %.
 */
import { fitFor } from './compat';
import type { Consumable } from './consumables';
import { deviceOf } from './devices';
import { boxOf, outside, textWidthMm, type LabelDoc, type LabelEl } from './model';
import { QL_DPI } from './brotherQl';
import type { PrinterProfile } from './printers';
import { printableMm, ptTape, safeMm } from './ptouch';
import { codeModules } from './renderSvg';
import { isPictogramSrc } from './ghsData';

export type Level = 'fehler' | 'warnung' | 'hinweis';
export interface Issue { level: Level; text: string }
const de = (v: number, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('de-DE');
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const QUIET: Record<'qr' | 'datamatrix' | 'barcode', number> = { qr: 4, datamatrix: 1, barcode: 10 };
const CODE_NAME: Record<'qr' | 'datamatrix' | 'barcode', string> = { qr: 'QR-Code', datamatrix: 'DataMatrix-Code', barcode: 'Strichcode' };
const DARK = ['schwarz', 'blau', 'rot', 'grün', 'gold'];

/** Druckauflösung, mit der das Etikett tatsächlich entsteht (PDF: unbekannt). */
export function effectiveDpi(p: PrinterProfile): number | null {
  if (p.adapter === 'pdf') return null;
  if (p.adapter.startsWith('ptouch')) return 180;
  if (p.adapter.startsWith('brother')) return QL_DPI;
  return p.dpi > 0 ? p.dpi : null;
}
/** Tatsächlich geschwärzte Fläche eines Elements (Text: geschätzte Textbreite statt Feldbreite). */
function inkBox(e: LabelEl): { x0: number; y0: number; x1: number; y1: number } {
  const b = boxOf(e);
  if (e.type === 'text') {
    const est = Math.max(0.5, textWidthMm(e.text, e.size, e.bold, e.font)), w = e.w !== undefined ? Math.min(e.w, est) : est;
    const x0 = e.align === 'center' && e.w ? e.x + (e.w - w) / 2 : e.align === 'right' && e.w ? e.x + e.w - w : e.x;
    return e.rot === 90 || e.rot === 270 ? { x0: e.x, y0: e.y, x1: e.x + b.w, y1: e.y + b.h } : { x0, y0: e.y, x1: x0 + w, y1: e.y + b.h };
  }
  return { x0: e.x, y0: e.y, x1: e.x + b.w, y1: e.y + b.h };
}
const gap = (a: ReturnType<typeof inkBox>, b: ReturnType<typeof inkBox>) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1);
/** Rahmen als vier Linien – innen liegende Codes sollen Abstand zur Linie halten, nicht zum ganzen Rechteck. */
function frameLines(e: LabelEl): ReturnType<typeof inkBox>[] {
  if (e.type !== 'rect') return [inkBox(e)];
  const t = e.thickness, { x: x0, y: y0 } = e, x1 = e.x + e.w, y1 = e.y + e.h;
  return [{ x0, y0, x1, y1: y0 + t }, { x0, y0: y1 - t, x1, y1 }, { x0, y0, x1: x0 + t, y1 }, { x0: x1 - t, y0, x1, y1 }];
}

/** Prüft ein aufgelöstes Etikett (Platzhalter bereits ersetzt) für einen Drucker und optional die eingelegte Kassette. */
export function validateDoc(doc: LabelDoc, p: PrinterProfile, c?: Consumable): Issue[] {
  const out: Issue[] = [], add = (level: Level, text: string) => { if (!out.some((i) => i.text === text)) out.push({ level, text }); };
  const dpi = effectiveDpi(p), raw = p.adapter.startsWith('ptouch') || p.adapter.startsWith('brother');

  // 1 Passung zu Drucker und Material
  const f = fitFor(doc, p);
  if (f.fit === 'nein') add('fehler', f.why);
  else if (f.fit === 'material') add(raw ? 'fehler' : 'warnung', `Passt nicht zum eingelegten Material: ${f.why}.`);

  // 2 Etikettenrand und Druckbereich
  if (outside(doc).length) add('fehler', `${outside(doc).length} Element(e) ragen über den Etikettenrand und würden abgeschnitten.`);
  const tape = p.adapter.startsWith('ptouch') ? ptTape(p.ptTape) : undefined;
  if (tape && doc.continuous) {
    const across = near(doc.h, tape.mm) ? 'h' : 'w', size = across === 'h' ? doc.h : doc.w;
    for (const [band, level, why] of [[printableMm(tape), 'fehler', 'außerhalb des Druckkopfs und fehlen im Ausdruck'], [safeMm(tape), 'warnung', 'im Randbereich, den Brother nicht als Druckbereich angibt – kann angeschnitten werden']] as const) {
      const m = (size - band) / 2;
      const hit = doc.elements.some((e) => { const k = inkBox(e), lo = across === 'h' ? k.y0 : k.x0, hi = across === 'h' ? k.y1 : k.x1; return lo < m - 0.05 || hi > size - m + 0.05; });
      if (hit) { add(level, `Teile liegen ${why} (bedruckbar ${de(band)} mm von ${de(size)} mm).`); break; }
    }
  }
  const dev = deviceOf(p.device);
  if (dev && !tape && dev.maxPrintMm > 0) {
    const across = near(doc.w, p.media.w) ? 'w' : near(doc.h, p.media.w) ? 'h' : 'w', size = across === 'w' ? doc.w : doc.h;
    if (size > dev.maxPrintMm + 0.05) {
      const m = (size - dev.maxPrintMm) / 2;
      const hit = doc.elements.some((e) => { const k = inkBox(e), lo = across === 'w' ? k.x0 : k.y0, hi = across === 'w' ? k.x1 : k.y1; return lo < m - 0.05 || hi > size - m + 0.05; });
      if (hit) add('fehler', `Der ${dev.name} bedruckt höchstens ${de(dev.maxPrintMm)} mm Breite (Etikett ${de(size)} mm) – Teile am Rand fehlen im Ausdruck.`);
    }
  }

  // 3 Ausrichtung (Treiber-/Bildwege drehen nicht von selbst)
  if (!raw && !['pdf', 'png'].includes(p.adapter) && !p.media.continuous && !doc.continuous && !(near(doc.w, p.media.w) && near(doc.h, p.media.h)) && near(doc.w, p.media.h) && near(doc.h, p.media.w))
    add('warnung', `Die Vorlage ist ${de(doc.w)} × ${de(doc.h)} mm, eingelegt sind ${de(p.media.w)} × ${de(p.media.h)} mm: gleiche Größe, aber gedreht. Ausrichtung im Druckertreiber prüfen oder die Vorlage drehen.`);

  // 4 Codes
  const inks = doc.elements.flatMap((e) => frameLines(e).map((b) => ({ e, b })));
  for (const e of doc.elements) {
    if (e.type !== 'qr' && e.type !== 'datamatrix' && e.type !== 'barcode') continue;
    const name = CODE_NAME[e.type];
    if (!e.data.trim()) { add('fehler', `${name} ohne Inhalt.`); continue; }
    const n = codeModules(e.type === 'qr' ? 'qrcode' : e.type === 'datamatrix' ? 'datamatrix' : 'code128', e.data);
    if (n === null) { add('fehler', `${name}: Inhalt „${e.data.slice(0, 30)}“ lässt sich nicht codieren.`); continue; }
    const len = e.type === 'barcode' ? (e.rot === 90 || e.rot === 270 ? boxOf(e).h : e.w) : e.size, mod = len / n;
    if (dpi) {
      const dots = (mod * dpi) / 25.4;
      if (dots < 2) add('fehler', `${name}: ein Modul ist nur ${de(dots)} Druckpunkte breit (${de(mod, 2)} mm bei ${dpi} dpi) – nicht verlässlich druckbar. Code größer machen oder Inhalt kürzen.`);
      else if (dots < 3) add('warnung', `${name}: ${de(dots)} Druckpunkte je Modul – Richtwert mindestens 3. Größer ist sicherer lesbar.`);
    }
    if (e.type !== 'barcode' && mod < 0.25) add('warnung', `${name}: Modul ${de(mod, 2)} mm – Richtwert für Handy-Kameras mindestens 0,25 mm.`);
    const q = QUIET[e.type] * mod, me = inkBox(e);
    const near_ = inks.filter((x) => x.e !== e && gap(me, x.b) < q - 0.05);
    if (near_.length) add('warnung', `${name}: Ruhezone zu klein – Norm ${QUIET[e.type]} Module (${de(q)} mm) Abstand zu anderem Aufdruck.`);
    else if (Math.min(me.x0, me.y0, doc.w - me.x1, doc.h - me.y1) < q - 0.05) add('hinweis', `${name}: Bis zum Etikettenrand sind es weniger als ${QUIET[e.type]} Module (${de(q)} mm) – der Untergrund rund um das Etikett sollte hell sein.`);
    if (c) {
      if (c.ink.includes('weiß')) add('warnung', `${name}: helle Schrift auf dunklem Band ergibt einen umgekehrten Code – viele Scanner lesen das nicht. Band mit dunkler Schrift auf hellem Grund nehmen.`);
      else if (DARK.some((x) => c.color.startsWith(x))) add('warnung', `${name}: dunkle Schrift auf farbigem Grund (${c.color}) hat wenig Kontrast – weißes oder gelbes Band ist sicherer.`);
      else if (c.color.includes('transparent')) add('hinweis', `${name}: transparentes Band – der Untergrund muss hell sein, sonst ist der Code nicht lesbar.`);
    }
  }

  // 5 Schrift
  if (dpi) {
    const small = doc.elements.filter((e): e is Extract<LabelEl, { type: 'text' }> => e.type === 'text' && e.text.trim() !== '' && (e.size / 72) * dpi < 12);
    if (small.length) add('warnung', `Schrift unter ${de((12 / dpi) * 72)} pt wird bei ${dpi} dpi kaum lesbar (Richtwert: mindestens 12 Druckpunkte Zeichenhöhe).`);
  }
  const squeezed = doc.elements.some((e) => e.type === 'text' && e.w && textWidthMm(e.text, e.size, e.bold, e.font) / e.w > 1.3);
  if (squeezed) add('warnung', 'Text ist mehr als 30 % gestaucht – kürzer fassen oder größeres Etikett wählen.');
  return out;
}
/** Alle Etiketten eines Auftrags prüfen; gleiche Meldungen nur einmal. */
export function validateJob(docs: LabelDoc[], p: PrinterProfile, c?: Consumable): Issue[] {
  const out: Issue[] = [];
  for (const d of docs) for (const i of validateDoc(d, p, c)) if (!out.some((o) => o.text === i.text)) out.push(i);
  // Gefahrenpiktogramme dürfen nie stillschweigend wegfallen: ZPL und TSPL drucken hier keine Bilder.
  if (/^(zpl|tspl)-/.test(p.adapter) && docs.some((d) => d.elements.some((e) => e.type === 'image' && isPictogramSrc(e.src)))) out.push({ level: 'fehler', text: 'Dieser Druckweg (ZPL/TSPL direkt) druckt keine Bilder – die Gefahrenzeichen würden fehlen. Bitte einen Drucker über den Windows-Treiber oder PDF wählen.' });
  return out.sort((a, b) => ['fehler', 'warnung', 'hinweis'].indexOf(a.level) - ['fehler', 'warnung', 'hinweis'].indexOf(b.level));
}
