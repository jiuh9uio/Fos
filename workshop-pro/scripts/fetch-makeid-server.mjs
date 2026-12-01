// Holt den offiziellen MakeID-Druckdienst („label-print-server“, Windows-Installer) aus dem MakeID-SDK
// (github.com/MakeID-Developer/label-print, fester Stand) und prüft die Prüfsumme. Er wird als fester Bestandteil
// in FacilityOS eingebaut – die SDK-Lizenz erlaubt die Weitergabe nur so, nicht als einzelne Datei.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRequire } from 'node:module';
// Version, Größe und Prüfsumme stehen nur im Programmkern (electron/makeid-core.cjs), der sie beim Einrichten erneut prüft
const { SERVER } = createRequire(import.meta.url)('../electron/makeid-core.cjs');
const MAKEID_SERVER = { ...SERVER, commit: 'a98fb17de928a72029f1f0d3234f65ee1499a1d9', path: `JS/label-print-server_${SERVER.version}_windows_261013.exe` };
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'vendor', 'makeid', 'label-print-server.exe');
const sha = (b) => createHash('sha256').update(b).digest('hex');

if (existsSync(target) && sha(readFileSync(target)) === MAKEID_SERVER.sha256) {
  console.log('MakeID-Druckdienst liegt bereits geprüft vor.');
} else {
  const url = `https://raw.githubusercontent.com/MakeID-Developer/label-print/${MAKEID_SERVER.commit}/${MAKEID_SERVER.path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MakeID-Druckdienst nicht ladbar (${res.status}): ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length !== MAKEID_SERVER.size || sha(buf) !== MAKEID_SERVER.sha256) throw new Error('MakeID-Druckdienst: Prüfsumme stimmt nicht – Datei verworfen.');
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, buf);
  console.log(`MakeID-Druckdienst ${MAKEID_SERVER.version} geladen und geprüft (${(buf.length / 1e6).toFixed(1)} MB).`);
}
