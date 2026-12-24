// @vitest-environment node
import { createRequire } from 'node:module';
import { mkdtempSync, existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const core = createRequire(import.meta.url)('../../electron/update-core.cjs') as {
  compareVersions: (a: string, b: string) => number;
  normalizeBase: (u: string) => string;
  validateManifest: (m: unknown) => unknown;
  installContent: (o: { base: string; manifest: unknown; contentDir: string; fetchBytes: (u: string) => Promise<Buffer> }) => Promise<string>;
  activeContent: (c: string, b: string, v: string) => { dir: string; version: string; source: string };
  sha256: (b: Buffer) => string;
  githubBase: (o: { owner: string; repo: string; branch: string; dir: string }) => string;
  authHeadersFor: (url: string, token: unknown) => Record<string, string>;
  isPublicBase: (url: string) => boolean;
  githubPageToRaw: (u: string) => string;
};

const file = (path: string, text: string) => ({ path, size: Buffer.byteLength(text), sha256: core.sha256(Buffer.from(text)), text });
const manifest = (version: string, files: ReturnType<typeof file>[]) => ({ format: 'workshop-pro-update', version, files: files.map(({ path, size, sha256 }) => ({ path, size, sha256 })) });

describe('Update von GitHub', () => {
  const token = 'github_pat_' + 'A1b2C3d4E5'.repeat(4);
  it('Rohdaten-Adresse aus Besitzer, Repository, Zweig und Ordner – auch bei Zweignamen mit Schrägstrich', () => {
    expect(core.githubBase({ owner: 'jiuh9uio', repo: 'Website', branch: 'claude/workshop-pro-app-lozgih', dir: 'werkstatt' })).toBe('https://raw.githubusercontent.com/jiuh9uio/Website/claude/workshop-pro-app-lozgih/werkstatt/');
    expect(core.normalizeBase(core.githubBase({ owner: 'a', repo: 'b', branch: 'main', dir: 'werkstatt' }))).toBe('https://raw.githubusercontent.com/a/b/main/werkstatt/');
    expect(() => core.githubBase({ owner: 'a/b', repo: 'c', branch: 'main', dir: 'x' })).toThrow();
    expect(() => core.githubBase({ owner: 'a', repo: 'c', branch: '../x', dir: 'x' })).toThrow();
  });
  it('Zugriffsschlüssel geht nur an raw.githubusercontent.com über https', () => {
    expect(core.authHeadersFor('https://raw.githubusercontent.com/a/b/main/werkstatt/update.json', token)).toEqual({ Authorization: `token ${token}` });
    expect(core.authHeadersFor('https://example.org/werkstatt/update.json', token)).toEqual({});
    expect(core.authHeadersFor('https://raw.githubusercontent.com/jiuh9uio/workshop-pro-updates/main/werkstatt/update.json', token)).toEqual({});
    expect(core.authHeadersFor('https://raw.githubusercontent.com/jiuh9uio/Fos/claude/workshop-pro-app-lozgih/werkstatt/update.json', token)).toEqual({});
    expect(core.isPublicBase('https://raw.githubusercontent.com/jiuh9uio/Fos/claude/x/werkstatt/')).toBe(true);
    expect(core.isPublicBase('https://example.org/app/')).toBe(false);
    expect(core.authHeadersFor('https://raw.githubusercontent.com.evil.example/x', token)).toEqual({});
    expect(core.authHeadersFor('http://raw.githubusercontent.com/a/b/main/x', token)).toEqual({});
    expect(core.authHeadersFor('https://raw.githubusercontent.com/a/b/main/x', '')).toEqual({});
    expect(core.authHeadersFor('https://raw.githubusercontent.com/a/b/main/x', 'kurz')).toEqual({});
    expect(core.authHeadersFor('https://raw.githubusercontent.com/a/b/main/x', 'mit leerzeichen und\nzeilenumbruch 1234567890')).toEqual({});
  });
});

describe('Inhalts-Update des Windows-Programms', () => {
  it('Versionsvergleich', () => {
    expect(core.compareVersions('0.8.0', '0.7.9')).toBeGreaterThan(0);
    expect(core.compareVersions('0.10.0', '0.9.5')).toBeGreaterThan(0);
    expect(core.compareVersions('1.0.0', '1.0.0')).toBe(0);
    expect(core.compareVersions('0.7.0', '0.7.1')).toBeLessThan(0);
  });
  it('Nur https-Adressen (lokal auch http); Basisadresse wird bereinigt', () => {
    expect(core.normalizeBase('https://example.org/werkstatt')).toBe('https://example.org/');
    expect(core.normalizeBase('https://example.org/werkstatt/')).toBe('https://example.org/werkstatt/');
    expect(core.normalizeBase('https://example.org/werkstatt/#/inventar?id=1')).toBe('https://example.org/werkstatt/');
    expect(core.normalizeBase('https://example.org/werkstatt/index.html')).toBe('https://example.org/werkstatt/');
    expect(core.normalizeBase('http://localhost:4173/')).toBe('http://localhost:4173/');
    expect(() => core.normalizeBase('http://example.org/')).toThrow(/https/);
    expect(() => core.normalizeBase('file:///C:/x/')).toThrow();
    expect(() => core.normalizeBase('kein link')).toThrow(/ungültig/);
  });
  it('Manifest: Pfade außerhalb des Ordners, fehlende Startseite und Unsinn werden abgelehnt', () => {
    const ok = [file('index.html', '<html>'), file('assets/a.js', 'x')];
    expect(() => core.validateManifest(manifest('0.8.0', ok))).not.toThrow();
    const bad = (f: object) => ({ ...manifest('0.8.0', ok), files: [...manifest('0.8.0', ok).files, f] });
    for (const p of ['../evil.js', '/abs.js', 'a/../../b.js', 'a//b.js', 'C:\\x.js', 'a b.js']) expect(() => core.validateManifest(bad({ path: p, size: 1, sha256: 'a'.repeat(64) })), p).toThrow(/Dateipfad/);
    expect(() => core.validateManifest(bad({ path: 'x.js', size: 1, sha256: 'kurz' }))).toThrow(/Prüfdaten/);
    expect(() => core.validateManifest(bad({ path: 'index.html', size: 1, sha256: 'a'.repeat(64) }))).toThrow(/doppelt/);
    expect(() => core.validateManifest(manifest('0.8.0', [file('a.js', 'x')]))).toThrow(/Startseite/);
    expect(() => core.validateManifest({ ...manifest('0.8.0', ok), version: 'neu' })).toThrow();
    expect(() => core.validateManifest({ format: 'anders', version: '1.0.0', files: [] })).toThrow();
    expect(() => core.validateManifest(bad({ path: 'gross.bin', size: 100 * 1024 * 1024, sha256: 'a'.repeat(64) }))).toThrow(/groß/);
  });
  it('Installation: geprüft laden, umschalten, alte Stände aufräumen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wp-upd-'));
    const bundled = join(dir, 'bundled'); mkdirSync(bundled); writeFileSync(join(bundled, 'index.html'), 'alt');
    const content = join(dir, 'content'); mkdirSync(content);
    expect(core.activeContent(content, bundled, '0.7.0')).toMatchObject({ dir: bundled, source: 'programm' });
    const files = [file('index.html', '<html>neu</html>'), file('assets/app.js', 'console.log(1)')];
    const fetchBytes = async (u: string) => Buffer.from(files.find((f) => u.endsWith('/' + f.path))!.text);
    const target = await core.installContent({ base: 'https://example.org/w/', manifest: manifest('0.8.0', files), contentDir: content, fetchBytes });
    expect(readFileSync(join(target, 'assets', 'app.js'), 'utf8')).toBe('console.log(1)');
    expect(core.activeContent(content, bundled, '0.7.0')).toMatchObject({ dir: target, version: '0.8.0', source: 'update' });
    // neueres Programm (z. B. neue Exe) hat Vorrang vor einem älteren nachgeladenen Stand
    expect(core.activeContent(content, bundled, '0.9.0').source).toBe('programm');
    await core.installContent({ base: 'https://example.org/w/', manifest: manifest('0.8.1', files), contentDir: content, fetchBytes });
    expect(readdirSync(content).sort()).toEqual(['0.8.1', 'current.json']);
  });
  it('Manipulierte oder beschädigte Datei: Update wird verworfen, bisheriger Stand bleibt', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wp-upd-'));
    const content = join(dir, 'content'); mkdirSync(content);
    const files = [file('index.html', '<html>neu</html>'), file('assets/app.js', 'console.log(1)')];
    const tampered = async (u: string) => Buffer.from(u.endsWith('app.js') ? 'console.log("fremd")' : files[0].text);
    await expect(core.installContent({ base: 'https://example.org/w/', manifest: manifest('0.8.0', files), contentDir: content, fetchBytes: tampered })).rejects.toThrow(/Prüfsumme/);
    expect(existsSync(join(content, 'current.json'))).toBe(false);
    expect(readdirSync(content)).toEqual([]);
    await expect(core.installContent({ base: 'https://example.org/w/', manifest: manifest('0.8.0', files), contentDir: content, fetchBytes: async () => { throw new Error('offline'); } })).rejects.toThrow('offline');
    expect(readdirSync(content)).toEqual([]);
  });
});

describe('Link aus dem Browser (für „Update einrichten.bat“ und Einstellungen)', () => {
  it('github.com-Ordnerlink wird zur Rohdaten-Adresse, auch mit Schrägstrich im Zweignamen', () => {
    expect(core.normalizeBase('https://github.com/jiuh9uio/Website/tree/claude/workshop-pro-app-lozgih/werkstatt')).toBe('https://raw.githubusercontent.com/jiuh9uio/Website/claude/workshop-pro-app-lozgih/werkstatt/');
    expect(core.normalizeBase('https://github.com/a/b/tree/main/werkstatt/')).toBe('https://raw.githubusercontent.com/a/b/main/werkstatt/');
    expect(core.normalizeBase('https://github.com/a/b/blob/main/app/update.json')).toBe('https://raw.githubusercontent.com/a/b/main/app/');
  });
  it('andere Adressen bleiben unverändert', () => {
    expect(core.githubPageToRaw('https://example.org/x/')).toBe('https://example.org/x/');
    expect(core.normalizeBase('https://raw.githubusercontent.com/a/b/main/werkstatt/')).toBe('https://raw.githubusercontent.com/a/b/main/werkstatt/');
    expect(core.githubPageToRaw('https://github.com/a/b')).toBe('https://github.com/a/b');
  });
});
