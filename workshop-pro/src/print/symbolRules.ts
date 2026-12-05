/**
 * Welche Symbole bei welcher Etiketten-Kategorie angeboten werden.
 * Schaltzeichen (Steckdose, Schalter, Leuchte) und Elektro-Kürzel (L1, PE, FI …) gehören nur dorthin, wo sie Sinn ergeben.
 * Pfeile und „Zeichen & Maße“ (Ø, ×, °) gibt es überall.
 */
export interface SymbolRule { /** Schaltzeichen links auf dem Etikett anbieten */ icon: boolean; /** Gruppen aus print/symbols.ts */ groups: string[] }

const ALL = ['elektro', 'kurz', 'pfeile', 'zeichen'];
const PLAIN = ['pfeile', 'zeichen'];
/** Elektro selbst und die allgemeinen, freien Etiketten (dort ist der Zweck offen): alles */
const FULL = new Set(['Elektro', 'Versand & Allgemein', 'Eigene Vorlagen']);
/** Hier steht oft eine Spannung oder ein Warnzeichen drauf, aber kein Schaltzeichen: Elektro-Zeichen ja, Schaltzeichen und Kürzel nein */
const SIGNS = new Set(['Geräte & Maschinen', 'Prüfung & Wartung', 'Sicherheit & Hinweise']);

export function symbolRule(group: string | undefined): SymbolRule {
  if (group === undefined || FULL.has(group)) return { icon: true, groups: ALL };
  if (SIGNS.has(group)) return { icon: false, groups: ['elektro', ...PLAIN] };
  return { icon: false, groups: PLAIN };
}
