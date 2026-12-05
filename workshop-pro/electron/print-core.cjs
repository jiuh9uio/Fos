// Druckausgabe der Programmhülle: Windows-Treiber (über Chromium), PDF, Rohdaten an Netzwerkdrucker (TCP, üblich Port 9100)
// und Rohdaten an einen in Windows eingerichteten Drucker (Spooler, Datentyp RAW). Reine Helfer hier – getestet ohne Electron.
const net = require('node:net');
const os = require('node:os');

const PRIVATE = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3}|127\.0\.0\.1)$/;
/** Rohdaten gehen nur an Adressen im eigenen Netz. */
const isLocalHost = (h) => typeof h === 'string' && PRIVATE.test(h.trim()) && h.trim().split('.').every((p) => Number(p) <= 255);
const isPort = (p) => Number.isInteger(p) && p >= 1 && p <= 65535;

/**
 * Rohdaten per TCP senden. Ergebnis unterscheidet: nicht verbunden (nichts gesendet) · gesendet (vollständig an den Drucker übergeben)
 * · unklar (Verbindung brach während des Sendens ab – der Drucker kann einen Teil erhalten haben).
 * `ask` = optionale Statusabfrage nach dem Senden (z. B. „~HS“ bei ZPL); die Antwort kommt als Text zurück.
 */
function sendTcp({ host, port, data, ask, connectMs = 5000, replyMs = 1500, listenMs = 0, onSocket }) {
  return new Promise((resolve) => {
    if (!isLocalHost(host) || !isPort(port)) { resolve({ state: 'nicht-verbunden', error: 'Die Druckeradresse liegt nicht im eigenen Netz oder der Anschluss ist ungültig.' }); return; }
    const sock = new net.Socket();
    let connected = false, written = false, done = false, reply = '';
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); sock.destroy(); resolve(r); };
    const timer = setTimeout(() => finish(connected ? { state: written ? 'gesendet' : 'unklar', reply, error: written ? undefined : 'Der Drucker hat die Daten nicht rechtzeitig angenommen.' } : { state: 'nicht-verbunden', error: `Der Drucker unter ${host} antwortet nicht – eingeschaltet und im Netz?` }), connectMs);
    if (onSocket) onSocket(() => finish({ state: connected ? 'unklar' : 'nicht-verbunden', error: 'Abgebrochen.' }));
    sock.on('error', (e) => finish(connected ? { state: written ? 'gesendet' : 'unklar', reply, error: written ? undefined : `Verbindung während des Sendens abgebrochen (${e.code || e.message}).` } : { state: 'nicht-verbunden', error: e.code === 'ECONNREFUSED' ? `Der Drucker unter ${host} nimmt auf Anschluss ${port} keine Daten an.` : `Der Drucker unter ${host} ist nicht erreichbar.` }));
    sock.on('data', (d) => { reply += d.toString('latin1'); });
    sock.connect(port, host.trim(), () => {
      connected = true; clearTimeout(timer);
      sock.write(Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8'), (err) => {
        if (err) { finish({ state: 'unklar', error: 'Verbindung während des Sendens abgebrochen.' }); return; }
        written = true;
        // listenMs: nach dem Senden nur zuhören (Drucker, die von selbst Status melden)
        if (!ask && listenMs > 0) { setTimeout(() => finish({ state: 'gesendet', reply }), listenMs); return; }
        if (!ask) { sock.end(); finish({ state: 'gesendet' }); return; }
        sock.write(Buffer.from(ask, 'latin1'));
        setTimeout(() => finish({ state: 'gesendet', reply }), replyMs);
      });
    });
  });
}

/** Eigene Netze (IPv4, /24 angenommen) für die Druckersuche. */
function localPrefixes() {
  const out = new Set();
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal && isLocalHost(a.address)) out.add(a.address.split('.').slice(0, 3).join('.'));
  return [...out];
}
/** Welche Adressen im eigenen Netz nehmen auf Port 9100 Verbindungen an? Es werden keine Daten gesendet. */
async function scan9100(prefixes = localPrefixes(), port = 9100, timeoutMs = 400, probe) {
  const tryOne = probe || ((host) => new Promise((res) => { const s = new net.Socket(); const end = (ok) => { s.destroy(); res(ok); }; s.setTimeout(timeoutMs); s.once('connect', () => end(true)); s.once('timeout', () => end(false)); s.once('error', () => end(false)); s.connect(port, host); }));
  const hosts = prefixes.slice(0, 2).flatMap((p) => Array.from({ length: 254 }, (_, k) => `${p}.${k + 1}`));
  const found = [];
  for (let i = 0; i < hosts.length; i += 48) { const part = hosts.slice(i, i + 48); const ok = await Promise.all(part.map(tryOne)); part.forEach((h, k) => { if (ok[k]) found.push(h); }); }
  return found;
}

/**
 * Rohdaten an einen Windows-Drucker: PowerShell ruft die dokumentierte Spooler-Schnittstelle (winspool.drv:
 * OpenPrinter, StartDocPrinter mit Datentyp „RAW“, WritePrinter). Druckername und Datei kommen als Parameter, nie im Skripttext.
 */
const RAW_TYPE = `Add-Type -TypeDefinition @"
using System;using System.Runtime.InteropServices;
public class FacilityRaw{
[StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]public class DOCINFO{[MarshalAs(UnmanagedType.LPWStr)]public string n;[MarshalAs(UnmanagedType.LPWStr)]public string o;[MarshalAs(UnmanagedType.LPWStr)]public string t;}
[DllImport("winspool.drv",CharSet=CharSet.Unicode,SetLastError=true)]public static extern bool OpenPrinter(string p,out IntPtr h,IntPtr d);
[DllImport("winspool.drv",SetLastError=true)]public static extern bool ClosePrinter(IntPtr h);
[DllImport("winspool.drv",CharSet=CharSet.Unicode,SetLastError=true)]public static extern int StartDocPrinter(IntPtr h,int l,[In]DOCINFO d);
[DllImport("winspool.drv",SetLastError=true)]public static extern bool EndDocPrinter(IntPtr h);
[DllImport("winspool.drv",SetLastError=true)]public static extern bool StartPagePrinter(IntPtr h);
[DllImport("winspool.drv",SetLastError=true)]public static extern bool EndPagePrinter(IntPtr h);
[DllImport("winspool.drv",SetLastError=true)]public static extern bool WritePrinter(IntPtr h,byte[] b,int c,out int w);
public static int Send(string p,byte[] b){IntPtr h;if(!OpenPrinter(p,out h,IntPtr.Zero))return 1;var d=new DOCINFO();d.n="FacilityOS";d.t="RAW";
if(StartDocPrinter(h,1,d)==0){ClosePrinter(h);return 2;}StartPagePrinter(h);int w;bool ok=WritePrinter(h,b,b.Length,out w);EndPagePrinter(h);EndDocPrinter(h);ClosePrinter(h);return (ok&&w==b.Length)?0:3;}}
"@
`;
const RAW_PS = `param([string]$Printer,[string]$File)
$ErrorActionPreference='Stop'
${RAW_TYPE}$r=[FacilityRaw]::Send($Printer,[IO.File]::ReadAllBytes($File))
if($r -ne 0){Write-Error ("RAW-Fehler "+$r);exit $r}
Write-Output 'OK'
`;
/**
 * Dasselbe als Dauerläufer: Der Hilfsprozess startet einmal, übersetzt die Spooler-Aufrufe einmal und nimmt dann
 * Aufträge zeilenweise entgegen (Nummer, Druckername als Base64, Datei – durch Tabulator getrennt). Antwort je Auftrag: R, Nummer, Ergebnis.
 * Spart je Etikett den Start von PowerShell und das Übersetzen. Unter Windows am Gerät noch nicht gemessen.
 */
const RAW_WORKER_PS = `$ErrorActionPreference='Stop'
${RAW_TYPE}[Console]::Out.WriteLine('READY');[Console]::Out.Flush()
while($true){
$l=[Console]::In.ReadLine()
if($l -eq $null){break}
$a=$l.Split([char]9)
if($a.Length -ne 3){continue}
$r=9
try{$r=[FacilityRaw]::Send([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($a[1])),[IO.File]::ReadAllBytes($a[2]))}catch{$r=9}
[Console]::Out.WriteLine('R'+[char]9+$a[0]+[char]9+$r);[Console]::Out.Flush()
}
`;
/**
 * Verwaltung des Dauerläufers. `spawn()` liefert einen Prozess (stdin, stdout, Ereignisse error/exit).
 * send() ergibt { code } (0 = übergeben), { unavailable: true } (Prozess nicht startklar – der Auftrag wurde NICHT gesendet,
 * der Aufrufer darf den Einzelweg nehmen; nach einem gescheiterten Start gilt das für den Rest der Sitzung) oder { lost: true } (gesendet, aber keine Antwort – nicht wiederholen, sonst Doppeldruck).
 */
function createRawWorker({ spawn, readyMs = 25000, jobMs = 30000 }) {
  let proc = null, ready = null, seq = 0, buf = '', broken = false;
  const pending = new Map();
  const drop = (how) => { proc = null; ready = null; buf = ''; for (const [, f] of pending) f(how); pending.clear(); };
  const start = () => {
    if (broken) return Promise.resolve(false); // einmal gescheitert: in dieser Sitzung nicht erneut versuchen (sonst wartet jeder Druck)
    if (ready) return ready;
    ready = new Promise((resolve) => {
      let done = false, p;
      const fin = (ok) => { if (done) return; done = true; clearTimeout(t); resolve(ok); if (!ok) { broken = true; try { p && p.kill(); } catch { /* egal */ } if (proc === p || !p) drop({ lost: true }); } };
      const t = setTimeout(() => fin(false), readyMs);
      try { p = spawn(); } catch { fin(false); return; }
      proc = p;
      p.stdout.on('data', (d) => {
        buf += String(d);
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (line === 'READY') fin(true);
          else if (line.startsWith('R\t')) { const [, id, code] = line.split('\t'); const f = pending.get(id); if (f) { pending.delete(id); f({ code: Number(code) }); } }
        }
      });
      const gone = () => { if (!done) fin(false); else if (proc === p) drop({ lost: true }); };
      p.on('error', gone); p.on('exit', gone);
      if (p.stdin && p.stdin.on) p.stdin.on('error', () => undefined);
    });
    return ready;
  };
  const send = async (printer, file) => {
    if (/[\t\r\n]/.test(String(file))) return { unavailable: true };
    if (!(await start()) || !proc) return { unavailable: true };
    const id = String(++seq), p = proc;
    return new Promise((resolve) => {
      const t = setTimeout(() => { pending.delete(id); resolve({ lost: true }); }, jobMs);
      pending.set(id, (r) => { clearTimeout(t); resolve(r); });
      try { p.stdin.write(`${id}\t${Buffer.from(String(printer), 'utf8').toString('base64')}\t${file}\n`); } catch { pending.delete(id); clearTimeout(t); resolve({ unavailable: true }); }
    });
  };
  const stop = () => { const p = proc; drop({ lost: true }); try { p && p.stdin.end(); p && p.kill(); } catch { /* egal */ } };
  return { warm: () => { start(); }, send, stop };
}
const rawError = (code) => ({ 1: 'Windows kennt diesen Drucker nicht (mehr) – in der Druckerverwaltung neu auswählen.', 2: 'Windows konnte den Druckauftrag nicht anlegen – Drucker angehalten oder offline?', 3: 'Die Daten wurden nicht vollständig an Windows übergeben.' }[code] || 'Windows hat den Rohdruck abgelehnt.');

/** Hersteller und passende Ansteuerung aus dem Druckernamen vermuten (nur als Vorschlag in der Einrichtung). */
function guessVendor(name) {
  const n = String(name || '').toLowerCase();
  if (/zdesigner|zebra|\bzd\d|\bzt\d|\bgk4|\bgx4/.test(n)) return { vendor: 'Zebra', adapter: 'zpl' };
  if (/\btsc\b|\bte2|\bttp-|\bda2|\bta2/.test(n)) return { vendor: 'TSC', adapter: 'tspl' };
  if (/\bql-\d/.test(n)) return { vendor: 'Brother', adapter: 'brother' };
  if (/brother|\bpt-|\btd-/.test(n)) return { vendor: 'Brother', adapter: 'windows' };
  if (/dymo/.test(n)) return { vendor: 'DYMO', adapter: 'windows' };
  if (/brady|\bbmp|\bm611|\bm211|\bi\d{4}\b/.test(n)) return { vendor: 'Brady', adapter: 'windows' };
  if (/epson|labelworks|\blw-/.test(n)) return { vendor: 'Epson', adapter: 'windows' };
  if (/\bcab\b|\bsquix|\bmach\d|\beos\d/.test(n)) return { vendor: 'cab', adapter: 'windows' };
  if (/makeid|\bep53|\bgp53|\be1\b/.test(n)) return { vendor: 'MakeID', adapter: 'windows' };
  if (/pdf|xps|onenote|fax/.test(n)) return { vendor: 'Virtuell', adapter: 'windows' };
  return { vendor: '', adapter: 'windows' };
}

module.exports = { isLocalHost, isPort, sendTcp, scan9100, localPrefixes, RAW_PS, RAW_WORKER_PS, createRawWorker, rawError, guessVendor };
