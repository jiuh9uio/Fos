// Erzeugt dist/update.json: Version und Prüfsummen aller ausgelieferten Dateien.
// Das Windows-Programm vergleicht damit seinen Stand und lädt neue Dateien geprüft nach.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.argv[2] ? join(process.cwd(), process.argv[2]) : join(root, 'dist');
const version = process.argv[3] ?? JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name !== 'update.json') {
      const data = readFileSync(full);
      files.push({ path: relative(dist, full).split(sep).join('/'), size: data.length, sha256: createHash('sha256').update(data).digest('hex') });
    }
  }
};
walk(dist);
// Fingerabdruck der Programmhülle: Das Programm erkennt daran, ob eine neue Version auch eine neue .exe braucht.
const shellHash = createRequire(import.meta.url)('../electron/update-core.cjs').shellHash(join(root, 'electron'));
writeFileSync(join(dist, 'update.json'), JSON.stringify({ format: 'workshop-pro-update', version, shellHash, files }, null, 1));
console.log(`update.json: Version ${version}, ${files.length} Dateien`);
