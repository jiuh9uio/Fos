// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

interface Pkg { version: string; files: Map<string, Buffer>; manifest: { files: { path: string }[] }; shellHash: string; size: number }
const core = createRequire(import.meta.url)('../../electron/update-core.cjs') as {
  sha256: (b: Buffer) => string;
  buildPackage: (o: { manifest: unknown; readFile: (p: string) => Buffer; shell?: string }) => Buffer;
  readPackage: (b: Buffer) => Pkg;
  installPackage: (o: { pkg: Pkg; contentDir: string; reuse?: Map<string, string>; stats?: Record<string, number> }) => Promise<string>;
  installContent: (o: { base: string; manifest: unknown; contentDir: string; fetchBytes: (u: string) => Promise<Buffer>; reuse?: Map<string, string>; stats?: Record<string, number> }) => Promise<string>;
  localIndex: (dir: string) => Map<string, string>;
  shellHash: (dir: string) => string;
  activeContent: (c: string, b: string, v: string) => { dir: string; version: string };
};
const FILES: Record<string, string> = { 'index.html': '<html>neu</html>', 'assets/app-1.js': 'console.log(1)', 'assets/bild.svg': '<svg/>' };
const manifest = (version: string, files = FILES) => ({ format: 'workshop-pro-update', version, files: Object.entries(files).map(([path, t]) => ({ path, size: Buffer.byteLength(t), sha256: core.sha256(Buffer.from(t)) })) });
const build = (version = '1.2.0', files = FILES) => core.buildPackage({ manifest: manifest(version, files), readFile: (p) => Buffer.from(files[p]), shell: 'a'.repeat(64) });

describe('Update-Paket (.fosupdate)', () => {
  it('bauen und wieder lesen: Version, alle Dateien, Fingerabdruck der Programmhülle', () => {
    const p = core.readPackage(build());
    expect(p.version).toBe('1.2.0'); expect(p.shellHash).toBe('a'.repeat(64));
    expect([...p.files.keys()].sort()).toEqual(Object.keys(FILES).sort());
    expect(p.files.get('index.html')!.toString()).toBe(FILES['index.html']);
  });
  it('Bauen lehnt Dateien ab, die nicht zur Prüfliste passen', () => {
    expect(() => core.buildPackage({ manifest: manifest('1.2.0'), readFile: () => Buffer.from('anders') })).toThrow(/passt nicht/);
  });
  it('erkennt fremde, beschädigte und manipulierte Dateien', () => {
    expect(() => core.readPackage(Buffer.from('hallo welt, das ist kein Paket'))).toThrow(/keine gültige/);
    const raw = gunzipSync(build());
    const i = raw.indexOf(Buffer.from('console.log(1)'));
    const tampered = Buffer.from(raw); tampered[i] = 'C'.charCodeAt(0);
    expect(() => core.readPackage(gzipSync(tampered))).toThrow(/beschädigt/);
    expect(() => core.readPackage(gzipSync(Buffer.concat([raw, Buffer.from('x')])))).toThrow(/überzählige/);
    expect(() => core.readPackage(gzipSync(raw.subarray(0, raw.length - 3)))).toThrow(/unvollständig|beschädigt/);
    const noIndex = { a: 'x' };
    expect(() => core.buildPackage({ manifest: manifest('1.0.0', noIndex), readFile: () => Buffer.from('x') })).toThrow(/Startseite/);
  });
  it('einspielen: neuer Stand wird aktiv, alter entfernt; unveränderte Dateien werden vom eigenen Stand übernommen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fos-pkg-')), content = join(dir, 'content'), bundled = join(dir, 'dist');
    mkdirSync(join(bundled, 'assets'), { recursive: true });
    writeFileSync(join(bundled, 'index.html'), '<html>alt</html>'); writeFileSync(join(bundled, 'assets', 'bild.svg'), '<svg/>');
    const stats: Record<string, number> = {};
    await core.installPackage({ pkg: core.readPackage(build()), contentDir: content, reuse: core.localIndex(bundled), stats });
    expect(stats).toMatchObject({ reused: 1, loaded: 2 });
    const act = core.activeContent(content, bundled, '1.0.0');
    expect(act.version).toBe('1.2.0');
    expect(readFileSync(join(act.dir, 'index.html'), 'utf8')).toBe('<html>neu</html>');
    expect(readFileSync(join(act.dir, 'assets', 'bild.svg'), 'utf8')).toBe('<svg/>');
    await core.installPackage({ pkg: core.readPackage(build('1.3.0', { ...FILES, 'index.html': '<html>1.3</html>' })), contentDir: content, reuse: core.localIndex(act.dir) });
    expect(readdirSync(content).sort()).toEqual(['1.3.0', 'current.json']);
  });
  it('Online-Update lädt nur, was sich geändert hat', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fos-net-')), have = join(dir, 'have');
    mkdirSync(join(have, 'assets'), { recursive: true });
    writeFileSync(join(have, 'assets', 'app-1.js'), FILES['assets/app-1.js']); writeFileSync(join(have, 'assets', 'bild.svg'), FILES['assets/bild.svg']);
    const asked: string[] = [], stats: Record<string, number> = {};
    await core.installContent({ base: 'https://x/', manifest: manifest('2.0.0'), contentDir: join(dir, 'c'), reuse: core.localIndex(have), stats, fetchBytes: async (u) => { asked.push(u); return Buffer.from(FILES[u.slice('https://x/'.length)]); } });
    expect(asked).toEqual(['https://x/index.html']);
    expect(stats).toMatchObject({ loaded: 1, reused: 2 });
  });
  it('Fingerabdruck der Programmhülle hängt nur an den .cjs-Dateien', () => {
    const a = mkdtempSync(join(tmpdir(), 'fos-sh-'));
    writeFileSync(join(a, 'main.cjs'), 'x'); writeFileSync(join(a, 'icon.png'), 'bild');
    const h1 = core.shellHash(a);
    writeFileSync(join(a, 'icon.png'), 'anderes bild'); expect(core.shellHash(a)).toBe(h1);
    writeFileSync(join(a, 'main.cjs'), 'y'); expect(core.shellHash(a)).not.toBe(h1);
    expect(core.shellHash(join(process.cwd(), 'electron'))).toMatch(/^[0-9a-f]{64}$/);
  });
});
