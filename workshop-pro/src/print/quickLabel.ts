/**
 * „Etikett drucken“ direkt nach dem Anlegen: passende Bibliotheks-Vorlage mit QR-Code für Werkzeug oder Lagerartikel,
 * im Format des Standard-Etikettendruckers (P-touch: eingelegte Bandbreite, sonst 62 × 29 mm).
 * Der QR-Code enthält nur die dauerhafte Kennung (FOS:inv:… bzw. FOS:art:…) – „Scannen“ öffnet damit die Seite.
 */
import { canPrint } from './compat';
import { designOf, LIBRARY } from './library';
import { printerFor, printerStore, type PrinterDb } from './printers';

const DESIGN = { inv: 'werkzeug-qr', art: 'artikel-qr', raum: 'raum-qr', 'raum-kurz': 'raum-qr-kurz', 'raum-web': 'raum-qr-web', fach: 'fach-qr' } as const;
/** Auf schmalem Band (bis 12 mm) nur Name und QR-Code statt der ausführlichen Gestaltung. */
const NARROW: Partial<Record<keyof typeof DESIGN, keyof typeof DESIGN>> = { raum: 'raum-kurz' };

/** Vorlagen-Kennung im Format des Standarddruckers, z. B. „lib-werkzeug-qr-band24“. */
export function quickTemplate(kind: keyof typeof DESIGN, db: PrinterDb = printerStore.get()): string {
  const p = printerFor('etikett', db), narrow = NARROW[kind];
  if (narrow && p && (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial') && p.ptTape <= 12) return quickTemplate(narrow, db);
  return designTemplate(DESIGN[kind], db) ?? `lib-${DESIGN[kind]}-band12`;
}

/** Vorlagen-Kennung einer beliebigen Bibliotheks-Gestaltung im Format des Standarddruckers; undefined, wenn es die Gestaltung nicht gibt. */
export function designTemplate(d: string, db: PrinterDb = printerStore.get()): string | undefined {
  const has = (f: string) => LIBRARY.some((t) => t.id === `lib-${d}-${f}`);
  const p = printerFor('etikett', db);
  if (p && (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial')) {
    const band = `band${p.ptTape}`;
    if (has(band)) return `lib-${d}-${band}`;
    // diese Vorlage gibt es nicht in der eingelegten Breite: nächstliegendes Band statt eines Etiketts, das der P-touch nicht drucken kann
    const near = [6, 9, 12, 18, 24].filter((mm) => has(`band${mm}`)).sort((x, y) => Math.abs(x - p.ptTape) - Math.abs(y - p.ptTape) || y - x)[0];
    if (near) return `lib-${d}-band${near}`;
  }
  // kein P-touch eingerichtet: trotzdem ein TZe-Band anbieten (12 mm zuerst) – Stanzetiketten gibt es in der Bibliothek nicht mehr
  if (!p) { const b = [12, 24, 18, 9, 6].find((mm) => has(`band${mm}`)); if (b) return `lib-${d}-band${b}`; }
  if (has('e62x29') && (!p || canPrint(LIBRARY.find((t) => t.id === `lib-${d}-e62x29`)!.doc, db.profiles))) return `lib-${d}-e62x29`;
  const all = LIBRARY.filter((t) => t.id.startsWith(`lib-${d}-`) && designOf(t.id)?.design.id === d);
  return (all.find((t) => canPrint(t.doc, db.profiles)) ?? all[0])?.id;
}

/** Adresse des Druckmoduls für ein bestimmtes Band (z. B. 12 mm), unabhängig vom eingelegten Band. */
export function bandLabelPath(kind: keyof typeof DESIGN, mm: 6 | 9 | 12 | 18 | 24, ids: string[]): string {
  const id = `lib-${DESIGN[kind]}-band${mm}`;
  if (!LIBRARY.some((t) => t.id === id)) throw new Error(`Diese Vorlage gibt es nicht auf ${mm}-mm-Band.`);
  return `/drucken?vorlage=${id}&${ids.length === 1 ? 'satz' : 'saetze'}=${ids.map(encodeURIComponent).join(',')}`;
}

/** Adresse des Druckmoduls mit Vorlage und den gewählten Datensätzen (mehrere auf einmal; Kennungen von Geräten und Artikeln enthalten kein Komma). */
export function quickLabelPath(kind: keyof typeof DESIGN, ids: string[], db?: PrinterDb): string {
  return `/drucken?vorlage=${quickTemplate(kind, db)}&${ids.length === 1 ? 'satz' : 'saetze'}=${ids.map(encodeURIComponent).join(',')}`;
}
