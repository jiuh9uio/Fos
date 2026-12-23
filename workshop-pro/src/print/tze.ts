/**
 * Was lässt sich mit TZe-Band (Brother P-touch, 3,5–24 mm) drucken? Nur Endlosband in einer TZe-Breite, kein Schlauch, keine Stanzetiketten.
 * Die Bibliothek und die Kacheln zeigen nur noch solche Etiketten; die übrigen Formate bleiben im Code (Drucker-Anbindungen,
 * gespeicherte Aufträge), werden aber nirgends mehr zur Auswahl angeboten.
 */
import { LIBRARY } from './library';
import type { LabelDoc } from './model';
import { PT_TAPES } from './ptouch';

export const printableOnTze = (doc: LabelDoc): boolean => !!doc.continuous && !doc.tube && PT_TAPES.some((t) => t.kind === 'tze' && Math.abs(t.mm - doc.h) < 0.01);
/** Bibliotheks-Vorlagen auf TZe-Band */
export const TZE_LIBRARY = LIBRARY.filter((t) => printableOnTze(t.doc));
