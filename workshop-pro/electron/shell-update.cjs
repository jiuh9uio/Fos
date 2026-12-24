// Programm-Update (die .exe selbst), nach dem Muster des Schützenhaus-PMS:
// neueste GitHub-Veröffentlichung abfragen → Exe herunterladen (Datenstrom in Datei, Wiederaufnahme, Leerlauf-Abbruch)
// → SHA-256 mit der mitveröffentlichten .sha256-Datei vergleichen → Hilfsskript wartet, bis FacilityOS beendet ist,
// sichert die bisherige Exe, kopiert die neue darüber (bei Fehler zurück) und startet neu.
// Reine Node-Funktionen ohne Electron – damit testbar.
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');

const RELEASES_API = 'https://api.github.com/repos/jiuh9uio/Fos/releases/latest';
/** Liste der letzten Veröffentlichungen – für den Fall, dass die neueste noch gebaut wird (Release da, Dateien noch nicht) */
const RELEASES_LIST_API = 'https://api.github.com/repos/jiuh9uio/Fos/releases?per_page=6';
// Programmdatei heißt seit 0.99 „FacilityOS-x.y.z.exe“; der frühere Name bleibt gültig
const EXE_RE = /^(?:FacilityOS|WorkshopPro)-(\d+\.\d+\.\d+)\.exe$/;

const parts = (v) => String(v).replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
function isNewer(candidate, current) {
  const a = parts(candidate), b = parts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}

const validToken = (t) => typeof t === 'string' && /^[A-Za-z0-9_]{20,255}$/.test(t);
/** Kopfzeilen für die GitHub-Schnittstelle; der Schlüssel geht nur an api.github.com. */
function apiHeaders(token, accept = 'application/vnd.github+json') {
  return { 'User-Agent': 'workshop-pro-updater', Accept: accept, 'X-GitHub-Api-Version': '2022-11-28', ...(validToken(token) ? { Authorization: `Bearer ${token}` } : {}) };
}

/** Aus der Release-Antwort: Version, Exe-Datei und Prüfsummen-Datei (Download über die API-Adresse, auch bei privatem Repository). */
function pickRelease(data) {
  if (!data || typeof data !== 'object') throw new Error('Die Antwort von GitHub ist ungültig.');
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const exe = assets.find((a) => a && EXE_RE.test(a.name));
  if (!exe) throw new Error('Die neueste Veröffentlichung enthält keine Programmdatei (FacilityOS-x.y.z.exe).');
  const version = EXE_RE.exec(exe.name)[1];
  const sha = assets.find((a) => a && a.name === `${exe.name}.sha256`) || null;
  const tag = String(data.tag_name || '').replace(/^v/, '');
  if (tag && tag !== version) throw new Error(`Veröffentlichung ${tag} enthält die Programmdatei ${version}.`);
  return { version, notes: String(data.body || '').slice(0, 3000), url: data.html_url || '', exe: { name: exe.name, size: Number(exe.size) || null, api: exe.url }, sha: sha ? { api: sha.url } : null };
}

/** Aus einer Liste von Veröffentlichungen die neueste, an der die Programmdatei schon hängt (keine Entwürfe/Vorabversionen). */
function pickFromList(list) {
  if (!Array.isArray(list)) throw new Error('Die Antwort von GitHub ist ungültig.');
  for (const r of list) {
    if (!r || r.draft || r.prerelease) continue;
    try { return pickRelease(r); } catch { /* noch ohne Dateien – nächste */ }
  }
  throw new Error('Es gibt noch keine fertige Veröffentlichung mit Programmdatei.');
}

/** Prüfsummen-Datei lesen: „<hex>  name“ oder nur „<hex>“. */
function parseSha(text) {
  const h = String(text).trim().split(/\s+/)[0].toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(h)) throw new Error('Die Prüfsummen-Datei ist ungültig.');
  return h;
}

const sha256File = (file) => new Promise((resolve, reject) => {
  const h = crypto.createHash('sha256');
  fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
});

/**
 * Ein Download-Versuch: Datenstrom direkt in die Datei, Weiterleitungen folgen (Kopfzeilen mit Schlüssel nur an den
 * ursprünglichen Server), per Range fortsetzen, Abbruch nur bei idleMs ohne Daten.
 */
function downloadOnce(url, file, headers, idleMs, onProgress, hops = 0, origin = new URL(url).host) {
  return new Promise((resolve, reject) => {
    const have = fs.existsSync(file) ? fs.statSync(file).size : 0;
    const u = new URL(url);
    const mod = u.protocol === 'https:' ? https : http;
    const h = u.host === origin ? { ...headers } : { 'User-Agent': headers['User-Agent'] || 'workshop-pro-updater' };
    if (have) h.Range = `bytes=${have}-`;
    let settled = false;
    const fail = (e) => { if (!settled) { settled = true; reject(e); } };
    const req = mod.get(u, { headers: h }, (res) => {
      const code = res.statusCode || 0;
      if (code >= 300 && code < 400 && res.headers.location) {
        res.resume();
        if (hops > 8) return fail(new Error('Zu viele Weiterleitungen'));
        downloadOnce(new URL(res.headers.location, u).toString(), file, headers, idleMs, onProgress, hops + 1, origin).then(() => { settled = true; resolve(); }, fail);
        return;
      }
      if (code === 416 && have) { res.resume(); settled = true; return resolve(); }
      if (code < 200 || code >= 300) { res.resume(); return fail(new Error(`Antwort ${code} von ${u.host}`)); }
      const resumed = code === 206 && have > 0;
      const len = Number(res.headers['content-length']) || null;
      const total = len === null ? null : resumed ? have + len : len;
      let received = resumed ? have : 0;
      onProgress(received, total);
      const out = fs.createWriteStream(file, { flags: resumed ? 'a' : 'w' });
      res.on('data', (d) => { received += d.length; req.setTimeout(idleMs); onProgress(received, total); });
      res.on('aborted', () => { out.end(); fail(new Error('timeout')); });
      res.on('error', (e) => { out.end(); fail(e); });
      out.on('error', (e) => { res.destroy(); fail(e); });
      out.on('close', () => {
        if (settled) return;
        if (total !== null && received < total) return fail(new Error('timeout'));
        settled = true; resolve();
      });
      res.pipe(out);
    });
    req.setTimeout(idleMs, () => req.destroy(new Error('timeout')));
    req.on('error', fail);
  });
}

/** Bis zu `attempts` Versuche, jeweils ab der Stelle, an der es aufgehört hat. */
async function downloadFile(url, file, { headers = {}, idleMs = 90000, attempts = 5, onProgress = () => {}, pause = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try { await downloadOnce(url, file, headers, idleMs, (r, t) => onProgress(r, t, attempt)); return; } catch (e) {
      last = e;
      if (/Antwort 4\d\d/.test(e && e.message)) break;
      if (attempt < attempts) await pause(Math.min(30000, 2000 * attempt));
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

/** Verständliche Fehlertexte. */
function errorText(e) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/Antwort 401|Antwort 403/.test(msg)) return 'GitHub hat den Zugriff verweigert – Zugriffsschlüssel prüfen (Einstellungen → Programm-Update).';
  if (/Antwort 404/.test(msg)) return 'Noch keine Veröffentlichung im Update-Repository gefunden. Bitte später erneut versuchen.';
  if (/abort|timeout|timed out/i.test(msg)) return 'Die Verbindung war zu langsam oder ist abgebrochen. Bitte erneut versuchen – der Download setzt dort fort, wo er aufgehört hat.';
  if (/ENOTFOUND|EAI_AGAIN|ECONNRESET|ECONNREFUSED|socket|network/i.test(msg)) return 'Keine Verbindung zu GitHub (Internet erreichbar?).';
  return msg;
}

/** Windows-Hilfsskript: wartet, bis die Exe frei ist, sichert sie, kopiert die neue darüber, startet neu. */
function applyScript({ target, source, log }) {
  const q = (s) => String(s).replace(/"/g, '');
  return [
    '@echo off',
    'setlocal',
    `set "TARGET=${q(target)}"`,
    `set "SOURCE=${q(source)}"`,
    `set "LOG=${q(log)}"`,
    'echo [%date% %time%] Warte auf das Ende von FacilityOS >> "%LOG%"',
    'set /a TRIES=0',
    ':wait',
    // die Exe ist erst beschreibbar, wenn das Programm beendet ist
    '2>nul ( >>"%TARGET%" (call ) ) && goto swap',
    'set /a TRIES+=1',
    'if %TRIES% GEQ 120 ( echo [%date% %time%] Abbruch: FacilityOS wurde nicht beendet >> "%LOG%" & exit /b 1 )',
    'ping -n 2 127.0.0.1 >nul',
    'goto wait',
    ':swap',
    'echo [%date% %time%] Sichere bisherige Exe >> "%LOG%"',
    'copy /Y "%TARGET%" "%TARGET%.vorher" >> "%LOG%" 2>&1',
    'echo [%date% %time%] Kopiere neue Exe >> "%LOG%"',
    'copy /Y "%SOURCE%" "%TARGET%" >> "%LOG%" 2>&1',
    'if errorlevel 1 (',
    '  echo [%date% %time%] FEHLER beim Kopieren - stelle vorherige Version wieder her >> "%LOG%"',
    '  copy /Y "%TARGET%.vorher" "%TARGET%" >> "%LOG%" 2>&1',
    ') else (',
    '  del "%SOURCE%" >nul 2>&1',
    ')',
    'echo [%date% %time%] Starte FacilityOS >> "%LOG%"',
    'start "FacilityOS" "%TARGET%"',
    'endlocal',
    '',
  ].join('\r\n');
}

module.exports = { RELEASES_API, RELEASES_LIST_API, pickFromList, isNewer, apiHeaders, pickRelease, parseSha, sha256File, downloadFile, errorText, applyScript, validToken };
