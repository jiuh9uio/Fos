/**
 * Zeichen zum Einfügen in Etikettentexte. Das sind allgemeine Unicode-Zeichen, die Windows mit seinen eigenen Schriften zeichnet –
 * keine Symbolbilder von Brother (die gehören Brother und sind nicht enthalten). Gedruckt wird genau, was die Vorschau zeigt.
 * U+FE0E hinter einem Zeichen erzwingt die einfarbige Textform statt eines bunten Emojis.
 */
export interface Sym { ch: string; name: string }
export interface SymGroup { id: string; title: string; text?: boolean; items: Sym[] }
const T = '︎';
export const SYMBOL_GROUPS: SymGroup[] = [
  { id: 'elektro', title: 'Elektro', items: [
    { ch: `⚡${T}`, name: 'Blitz / Spannung' }, { ch: '⏚', name: 'Erde' }, { ch: '⏛', name: 'Sicherung' },
    { ch: '⎓', name: 'Gleichstrom' }, { ch: '∿', name: 'Wechselstrom' }, { ch: '~', name: 'Wechselstrom (Tilde)' }, { ch: '⏻', name: 'Ein/Aus' },
    { ch: 'Ω', name: 'Ohm' }, { ch: 'µ', name: 'Mikro' }, { ch: `⚠${T}`, name: 'Achtung' },
  ] },
  { id: 'kurz', title: 'Elektro-Kürzel', text: true, items: ['L1', 'L2', 'L3', 'N', 'PE', '230 V', '400 V', '3~', 'FI', 'LS', 'UV', 'HV'].map((x) => ({ ch: x, name: x })) },
  { id: 'netz', title: 'Netzwerk-Kürzel', text: true, items: ['LAN', 'WAN', 'WLAN', 'VLAN', 'PoE', 'IP', 'DHCP', 'DNS', 'Port', 'Uplink', 'USV', 'Cat. 6', 'Cat. 7', '1 Gbit/s', '10 Gbit/s'].map((x) => ({ ch: x, name: x })) },
  { id: 'pfeile', title: 'Pfeile', items: [
    { ch: '←', name: 'links' }, { ch: '→', name: 'rechts' }, { ch: '↑', name: 'oben' }, { ch: '↓', name: 'unten' }, { ch: '↔', name: 'links und rechts' }, { ch: '↕', name: 'oben und unten' }, { ch: '⇒', name: 'Doppelpfeil' },
  ] },
  { id: 'zeichen', title: 'Zeichen & Maße', items: [
    { ch: '✓', name: 'Haken' }, { ch: '✗', name: 'Kreuz' }, { ch: 'Ø', name: 'Durchmesser' }, { ch: '°', name: 'Grad' }, { ch: '±', name: 'plus/minus' }, { ch: '×', name: 'mal' },
    { ch: '²', name: 'hoch 2' }, { ch: '³', name: 'hoch 3' }, { ch: '≤', name: 'kleiner gleich' }, { ch: '≥', name: 'größer gleich' }, { ch: '½', name: 'ein halb' },
    { ch: '☎', name: 'Telefon' }, { ch: '★', name: 'Stern' }, { ch: '●', name: 'Punkt' }, { ch: '■', name: 'Quadrat' }, { ch: '▲', name: 'Dreieck' }, { ch: '№', name: 'Nummer' },
  ] },
];

/** Zeichen an der Schreibmarke einfügen; Kürzel bekommen Leerzeichen zum Nachbartext. Zurück: neuer Text und neue Position der Marke. */
export function insertSymbol(value: string, ch: string, start: number, end: number, asWord = false): { value: string; caret: number } {
  const a = Math.max(0, Math.min(start, value.length)), b = Math.max(a, Math.min(end, value.length));
  const before = value.slice(0, a), after = value.slice(b);
  const pre = asWord && before && !/\s$/.test(before) ? ' ' : '', post = asWord && after && !/^\s/.test(after) ? ' ' : '';
  const ins = pre + ch + post;
  return { value: before + ins + after, caret: a + ins.length };
}
