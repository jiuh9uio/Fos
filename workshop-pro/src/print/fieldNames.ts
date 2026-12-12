/**
 * Lesbare Namen für Datenfelder im Vorlagen-Editor: statt {{seriennummer}} steht dort [Seriennummer].
 * Gespeichert wird weiterhin {{feld}} – die Umrechnung geschieht nur bei Anzeige und Eingabe.
 */
export const FIELD_NAMES: Record<string, string> = {
  text: 'Text', zeile2: 'Zeile 2', zeile3: 'Zeile 3',
  inventarnr: 'Inventar-Nr.', code: 'Kennzeichen', name: 'Name', art: 'Art', kategorie: 'Kategorie', hersteller: 'Hersteller', modell: 'Modell',
  seriennummer: 'Seriennummer', standort: 'Standort', raum: 'Raum', kaufdatum: 'Kaufdatum', garantie: 'Garantie bis', garantienr: 'Garantie-Nr.', kennung: 'QR-Kennung',
  pruefart: 'Prüfart', pruefdatum: 'Prüfdatum', pruefer: 'Prüfer', ergebnis: 'Ergebnis', naechste: 'Nächste Prüfung',
  aufgabe: 'Aufgabe', intervall: 'Intervall', zuletzt: 'Zuletzt erledigt', faellig: 'Fällig am',
  nummer: 'Artikel-Nr.', lagerplatz: 'Lagerplatz', einheit: 'Einheit', inhalt: 'Inhalt',
  bereich: 'Bereich', adresse: 'Internetadresse', kurz: 'Kurzer QR-Code (12-mm-Band)', notiz: 'Notiz',
  schutz: 'Schutzorgan', rcd: 'FI/RCD', querschnitt: 'Querschnitt', anlage: 'Anlage', protokoll: 'Protokoll',
  datum: 'Heutiges Datum',
};
const BY_NAME = new Map(Object.entries(FIELD_NAMES).map(([k, v]) => [v.toLowerCase(), k]));
export const fieldName = (f: string): string => {
  const nr = /^nr:(\d)$/.exec(f);
  if (nr) return `Laufende Nr. ${nr[1]}-stellig`;
  return FIELD_NAMES[f] ?? f.charAt(0).toUpperCase() + f.slice(1);
};
/** {{feld}} → [Name] */
export const toFriendly = (s: string): string => s.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_m, f: string) => `[${fieldName(f)}]`);
/** [Name] → {{feld}}; unbekannte Klammern bleiben, wie sie sind */
export const fromFriendly = (s: string): string => s.replace(/\[([^\]]+)\]/g, (m, n: string) => {
  const nr = /^laufende nr\. (\d)-stellig$/i.exec(n.trim());
  if (nr) return `{{nr:${nr[1]}}}`;
  const f = BY_NAME.get(n.trim().toLowerCase());
  return f ? `{{${f}}}` : m;
});
