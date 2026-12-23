/**
 * Inhalte für QR-Codes aus einfachen Eingaben. Nur verbreitete, allgemein dokumentierte Schreibweisen:
 * Internetadresse (https://…), Text, WLAN („WIFI:“-Format der gängigen Handy-Kameras), Telefon („tel:“, RFC 3966), E-Mail („mailto:“, RFC 6068).
 * Ob ein bestimmtes Handy den Code so öffnet, ist nicht für jedes Modell geprüft.
 */
export type QrKind = 'link' | 'text' | 'wlan' | 'tel' | 'mail';
export const QR_KINDS: { id: QrKind; label: string; a: string; b?: string; exA: string; exB?: string }[] = [
  { id: 'link', label: 'Internetseite', a: 'Adresse', exA: 'z. B. beispiel.de/anleitung' },
  { id: 'text', label: 'Text', a: 'Text im Code', exA: 'z. B. Ersatzteile im Keller, Regal 3' },
  { id: 'wlan', label: 'WLAN', a: 'Name des WLAN', b: 'Passwort (leer = offenes WLAN)', exA: 'z. B. Werkstatt-Gast', exB: 'z. B. Sommer-2026-Gast' },
  { id: 'tel', label: 'Telefon', a: 'Telefonnummer', exA: 'z. B. +49 170 1234567' },
  { id: 'mail', label: 'E-Mail', a: 'E-Mail-Adresse', exA: 'z. B. werkstatt@beispiel.de' },
];
/** Sonderzeichen im WLAN-Format mit Rückstrich schützen: \ ; , : " */
const wifiEsc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
/** QR-Inhalt; leer, solange die Hauptangabe fehlt. */
export function qrContent(kind: QrKind, a: string, b = ''): string {
  const x = a.trim();
  if (!x) return '';
  switch (kind) {
    case 'text': return a;
    case 'link': return /^[a-z][a-z0-9+.-]*:\/\//i.test(x) ? x : `https://${x}`;
    case 'wlan': return b ? `WIFI:T:WPA;S:${wifiEsc(x)};P:${wifiEsc(b)};;` : `WIFI:T:nopass;S:${wifiEsc(x)};;`;
    case 'tel': return `tel:${x.replace(/[\s()\-/.]/g, '')}`;
    case 'mail': return `mailto:${x.replace(/\s/g, '')}`;
  }
}
/** Warnung, wenn die Eingabe offensichtlich nicht zur Art passt (kein Ersatz für einen Test mit dem Handy). */
export function qrProblem(kind: QrKind, a: string): string | null {
  const x = a.trim();
  if (!x) return null;
  if (kind === 'mail' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) return 'Das sieht nicht nach einer E-Mail-Adresse aus.';
  if (kind === 'tel' && !/^\+?[\d\s()\-/.]{3,}$/.test(x)) return 'Eine Telefonnummer besteht nur aus Ziffern (und + am Anfang).';
  if (kind === 'link' && /\s/.test(x)) return 'Eine Internetadresse hat keine Leerzeichen.';
  return null;
}
