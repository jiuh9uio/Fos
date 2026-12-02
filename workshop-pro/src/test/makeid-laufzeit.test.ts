// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const mk = createRequire(import.meta.url)('../../electron/makeid-core.cjs') as {
  runtimeOk: (windir: string, exists?: (p: string) => boolean) => boolean;
  redistResult: (out: string) => { ok: boolean; restart?: boolean; error?: string };
  findServer: (roots: (string | undefined)[]) => string | null;
  REDIST_PS: string; REDIST: { url: string; file: string };
};

describe('MakeID: Microsoft-Laufzeit und Druckdienst finden', () => {
  it('Laufzeit: auf 64-Bit-Windows zählt SysWOW64, sonst System32; beide DLLs nötig', () => {
    const has = (list: string[]) => (p: string) => list.some((x) => p.replace(/\\\\/g, '/').endsWith(x));
    expect(mk.runtimeOk('C:/Windows', has(['SysWOW64', 'SysWOW64/vcruntime140.dll', 'SysWOW64/msvcp140.dll']))).toBe(true);
    expect(mk.runtimeOk('C:/Windows', has(['SysWOW64', 'System32/vcruntime140.dll', 'System32/msvcp140.dll']))).toBe(false); // 64-Bit-DLLs reichen nicht
    expect(mk.runtimeOk('C:/Windows', has(['SysWOW64', 'SysWOW64/vcruntime140.dll']))).toBe(false);
    expect(mk.runtimeOk('C:/Windows', has(['System32/vcruntime140.dll', 'System32/msvcp140.dll']))).toBe(true); // 32-Bit-Windows
  });
  it('Ergebnis des Microsoft-Installers', () => {
    expect(mk.redistResult('EXIT 0')).toEqual({ ok: true });
    expect(mk.redistResult('EXIT 1638')).toEqual({ ok: true });
    expect(mk.redistResult('EXIT 3010')).toEqual({ ok: true, restart: true });
    expect(mk.redistResult('EXIT 1602').error).toContain('abgebrochen');
    expect(mk.redistResult('SIGNATUR').error).toContain('Signatur');
    expect(mk.redistResult('').ok).toBe(false);
  });
  it('Installationsskript prüft die Microsoft-Signatur vor dem Start und übernimmt den Pfad nur als Parameter', () => {
    expect(mk.REDIST_PS).toMatch(/Get-AuthenticodeSignature -FilePath \$Installer/);
    expect(mk.REDIST_PS.indexOf('Get-AuthenticodeSignature')).toBeLessThan(mk.REDIST_PS.indexOf('Start-Process'));
    expect(mk.REDIST_PS).toContain("-Verb RunAs");
    expect(mk.REDIST.url).toBe('https://aka.ms/vs/17/release/vc_redist.x86.exe');
  });
  it('installierten Druckdienst in den Programmordnern finden (eine oder zwei Ebenen tief)', () => {
    const root = mkdtempSync(join(tmpdir(), 'pf-'));
    mkdirSync(join(root, 'Andere App'), { recursive: true });
    mkdirSync(join(root, 'MakeID', 'Label Print Server'), { recursive: true });
    writeFileSync(join(root, 'MakeID', 'Label Print Server', 'wwHttpServer.exe'), 'x');
    expect(mk.findServer([undefined, join(root, 'gibtsnicht'), root])).toBe(join(root, 'MakeID', 'Label Print Server', 'wwHttpServer.exe'));
    expect(mk.findServer([join(root, 'Andere App')])).toBeNull();
  });
});
