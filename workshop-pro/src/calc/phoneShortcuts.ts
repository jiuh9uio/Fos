/**
 * Siri-Kurzbefehle (iPhone-App „Kurzbefehle“) für die Handy-Erfassung.
 * Es gibt keine Datei zum Importieren (Kurzbefehl-Dateien müssen von Apple signiert sein) – stattdessen eine Anleitung
 * mit den echten Angaben der Handy-Seite: Adresse, Kopfzeile und Inhalt (JSON). Die Aktion „Inhalte von URL abrufen“
 * kann in der Kurzbefehle-App Methode POST, Kopfzeilen und JSON-Inhalt senden. Die Endpunkte sind die der Handy-Seite
 * (`electron/phone-core.cjs`): mangel, zaehler, geprueft, erledigt.
 */
export interface Recipe {
  id: 'zaehler' | 'mangel' | 'geprueft' | 'geraet' | 'oeffnen';
  title: string; text: string;
  /** Adresse für „Inhalte von URL abrufen“ */ url: string;
  /** POST-Anfrage? */ post: boolean;
  /** Inhalt (JSON) mit Platzhaltern in <spitzen Klammern>, die der Kurzbefehl füllt */ body?: string;
  steps: string[];
}
/** Basis: Adresse der Handy-Seite, z. B. http://192.168.178.20:47781/h/abc…/ (ohne #…) */
const base = (pageUrl: string) => pageUrl.split('#')[0].replace(/\/+$/, '');
export const SHORTCUT_HEADER = { name: 'X-FOS', value: '1' };

export function shortcutRecipes(pageUrl: string, o: { roomId?: string; meterId?: string; assetId?: string }): Recipe[] {
  const b = base(pageUrl);
  const jsonBody = (o2: Record<string, string>) => `{ ${Object.entries(o2).map(([k, v]) => `"${k}": ${v}`).join(', ')} }`;
  const common = (n: number) => [
    `Aktion „Inhalte von URL abrufen“ hinzufügen. Methode: POST.`,
    `Kopfzeile hinzufügen: Name ${SHORTCUT_HEADER.name}, Wert ${SHORTCUT_HEADER.value}.`,
    `Anfragetext: JSON – die Felder wie unten eintragen (Text als „Text“, Zahl als „Zahl“, ja/nein als „Boolean“).`,
    n ? `Zum Schluss „Ergebnis anzeigen“: bei Erfolg steht dort „ok“, sonst die Fehlermeldung vom Rechner.` : '',
  ].filter(Boolean);
  const out: Recipe[] = [];
  if (o.meterId) out.push({
    id: 'zaehler', title: 'Zählerstand melden', text: 'Siri fragt nach dem Stand und trägt ihn für den gewählten Zähler ein.', url: `${b}/zaehler`, post: true,
    body: jsonBody({ meterId: `"${o.meterId}"`, value: '<Zahl: Zählerstand>', date: '"<Datum JJJJ-MM-TT>"' }),
    steps: ['Neuer Kurzbefehl, Name z. B. „Zählerstand“.', 'Aktion „Nach Eingabe fragen“ (Typ Zahl): „Wie hoch ist der Zählerstand?“', 'Aktion „Datum formatieren“ auf „Aktuelles Datum“: eigenes Format yyyy-MM-dd.', ...common(1)],
  });
  if (o.roomId) {
    out.push({
      id: 'mangel', title: 'Mangel melden', text: 'Siri fragt, was los ist, und meldet es für den gewählten Raum.', url: `${b}/mangel`, post: true,
      body: jsonBody({ roomId: `"${o.roomId}"`, title: '"<Text: was ist kaputt>"', urgent: 'false' }),
      steps: ['Neuer Kurzbefehl, Name z. B. „Mangel melden“.', 'Aktion „Nach Eingabe fragen“ (Typ Text): „Was ist kaputt?“', ...common(1)],
    }, {
      id: 'geprueft', title: 'Raum als angesehen melden', text: 'Ein Tipp: Raum ist beim Rundgang angesehen.', url: `${b}/geprueft`, post: true,
      body: jsonBody({ roomId: `"${o.roomId}"` }),
      steps: ['Neuer Kurzbefehl, Name z. B. „Raum geprüft“.', ...common(1)],
    });
  }
  if (o.assetId) out.push({
    id: 'geraet', title: 'Gerät ansehen (mit Prüfung)', text: 'Öffnet auf dem Handy dieses Gerät: letzte Prüfung, Ergebnis, nächste Fälligkeit. Nur ansehen.', url: `${b}/#geraet=${encodeURIComponent(o.assetId)}`, post: false,
    steps: ['Neuer Kurzbefehl, Name z. B. „Bohrmaschine ansehen“.', 'Aktion „URLs öffnen“ mit der Adresse unten.', 'Ohne festes Gerät: die Handy-Seite öffnen, Reiter „Geräte“, Name oder gescannten Code eintippen.'],
  });
  out.push({ id: 'oeffnen', title: 'Handy-Seite öffnen', text: 'Öffnet die ganze Erfassungsseite (Mängel, Rundgang, Zähler mit Foto).', url: `${b}/`, post: false, steps: ['Neuer Kurzbefehl, Name z. B. „F.O.S Handy“.', 'Aktion „URLs öffnen“ mit der Adresse unten.'] });
  return out;
}

export interface NfcLink { id: string; kind: 'raum' | 'geraet'; title: string; text: string; url: string }
/** Adressen, die auf einen NFC-Sticker geschrieben werden (Eintrag „Link/URL“): Antippen mit dem iPhone öffnet die Handy-Seite beim Raum bzw. Gerät. */
export function nfcLinks(pageUrl: string, rooms: { id: string; name: string }[], assets: { id: string; code: string; name: string }[]): NfcLink[] {
  const b = base(pageUrl);
  return [
    ...rooms.map((r): NfcLink => ({ id: `raum:${r.id}`, kind: 'raum', title: r.name, text: 'Mangel melden für diesen Raum', url: `${b}/#raum=${encodeURIComponent(r.id)}` })),
    ...assets.map((a): NfcLink => ({ id: `geraet:${a.id}`, kind: 'geraet', title: `${a.code} · ${a.name}`, text: 'Gerät mit letzter Prüfung ansehen', url: `${b}/#geraet=${encodeURIComponent(a.id)}` })),
  ];
}
/** Adresse der Tafel-Ansicht (nur lesen) */
export const boardUrl = (pageUrl: string) => `${base(pageUrl)}/#tafel`;
