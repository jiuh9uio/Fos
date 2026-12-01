// @vitest-environment node
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Windows unterscheidet keine Groß-/Kleinschreibung: zwei Module, die sich nur darin unterscheiden, sind dort dieselbe Datei. */
describe('Dateinamen', () => {
  it('keine zwei Module, die sich nur in Groß-/Kleinschreibung unterscheiden (bricht den Windows-Build)', () => {
    const root = join(process.cwd(), 'src'), seen = new Map<string, string>(), clash: string[] = [];
    const walk = (d: string) => { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) walk(f); else { const mod = relative(root, f).replace(/\.(tsx|ts|mjs|cjs|js)$/, ''); const k = mod.toLowerCase(); if (seen.has(k) && seen.get(k) !== mod) clash.push(`${seen.get(k)} ↔ ${mod}`); seen.set(k, mod); } } };
    walk(root);
    expect(clash).toEqual([]);
  });
});
