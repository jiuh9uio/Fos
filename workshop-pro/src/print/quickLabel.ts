/**
 * „Etikett drucken“ direkt nach dem Anlegen: passende Bibliotheks-Vorlage mit QR-Code für Werkzeug oder Lagerartikel,
 * im Format des Standard-Etikettendruckers (P-touch: eingelegte Bandbreite, sonst 62 × 29 mm).
 * Der QR-Code enthält nur die dauerhafte Kennung (FOS:inv:… bzw. FOS:art:…) – „Scannen“ öffnet damit die Seite.
 */
import { LIBRARY } from './library';
import { printerFor, printerStore, type PrinterDb } from './printers';

const DESIGN = { inv: 'werkzeug-qr', art: 'artikel-qr', raum: 'raum-qr', 'raum-web': 'raum-qr-web', fach: 'fach-qr' } as const;

/** Vorlagen-Kennung im Format des Standarddruckers, z. B. „lib-werkzeug-qr-band24“. */
export function quickTemplate(kind: keyof typeof DESIGN, db: PrinterDb = printerStore.get()): string {
  const d = DESIGN[kind];
  const has = (f: string) => LIBRARY.some((t) => t.id === `lib-${d}-${f}`);
  const p = printerFor('etikett', db);
  if (p && (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial')) {
    const band = `band${p.ptTape}`;
    if (has(band)) return `lib-${d}-${band}`;
    // diese Vorlage gibt es nicht in der eingelegten Breite: nächstliegendes Band statt eines Etiketts, das der P-touch nicht drucken kann
    const near = [6, 9, 12, 18, 24].filter((mm) => has(`band${mm}`)).sort((x, y) => Math.abs(x - p.ptTape) - Math.abs(y - p.ptTape) || y - x)[0];
    if (near) return `lib-${d}-band${near}`;
  }
  return `lib-${d}-e62x29`;
}

/** Adresse des Druckmoduls mit Vorlage und den gewählten Datensätzen (mehrere auf einmal; Kennungen von Geräten und Artikeln enthalten kein Komma). */
export function quickLabelPath(kind: keyof typeof DESIGN, ids: string[], db?: PrinterDb): string {
  return `/drucken?vorlage=${quickTemplate(kind, db)}&${ids.length === 1 ? 'satz' : 'saetze'}=${ids.map(encodeURIComponent).join(',')}`;
}
