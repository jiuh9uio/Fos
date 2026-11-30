/**
 * Serielle Schnittstelle (RS-232 / COM-Anschluss) mitlesen – reine Helfer, ohne Gerätezugriff, getestet.
 * Die Seite zeigt nur, was ein Gerät sendet; was die Zeichen bedeuten, hängt vom Gerät und seinem Protokoll ab.
 */
export const BAUD_RATES = [300, 1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200, 230400];
/** Reihenfolge für die automatische Suche: häufigste zuerst. */
export const BAUD_SEARCH = [9600, 115200, 19200, 38400, 57600, 4800, 2400, 1200];
export interface SerialSettings { baudRate: number; dataBits: 7 | 8; parity: 'none' | 'even' | 'odd'; stopBits: 1 | 2; flowControl: 'none' | 'hardware' }
export const SERIAL_DEFAULTS: SerialSettings = { baudRate: 9600, dataBits: 8, parity: 'none', stopBits: 1, flowControl: 'none' };
export const shortForm = (s: SerialSettings) => `${s.baudRate} ${s.dataBits}${s.parity === 'none' ? 'N' : s.parity === 'even' ? 'E' : 'O'}${s.stopBits}`;

const printable = (b: number) => (b >= 0x20 && b <= 0x7e) || b === 0x0a || b === 0x0d || b === 0x09;
/** Anteil lesbarer Zeichen (0 … 1) – Maß dafür, ob die Geschwindigkeit stimmt. */
export function readability(bytes: Uint8Array | number[]): number {
  if (bytes.length === 0) return 0;
  let ok = 0;
  for (const b of bytes) if (printable(b)) ok++;
  return ok / bytes.length;
}
/** Beste Geschwindigkeit aus den Proben: genug Daten und der höchste Anteil lesbarer Zeichen. */
export function bestBaud(samples: { baud: number; bytes: number[] }[]): { baud: number; score: number } | null {
  const scored = samples.filter((s) => s.bytes.length >= 8).map((s) => ({ baud: s.baud, score: readability(s.bytes), n: s.bytes.length })).sort((a, b) => b.score - a.score || b.n - a.n);
  return scored.length && scored[0].score >= 0.85 ? { baud: scored[0].baud, score: scored[0].score } : null;
}

export interface LogLine { t: number; dir: 'rx' | 'tx'; bytes: number[] }
/**
 * Eingehende Bytes zu Zeilen sammeln: Zeilenende (LF, oder CR ohne folgendes LF) schließt eine Zeile ab;
 * ohne Zeilenende wird nach `maxLen` Bytes umbrochen (Binärprotokolle). Der Rest bleibt im Puffer.
 */
export function splitLines(pending: number[], chunk: ArrayLike<number>, maxLen = 256): { lines: number[][]; pending: number[] } {
  const lines: number[][] = [];
  let cur = [...pending];
  for (let i = 0; i < chunk.length; i++) {
    const b = chunk[i];
    cur.push(b);
    if (b === 0x0a || cur.length >= maxLen) { lines.push(cur); cur = []; }
    else if (b === 0x0d && i + 1 < chunk.length && chunk[i + 1] !== 0x0a) { lines.push(cur); cur = []; }
  }
  return { lines, pending: cur };
}
/** Als Text: Steuerzeichen sichtbar machen (␍ ␊ bleiben weg, andere als ·). */
export function asText(bytes: number[]): string {
  return bytes.filter((b) => b !== 0x0d && b !== 0x0a).map((b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : b === 0x09 ? '\t' : b >= 0xa0 ? String.fromCharCode(b) : '·')).join('');
}
export const asHex = (bytes: number[]) => bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
const stamp = (t: number) => { const d = new Date(t); const p = (n: number, l = 2) => String(n).padStart(l, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`; };
export const timeOf = stamp;

/** Eingabe zum Senden: Text mit gewähltem Zeilenende oder Hex-Bytes („02 41 0D“). */
export function toSend(input: string, mode: 'text' | 'hex', ending: '' | 'cr' | 'lf' | 'crlf'): number[] | null {
  if (mode === 'hex') {
    const c = input.replace(/[\s,:]|0x/gi, '');
    if (!c || c.length % 2 || !/^[0-9a-f]+$/i.test(c)) return null;
    return (c.match(/../g) as string[]).map((x) => parseInt(x, 16));
  }
  const out: number[] = [];
  for (const ch of input) { const code = ch.charCodeAt(0); if (code > 0xff) return null; out.push(code); }
  if (ending === 'cr' || ending === 'crlf') out.push(0x0d);
  if (ending === 'lf' || ending === 'crlf') out.push(0x0a);
  return out.length ? out : null;
}
/** Mitschnitt als Textdatei: Zeit, Richtung, Text und Hex je Zeile. */
export function logFile(lines: LogLine[], settings: SerialSettings): string {
  return [`FacilityOS – Mitschnitt serielle Schnittstelle (${shortForm(settings)})`, 'Zeit\tRichtung\tText\tHex', ...lines.map((l) => `${stamp(l.t)}\t${l.dir === 'rx' ? 'empfangen' : 'gesendet'}\t${asText(l.bytes)}\t${asHex(l.bytes)}`)].join('\r\n');
}
