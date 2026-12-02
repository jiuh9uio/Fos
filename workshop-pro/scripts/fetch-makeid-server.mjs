// Nicht mehr Teil des Builds (seit 0.122.0 werden Druckdienst und Laufzeit nicht mehr mitgeliefert). Bleibt für den Fall, dass es wieder gebraucht wird:
// dann in package.json „dist:win“ ergänzen und „extraResources“ für vendor/makeid wieder eintragen.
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

// Microsoft Visual C++ 2015–2022 Redistributable (x86): braucht der Druckdienst, bringt ihn aber nicht mit.
// Offizieller Microsoft-Download; geprüft wird die Microsoft-Signatur (Microsoft erneuert die Datei unter derselben Adresse).
// Fehlt sie beim Bauen auf dem eigenen Rechner (kein Zugang), wird ohne sie gebaut – auf dem Build-Server ist sie Pflicht.
const { REDIST } = createRequire(import.meta.url)('../electron/makeid-core.cjs');
const redistTarget = join(root, 'vendor', 'makeid', REDIST.file);
const { execFileSync } = await import('node:child_process');
// Windows PowerShell 5.1 lädt ihr Sicherheitsmodul nicht, wenn PSModulePath auf PowerShell 7 zeigt (so auf GitHub-Build-Rechnern)
const cleanEnv = () => { const e = { ...process.env }; delete e.PSModulePath; return e; };
const signedByMicrosoft = (file) => {
  if (process.platform !== 'win32') return null; // nur unter Windows prüfbar – FacilityOS prüft beim Start erneut
  const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$s=Get-AuthenticodeSignature -LiteralPath '${file.replace(/'/g, "''")}'; Write-Output ($s.Status.ToString()+'|'+$s.SignerCertificate.Subject)`], { encoding: 'utf8', env: cleanEnv() });
  return /^Valid\|.*O=Microsoft Corporation/m.test(out);
};
try {
  const res = await fetch(REDIST.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1_000_000 || buf.subarray(0, 2).toString('latin1') !== 'MZ') throw new Error('keine Programmdatei');
  writeFileSync(redistTarget, buf);
  if (signedByMicrosoft(redistTarget) === false) { (await import('node:fs')).rmSync(redistTarget); throw new Error('Microsoft-Signatur ungültig'); }
  console.log(`Microsoft-Laufzeit (x86) geladen (${(buf.length / 1e6).toFixed(1)} MB).`);
} catch (e) {
  if (process.env.CI) throw new Error(`Microsoft-Laufzeit nicht ladbar: ${e instanceof Error ? e.message : e}`);
  console.warn(`Hinweis: Microsoft-Laufzeit nicht geladen (${e instanceof Error ? e.message : e}) – diese Exe enthält sie nicht.`);
}
