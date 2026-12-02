/**
 * Codierung sichern für Fahrzeuge des VW-Konzerns (VW, Audi, Seat/Cupra, Škoda) mit UDS-Steuergeräten.
 * Diese Datei LIEST nur. Das Ändern steckt getrennt in ui/vagWrite.ts (experimentell, an keinem Fahrzeug erprobt) und ist
 * für Sicherheits- und Antriebssteuergeräte technisch gesperrt (writeBlocked).
 *
 * Belegte Grundlage (offene Projekte ecu-werkbank und OBD-Reader, Stand der Recherche in docs/ERWEITERUNG.md):
 *   – Steuergeräte antworten auf 11-Bit-CAN mit „Antwort-ID = Anfrage-ID + 0x6A“ (Motor: 0x7E0 → 0x7E8).
 *   – Die lange Codierung liegt unter der Kennung 0x0600; Bezeichnung, Teile-, Software- und Hardwarenummer unter
 *     den genormten Kennungen F197, F187, F189, F191 (ISO 14229, Dienst 0x22 „ReadDataByIdentifier“).
 *   – Lesen über ELM327 ist dort an einem Golf 6 geprüft, Schreiben über ELM327 ausdrücklich nicht.
 * Viele Steuergeräte verlangen zum Schreiben einen Werkstattcode und eine Freischaltung (Security Access), deren Ablauf
 * nicht offen dokumentiert ist – darum ist das Ändern nur experimentell und nach Vorab-Tests möglich.
 */
import { messages } from './obd';

export const VAG_BRANDS = ['Volkswagen', 'Volkswagen Nutzfahrzeuge', 'Audi', 'Audi Sport', 'SEAT', 'Škoda'];
export const VAG_OFFSET = 0x6a;
/** Anfrage-IDs, die abgesucht werden: 0x700 … 0x795 (Antwort bis 0x7FF) und der Motor 0x7E0. */
export function scanAddresses(): { tx: number; rx: number }[] {
  const out: { tx: number; rx: number }[] = [{ tx: 0x7e0, rx: 0x7e8 }, { tx: 0x7e1, rx: 0x7e9 }];
  for (let tx = 0x700; tx + VAG_OFFSET <= 0x7ff; tx++) out.push({ tx, rx: tx + VAG_OFFSET });
  return out;
}
export const hex3 = (n: number) => n.toString(16).toUpperCase().padStart(3, '0');
/** ELM327: ein Steuergerät ansprechen (Kopf, Empfangsfilter, Flusskontrolle für mehrteilige Antworten). */
export const targetCommands = (tx: number, rx: number): string[] => [`ATSH${hex3(tx)}`, `ATCRA${hex3(rx)}`, `ATFCSH${hex3(tx)}`, 'ATFCSD300000', 'ATFCSM1'];
/** Danach wieder normale OBD2-Abfragen ermöglichen. */
export const RESTORE_COMMANDS = ['ATFCSM0', 'ATCRA', 'ATSH7DF', 'ATAT1', 'ATST32'];

const NRC: Record<number, string> = {
  0x10: 'allgemein abgelehnt', 0x11: 'Dienst nicht unterstützt', 0x12: 'Unterfunktion nicht unterstützt', 0x13: 'falsche Länge', 0x14: 'Antwort zu lang',
  0x22: 'Bedingungen nicht erfüllt', 0x31: 'Kennung nicht vorhanden', 0x33: 'Zugriff gesperrt (Freischaltung nötig)', 0x7e: 'in dieser Sitzung nicht möglich', 0x7f: 'in dieser Sitzung nicht unterstützt',
};
export type UdsRead = { kind: 'ok'; data: number[] } | { kind: 'nein'; nrc: number; text: string } | { kind: 'stumm' };

/** Antwort auf „22 <Kennung>“ auswerten: positiv (62 …), abgelehnt (7F 22 xx) oder keine Antwort. „Bitte warten“ (0x78) wird übergangen. */
export function parseRead(raw: string, did: string): UdsRead {
  const want = '62' + did.toUpperCase();
  let neg: UdsRead | null = null;
  for (const m of messages(raw)) {
    const i = m.indexOf(want);
    if (i >= 0 && i % 2 === 0) return { kind: 'ok', data: (m.slice(i + want.length).match(/../g) ?? []).map((x) => parseInt(x, 16)) };
    const n = m.indexOf('7F22');
    if (n >= 0 && n % 2 === 0) { const nrc = parseInt(m.slice(n + 4, n + 6), 16); if (nrc !== 0x78) neg = { kind: 'nein', nrc, text: NRC[nrc] ?? `Ablehnung 0x${nrc.toString(16).toUpperCase()}` }; }
  }
  return neg ?? { kind: 'stumm' };
}
/** Auf dieser Adresse sitzt ein Steuergerät, sobald irgendeine UDS-Antwort kommt – auch eine Ablehnung. */
export const answers = (r: UdsRead) => r.kind !== 'stumm';
export const asText = (d: number[]) => d.filter((c) => c >= 0x20 && c <= 0x7e).map((c) => String.fromCharCode(c)).join('').trim();
export const asHex = (d: number[]) => d.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join('');

export interface CodingModule { tx: number; name: string; part: string; software: string; hardware: string; /** Hex-Kette; null = nicht lesbar */ coding: string | null; note: string }
export interface CodingBackup { id: string; date: string; vin: string; modules: CodingModule[] }
export const BACKUP_FORMAT = 'facilityos-codierung';

/** Was hat sich gegenüber der vorigen Sicherung geändert? */
export function codingDiff(now: CodingBackup, before: CodingBackup | undefined): { tx: number; name: string; change: 'neu' | 'geaendert' | 'fehlt'; from: string | null; to: string | null }[] {
  if (!before) return [];
  const out: ReturnType<typeof codingDiff> = [];
  for (const m of now.modules) {
    const o = before.modules.find((x) => x.tx === m.tx);
    if (!o) out.push({ tx: m.tx, name: m.name, change: 'neu', from: null, to: m.coding });
    else if (o.coding !== m.coding) out.push({ tx: m.tx, name: m.name, change: 'geaendert', from: o.coding, to: m.coding });
  }
  for (const o of before.modules) if (!now.modules.some((m) => m.tx === o.tx)) out.push({ tx: o.tx, name: o.name, change: 'fehlt', from: o.coding, to: null });
  return out;
}
export function backupFile(b: CodingBackup, brand: string): string {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, brand, ...b, modules: b.modules.map((m) => ({ ...m, anfrageId: '0x' + hex3(m.tx), antwortId: '0x' + hex3(m.tx === 0x7e0 || m.tx === 0x7e1 ? m.tx + 8 : m.tx + VAG_OFFSET) })) }, null, 1);
}

// ── Schreiben (experimentell) ─────────────────────────────────────────────────────────────────────────────
// Dienst 0x2E „WriteDataByIdentifier“ auf die Kennung 0x0600 in der erweiterten Sitzung (0x10 0x03), beides
// ISO 14229. Lange Codierungen passen nicht in einen CAN-Rahmen; der ELM327 kann mehrteilige Nachrichten nicht
// selbst senden, darum werden sie hier nach ISO 15765-2 von Hand zerlegt (erster Rahmen, Flusskontrolle abwarten,
// Folgerahmen). Kommt eine Nachricht unvollständig an, verwirft das Steuergerät sie – es gibt kein „halb geschrieben“.

export const hexBytes = (h: string): number[] | null => { const c = h.replace(/[\s:]/g, '').toUpperCase(); return c.length && c.length % 2 === 0 && /^[0-9A-F]+$/.test(c) ? (c.match(/../g) as string[]).map((x) => parseInt(x, 16)) : null; };
export const writePayload = (coding: number[]): number[] => [0x2e, 0x06, 0x00, ...coding];
const h2 = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');

/** Nachricht in CAN-Rahmen zerlegen (je 8 Byte, aufgefüllt). ≤ 7 Byte: ein Einzelrahmen. */
export function isoTpFrames(payload: number[], pad = 0xaa): string[] {
  const fill = (b: number[]) => [...b, ...Array(8 - b.length).fill(pad)].map(h2).join('');
  if (payload.length <= 7) return [fill([payload.length, ...payload])];
  if (payload.length > 4095) throw new Error('Nachricht zu lang.');
  const out = [fill([0x10 | (payload.length >> 8), payload.length & 0xff, ...payload.slice(0, 6)])];
  for (let i = 6, n = 1; i < payload.length; i += 7, n = (n + 1) & 0x0f) out.push(fill([0x20 | n, ...payload.slice(i, i + 7)]));
  return out;
}
/** Rohrahmen aus der Antwort (ATCAF0, ohne Kopfzeilen): je Zeile bis zu 16 Hex-Zeichen. */
export const rawFrames = (raw: string): number[][] => raw.replace(/>/g, '').split(/[\r\n]+/).map((l) => l.replace(/\s/g, '').toUpperCase()).filter((l) => /^[0-9A-F]{2,16}$/.test(l) && l.length % 2 === 0).map((l) => (l.match(/../g) as string[]).map((x) => parseInt(x, 16)));
/** Flusskontrolle des Steuergeräts: weiter senden (Blockgröße, Mindestabstand in ms), warten oder Abbruch. */
export function flowControl(raw: string): { kind: 'weiter'; block: number; gapMs: number } | { kind: 'warten' } | { kind: 'abbruch' } | null {
  const f = rawFrames(raw).find((x) => (x[0] & 0xf0) === 0x30);
  if (!f) return null;
  if ((f[0] & 0x0f) === 1) return { kind: 'warten' };
  if ((f[0] & 0x0f) !== 0) return { kind: 'abbruch' };
  const st = f[2] ?? 0;
  return { kind: 'weiter', block: f[1] ?? 0, gapMs: st <= 0x7f ? st : 1 };
}
export type UdsAck = { kind: 'ok' } | { kind: 'nein'; nrc: number; text: string } | { kind: 'stumm' };
/** Antwort auf einen Dienst aus Rohrahmen ODER aus zusammengesetzten Zeilen: positiv = Dienst + 0x40. */
export function parseAck(raw: string, service: number): UdsAck {
  const pos = h2(service + 0x40), negHead = '7F' + h2(service);
  let neg: UdsAck | null = null;
  const lines = raw.replace(/>/g, '').split(/[\r\n]+/).map((l) => l.replace(/\s/g, '').toUpperCase()).filter((l) => /^[0-9A-F]+$/.test(l));
  for (const l of lines) {
    // mit oder ohne vorangestelltes Längenbyte des Einzelrahmens
    for (const body of [l, l.slice(2)]) {
      if (body.startsWith(pos)) return { kind: 'ok' };
      if (body.startsWith(negHead)) { const nrc = parseInt(body.slice(4, 6), 16); if (nrc !== 0x78) neg = { kind: 'nein', nrc, text: NRC[nrc] ?? `Ablehnung 0x${h2(nrc)}` }; }
    }
  }
  return neg ?? { kind: 'stumm' };
}
/** Welche Bytes ändern sich? (für die Anzeige vor dem Schreiben) */
export function byteDiff(from: number[], to: number[]): { index: number; from: number; to: number }[] {
  const out: { index: number; from: number; to: number }[] = [];
  for (let i = 0; i < Math.max(from.length, to.length); i++) if (from[i] !== to[i]) out.push({ index: i, from: from[i], to: to[i] });
  return out;
}

/**
 * Steuergeräte, deren Codierung FacilityOS nie ändert: Rückhaltesysteme, Bremse/Fahrdynamik, Lenkung, Motor, Getriebe.
 * Erkannt am Namen, den das Steuergerät selbst meldet (F197), und an den Anfrage-Adressen von Motor/Getriebe (OBD-Norm
 * 0x7E0/0x7E1) sowie den im VW-Konzern üblichen Adressen von Lenkhilfe (0x712), Bremse (0x713) und Airbag (0x715).
 * Lieber zu viel sperren als zu wenig – Lesen und Sichern bleiben möglich.
 */
const BLOCK_NAME = /airbag|insassen|rückhalt|ruckhalt|gurt|brems|abs\b|esp|fahrdynamik|lenk|motor|engine|getriebe|kupplung|antrieb|hybrid|batteriemanag|fahrwerk|niveau|dämpf|abstands|acc\b|spurhalte|notbrems|front ?assist/i;
const BLOCK_TX = [0x7e0, 0x7e1, 0x712, 0x713, 0x715];
export function writeBlocked(m: { tx: number; name?: string }): string | null {
  if (BLOCK_TX.includes(m.tx)) return 'Antriebs- bzw. Sicherheitssteuergerät (Adresse) – Ändern ist gesperrt.';
  if (m.name && BLOCK_NAME.test(m.name)) return `Sicherheits- oder Antriebssystem („${m.name}“) – Ändern ist gesperrt.`;
  return null;
}
