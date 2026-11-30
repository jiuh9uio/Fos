import { describe, expect, it } from 'vitest';
import { asHex, byteDiff, flowControl, hexBytes, isoTpFrames, parseAck, writePayload } from '../calc/vagCoding';
import { runPrechecks, writeCoding, type Send } from '../ui/vagWrite';

/** Nachgebautes UDS-Steuergerät hinter einem ELM327: Sitzungen, ISO-TP von Hand, optional gesperrt oder mit Blockgröße. */
function ecu(opts: { coding: number[]; locked?: boolean; block?: number; noSession?: boolean; corrupt?: boolean }) {
  let coding = [...opts.coding], caf = true, session = 1, respond = true;
  let rx: { total: number; data: number[]; inBlock: number } | null = null;
  const sent: string[] = [];
  const h = (b: number[]) => b.map((x) => x.toString(16).toUpperCase().padStart(2, '0')).join('');
  const uds = (p: number[]): number[] => {
    if (p[0] === 0x22 && p[1] === 0x06 && p[2] === 0x00) return [0x62, 0x06, 0x00, ...coding];
    if (p[0] === 0x10) { if (opts.noSession && p[1] === 3) return [0x7f, 0x10, 0x7e]; session = p[1]; return [0x50, p[1], 0, 0x32, 1, 0xf4]; }
    if (p[0] === 0x2e && p[1] === 0x06 && p[2] === 0x00) {
      if (session !== 3) return [0x7f, 0x2e, 0x7f];
      if (opts.locked) return [0x7f, 0x2e, 0x33];
      if (p.length - 3 !== coding.length) return [0x7f, 0x2e, 0x13];
      coding = opts.corrupt ? p.slice(3).map((b, i) => (i === 0 ? b ^ 0xff : b)) : p.slice(3);
      return [0x6e, 0x06, 0x00];
    }
    return [0x7f, p[0], 0x11];
  };
  /** Antwort so, wie der ELM sie zeigt: zusammengesetzt (CAF1) oder als Rohrahmen (CAF0) */
  const show = (r: number[]) => (caf ? (r.length <= 7 ? h(r) : `${r.length.toString(16).toUpperCase().padStart(3, '0')}\r` + Array.from({ length: Math.ceil(r.length / 7) }, (_, k) => `${k}:${h(r.slice(k === 0 ? 0 : 6 + (k - 1) * 7, 6 + k * 7))}`).join('\r')) : h([r.length, ...r, ...Array(7 - r.length).fill(0xaa)]));
  const send: Send = async (cmd) => {
    sent.push(cmd);
    if (cmd === 'ATCAF0') { caf = false; return 'OK\r>'; }
    if (cmd === 'ATCAF1') { caf = true; return 'OK\r>'; }
    if (cmd === 'ATR0') { respond = false; return 'OK\r>'; }
    if (cmd === 'ATR1') { respond = true; return 'OK\r>'; }
    if (/^AT/.test(cmd)) return 'OK\r>';
    const b = cmd.match(/../g)!.map((x) => parseInt(x, 16));
    if (caf) return show(uds(b)) + '\r\r>';
    const pci = b[0] >> 4;
    if (pci === 0) return show(uds(b.slice(1, 1 + b[0]))) + '\r>';
    if (pci === 1) { rx = { total: ((b[0] & 0x0f) << 8) | b[1], data: b.slice(2), inBlock: 0 }; return h([0x30, opts.block ?? 0, 0x05, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa]) + '\r>'; }
    if (pci === 2 && rx) {
      rx.data.push(...b.slice(1)); rx.inBlock++;
      if (rx.data.length >= rx.total) { const p = rx.data.slice(0, rx.total); rx = null; return respond ? show(uds(p)) + '\r>' : '>'; }
      if (opts.block && rx.inBlock === opts.block) { rx.inBlock = 0; return respond ? h([0x30, opts.block, 0x05, 0, 0, 0, 0, 0]) + '\r>' : '>'; }
      return respond ? 'NO DATA\r>' : '>';
    }
    return 'NO DATA\r>';
  };
  return { send, sent, get coding() { return coding; } };
}
const LONG = Array.from({ length: 30 }, (_, k) => (k * 7 + 3) & 0xff);

describe('VW-Konzern: Codierung schreiben – Bausteine', () => {
  it('Nachricht in CAN-Rahmen zerlegen', () => {
    expect(isoTpFrames([0x10, 0x03])).toEqual(['021003AAAAAAAAAA']);
    const f = isoTpFrames(writePayload(LONG));
    expect(f.length).toBe(1 + Math.ceil((33 - 6) / 7));
    expect(f[0].startsWith('10212E0600')).toBe(true);
    expect(f[1].startsWith('21')).toBe(true); expect(f[4].startsWith('24')).toBe(true);
    expect(f.every((x) => x.length === 16)).toBe(true);
  });
  it('Flusskontrolle, Quittungen, Hex-Eingabe, Byte-Vergleich', () => {
    expect(flowControl('300805AAAAAAAAAA\r>')).toEqual({ kind: 'weiter', block: 8, gapMs: 5 });
    expect(flowControl('31\r>')).toEqual({ kind: 'warten' });
    expect(flowControl('NO DATA')).toBeNull();
    expect(parseAck('036E0600AAAAAAAA\r>', 0x2e)).toEqual({ kind: 'ok' });
    expect(parseAck('6E0600', 0x2e)).toEqual({ kind: 'ok' });
    expect(parseAck('037F2E78AAAAAAAA\r037F2E33AAAAAAAA', 0x2e)).toMatchObject({ kind: 'nein', nrc: 0x33 });
    expect(parseAck('NO DATA', 0x2e)).toEqual({ kind: 'stumm' });
    expect(hexBytes('01 02:ff')).toEqual([1, 2, 255]); expect(hexBytes('0G')).toBeNull(); expect(hexBytes('012')).toBeNull();
    expect(byteDiff([1, 2, 3], [1, 9, 3])).toEqual([{ index: 1, from: 2, to: 9 }]);
  });
});

describe('VW-Konzern: Codierung schreiben – Ablauf mit Vorab-Tests', () => {
  it('alle Tests grün (lange Codierung, mehrteilig) → danach schreiben und rücklesen', async () => {
    const e = ecu({ coding: LONG });
    const pre = await runPrechecks(e.send, 0x714, LONG, 12.4, 0);
    expect(pre.map((p) => [p.key, p.ok])).toEqual([['lesen', true], ['spannung', true], ['motor', true], ['sitzung', true], ['probe', true]]);
    expect(asHex(e.coding)).toBe(asHex(LONG)); // Probe hat nichts verändert
    const next = LONG.map((b, i) => (i === 4 ? b ^ 0x01 : b));
    const r = await writeCoding(e.send, 0x714, LONG, next);
    expect(r.status).toBe('bestaetigt');
    expect(asHex(e.coding)).toBe(asHex(next));
    expect(e.sent.at(-1)).toBe('220600');
    // und wieder zurück auf die Sicherung
    expect((await writeCoding(e.send, 0x714, next, LONG)).status).toBe('bestaetigt');
  });
  it('Steuergerät mit Blockgröße 2: Flusskontrolle zwischendurch wird beachtet', async () => {
    const e = ecu({ coding: LONG, block: 2 });
    expect((await runPrechecks(e.send, 0x714, LONG, 12.4, 0)).at(-1)).toMatchObject({ key: 'probe', ok: true });
  });
  it('kurze Codierung geht als Einzelrahmen', async () => {
    const e = ecu({ coding: [1, 2, 3] });
    expect((await runPrechecks(e.send, 0x714, [1, 2, 3], 12.6, null)).every((p) => p.ok)).toBe(true);
    expect((await writeCoding(e.send, 0x714, [1, 2, 3], [1, 2, 7])).status).toBe('bestaetigt');
    expect(e.sent).not.toContain('ATCAF0');
  });
  it('gesperrtes Steuergerät: Probe scheitert, nichts verändert; Schreiben meldet „abgelehnt“', async () => {
    const e = ecu({ coding: LONG, locked: true });
    const pre = await runPrechecks(e.send, 0x714, LONG, 12.4, 0);
    expect(pre.at(-1)).toMatchObject({ key: 'probe', ok: false });
    expect(pre.at(-1)!.text).toMatch(/Freischaltung/);
    const r = await writeCoding(e.send, 0x714, LONG, LONG.map((b, i) => (i === 0 ? 0 : b)));
    expect(r.status).toBe('abgelehnt'); expect(asHex(e.coding)).toBe(asHex(LONG));
  });
  it('Abbruch vor dem Schreiben: zu wenig Spannung, Motor läuft, Sitzung abgelehnt, Sicherung veraltet', async () => {
    const noWrite = (s: string[]) => !s.some((c) => /^(10212E|2E)/.test(c) || /^0[1-7]2E/.test(c));
    let e = ecu({ coding: LONG });
    expect((await runPrechecks(e.send, 0x714, LONG, 11.6, 0)).at(-1)).toMatchObject({ key: 'spannung', ok: false }); expect(noWrite(e.sent)).toBe(true);
    e = ecu({ coding: LONG });
    expect((await runPrechecks(e.send, 0x714, LONG, 12.5, 820)).at(-1)).toMatchObject({ key: 'motor', ok: false }); expect(noWrite(e.sent)).toBe(true);
    e = ecu({ coding: LONG, noSession: true });
    expect((await runPrechecks(e.send, 0x714, LONG, 12.5, 0)).at(-1)).toMatchObject({ key: 'sitzung', ok: false }); expect(noWrite(e.sent)).toBe(true);
    e = ecu({ coding: LONG });
    const old = LONG.map((b) => b ^ 1);
    expect((await runPrechecks(e.send, 0x714, old, 12.5, 0)).at(-1)).toMatchObject({ key: 'lesen', ok: false }); expect(noWrite(e.sent)).toBe(true);
    await expect(writeCoding(e.send, 0x714, old, LONG.map(() => 0))).rejects.toThrow(/passt nicht/);
    await expect(writeCoding(e.send, 0x714, LONG, [1, 2])).rejects.toThrow(/genauso lang/);
  });
  it('Rücklesen weicht ab → deutliche Warnung „unklar“', async () => {
    const e = ecu({ coding: LONG, corrupt: true });
    const r = await writeCoding(e.send, 0x714, LONG, LONG.map((b, i) => (i === 5 ? 0x55 : b)));
    expect(r.status).toBe('unklar'); expect(r.text).toMatch(/ACHTUNG/);
  });
});
