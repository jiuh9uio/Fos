import { describe, expect, it } from 'vitest';
import { asHex, asText, bestBaud, logFile, readability, SERIAL_DEFAULTS, shortForm, splitLines, toSend } from '../ui/serialMonitor';

const B = (s: string) => [...s].map((c) => c.charCodeAt(0));
describe('Serielle Schnittstelle – Helfer', () => {
  it('Kurzform und Lesbarkeit', () => {
    expect(shortForm(SERIAL_DEFAULTS)).toBe('9600 8N1');
    expect(shortForm({ ...SERIAL_DEFAULTS, baudRate: 19200, dataBits: 7, parity: 'even', stopBits: 2 })).toBe('19200 7E2');
    expect(readability(B('TEMP=183 C\r\n'))).toBe(1);
    expect(readability([0xff, 0x00, 0x80, 0x41])).toBe(0.25);
    expect(readability([])).toBe(0);
  });
  it('Geschwindigkeit erkennen: lesbarer Text gewinnt, zu wenig Daten zählt nicht', () => {
    expect(bestBaud([{ baud: 9600, bytes: [0xf8, 0x80, 0x00, 0xe0, 0xfe, 0x78, 0x80, 0x1c, 0x00] }, { baud: 19200, bytes: B('STATUS OK 183\r\n') }, { baud: 115200, bytes: B('ab') }])).toMatchObject({ baud: 19200, score: 1 });
    expect(bestBaud([{ baud: 9600, bytes: [0xf8, 0x80, 0x00, 0xe0, 0xfe, 0x78, 0x80, 0x1c] }])).toBeNull();
    expect(bestBaud([])).toBeNull();
  });
  it('Zeilen sammeln: LF, CRLF, einzelnes CR, über Häppchen hinweg, Umbruch bei Binärdaten', () => {
    let r = splitLines([], B('AB\r\nCD'));
    expect(r.lines.map(asText)).toEqual(['AB']); expect(asText(r.pending)).toBe('CD');
    r = splitLines(r.pending, B('E\nF\rG'));
    expect(r.lines.map(asText)).toEqual(['CDE', 'F']); expect(asText(r.pending)).toBe('G');
    const bin = splitLines([], new Uint8Array(40).fill(0x55), 16);
    expect(bin.lines.length).toBe(2); expect(bin.pending.length).toBe(8);
  });
  it('Anzeige als Text und Hex', () => {
    expect(asText([0x02, ...B('OK'), 0x03, 0x0d, 0x0a])).toBe('·OK·');
    expect(asHex([2, 0x4f, 0x4b, 255])).toBe('02 4F 4B FF');
  });
  it('Senden: Text mit Zeilenende, Hex-Bytes, ungültige Eingaben', () => {
    expect(toSend('AT', 'text', 'crlf')).toEqual([0x41, 0x54, 0x0d, 0x0a]);
    expect(toSend('?', 'text', '')).toEqual([0x3f]);
    expect(toSend('02 41 0x0D', 'hex', '')).toEqual([2, 0x41, 0x0d]);
    expect(toSend('0G', 'hex', '')).toBeNull(); expect(toSend('123', 'hex', '')).toBeNull(); expect(toSend('', 'text', '')).toBeNull();
    expect(toSend('€', 'text', '')).toBeNull();
  });
  it('Mitschnitt als Datei', () => {
    const f = logFile([{ t: new Date(2026, 0, 1, 9, 5, 7, 42).getTime(), dir: 'rx', bytes: B('OK\r\n') }], SERIAL_DEFAULTS);
    expect(f).toContain('9600 8N1'); expect(f.split('\r\n')[2]).toBe('09:05:07.042\tempfangen\tOK\t4F 4B 0D 0A');
  });
});
