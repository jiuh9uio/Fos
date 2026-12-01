// Erzeugt release/FacilityOS-Update-<Version>.fosupdate: alle App-Dateien in einer geprüften, gepackten Datei.
// Das Windows-Programm spielt sie ohne Internet ein (Einstellungen › Programm-Update › Update-Paket öffnen,
// oder die Datei in den Programmordner bzw. in „Downloads“ legen – das Programm bietet sie beim Start an).
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const core = createRequire(import.meta.url)('../electron/update-core.cjs');
const dist = join(root, 'dist'), out = join(root, 'release');
const manifest = JSON.parse(readFileSync(join(dist, 'update.json'), 'utf8'));
const pkg = core.buildPackage({ manifest, shell: manifest.shellHash ?? '', readFile: (p) => readFileSync(join(dist, ...p.split('/'))) });
// Probe: das fertige Paket muss sich wieder vollständig lesen und prüfen lassen
const back = core.readPackage(pkg);
if (back.version !== manifest.version || back.files.size !== manifest.files.length) throw new Error('Update-Paket ist fehlerhaft.');
mkdirSync(out, { recursive: true });
for (const n of readdirSync(out)) if (n.endsWith('.fosupdate')) rmSync(join(out, n));
const file = join(out, `FacilityOS-Update-${manifest.version}.fosupdate`);
writeFileSync(file, pkg);
console.log(`Update-Paket: ${file} (${(pkg.length / 1e6).toFixed(2)} MB, ${manifest.files.length} Dateien)`);
