// Kernlogik des Inhalts-Updates – ohne Electron-Abhängigkeit, damit sie testbar ist.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MAX_FILES = 600;
const MAX_BYTES = 60 * 1024 * 1024;

/** Vergleicht Versionen der Form 1.2.3; > 0, wenn a neuer ist als b. */
function compareVersions(a, b) {
  const pa = String(a).split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b).split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Link aus dem Browser (github.com/…/tree/Zweig/Ordner oder …/blob/…/update.json) in die Rohdaten-Adresse umwandeln.
 * Zweignamen dürfen Schrägstriche enthalten: Endet der Pfad auf einen Ordner „werkstatt“, ist das der Ordner, sonst der letzte Teil.
 */
function githubPageToRaw(input) {
  let u;
  try { u = new URL(String(input).trim()); } catch { return String(input).trim(); }
  if (u.hostname !== 'github.com') return u.toString();
  const parts = u.pathname.split('/').filter(Boolean);
  const kind = parts[2];
  if (parts.length < 5 || (kind !== 'tree' && kind !== 'blob')) return u.toString();
  let rest = parts.slice(3);
  if (kind === 'blob' && /\.[a-z0-9]+$/i.test(rest[rest.length - 1])) rest = rest.slice(0, -1);
  const w = rest.lastIndexOf('werkstatt');
  const cut = w > 0 ? w : rest.length - 1;
  if (cut < 1) return u.toString();
  return githubBase({ owner: parts[0], repo: parts[1], branch: rest.slice(0, cut).join('/'), dir: rest.slice(cut).join('/') });
}

/** Nur https (oder http auf dem eigenen Rechner für Tests); liefert die Basisadresse mit abschließendem Schrägstrich. */
function normalizeBase(input) {
  let u;
  try {
    u = new URL(githubPageToRaw(input));
  } catch {
    throw new Error('Die Web-Adresse ist ungültig.');
  }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error('Updates werden nur über eine https-Adresse geladen.');
  u.hash = '';
  u.search = '';
  if (!u.pathname.endsWith('/')) u.pathname = u.pathname.replace(/[^/]*$/, '');
  return u.toString();
}

/** Prüft das Manifest vollständig, bevor irgendetwas geladen wird. */
function validateManifest(m) {
  if (!m || m.format !== 'workshop-pro-update' || typeof m.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(m.version)) throw new Error('Die Update-Information ist ungültig.');
  if (!Array.isArray(m.files) || m.files.length === 0 || m.files.length > MAX_FILES) throw new Error('Die Update-Information enthält eine ungültige Dateiliste.');
  let total = 0;
  const seen = new Set();
  for (const f of m.files) {
    if (!f || typeof f.path !== 'string' || !/^[A-Za-z0-9._\-/]+$/.test(f.path) || f.path.startsWith('/') || f.path.split('/').some((p) => p === '..' || p === '.' || p === '')) throw new Error('Die Update-Information enthält einen unzulässigen Dateipfad.');
    if (typeof f.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(f.sha256) || !Number.isInteger(f.size) || f.size < 0) throw new Error('Die Update-Information enthält ungültige Prüfdaten.');
    if (seen.has(f.path)) throw new Error('Die Update-Information nennt eine Datei doppelt.');
    seen.add(f.path);
    total += f.size;
  }
  if (total > MAX_BYTES) throw new Error('Das Update ist unerwartet groß und wurde abgelehnt.');
  if (!seen.has('index.html')) throw new Error('Die Update-Information ist unvollständig (Startseite fehlt).');
  return m;
}

const PUBLIC_BASE = 'https://raw.githubusercontent.com/jiuh9uio/workshop-pro-updates/';

/** Adresse des veröffentlichten Web-Ordners in einem GitHub-Repository (Rohdateien eines Zweigs). */
function githubBase({ owner, repo, branch, dir }) {
  const ok = (v) => typeof v === 'string' && /^[A-Za-z0-9._\-/]+$/.test(v) && !v.split('/').some((p) => p === '..' || p === '');
  if (!ok(owner) || owner.includes('/') || !ok(repo) || repo.includes('/') || !ok(branch) || !ok(dir)) throw new Error('Die GitHub-Angaben sind ungültig.');
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${dir}/`;
}

/**
 * Zugriffsschlüssel nur an GitHubs Rohdaten-Server senden, nie an eine andere Adresse.
 * Liefert die Kopfzeilen für den Abruf (leer, wenn kein Schlüssel passt).
 */
function authHeadersFor(url, token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_]{20,255}$/.test(token)) return {};
  // das öffentliche Update-Repository braucht keinen Schlüssel – ein abgelaufener würde dort nur stören
  if (String(url).startsWith(PUBLIC_BASE)) return {};
  let u;
  try {
    u = new URL(url);
  } catch {
    return {};
  }
  return u.protocol === 'https:' && u.hostname === 'raw.githubusercontent.com' ? { Authorization: `token ${token}` } : {};
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/**
 * Lädt alle Dateien in einen temporären Ordner, prüft Größe und Prüfsumme jeder Datei und schaltet erst
 * danach um. Schlägt irgendetwas fehl, bleibt der bisherige Stand unverändert.
 * `fetchBytes(url)` liefert einen Buffer (injiziert, damit die Funktion ohne Netz testbar ist).
 */
async function installContent({ base, manifest, contentDir, fetchBytes }) {
  const m = validateManifest(manifest);
  const target = path.join(contentDir, m.version);
  const tmp = `${target}.tmp`;
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  try {
    for (const f of m.files) {
      const data = await fetchBytes(base + f.path);
      if (data.length !== f.size || sha256(data) !== f.sha256) throw new Error(`Prüfsumme stimmt nicht: ${f.path}`);
      const dest = path.join(tmp, ...f.path.split('/'));
      if (!dest.startsWith(tmp + path.sep)) throw new Error('Unzulässiger Zielpfad.');
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, data);
    }
    fs.rmSync(target, { recursive: true, force: true });
    fs.renameSync(tmp, target);
    fs.writeFileSync(path.join(contentDir, 'current.json'), JSON.stringify({ version: m.version }));
    // ältere Stände entfernen
    for (const name of fs.readdirSync(contentDir)) if (name !== m.version && name !== 'current.json') fs.rmSync(path.join(contentDir, name), { recursive: true, force: true });
    return target;
  } catch (e) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw e;
  }
}

/** Liefert den aktiven Inhaltsordner: ein nachgeladener Stand nur, wenn er neuer ist als der mitgelieferte und vollständig. */
function activeContent(contentDir, bundledDir, bundledVersion) {
  try {
    const cur = JSON.parse(fs.readFileSync(path.join(contentDir, 'current.json'), 'utf8'));
    const dir = path.join(contentDir, String(cur.version));
    if (/^\d+\.\d+\.\d+$/.test(cur.version) && compareVersions(cur.version, bundledVersion) > 0 && fs.existsSync(path.join(dir, 'index.html'))) return { dir, version: cur.version, source: 'update' };
  } catch {
    /* kein nachgeladener Stand */
  }
  return { dir: bundledDir, version: bundledVersion, source: 'programm' };
}

module.exports = { PUBLIC_BASE, githubPageToRaw, githubBase, authHeadersFor, compareVersions, normalizeBase, validateManifest, installContent, activeContent, sha256 };
