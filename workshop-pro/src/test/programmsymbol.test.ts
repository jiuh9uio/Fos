import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Programm-Symbol der Windows-EXE', () => {
  it('Symbol wird auch in das Programm in der portablen EXE eingetragen (sonst zeigt Windows das Electron-Atom)', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.build.win.icon).toBe('build/icon.ico');
    expect(pkg.build.win.signAndEditExecutable).not.toBe(false);
    const ico = readFileSync(join(process.cwd(), 'build/icon.ico'));
    expect([...ico.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
    // festes Logo = „Professionell“ (dunkel, oranger Grundriss), gleiche Datei wie das Design-Symbol
    expect(readFileSync(join(process.cwd(), 'public/icon.svg'), 'utf8')).toBe(readFileSync(join(process.cwd(), 'public/logos/profi.svg'), 'utf8'));
  });
});
