/**
 * Codierung sichern für Fahrzeuge des VW-Konzerns (VW, Audi, Seat/Cupra, Škoda) mit UDS-Steuergeräten – NUR LESEN.
 *
 * Belegte Grundlage (offene Projekte ecu-werkbank und OBD-Reader, Stand der Recherche in docs/ERWEITERUNG.md):
 *   – Steuergeräte antworten auf 11-Bit-CAN mit „Antwort-ID = Anfrage-ID + 0x6A“ (Motor: 0x7E0 → 0x7E8).
 *   – Die lange Codierung liegt unter der Kennung 0x0600; Bezeichnung, Teile-, Software- und Hardwarenummer unter
 *     den genormten Kennungen F197, F187, F189, F191 (ISO 14229, Dienst 0x22 „ReadDataByIdentifier“).
 *   – Lesen über ELM327 ist dort an einem Golf 6 geprüft, Schreiben über ELM327 ausdrücklich nicht.
 * Schreiben ist hier bewusst nicht enthalten: Viele Steuergeräte verlangen dafür einen Werkstattcode und eine
 * Freischaltung (Security Access), deren Ablauf nicht offen dokumentiert ist.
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
