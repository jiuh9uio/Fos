// Kernlogik des Inhalts-Updates – ohne Electron-Abhängigkeit, damit sie testbar ist.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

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

// Das Programm-Repository ist öffentlich: die App-Dateien kommen direkt von dort (kein zweites Repository, kein Schlüssel).
const PUBLIC_BASE = 'https://raw.githubusercontent.com/jiuh9uio/Fos/';
const PUBLIC_BASES = [PUBLIC_BASE, 'https://raw.githubusercontent.com/jiuh9uio/Website/', 'https://raw.githubusercontent.com/jiuh9uio/workshop-pro-updates/'];
const isPublicBase = (url) => PUBLIC_BASES.some((b) => String(url).startsWith(b));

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
  if (isPublicBase(url)) return {};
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
async function installContent({ base, manifest, contentDir, fetchBytes, reuse, stats }) {
  const m = validateManifest(manifest);
  const st = stats || {};
  st.loaded = 0; st.reused = 0; st.bytes = 0;
  const target = path.join(contentDir, m.version);
  const tmp = `${target}.tmp`;
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  try {
    for (const f of m.files) {
      // unveränderte Dateien vom eigenen Stand übernehmen (gleiche Prüfsumme) – geladen wird nur, was neu ist
      let data = null;
      const local = reuse && reuse.get(f.sha256);
      if (local) { try { const d = fs.readFileSync(local); if (d.length === f.size && sha256(d) === f.sha256) data = d; } catch { /* dann laden */ } }
      if (data) st.reused += 1;
      else {
        data = await fetchBytes(base + f.path);
        if (data.length !== f.size || sha256(data) !== f.sha256) throw new Error(`Prüfsumme stimmt nicht: ${f.path}`);
        st.loaded += 1; st.bytes += data.length;
      }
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

/** Alle Dateien eines Inhaltsordners nach Prüfsumme (für die Wiederverwendung beim Update). */
function localIndex(dir) {
  const map = new Map();
  let n = 0;
  const walk = (d) => {
    let names;
    try { names = fs.readdirSync(d); } catch { return; }
    for (const name of names) {
      if (++n > MAX_FILES * 2) return;
      const full = path.join(d, name);
      let st;
      try { st = fs.statSync(full); } catch { continue; }
      if (st.isDirectory()) walk(full);
      else if (st.size <= MAX_BYTES) { try { map.set(sha256(fs.readFileSync(full)), full); } catch { /* übergehen */ } }
    }
  };
  walk(dir);
  return map;
}

/** Fingerabdruck der Programmhülle (alle .cjs-Dateien des electron-Ordners): zeigt, ob ein Update auch Programmteile ändert. */
function shellHash(dir) {
  const h = crypto.createHash('sha256');
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.cjs')).sort()) h.update(`${name}\n${sha256(fs.readFileSync(path.join(dir, name)))}\n`);
  return h.digest('hex');
}

// ── Update-Paket: eine Datei mit allen App-Dateien, zum Einspielen ohne Internet ─────────────────────────────
const PKG_MAGIC = Buffer.from('FACILITYOS-UPDATE-PAKET-1\n', 'latin1');
const PKG_FORMAT = 'facilityos-update-paket';
const MAX_PKG = 64 * 1024 * 1024;

/** Paket bauen: Kennung, Kopf (Version, Prüfliste) und alle Dateien in der Reihenfolge der Prüfliste – gzip-gepackt. */
function buildPackage({ manifest, readFile, shell = '', created = new Date().toISOString() }) {
  const m = validateManifest(manifest);
  const head = Buffer.from(JSON.stringify({ format: PKG_FORMAT, version: m.version, shellHash: shell, created, manifest: m }), 'utf8');
  const len = Buffer.alloc(4); len.writeUInt32BE(head.length);
  const parts = [PKG_MAGIC, len, head];
  for (const f of m.files) {
    const d = readFile(f.path);
    if (d.length !== f.size || sha256(d) !== f.sha256) throw new Error(`Datei passt nicht zur Prüfliste: ${f.path}`);
    parts.push(d);
  }
  return zlib.gzipSync(Buffer.concat(parts), { level: 9 });
}

/** Paket lesen und vollständig prüfen, bevor irgendetwas verwendet wird. */
function readPackage(buf) {
  const bad = (why) => new Error(`Das ist keine gültige F.O.S-Update-Datei (${why}).`);
  if (!Buffer.isBuffer(buf) || buf.length < 20 || buf.length > MAX_PKG) throw bad('Größe');
  let raw;
  try { raw = zlib.gunzipSync(buf, { maxOutputLength: MAX_BYTES + 4 * 1024 * 1024 }); } catch { throw bad('nicht lesbar oder zu groß'); }
  if (raw.length < PKG_MAGIC.length + 4 || !raw.subarray(0, PKG_MAGIC.length).equals(PKG_MAGIC)) throw bad('Kennung fehlt');
  const hl = raw.readUInt32BE(PKG_MAGIC.length);
  if (hl < 2 || hl > 2 * 1024 * 1024) throw bad('Kopf');
  let head;
  try { head = JSON.parse(raw.subarray(PKG_MAGIC.length + 4, PKG_MAGIC.length + 4 + hl).toString('utf8')); } catch { throw bad('Kopf'); }
  if (!head || head.format !== PKG_FORMAT) throw bad('Format');
  const m = validateManifest(head.manifest);
  if (head.version !== m.version) throw bad('Version');
  const files = new Map();
  let off = PKG_MAGIC.length + 4 + hl;
  for (const f of m.files) {
    if (off + f.size > raw.length) throw bad('unvollständig');
    const d = raw.subarray(off, off + f.size);
    if (sha256(d) !== f.sha256) throw new Error(`Die Update-Datei ist beschädigt (Prüfsumme stimmt nicht: ${f.path}).`);
    files.set(f.path, d);
    off += f.size;
  }
  if (off !== raw.length) throw bad('überzählige Daten');
  return { version: m.version, shellHash: typeof head.shellHash === 'string' ? head.shellHash : '', created: typeof head.created === 'string' ? head.created : '', manifest: m, files, size: buf.length };
}

/** Geprüftes Paket als neuen Stand einrichten (gleicher sicherer Ablauf wie beim Online-Update). */
async function installPackage({ pkg, contentDir, reuse, stats }) {
  return installContent({ base: '', manifest: pkg.manifest, contentDir, reuse, stats, fetchBytes: async (p) => {
    const d = pkg.files.get(p);
    if (!d) throw new Error(`Datei fehlt im Paket: ${p}`);
    return Buffer.from(d);
  } });
}

module.exports = { PUBLIC_BASE, PUBLIC_BASES, isPublicBase, githubPageToRaw, githubBase, authHeadersFor, compareVersions, normalizeBase, validateManifest, installContent, activeContent, sha256, localIndex, shellHash, buildPackage, readPackage, installPackage, PKG_FORMAT };
