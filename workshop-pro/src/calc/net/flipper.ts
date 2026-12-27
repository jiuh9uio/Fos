/** Flipper Zero: Antworten der Kommandozeile für die Anzeige aufbereiten. Nur Abfragen, nichts wird gesendet oder verändert. */
export interface Kv { key: string; value: string }
/** Zeilen „Schlüssel : Wert“ (so druckt `device_info` seine Angaben). Es wird nichts umbenannt oder dazuerfunden. */
export function parseKv(text: string): Kv[] {
  return text.split(/\r?\n/).map((l) => /^\s*([A-Za-z0-9_.-]{2,60})\s*:\s*(.*?)\s*$/.exec(l)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ key: m[1], value: m[2] }));
}
export interface FileEntry { dir: boolean; name: string; size: number | null }
/** Dateiliste: „[D] name“ und „[F] name 123b“. Erkennt die Ausgabe nichts, zeigt die Oberfläche den Rohtext. */
export function parseStorageList(text: string): FileEntry[] {
  return text.split(/\r?\n/).map((l) => /^\s*\[([DF])\]\s+(.+?)(?:\s+(\d+)\s*b(?:ytes?)?)?\s*$/i.exec(l)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ dir: m[1].toUpperCase() === 'D', name: m[2], size: m[3] ? Number(m[3]) : null }));
}
export const DIR_LABEL: Record<string, string> = { '/ext': 'SD-Karte (oberste Ebene)', '/ext/nfc': 'NFC', '/ext/lfrfid': 'RFID (125 kHz)', '/ext/subghz': 'Sub-GHz', '/ext/infrared': 'Infrarot' };
