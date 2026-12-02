// Anbindung an den offiziellen MakeID-Druckdienst („label-print-server“ aus dem MakeID-SDK, github.com/MakeID-Developer/label-print).
// Der Dienst läuft auf dem eigenen Rechner und nimmt Druckdaten per HTTP an (127.0.0.1:18188); er reicht sie an den Drucker weiter.
// Aufbau der Anfragen wie in der SDK-Bibliothek WewinPrintService.js (v2.0.9): handleType 0 = Druckerliste, 1 = drucken,
// 2 = Vorschau (Bild zurück), 3 = erneut anbieten nach „Warteschlange voll“. Alle Zahlen gehen als Text, der Körper ist encodeURI(JSON).
// Wir nutzen ausschließlich die Bild-Funktion (Block-Typ 3, „PrintLogo“): Das Etikett wird bei uns gerendert und als ein Bild übergeben.
// Es wird kein Code von MakeID ausgeführt oder mitgeliefert.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = 18188;
/** Mitgelieferter Druckdienst (Installer aus dem MakeID-SDK) – muss zu scripts/fetch-makeid-server.mjs passen. */
const SERVER = { version: '2.4.1', sha256: '0380ed1ac0cc9019ccae0f83035d3349846feb50ef9a0c4f216bd270daae2a20', size: 47850992 };
const CHUNK = 20; // so viele Etiketten schickt das SDK je Anfrage
const asText = (v) => JSON.parse(JSON.stringify(v), (_k, x) => (typeof x === 'number' ? String(x) : x));

const ERRORS = {
  PRINTER_ERROR_UNEXIST: 'Der Dienst kennt dieses Etikett nicht.',
  PRINTER_ERROR_NO_JSON: 'Beim Dienst sind keine Druckdaten angekommen.',
  PRINTER_ERROR_JSON_WRONG: 'Der Dienst konnte die Druckdaten nicht lesen.',
  PRINTER_ERROR_HASDRIVE_LOST: 'Dem Dienst fehlt die Angabe zum Druckertreiber – Drucker in der Druckerverwaltung neu vom MakeID-Dienst übernehmen.',
  PRINTER_ERROR_PRINTER_LOST: 'Dem Dienst fehlt der Druckername – Drucker neu vom MakeID-Dienst übernehmen.',
  PRINTER_ERROR_OPEN_PORT_FAIL: 'Der Dienst findet den Drucker nicht. Eingeschaltet und per USB verbunden? Sonst Drucker neu vom MakeID-Dienst übernehmen.',
  PRINTER_ERROR_LABELS_LOST: 'Die Druckdaten enthielten keine Etiketten.',
  PRINTER_ERROR_LABELS_IS_0: 'Die Druckdaten enthielten keine Etiketten.',
  PRINTER_ERROR_WAIT_FOR_JSON: 'Der Dienst hat zu lange auf die Druckdaten gewartet.',
  PRINTER_ERROR_RFID: 'Der Dienst meldet einen RFID-Fehler.',
  PRINTER_ERROR_TASKFULL: 'Die Warteschlange des MakeID-Dienstes ist voll.',
};
const errorText = (code) => ERRORS[code] || `Der MakeID-Dienst meldet einen Fehler (${String(code || 'ohne Kennung').slice(0, 60)}).`;

/** Eine Anfrage an den Dienst. nicht-verbunden = nichts angekommen; unklar = gesendet, aber keine verwertbare Antwort. */
function post(obj, { port = PORT, timeoutMs = 20000 } = {}) {
  return new Promise((resolve) => {
    const body = encodeURI(JSON.stringify(asText(obj)));
    let sent = false, done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) } }, (res) => {
      const parts = [];
      res.on('data', (d) => { parts.push(d); if (parts.reduce((n, p) => n + p.length, 0) > 30_000_000) req.destroy(); });
      res.on('end', () => {
        const text = Buffer.concat(parts).toString('utf8').replace(/\r\n/g, '');
        if (res.statusCode !== 200) return finish({ state: 'unklar', error: `Der MakeID-Dienst antwortet mit Fehler ${res.statusCode}.` });
        try { finish({ state: 'antwort', json: JSON.parse(text) }); } catch { finish({ state: 'unklar', error: 'Der MakeID-Dienst hat unverständlich geantwortet.' }); }
      });
      res.on('error', () => finish({ state: 'unklar', error: 'Die Antwort des MakeID-Dienstes brach ab.' }));
    });
    req.setTimeout(timeoutMs, () => { req.destroy(); finish(sent ? { state: 'unklar', error: 'Der MakeID-Dienst hat nicht rechtzeitig geantwortet.' } : { state: 'nicht-verbunden', error: 'Der MakeID-Dienst antwortet nicht.' }); });
    req.on('error', (e) => finish(!sent || e.code === 'ECONNREFUSED' ? { state: 'nicht-verbunden', error: 'Der MakeID-Druckdienst läuft nicht. Bitte „label-print-server“ von MakeID installieren und starten.' } : { state: 'unklar', error: 'Die Verbindung zum MakeID-Dienst brach ab.' }));
    req.on('finish', () => { sent = true; });
    req.end(body);
  });
}

/** Drucker, die der Dienst kennt: Name, Auflösung in Punkten je mm, ob über Windows-Treiber, USB-Kennung. */
async function listPrinters(opts) {
  const r = await post({ handleType: '0' }, opts);
  if (r.state !== 'antwort') return { state: r.state, error: r.error, printers: [] };
  const list = Array.isArray(r.json && r.json.content) ? r.json.content : [];
  return { state: 'ok', printers: list.filter((p) => p && typeof p.printer === 'string').map((p) => ({ printer: p.printer.slice(0, 200), dots: Number(p.dots) || 0, hasDrive: String(p.hasDrive ?? ''), usbId: String(p.USBID ?? '').slice(0, 100) })) };
}

/** Ein Etikett als Anfrage-Teil: Größe in Druckpunkten, ein Bild über die ganze Fläche. */
const labelOf = (l) => ({ labelWidth: l.w, labelHeight: l.h, rfid: '', ddfLength: '0', blocks: [{ type: '3', x: 0, y: 0, width: l.w, height: l.h, path: l.url, oritention: 0 }] });
const request = (handleType, printer, hasDrive, labels) => ({ handleType, printer, hasDrive, copyNum: '1', labels: labels.map(labelOf) });

/** Bilder kurzzeitig nur auf dem eigenen Rechner bereitstellen, damit der Dienst sie abholen kann. */
function serveImages(buffers) {
  return new Promise((resolve, reject) => {
    const token = crypto.randomBytes(12).toString('hex');
    const srv = http.createServer((req, res) => {
      const m = new RegExp(`^/${token}/(\\d+)\\.png$`).exec(req.url || '');
      const buf = m && req.method === 'GET' ? buffers[Number(m[1])] : undefined;
      if (!buf) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
      res.end(buf);
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => { srv.unref(); resolve({ urls: buffers.map((_b, i) => `http://127.0.0.1:${srv.address().port}/${token}/${i}.png`), close: () => srv.close() }); });
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Etiketten drucken. labels: [{ w, h, png: Buffer }] in Druckpunkten. Kopien werden wie im SDK als wiederholte Etiketten gesendet.
 * Ergebnis: uebergeben | nicht-verbunden | fehler | unklar | teilweise (ein Teil angenommen, dann Fehler).
 */
async function printLabels({ printer, hasDrive, labels, copies = 1, port, pauseMs = 1000, fullTries = 30, keepMs = 120000, isCancelled = () => false }) {
  const host = await serveImages(labels.map((l) => l.png));
  const items = labels.map((l, i) => ({ w: l.w, h: l.h, url: host.urls[i] }));
  let done = 0;
  const part = (r) => (done > 0 && r.state !== 'uebergeben' ? { ...r, state: r.state === 'unklar' ? 'unklar' : 'teilweise', done, total: items.length } : { ...r, done, total: items.length });
  try {
    for (let i = 0; i < items.length; i += CHUNK) {
      if (isCancelled()) return part({ state: 'abgebrochen' });
      const chunk = items.slice(i, i + CHUNK).flatMap((l) => Array.from({ length: Math.max(1, Math.min(99, copies)) }, () => l));
      let type = '1', tries = 0;
      for (;;) {
        const r = await post(request(type, printer, hasDrive, chunk), { port });
        if (r.state !== 'antwort') return part(r);
        const code = r.json && r.json.errCode;
        if (code === 'PRINTER_ERROR_SUCCESS') break;
        if (code === 'PRINTER_ERROR_TASKFULL' && ++tries < fullTries && !isCancelled()) { type = '3'; await wait(pauseMs); continue; }
        return part({ state: 'fehler', error: errorText(code), errCode: String(code || '') });
      }
      done = Math.min(items.length, i + CHUNK);
      if (done < items.length) await wait(pauseMs);
    }
    return { state: 'uebergeben', done, total: items.length };
  } finally { const t = setTimeout(host.close, keepMs); if (t.unref) t.unref(); }
}

/** Vorschau: Der Dienst rendert das Etikett selbst und liefert ein Bild zurück – zeigt, was er aus unseren Daten macht. Es wird nichts gedruckt. */
async function preview({ printer, hasDrive, label, port, keepMs = 30000 }) {
  const host = await serveImages([label.png]);
  try {
    const r = await post(request('2', printer, hasDrive, [{ w: label.w, h: label.h, url: host.urls[0] }]), { port });
    if (r.state !== 'antwort') return r;
    const img = r.json && r.json.content;
    if (typeof img === 'string' && /^data:image\/(png|jpeg|bmp);base64,[A-Za-z0-9+/=\s]+$/.test(img)) return { state: 'ok', image: img };
    return { state: 'fehler', error: r.json && r.json.errCode && r.json.errCode !== 'PRINTER_BASE64' ? errorText(r.json.errCode) : 'Der MakeID-Dienst hat kein Vorschaubild geliefert.' };
  } finally { const t = setTimeout(host.close, keepMs); if (t.unref) t.unref(); }
}

// ── Microsoft-Laufzeit für den Druckdienst ───────────────────────────────────────────────────────────────
// Der Druckdienst (wwHttpServer.exe) ist ein 32-Bit-Programm und braucht „Visual C++ 2015–2022 Redistributable (x86)“
// (VCRUNTIME140.dll, MSVCP140.dll), bringt sie aber nicht mit. FacilityOS enthält den offiziellen Microsoft-Installer;
// vor dem Start wird die Microsoft-Signatur geprüft (keine feste Prüfsumme, weil Microsoft die Datei unter derselben Adresse erneuert).
const REDIST = { url: 'https://aka.ms/vs/17/release/vc_redist.x86.exe', file: 'vc_redist.x86.exe', signer: 'O=Microsoft Corporation' };
/** Ordner, in dem 32-Bit-Systemdateien liegen: auf 64-Bit-Windows SysWOW64, sonst System32. */
function x86SystemDir(windir, exists) {
  const wow = path.join(windir, 'SysWOW64');
  return exists(wow) ? wow : path.join(windir, 'System32');
}
/** Ist die 32-Bit-Laufzeit vorhanden? */
function runtimeOk(windir, exists = fs.existsSync) {
  const dir = x86SystemDir(windir, exists);
  return ['vcruntime140.dll', 'msvcp140.dll'].every((f) => exists(path.join(dir, f)));
}
/** PowerShell: Signatur prüfen (gültig, von Microsoft) und mit Rechte-Abfrage installieren. Pfad kommt als Parameter. */
const REDIST_PS = `param([string]$Installer)
$ErrorActionPreference='Stop'
$sig=Get-AuthenticodeSignature -FilePath $Installer
if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation'){ Write-Output 'SIGNATUR'; exit 21 }
$p=Start-Process -FilePath $Installer -ArgumentList '/install','/passive','/norestart' -Verb RunAs -Wait -PassThru
Write-Output ('EXIT '+$p.ExitCode)
exit 0
`;
/** Ergebnis des Microsoft-Installers verständlich machen (0 ok, 3010 Neustart nötig, 1638 neuere Version schon da). */
function redistResult(out) {
  if (/SIGNATUR/.test(out)) return { ok: false, error: 'Die Microsoft-Signatur des Laufzeit-Installers ist nicht gültig – nicht gestartet.' };
  const m = /EXIT (-?\d+)/.exec(out || '');
  const code = m ? Number(m[1]) : NaN;
  if (code === 0 || code === 1638) return { ok: true };
  if (code === 3010) return { ok: true, restart: true };
  if (code === 1602) return { ok: false, error: 'Installation der Microsoft-Laufzeit abgebrochen.' };
  return { ok: false, error: Number.isFinite(code) ? `Die Microsoft-Laufzeit wurde nicht installiert (Fehler ${code}).` : 'Die Microsoft-Laufzeit wurde nicht installiert (Rechte-Abfrage abgelehnt?).' };
}
/** Installierten Druckdienst finden: wwHttpServer.exe in den Programmordnern (bis zwei Ebenen tief). */
function findServer(roots, fsx = fs) {
  for (const root of roots.filter(Boolean)) {
    let a = [];
    try { a = fsx.readdirSync(root); } catch { continue; }
    for (const n1 of a) {
      const d1 = path.join(root, n1);
      const direct = path.join(d1, 'wwHttpServer.exe');
      if (fsx.existsSync(direct)) return direct;
      let b = [];
      try { if (!fsx.statSync(d1).isDirectory()) continue; b = fsx.readdirSync(d1); } catch { continue; }
      for (const n2 of b) { const f = path.join(d1, n2, 'wwHttpServer.exe'); if (fsx.existsSync(f)) return f; }
    }
  }
  return null;
}

module.exports = { SERVER, REDIST, REDIST_PS, runtimeOk, redistResult, findServer, PORT, CHUNK, post, listPrinters, printLabels, preview, request, errorText, serveImages };
