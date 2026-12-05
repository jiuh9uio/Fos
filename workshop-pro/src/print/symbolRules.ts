/**
 * Welche Symbole bei welcher Etiketten-Kategorie angeboten werden.
 * Schaltzeichen (Steckdose, Schalter, Leuchte) und Elektro-Kürzel (L1, PE, FI …) gehören nur zu Elektro,
 * Netzwerk-Symbole (Router, Switch, Server …) und Netzwerk-Kürzel (LAN, VLAN, PoE …) nur zu Netzwerk & IT.
 * Die freien, allgemeinen Etiketten bekommen alles. Pfeile und „Zeichen & Maße“ (Ø, ×, °) gibt es überall.
 */
import type { IconGroup } from './icons';

export interface SymbolRule { /** Symbol links auf dem Etikett anbieten */ icon: boolean; /** welche gezeichneten Symbole */ icons: IconGroup[]; /** Gruppen aus print/symbols.ts */ groups: string[] }

const PLAIN = ['pfeile', 'zeichen'];
const ALL = ['elektro', 'kurz', 'netz', ...PLAIN];
/** freie, allgemeine Etiketten (dort ist der Zweck offen): alles */
const FULL = new Set(['Versand & Allgemein', 'Eigene Vorlagen']);
/** Hier steht oft eine Spannung oder ein Warnzeichen drauf, aber kein Schaltzeichen: Elektro-Zeichen ja, Schaltzeichen und Kürzel nein */
const SIGNS = new Set(['Geräte & Maschinen', 'Prüfung & Wartung', 'Sicherheit & Hinweise']);

export function symbolRule(group: string | undefined): SymbolRule {
  if (group === undefined || FULL.has(group)) return { icon: true, icons: ['elektro', 'netz'], groups: ALL };
  if (group === 'Elektro') return { icon: true, icons: ['elektro'], groups: ['elektro', 'kurz', ...PLAIN] };
  if (group === 'Netzwerk & IT') return { icon: true, icons: ['netz'], groups: ['netz', ...PLAIN] };
  if (SIGNS.has(group)) return { icon: false, icons: [], groups: ['elektro', ...PLAIN] };
  return { icon: false, icons: [], groups: PLAIN };
}
/** Symbol, das tatsächlich gilt: eigene Wahl, sonst das der Vorlage; „ohne“ schaltet ein vorgegebenes Symbol ab. */
export const effectiveIcon = (chosen: string | undefined, preset: string | undefined) => { const v = chosen ?? preset ?? ''; return v === 'ohne' ? '' : v; };
