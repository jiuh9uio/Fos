'use strict';
/**
 * Hardware Security Lab, Stufe 1 – Flipper Zero nur LESEN.
 *
 * Verbindung: USB-Seriell (virtueller COM-Anschluss) mit den Bordmitteln von Windows (PowerShell/.NET „System.IO.Ports.SerialPort“) –
 * ohne Zusatzprogramm und ohne Treiber-Installation. Gesprochen wird die Kommandozeile (CLI) des Flipper. Belegt im offiziellen
 * Firmware-Quelltext (flipperdevices/flipperzero-firmware, applications/services/cli): `device_info`, `info device|power`, `uptime`;
 * `storage …` nutzt die offizielle Python-Hilfe (scripts/storage.py) ebenso. Die Eingabeaufforderung des Flipper heißt dort CLI_PROMPT
 * (hier „>: “ angenommen – ohne echtes Gerät nicht bestätigt; wird sie nicht gesehen, meldet das Programm „unvollständig“).
 * Die USB-Kennung 0483:5740 stammt aus Fremdcode (nicht aus der offiziellen Dokumentation) und ist nur die Erkennungshilfe.
 *
 * Erlaubt sind NUR diese festen Abfragen: device_info, info power, uptime, date, top 0, free, storage info /ext, storage list <Ordner aus fester Liste>.
 * `date`, `top` und `free` sind im offiziellen Firmware-Quelltext belegt (cli_main_commands.c): `date` ohne Argument liest nur die Uhrzeit
 * (mit Argument würde sie gesetzt – das wird hier nie mitgeschickt), `top 0` liefert einen einzelnen Schnappschuss der Programme/Auslastung
 * (Intervall 0 = kein Dauerlauf), `free` den Arbeitsspeicher.
 * NICHT eingebaut: Senden oder Nachspielen von Funk-/Infrarot-/Kartensignalen, Emulieren, Schreiben, Löschen, Umbenennen,
 * Dateiinhalte lesen, Apps starten, Eingaben an das Gerät schicken. Der Befehlstext kommt nie vom Bildschirm, sondern aus dieser Liste.
 */
const { execFile } = require('node:child_process');

const VIDPID = 'USB\\VID_0483&PID_5740';
const DIRS = ['/ext', '/ext/nfc', '/ext/lfrfid', '/ext/subghz', '/ext/infrared'];
const COM = /^COM\d{1,3}$/;

const psRun = (script, ms) => new Promise((resolve) => {
  const enc = Buffer.from(script, 'utf16le').toString('base64');
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], { windowsHide: true, timeout: ms, encoding: 'utf8', maxBuffer: 2_000_000 }, (e, out) => {
    resolve({ ok: !e, missing: !!(e && e.code === 'ENOENT'), text: String(out || '') });
  });
});

const DETECT = `$ErrorActionPreference='SilentlyContinue'
Get-CimInstance Win32_PnPEntity | Where-Object { $_.PNPDeviceID -like '${VIDPID}*' } | ForEach-Object { 'F|' + $_.Name + '|' + $_.Status }
[System.IO.Ports.SerialPort]::GetPortNames() | ForEach-Object { 'P|' + $_ }`;

/** PowerShell-Skript für genau einen Befehl. Port und Befehl sind vorher geprüft; sie stehen als feste Zeichenketten darin. */
function queryScript(port, command) {
  return `$ErrorActionPreference='Stop'
$p = New-Object System.IO.Ports.SerialPort '${port}',230400,'None',8,'One'
$p.ReadTimeout = 300; $p.WriteTimeout = 2000; $p.DtrEnable = $true
function Pull($ms) { $sb = New-Object System.Text.StringBuilder; $t = [Diagnostics.Stopwatch]::StartNew()
  while ($t.ElapsedMilliseconds -lt $ms) { try { $sb.Append($p.ReadExisting()) | Out-Null } catch {}; if ($sb.ToString() -match '>: $') { break }; Start-Sleep -Milliseconds 60 }
  return $sb.ToString() }
try { $p.Open() } catch { Write-Output ('@@OPENERR@@' + $_.Exception.Message); exit 0 }
try {
  Start-Sleep -Milliseconds 250; $p.DiscardInBuffer(); $p.Write("\`r"); $null = Pull 2500
  $p.Write('${command}' + "\`r"); $r = Pull 9000
  Write-Output $r; Write-Output ('@@PROMPT@@' + $(if ($r -match '>: $') { '1' } else { '0' }))
} finally { $p.Close() }`;
}

function createFlipper({ exec = psRun, platform = process.platform } = {}) {
  let busy = false;
  const needWin = () => { if (platform !== 'win32') throw new Error('Das Hardware-Labor gibt es nur im Windows-Programm.'); };
  async function detect() {
    needWin();
    const r = await exec(DETECT, 15_000);
    if (r.missing) throw new Error('Windows PowerShell wurde nicht gefunden.');
    const flippers = [], ports = [];
    for (const l of r.text.split(/\r?\n/)) {
      if (l.startsWith('F|')) { const [, name, status] = l.split('|'); const m = /\((COM\d{1,3})\)/.exec(name || ''); if (m) flippers.push({ port: m[1], name: name.trim(), status: (status || '').trim() }); }
      else if (l.startsWith('P|') && COM.test(l.slice(2).trim())) ports.push(l.slice(2).trim());
    }
    return { flippers, ports, checkedAt: new Date().toISOString() };
  }
  /** Fester Befehlstext je Art der Abfrage; nichts davon kommt als Text vom Bildschirm. */
  function commandFor(kind, dir) {
    if (kind === 'info') return 'device_info';
    if (kind === 'power') return 'info power';
    if (kind === 'uptime') return 'uptime';
    if (kind === 'date') return 'date';
    if (kind === 'top') return 'top 0';
    if (kind === 'free') return 'free';
    if (kind === 'sd') return 'storage info /ext';
    if (kind === 'list') { if (!DIRS.includes(dir)) throw new Error('Dieser Ordner ist nicht freigegeben.'); return `storage list ${dir}`; }
    throw new Error('Unbekannte Abfrage.');
  }
  async function query({ kind, port, dir, other }) {
    needWin();
    const command = commandFor(kind, dir);
    const p = String(port || '');
    if (!COM.test(p)) throw new Error('Ungültiger Anschluss.');
    const d = await detect();
    const known = d.flippers.some((f) => f.port === p), listed = d.ports.includes(p);
    if (!known && !(other === true && listed)) throw new Error(known === false && listed ? 'Dieser Anschluss gehört nicht zu einem erkannten Flipper.' : 'Dieser Anschluss ist nicht (mehr) vorhanden.');
    if (busy) throw new Error('Es läuft schon eine Abfrage.');
    busy = true;
    try {
      const r = await exec(queryScript(p, command), 40_000);
      const t = r.text;
      const open = /@@OPENERR@@(.*)/.exec(t);
      if (open) throw new Error(`Der Anschluss ${p} ließ sich nicht öffnen: ${open[1].trim().slice(0, 160)}. Ist ein anderes Programm (z. B. qFlipper) verbunden? Dann dort trennen.`);
      const complete = /@@PROMPT@@1/.test(t);
      const body = t.replace(/@@PROMPT@@\d/, '').replace(/\r/g, '').split('\n');
      if (body[0] && body[0].trim().endsWith(command)) body.shift(); // Echo des Befehls
      return { kind, port: p, command, complete, text: body.join('\n').trim().replace(/>:$/, '').trim(), at: new Date().toISOString() };
    } finally { busy = false; }
  }
  return { detect, query, dirs: DIRS };
}

module.exports = { createFlipper, queryScript, DIRS, VIDPID };
