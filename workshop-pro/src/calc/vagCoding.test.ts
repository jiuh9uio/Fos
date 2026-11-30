import { describe, expect, it } from 'vitest';
import { answers, asHex, asText, codingDiff, parseRead, scanAddresses, targetCommands, type CodingBackup } from './vagCoding';

describe('VW-Konzern: Codierung lesen', () => {
  it('Adressen: Antwort = Anfrage + 0x6A, Motor 7E0 → 7E8', () => {
    const a = scanAddresses();
    expect(a[0]).toEqual({ tx: 0x7e0, rx: 0x7e8 });
    expect(a.find((x) => x.tx === 0x714)!.rx).toBe(0x77e);
    expect(Math.max(...a.map((x) => x.rx))).toBe(0x7ff);
    expect(a.some((x) => x.tx === 0x7df)).toBe(false);
    expect(targetCommands(0x714, 0x77e)).toEqual(['ATSH714', 'ATCRA77E', 'ATFCSH714', 'ATFCSD300000', 'ATFCSM1']);
  });
  it('Antworten: positiv (auch mehrteilig), abgelehnt, „bitte warten“, stumm', () => {
    const multi = parseRead('017\r0:62060001020304\r1:05060708090A0B\r2:0C0D0E0F101112\r>', '0600');
    expect(multi.kind === 'ok' && asHex(multi.data)).toBe('0102030405060708090A0B0C0D0E0F101112');
    const name = parseRead('62F1974B6F6D62692D496E737472\r>', 'F197');
    expect(name.kind === 'ok' && asText(name.data)).toBe('Kombi-Instr');
    expect(parseRead('7F2231\r>', '0600')).toMatchObject({ kind: 'nein', nrc: 0x31, text: 'Kennung nicht vorhanden' });
    expect(parseRead('7F2278\r620600AABB\r>', '0600')).toMatchObject({ kind: 'ok', data: [0xaa, 0xbb] });
    expect(parseRead('NO DATA\r>', '0600')).toEqual({ kind: 'stumm' });
    expect(answers(parseRead('7F2233', 'F197'))).toBe(true);
    expect(answers(parseRead('NO DATA', 'F197'))).toBe(false);
  });
  it('Vergleich mit der vorigen Sicherung', () => {
    const mk = (mods: [number, string | null][]): CodingBackup => ({ id: 'x', date: '', vin: '', modules: mods.map(([tx, coding]) => ({ tx, name: 'M' + tx, part: '', software: '', hardware: '', coding, note: '' })) });
    const d = codingDiff(mk([[0x714, 'AA'], [0x70e, 'BB01'], [0x715, 'CC']]), mk([[0x714, 'AA'], [0x70e, 'BB00'], [0x746, 'DD']]));
    expect(d.map((x) => [x.tx, x.change])).toEqual([[0x70e, 'geaendert'], [0x715, 'neu'], [0x746, 'fehlt']]);
    expect(codingDiff(mk([]), undefined)).toEqual([]);
  });
});
