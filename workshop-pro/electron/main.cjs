// Desktop-Hülle für F.O.S: lädt die gebaute Web-App aus dem Programmordner – ohne Internet.
// Prüfmodus: WORKSHOP_PRO_SELFTEST=1 lädt die App, gibt Kennwerte auf der Konsole aus und beendet sich.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, safeStorage, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const core = require('./update-core.cjs');
const shellUp = require('./shell-update.cjs');
const btPick = require('./bt-pick.cjs');
const festool = require('./festool.cjs');
const { createFlipper } = require('./flipper-core.cjs');
const { createNet } = require('./net-core.cjs');
const { createRemote, PRIVATE: privateAddr } = require('./remote-core.cjs');
const printCore = require('./print-core.cjs');
const makeid = require('./makeid-core.cjs');

// Eigenes Schema statt file://: ES-Module und localStorage verhalten sich damit wie auf einem Webserver.
const BUNDLED = path.join(__dirname, '..', 'dist');
// Nachgeladene App-Stände liegen im Benutzerprofil; aktiv ist der neueste vollständige Stand.
// Umbenannt in F.O.S: Daten, Einstellungen und nachgeladene Updates bleiben im bisherigen Ordner „Workshop Pro“.
app.setPath('userData', path.join(app.getPath('appData'), 'Workshop Pro'));
const contentDir = () => path.join(app.getPath('userData'), 'content');
const active = () => core.activeContent(contentDir(), BUNDLED, app.getVersion());
// Bluetooth (Laser-Entfernungsmesser) sicher einschalten – unter Windows meist schon aktiv, unter Linux sonst abgeschaltet
app.commandLine.appendSwitch('enable-features', 'WebBluetooth');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function serveDist(request) {
  const rel = decodeURIComponent(new URL(request.url).pathname);
  const root = active().dir;
  const file = path.normalize(path.join(root, rel === '/' ? 'index.html' : rel));
  // Kein Zugriff außerhalb des Inhaltsordners
  if (file !== root && !file.startsWith(root + path.sep)) return new Response('Nicht gefunden', { status: 404 });
  return net.fetch(pathToFileURL(file).toString());
}

if (!app.requestSingleInstanceLock()) app.quit();

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: '#14171c',
    title: 'F.O.S',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: 'Ansicht',
        submenu: [
          { label: 'Neu laden', role: 'reload' },
          { label: 'Vollbild', role: 'togglefullscreen' },
          { type: 'separator' },
          { label: 'Vergrößern', role: 'zoomIn' },
          { label: 'Verkleinern', role: 'zoomOut' },
          { label: 'Originalgröße', role: 'resetZoom' },
          { type: 'separator' },
          { label: 'Beenden', role: 'quit' },
        ],
      },
    ]),
  );
  // Externe Links im Standardbrowser öffnen; die App selbst navigiert nie ins Netz.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Bluetooth (Laser-Entfernungsmesser): Geräteliste geht an die App (eigene Auswahl im Programm). Automatisch gewählt wird
  // der gemerkte Laser oder ein Gerät mit Bosch-Namen; der GLM 50-27 C meldet keinen Namen – dann wählt der Nutzer in der Liste.
  let btCallback = null, btTimer = null, btStart = 0, btSeen = new Map();
  const btFinish = (id) => { clearTimeout(btTimer); const cb = btCallback; btCallback = null; if (cb) { btLastPicked = id || btLastPicked; cb(id || ''); } };
  win.webContents.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault();
    if (btCallback !== callback) {
      btCallback = callback; btStart = Date.now(); btSeen = new Map();
      clearTimeout(btTimer);
      btTimer = setTimeout(() => btFinish(''), 90000);
    }
    const list = btPick.describeDevices(devices, btSeen, btStart, Date.now());
    try { win.webContents.send('bt-devices', list); } catch { /* Fenster zu */ }
    // Kreuzlinienlaser: nie den gemerkten Entfernungsmesser nehmen – nur den gemerkten Linienlaser oder ein Gerät mit passendem Namen
    // Maßband SOLA CITO: nur das gemerkte Maßband oder ein Gerät, dessen Name CITO/SOLA enthält
    const pick = btMode === 'linie'
      ? ((devices.find((d) => d.deviceId === linePreferred()) || devices.find((d) => /cigman|kaiweets|cm-s0|laser ?level/i.test(d.deviceName || '')) || {}).deviceId || null)
      : btMode === 'cito'
        ? ((devices.find((d) => d.deviceId === citoPreferred()) || devices.find((d) => /\bcito\b|\bsola\b/i.test(d.deviceName || '')) || {}).deviceId || null)
        : btPick.autoPick(devices, btPreferred().id, btExcluded);
    if (pick && btCallback) btFinish(pick);
  });
  btChooseFn = (id) => { if (btCallback) btFinish(String(id || '')); };
  // falls ein Gerät eine Kopplungsbestätigung verlangt: bestätigen (Bosch-Laser haben keinen PIN)
  // OBD2-Adapter am USB-Anschluss (serieller Port): bevorzugt den gewählten, sonst den einzigen, sonst einen bekannten USB-Seriell-Wandler.
  // Bei mehreren unbekannten Anschlüssen wählt der Nutzer in der App (Liste über 'serial-ports').
  win.webContents.session.on('select-serial-port', (event, portList, _wc, callback) => { event.preventDefault(); serial.select(portList, callback); });
  win.webContents.session.on('serial-port-added', (_e, port) => serial.added(port));
  win.webContents.session.on('serial-selection-cancelled', () => serial.cancelled());
  win.webContents.session.setBluetoothPairingHandler?.((details, callback) => callback({ confirmed: details.pairingKind === 'confirm' }));
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://workshop/')) e.preventDefault();
  });
  win.loadURL('app://workshop/index.html');
  if (process.env.WORKSHOP_PRO_SELFTEST) {
    win.webContents.once('did-finish-load', async () => {
      const js = `new Promise((res) => setTimeout(async () => { localStorage.setItem('wp.selftest', 'ok'); res(JSON.stringify({ h1: document.querySelector('h1')?.textContent, nav: document.querySelectorAll('nav a').length, storage: localStorage.getItem('wp.selftest'), updateUrl: JSON.parse(localStorage.getItem('wp.settings') || '{}').updateUrl, bluetooth: typeof navigator.bluetooth?.requestDevice, shellUpdate: typeof window.workshopDesktop?.shellUpdateCheck, laserButton: !!document.querySelector('[data-laser]'), origin: location.origin, desktopApi: typeof window.workshopDesktop?.listPrinters, printers: (await window.workshopDesktop.listPrinters()).length, lookIcon: await window.workshopDesktop.lookIcon('werkstatt'), lookShortcut: await window.workshopDesktop.lookShortcut('werkstatt', false) })); }, 1500))`;
      console.log('SELFTEST ' + (await win.webContents.executeJavaScript(js)));
      if (process.env.WORKSHOP_PRO_NETTEST) {
        const st = await netApi().status();
        const sc = await netApi().scan();
        console.log('NETTEST ' + JSON.stringify({ online: st.online, ms: st.ms, addresses: st.addresses, networks: sc.networks, devices: sc.devices.length, self: sc.devices.some((d) => d.self), gateway: sc.gateway, note: sc.note }));
        await win.webContents.executeJavaScript(`location.hash = '#/internet'`);
        await new Promise((r) => setTimeout(r, 2500));
        console.log('NETPAGE ' + (await win.webContents.executeJavaScript(`JSON.stringify({ h1: document.querySelector('h1')?.textContent, state: document.querySelector('[data-online]')?.getAttribute('data-online'), text: document.querySelector('.net-state')?.innerText.slice(0, 80) })`)));
      }
      if (process.env.WORKSHOP_PRO_UPDATE_URL) {
        const before = active();
        const r = await checkUpdate(process.env.WORKSHOP_PRO_UPDATE_URL).catch((e) => ({ status: 'fehler', message: e.message }));
        console.log('UPDATE ' + JSON.stringify({ before: before.version, result: r, after: active().version, source: active().source }));
        if (r.status === 'bereit') {
          win.webContents.once('did-finish-load', async () => {
            console.log('RELOADED ' + (await win.webContents.executeJavaScript(`new Promise((res) => setTimeout(() => res(JSON.stringify({ h1: document.querySelector('h1')?.textContent, marker: document.title, storage: localStorage.getItem('wp.selftest') })), 1500))`)));
            app.quit();
          });
          win.webContents.reloadIgnoringCache();
          return;
        }
      }
      app.quit();
    });
  }
}

app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});
// Etikettendruck: nur Aufrufe aus der eigenen App, Maße werden geprüft.
const fromApp = (event) => event.senderFrame && event.senderFrame.url.startsWith('app://workshop/');
ipcMain.handle('printers', async (event) => (fromApp(event) ? (await event.sender.getPrintersAsync()).map((p) => ({ name: p.name, displayName: p.displayName, isDefault: p.isDefault, status: typeof p.status === 'number' ? p.status : null, driver: (p.options && (p.options['printer-make-and-model'] || p.options.system_driverinfo)) || '', ...printCore.guessVendor(`${p.name} ${(p.options && p.options['printer-make-and-model']) || ''}`) })) : []));

// ── Logo je Design: Fenster-/Taskleistensymbol und Desktop-Verknüpfung ────────────────────────────────
// Dokumentierte Electron-Schnittstellen: BrowserWindow.setIcon (Windows/Linux), shell.readShortcutLink / writeShortcutLink (nur Windows).
// Die EXE-Datei selbst behält ihr Symbol (Windows liest es aus der Datei; eine laufende EXE lässt sich nicht ändern).
const LOOK_IDS = ['profi', 'glas', 'original', 'werkstatt', 'kontrast', 'hand', 'ozean'];
const lookId = (v) => (LOOK_IDS.includes(v) ? v : 'profi');
const SHORTCUT_NAME = 'FacilityOS.lnk';
const shortcutPath = () => path.join(app.getPath('desktop'), SHORTCUT_NAME);
/** .ico liegt im Programmarchiv (asar) – der Explorer kann dort nicht lesen, deshalb eine Kopie im Benutzerprofil. */
function iconFileFor(look) {
  const dir = path.join(app.getPath('userData'), 'icons');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `${look}.ico`);
  fs.writeFileSync(dest, fs.readFileSync(path.join(__dirname, 'icons', `${look}.ico`)));
  return dest;
}
ipcMain.handle('look-icon', (event, look) => {
  if (!fromApp(event)) return false;
  const w = BrowserWindow.fromWebContents(event.sender);
  if (!w) return false;
  w.setIcon(path.join(__dirname, 'icons', `${lookId(look)}.png`));
  return true;
});
/** Desktop-Verknüpfung „FacilityOS“ mit dem Logo des Designs. create=false: nur eine vorhandene (von uns angelegte) anpassen. */
ipcMain.handle('look-shortcut', (event, look, create) => {
  if (!fromApp(event)) return { ok: false, reason: 'nicht erlaubt' };
  if (process.platform !== 'win32') return { ok: false, reason: 'Desktop-Verknüpfungen gibt es nur unter Windows.' };
  const target = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  const lnk = shortcutPath();
  const exists = fs.existsSync(lnk);
  if (!exists && !create) return { ok: false, reason: 'keine Verknüpfung' };
  if (exists) {
    // Fremde Verknüpfungen mit gleichem Namen nicht anfassen
    let cur = null;
    try { cur = shell.readShortcutLink(lnk); } catch { cur = null; }
    const curExe = path.basename((cur && cur.target) || '').toLowerCase();
    const ours = curExe === path.basename(target).toLowerCase() || /^facilityos.*\.exe$/.test(curExe);
    if (!ours) return { ok: false, reason: 'Auf dem Desktop liegt schon eine andere Verknüpfung „FacilityOS“ – sie bleibt unverändert.' };
  }
  try {
    const icon = iconFileFor(lookId(look));
    const ok = shell.writeShortcutLink(lnk, exists ? 'update' : 'create', { target, cwd: path.dirname(target), icon, iconIndex: 0, description: 'FacilityOS' });
    return ok ? { ok: true, created: !exists, path: lnk } : { ok: false, reason: 'Windows hat die Verknüpfung nicht geschrieben.' };
  } catch (e) {
    return { ok: false, reason: String((e && e.message) || e) };
  }
});

// ── Zentrales Druckmodul ────────────────────────────────────────────────────────────────────────────────
// Etiketten und Dokumente als HTML an einen Windows-Drucker (unsichtbares Fenster, Seitengröße in mm) oder als PDF;
// Rohdaten (ZPL/TSPL) an Netzwerkdrucker oder über den Windows-Spooler. Jeder Auftrag wird genau einmal ausgeführt.
const os = require('node:os');
const { execFile } = require('node:child_process');
const { dialog } = require('electron');
const mm = (v) => Math.round(Number(v) * 1000);
const okSize = (w, h) => w >= 5 && w <= 1300 && h >= 5 && h <= 2000;
async function withHtml(html, fn) {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  try { await w.loadURL(`data:text/html;charset=utf-8;base64,${Buffer.from(String(html), 'utf8').toString('base64')}`); return await fn(w.webContents); } finally { w.destroy(); }
}
const printCancels = new Map();
ipcMain.handle('print-html', async (event, o) => {
  const w = Number(o && o.widthMm), h = Number(o && o.heightMm);
  if (!fromApp(event) || !okSize(w, h) || typeof o.html !== 'string' || o.html.length > 20_000_000) return { state: 'fehler', error: 'Ungültige Anfrage.' };
  return withHtml(o.html, (wc) => new Promise((resolve) => wc.print({ silent: true, deviceName: String(o.deviceName || ''), printBackground: true, margins: { marginType: 'none' }, pageSize: { width: mm(w), height: mm(h) }, copies: Math.max(1, Math.min(999, Number(o.copies) || 1)), landscape: !!o.landscape },
    (ok, reason) => resolve(ok ? { state: 'uebergeben' } : { state: 'fehler', error: reason === 'cancelled' ? 'Abgebrochen.' : `Windows hat den Auftrag nicht angenommen${reason ? ` (${reason})` : ''}.` })))).catch((e) => ({ state: 'fehler', error: e instanceof Error ? e.message : 'Fehler' }));
});
ipcMain.handle('print-html-pdf', async (event, o) => {
  const w = Number(o && o.widthMm), h = Number(o && o.heightMm);
  if (!fromApp(event) || !okSize(w, h) || typeof o.html !== 'string') return { state: 'fehler', error: 'Ungültige Anfrage.' };
  try {
    const pdf = await withHtml(o.html, (wc) => wc.printToPDF({ printBackground: true, preferCSSPageSize: true, pageSize: { width: w / 25.4, height: h / 25.4 }, margins: { top: 0, bottom: 0, left: 0, right: 0 }, landscape: !!o.landscape }));
    const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), { defaultPath: String(o.fileName || 'F.O.S.pdf').replace(/[\\/:*?"<>|]/g, '-'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return { state: 'abgebrochen' };
    fs.writeFileSync(r.filePath, pdf);
    return { state: 'gespeichert', path: r.filePath };
  } catch (e) { return { state: 'fehler', error: e instanceof Error ? e.message : 'Fehler' }; }
});
ipcMain.handle('print-raw-tcp', async (event, o) => {
  if (!fromApp(event) || !o || typeof o.data !== 'string' || o.data.length > 40_000_000) return { state: 'nicht-verbunden', error: 'Ungültige Anfrage.' };
  const id = String(o.jobId || '');
  const r = await printCore.sendTcp({ host: String(o.host || ''), port: Number(o.port) || 9100, data: o.b64 ? Buffer.from(o.data, 'base64') : o.data, listenMs: Math.max(0, Math.min(30000, Number(o.listenMs) || 0)), ask: o.ask === 'zpl-status' ? '~HS' : undefined, onSocket: (abort) => { if (id) printCancels.set(id, abort); } });
  printCancels.delete(id);
  return r;
});
ipcMain.handle('print-cancel', (event, id) => { const a = printCancels.get(String(id || '')); if (a) a(); return !!a; });
// Rohdruck über den Windows-Spooler: ein Hilfsprozess bleibt offen (schneller); klappt das nicht, läuft jeder Auftrag einzeln wie bisher.
let rawDir = null;
const rawTmp = () => (rawDir && fs.existsSync(rawDir) ? rawDir : (rawDir = fs.mkdtempSync(path.join(os.tmpdir(), 'facilityos-druck-'))));
const PS_ARGS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'];
const rawWorker = printCore.createRawWorker({ spawn: () => {
  const ps = path.join(rawTmp(), 'dauer.ps1');
  fs.writeFileSync(ps, printCore.RAW_WORKER_PS, 'utf8');
  return require('node:child_process').spawn('powershell.exe', [...PS_ARGS, ps], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
} });
app.on('before-quit', () => { rawWorker.stop(); try { if (rawDir) fs.rmSync(rawDir, { recursive: true, force: true }); } catch { /* egal */ } });
ipcMain.handle('print-raw-warm', (event) => { if (fromApp(event) && process.platform === 'win32') rawWorker.warm(); return true; });
let rawNo = 0;
ipcMain.handle('print-raw-win', async (event, o) => {
  if (!fromApp(event) || !o || typeof o.data !== 'string' || typeof o.deviceName !== 'string' || !o.deviceName) return { state: 'fehler', error: 'Ungültige Anfrage.' };
  if (process.platform !== 'win32') return { state: 'fehler', error: 'Rohdruck über den Windows-Spooler geht nur unter Windows.' };
  const dat = path.join(rawTmp(), `auftrag-${++rawNo}.bin`);
  fs.writeFileSync(dat, Buffer.from(o.data, o.b64 ? 'base64' : 'utf8'));
  const clean = () => { try { fs.rmSync(dat, { force: true }); } catch { /* egal */ } };
  const r = await rawWorker.send(o.deviceName, dat);
  if (!r.unavailable) {
    clean();
    if (r.lost) return { state: 'fehler', error: 'Windows hat nicht rechtzeitig geantwortet.' };
    return r.code === 0 ? { state: 'uebergeben' } : { state: 'fehler', error: printCore.rawError(r.code) };
  }
  const ps = path.join(rawTmp(), 'raw.ps1');
  fs.writeFileSync(ps, printCore.RAW_PS, 'utf8');
  return new Promise((resolve) => execFile('powershell.exe', [...PS_ARGS, ps, '-Printer', o.deviceName, '-File', dat], { windowsHide: true, timeout: 30000 }, (err, out) => {
    clean();
    if (!err && /OK/.test(String(out))) resolve({ state: 'uebergeben' });
    else resolve({ state: 'fehler', error: err && err.killed ? 'Windows hat nicht rechtzeitig geantwortet.' : printCore.rawError(err && typeof err.code === 'number' ? err.code : 0) });
  }));
});
// MakeID: offizieller Druckdienst auf diesem Rechner (nur 127.0.0.1). Etiketten kommen als fertige PNG-Bilder aus dem Programm.
const pngOf = (l) => {
  const m = l && typeof l.png === 'string' && l.png.length < 8_000_000 ? /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(l.png) : null;
  const w = Math.round(Number(l && l.w)), h = Math.round(Number(l && l.h));
  return m && w >= 20 && w <= 6000 && h >= 20 && h <= 20000 ? { w, h, png: Buffer.from(m[1], 'base64') } : null;
};
// MakeID-Druckdienst einrichten: Der Installer aus dem MakeID-SDK ist im Programm enthalten (Lizenz: nur als Bestandteil).
// Er wird geprüft, in einen eigenen Ordner kopiert und mit Windows-Mitteln gestartet – Windows fragt dabei selbst nach Rechten.
const makeidInstaller = () => [process.resourcesPath && path.join(process.resourcesPath, 'makeid', 'label-print-server.exe'), path.join(__dirname, '..', 'vendor', 'makeid', 'label-print-server.exe')]
  .filter(Boolean).find((f) => { try { return fs.statSync(f).size === makeid.SERVER.size; } catch { return false; } });
const redistFile = () => [process.resourcesPath && path.join(process.resourcesPath, 'makeid', makeid.REDIST.file), path.join(__dirname, '..', 'vendor', 'makeid', makeid.REDIST.file)]
  .filter(Boolean).find((f) => { try { return fs.statSync(f).size > 1_000_000; } catch { return false; } });
const winDir = () => process.env.SystemRoot || process.env.windir || 'C:\\Windows';
const serverExe = () => makeid.findServer([process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')]);
/** Microsoft-Laufzeit installieren: Signatur prüfen, mit Rechte-Abfrage starten, auf das Ende warten. */
function installRedist() {
  const file = redistFile();
  if (!file) return Promise.resolve({ ok: false, error: 'Der Microsoft-Laufzeit-Installer ist in dieser Programmversion nicht enthalten.' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'facilityos-vcredist-'));
  const exe = path.join(dir, makeid.REDIST.file), ps = path.join(dir, 'install.ps1');
  fs.copyFileSync(file, exe); fs.writeFileSync(ps, makeid.REDIST_PS, 'utf8');
  return new Promise((resolve) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps, '-Installer', exe], { windowsHide: true, timeout: 15 * 60 * 1000, env: (() => { const e = { ...process.env }; delete e.PSModulePath; return e; })() }, (err, out) => {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* egal */ }
    const r = makeid.redistResult(String(out || ''));
    resolve(r.ok || !err ? r : { ok: false, error: r.error });
  }));
}
const startServer = async () => { const f = serverExe(); if (!f) return { error: 'Der installierte Druckdienst (wwHttpServer.exe) wurde nicht gefunden.' }; const e = await shell.openPath(f); return e ? { error: `Windows hat den Druckdienst nicht gestartet: ${e}` } : { started: true }; };
ipcMain.handle('makeid-setup', async (event, what) => {
  if (!fromApp(event)) return { error: 'Ungültige Anfrage.' };
  const file = makeidInstaller(), win = process.platform === 'win32';
  if (what === 'info') return { bundled: !!file, version: makeid.SERVER.version, windows: win, runtimeOk: win ? makeid.runtimeOk(winDir()) : true, runtimeBundled: !!redistFile(), installed: win ? !!serverExe() : false };
  if (!['run', 'runtime', 'start'].includes(what)) return { error: 'Unbekannte Anfrage.' };
  if (!win) return { error: 'Die Einrichtung des MakeID-Druckdienstes geht nur unter Windows.' };
  try {
    // fehlt die Microsoft-Laufzeit, zuerst sie – sonst startet der Dienst nicht (VCRUNTIME140.dll fehlt)
    let restart = false;
    if ((what === 'run' || what === 'runtime') && !makeid.runtimeOk(winDir())) {
      const r = await installRedist();
      if (!r.ok) return { error: r.error };
      restart = !!r.restart;
      if (!makeid.runtimeOk(winDir())) return { error: 'Die Microsoft-Laufzeit ist danach noch nicht vorhanden. Windows einmal neu starten und erneut versuchen.' };
    }
    if (what === 'runtime' || what === 'start') return { ...(await startServer()), restart };
    if (!file) return { error: 'Der MakeID-Druckdienst ist in dieser Programmversion nicht enthalten.' };
    const buf = fs.readFileSync(file);
    if (core.sha256(buf) !== makeid.SERVER.sha256) return { error: 'Der mitgelieferte Installer ist beschädigt (Prüfsumme stimmt nicht) – nicht gestartet.' };
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'facilityos-makeid-'));
    const exe = path.join(dir, `MakeID-Druckdienst-${makeid.SERVER.version}-Setup.exe`);
    fs.writeFileSync(exe, buf);
    const err = await shell.openPath(exe);
    return err ? { error: `Windows hat den Installer nicht gestartet: ${err}` } : { started: true, restart };
  } catch (e) { return { error: e instanceof Error ? e.message : 'Fehler' }; }
});
ipcMain.handle('print-makeid', async (event, o) => {
  if (!fromApp(event) || !o) return { state: 'fehler', error: 'Ungültige Anfrage.' };
  try {
    if (o.what === 'list') return await makeid.listPrinters();
    const printer = String(o.printer || '').slice(0, 200), hasDrive = String(o.hasDrive ?? '').slice(0, 4);
    const labels = (Array.isArray(o.labels) ? o.labels.slice(0, 500) : []).map(pngOf);
    if (!printer || !labels.length || labels.some((l) => !l)) return { state: 'fehler', error: 'Ungültige Druckdaten.' };
    if (o.what === 'preview') return await makeid.preview({ printer, hasDrive, label: labels[0] });
    if (o.what !== 'print') return { state: 'fehler', error: 'Unbekannte Anfrage.' };
    const id = String(o.jobId || ''); let cancelled = false;
    if (id) printCancels.set(id, () => { cancelled = true; });
    try { return await makeid.printLabels({ printer, hasDrive, labels, copies: Math.max(1, Math.min(99, Math.round(Number(o.copies)) || 1)), isCancelled: () => cancelled }); } finally { printCancels.delete(id); }
  } catch (e) { return { state: 'fehler', error: e instanceof Error ? e.message : 'Fehler' }; }
});
ipcMain.handle('print-scan', async (event) => (fromApp(event) ? printCore.scan9100() : []));
ipcMain.handle('print-ask', async (event, o) => {
  if (!fromApp(event) || !o) return { state: 'nicht-verbunden' };
  const cmd = { 'zpl-id': '~HI', 'zpl-status': '~HS', 'tspl-id': '~!T\r\n', 'brother-status': `${'\x00'.repeat(400)}\x1b@\x1biS` }[o.what];
  if (!cmd) return { state: 'nicht-verbunden', error: 'Unbekannte Abfrage.' };
  return printCore.sendTcp({ host: String(o.host || ''), port: Number(o.port) || 9100, data: '', ask: cmd, replyMs: 1200 });
});
const PAGE = { A3: { width: 297000, height: 420000 }, A4: 'A4', A5: 'A5', Letter: 'Letter' };
const pageOpts = (o) => ({ pageSize: PAGE[o && o.paper] || 'A4', landscape: !!(o && o.landscape), printBackground: true, scaleFactor: Math.max(10, Math.min(200, Number(o && o.scale) || 100)) });
ipcMain.handle('print-page', (event, o) => {
  if (!fromApp(event)) return { state: 'fehler', error: 'Ungültige Anfrage.' };
  const device = String((o && o.deviceName) || '');
  return new Promise((resolve) => event.sender.print({ ...pageOpts(o), silent: !!device, deviceName: device, copies: Math.max(1, Math.min(99, Number(o && o.copies) || 1)), margins: { marginType: o && o.margins === 'keine' ? 'none' : o && o.margins === 'schmal' ? 'printableArea' : 'default' } },
    (ok, reason) => resolve(ok ? { state: 'uebergeben' } : { state: reason === 'cancelled' ? 'abgebrochen' : 'fehler', error: reason && reason !== 'cancelled' ? `Windows hat den Auftrag nicht angenommen (${reason}).` : undefined })));
});
ipcMain.handle('print-page-pdf', async (event, o) => {
  if (!fromApp(event)) return { state: 'fehler', error: 'Ungültige Anfrage.' };
  try {
    const m = o && o.margins === 'keine' ? 0 : o && o.margins === 'schmal' ? 0.2 : 0.4;
    const size = PAGE[o && o.paper] || 'A4';
    const pdf = await event.sender.printToPDF({ printBackground: true, landscape: !!(o && o.landscape), scale: pageOpts(o).scaleFactor / 100, pageSize: typeof size === 'string' ? size : { width: size.width / 25400, height: size.height / 25400 }, margins: { top: m, bottom: m, left: m, right: m }, preferCSSPageSize: !!(o && o.cssPage) });
    const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), { defaultPath: String((o && o.fileName) || 'F.O.S.pdf').replace(/[\\/:*?"<>|]/g, '-'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return { state: 'abgebrochen' };
    fs.writeFileSync(r.filePath, pdf);
    return { state: 'gespeichert', path: r.filePath };
  } catch (e) { return { state: 'fehler', error: e instanceof Error ? e.message : 'Fehler' }; }
});
ipcMain.handle('print-labels', (event, opts) => {
  const w = Number(opts && opts.widthMm);
  const h = Number(opts && opts.heightMm);
  if (!fromApp(event) || !(w >= 10 && w <= 300 && h >= 8 && h <= 300)) return { ok: false, reason: 'Ungültige Anfrage' };
  return new Promise((resolve) => {
    event.sender.print(
      { silent: true, deviceName: typeof opts.deviceName === 'string' ? opts.deviceName : '', printBackground: true, margins: { marginType: 'none' }, pageSize: { width: Math.round(w * 1000), height: Math.round(h * 1000) } },
      (ok, reason) => resolve({ ok, reason: reason || undefined }),
    );
  });
});

// Inhalts-Update: lädt neue App-Dateien von der Web-Adresse der App, prüft jede Datei per SHA-256
// und schaltet erst nach vollständiger Prüfung um. Die Programmhülle selbst wird nicht ersetzt.
const fetcher = (token) => async (url) => {
  const res = await net.fetch(url, { cache: 'no-store', headers: core.authHeadersFor(url, token) });
  if (res.status === 404 && core.isPublicBase(url)) throw new Error('Im Update-Repository liegt noch nichts – bitte später erneut versuchen.');
  if (res.status === 404 && new URL(url).hostname === 'raw.githubusercontent.com') throw new Error('Auf GitHub nicht gefunden – bei einem privaten Repository fehlt der Zugriffsschlüssel oder er hat keine Leserechte.');
  if (res.status === 401 || res.status === 403) throw new Error('Zugriff verweigert – Zugriffsschlüssel prüfen.');
  if (!res.ok) throw new Error(`Download fehlgeschlagen (${res.status}): ${url}`);
  return Buffer.from(await res.arrayBuffer());
};
async function checkUpdate(url, token) {
  const fetchBytes = fetcher(token);
  const base = core.normalizeBase(url);
  const manifest = core.validateManifest(JSON.parse((await fetchBytes(`${base}update.json`)).toString('utf8')));
  const cur = active();
  if (core.compareVersions(manifest.version, cur.version) <= 0) return { status: 'aktuell', version: cur.version };
  fs.mkdirSync(contentDir(), { recursive: true });
  const stats = {};
  await core.installContent({ base, manifest, contentDir: contentDir(), fetchBytes, reuse: core.localIndex(cur.dir), stats });
  return { status: 'bereit', version: manifest.version, loaded: stats.loaded, reused: stats.reused, bytes: stats.bytes, shellNeu: shellChanged(manifest.shellHash) };
}
// Fingerabdruck der eigenen Programmhülle – unterscheidet sich der eines Updates, braucht es für alles die neue .exe
let ownShell = null;
const shellChanged = (h) => { try { ownShell ??= core.shellHash(__dirname); } catch { ownShell = ''; } return typeof h === 'string' && /^[0-9a-f]{64}$/.test(h) && !!ownShell && h !== ownShell; };

// Update-Paket (.fosupdate): eine Datei mit allen App-Dateien, ohne Internet einzuspielen.
// Gelesen und vollständig geprüft wird im Hauptprozess; die Oberfläche bekommt nur eine Zusammenfassung.
let pendingPkg = null;
const pkgSummary = (pkg, file, where) => {
  const cur = active();
  return { version: pkg.version, current: cur.version, newer: core.compareVersions(pkg.version, cur.version) > 0, files: pkg.manifest.files.length, size: pkg.size, created: pkg.created, name: path.basename(file), where, shellNeu: shellChanged(pkg.shellHash) };
};
const readPkgFile = (file) => {
  const st = fs.statSync(file);
  if (!st.isFile() || st.size > 64 * 1024 * 1024) throw new Error('Die Datei ist zu groß für ein Update-Paket.');
  return core.readPackage(fs.readFileSync(file));
};
ipcMain.handle('update-package-open', async (event) => {
  if (!fromApp(event)) return { error: 'Ungültige Anfrage.' };
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), { title: 'Update-Paket öffnen', filters: [{ name: 'F.O.S-Update', extensions: ['fosupdate'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { canceled: true };
  try { const pkg = readPkgFile(r.filePaths[0]); pendingPkg = pkg; return pkgSummary(pkg, r.filePaths[0], 'gewählt'); } catch (e) { pendingPkg = null; return { error: e instanceof Error ? e.message : 'Fehler' }; }
});
// Beim Start: liegt ein neueres Paket im Programmordner oder in „Downloads“? Dann anbieten (nicht ohne Nachfrage einspielen).
ipcMain.handle('update-package-find', (event) => {
  if (!fromApp(event)) return null;
  const dirs = [[process.env.PORTABLE_EXECUTABLE_DIR, 'Programmordner'], [app.getPath('downloads'), 'Downloads']].filter((d) => d[0]);
  let best = null;
  for (const [dir, where] of dirs) {
    let names = [];
    try { names = fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith('.fosupdate')).slice(0, 20); } catch { continue; }
    for (const n of names) {
      const file = path.join(dir, n);
      // nach dem Dateinamen vorsortieren: ältere Pakete gar nicht erst öffnen
      const named = /(\d+\.\d+\.\d+)\.fosupdate$/i.exec(n);
      if (named && core.compareVersions(named[1], active().version) <= 0) continue;
      try { const pkg = readPkgFile(file); if (core.compareVersions(pkg.version, active().version) > 0 && (!best || core.compareVersions(pkg.version, best.pkg.version) > 0)) best = { pkg, file, where }; } catch { /* keine gültige Datei – übergehen */ }
    }
  }
  if (!best) return null;
  pendingPkg = best.pkg;
  return pkgSummary(best.pkg, best.file, best.where);
});
ipcMain.handle('update-package-install', async (event) => {
  if (!fromApp(event)) return { status: 'fehler', message: 'Ungültige Anfrage.' };
  const pkg = pendingPkg;
  if (!pkg) return { status: 'fehler', message: 'Kein Update-Paket geöffnet.' };
  const cur = active();
  if (core.compareVersions(pkg.version, cur.version) <= 0) return { status: 'aktuell', version: cur.version, message: `Das Paket (Version ${pkg.version}) ist nicht neuer als der eingespielte Stand.` };
  try {
    fs.mkdirSync(contentDir(), { recursive: true });
    await core.installPackage({ pkg, contentDir: contentDir(), reuse: core.localIndex(cur.dir) });
    pendingPkg = null;
    return { status: 'bereit', version: pkg.version, shellNeu: shellChanged(pkg.shellHash) };
  } catch (e) { return { status: 'fehler', message: e instanceof Error ? e.message : 'Fehler' }; }
});
// Einrichtung aus „Update einrichten.bat“: Datei im Benutzerprofil (oder neben der Exe) einmalig übernehmen und löschen.
// Festool-Geräte: Bluetooth-Werbung unter Windows passiv mithören (PowerShell + WinRT), nichts senden
let ftProc = null;
const ftStop = () => { if (ftProc) { try { ftProc.kill(); } catch { /* schon beendet */ } ftProc = null; } };
ipcMain.handle('festool-scan', (event, seconds) => {
  if (process.platform !== 'win32') return { ok: false, error: 'Nur im Windows-Programm möglich.' };
  ftStop();
  const { spawn } = require('node:child_process');
  const proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', festool.encodeCommand(festool.scanScript(Number(seconds) || 30))], { windowsHide: true });
  ftProc = proc;
  const send = (ch, v) => { try { event.sender.send(ch, v); } catch { /* Fenster zu */ } };
  let buf = '';
  proc.stdout.on('data', (d) => {
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      if (line.startsWith('{"status"')) { try { send('festool-status', JSON.parse(line)); } catch { /* egal */ } continue; }
      const dev = festool.parseScanLine(line);
      if (dev) send('festool-device', dev);
    }
  });
  proc.stderr.on('data', (d) => send('festool-status', { status: 'log', message: d.toString('utf8').slice(0, 400) }));
  proc.on('error', (e) => send('festool-status', { status: 'fehler', message: e.message }));
  proc.on('exit', () => { if (ftProc === proc) ftProc = null; send('festool-status', { status: 'ende' }); });
  return { ok: true };
});
ipcMain.handle('festool-stop', () => { ftStop(); return true; });
app.on('before-quit', ftStop);

// Laser: Auswahl aus der App, gemerktes Gerät (Bluetooth-Kennung) in laser.json
let btChooseFn = () => {}, btLastPicked = '', btExcluded = [];
const btFile = () => path.join(app.getPath('userData'), 'laser.json');
const btPreferred = () => { try { const j = JSON.parse(fs.readFileSync(btFile(), 'utf8')); return { id: typeof j.id === 'string' ? j.id : '', name: typeof j.name === 'string' ? j.name : '' }; } catch { return { id: '', name: '' }; } };
const serial = require('./serial-pick.cjs').createSerialPicker();
ipcMain.handle('serial-ports', () => serial.ports());
ipcMain.handle('serial-want', (_e, id) => serial.setWant(id));
ipcMain.handle('serial-debug', () => serial.debug());
// Windows-Einstellungen öffnen: nur diese festen, von Microsoft dokumentierten ms-settings-Adressen.
const SETTINGS_PAGES = { bluetooth: 'ms-settings:bluetooth', drucker: 'ms-settings:printers' };
ipcMain.handle('open-settings', async (event, page) => {
  const url = SETTINGS_PAGES[String(page || '')];
  if (!fromApp(event) || !url || process.platform !== 'win32') return false;
  try { await shell.openExternal(url); return true; } catch { return false; }
});
let btMode = 'glm';
const lineFile = () => path.join(app.getPath('userData'), 'linienlaser.json');
const linePreferred = () => { try { const j = JSON.parse(fs.readFileSync(lineFile(), 'utf8')); return typeof j.id === 'string' ? j.id : ''; } catch { return ''; } };
const citoFile = () => path.join(app.getPath('userData'), 'massband.json');
const citoPreferred = () => { try { const j = JSON.parse(fs.readFileSync(citoFile(), 'utf8')); return typeof j.id === 'string' ? j.id : ''; } catch { return ''; } };
ipcMain.handle('bt-mode', (_e, m) => { btMode = m === 'linie' || m === 'cito' ? m : 'glm'; return true; });
ipcMain.handle('bt-line-result', (_e, ok) => { const f = btMode === 'cito' ? citoFile() : lineFile(); try { if (ok && btLastPicked) fs.writeFileSync(f, JSON.stringify({ id: btLastPicked })); else fs.rmSync(f, { force: true }); } catch { /* egal */ } return true; });
ipcMain.handle('bt-choose', (_e, id) => { btChooseFn(String(id || '')); return true; });
ipcMain.handle('bt-result', (_e, ok, name) => {
  if (!btLastPicked) return false;
  if (ok) { btExcluded = []; try { fs.writeFileSync(btFile(), JSON.stringify({ id: btLastPicked, name: String(name || '').slice(0, 60) })); } catch { /* nicht schlimm */ } }
  // kein Bosch-Laser: bei der nächsten Suche nicht wieder automatisch wählen
  else { btExcluded = [...new Set([...btExcluded, btLastPicked])].slice(-40); if (btPreferred().id === btLastPicked) { try { fs.rmSync(btFile(), { force: true }); } catch { /* egal */ } } }
  return true;
});
ipcMain.handle('bt-forget', () => { btExcluded = []; try { fs.rmSync(btFile(), { force: true }); } catch { /* egal */ } return true; });
ipcMain.handle('bt-remembered', () => btPreferred().name || (btPreferred().id ? 'gemerkter Laser' : ''));
const setupFiles = () => [path.join(app.getPath('userData'), 'update-setup.json'), process.env.PORTABLE_EXECUTABLE_DIR && path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'update-setup.json')].filter(Boolean);
ipcMain.handle('update-setup-take', (event) => {
  if (!fromApp(event)) return null;
  const found = setupFiles().filter((f) => fs.existsSync(f));
  for (const f of found) {
    let raw = null;
    try { raw = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { raw = null; }
    // alle Kopien entfernen – die Datei kann einen Zugriffsschlüssel enthalten
    for (const g of found) { try { fs.rmSync(g, { force: true }); } catch { /* bleibt liegen */ } }
    if (!raw || typeof raw !== 'object') return { error: 'Die Einrichtungsdatei war unlesbar.' };
    let url = '';
    try { url = typeof raw.url === 'string' && raw.url.trim() ? core.normalizeBase(raw.url) : ''; } catch (e) { return { error: e.message }; }
    const token = typeof raw.token === 'string' && /^[A-Za-z0-9_]{20,255}$/.test(raw.token.trim()) ? raw.token.trim() : '';
    return { url, token, auto: raw.auto !== false };
  }
  return null;
});
// Programm-Update (neue Exe aus der neuesten GitHub-Veröffentlichung) – nur in der gepackten Windows-Version
const exeTarget = () => process.env.PORTABLE_EXECUTABLE_FILE || '';
let shellStatus = { installing: false, step: null, received: 0, total: null, attempt: 1, error: null, ready: null };
const pushShell = (sender) => { try { sender.send('shell-update-progress', shellStatus); } catch { /* Fenster zu */ } };
async function shellRelease(token) {
  // die letzten Veröffentlichungen: die neueste mit fertiger Programmdatei zählt (während des Baus fehlt sie noch an der allerneuesten)
  const res = await net.fetch(shellUp.RELEASES_LIST_API, { headers: shellUp.apiHeaders(token), cache: 'no-store' });
  if (!res.ok) throw new Error(`Antwort ${res.status} von api.github.com`);
  return shellUp.pickFromList(await res.json());
}
ipcMain.handle('shell-update-check', async (event, token) => {
  if (!fromApp(event)) return { error: 'Ungültige Anfrage' };
  const current = app.getVersion(), supported = !!exeTarget();
  try {
    const r = await shellRelease('');
    return { supported, current, latest: r.version, available: shellUp.isNewer(r.version, current), notes: r.notes, url: r.url, size: r.exe.size, checkedAt: new Date().toISOString() };
  } catch (e) { return { supported, current, error: shellUp.errorText(e), checkedAt: new Date().toISOString() }; }
});
ipcMain.handle('shell-update-status', (event) => (fromApp(event) ? shellStatus : null));
// Download + Prüfsumme; eine schon fertig geladene und geprüfte Datei derselben Version wird wiederverwendet
async function shellFetchVerified(r, sender, dir, log) {
  const tok = '' /* öffentliches Update-Repository: kein Schlüssel nötig */;
  const file = path.join(dir, r.exe.name), marker = path.join(dir, 'download.version'), okMark = path.join(dir, 'ready.version');
  if (fs.existsSync(file) && fs.existsSync(okMark) && fs.readFileSync(okMark, 'utf8') === r.version) { log(`Version ${r.version} ist schon geladen und geprüft`); return file; }
  fs.rmSync(okMark, { force: true });
  if (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8') !== r.version) { fs.rmSync(file, { force: true }); fs.writeFileSync(marker, r.version); }
  let last = 0;
  await shellUp.downloadFile(r.exe.api, file, { headers: shellUp.apiHeaders(tok, 'application/octet-stream'), onProgress: (received, total, attempt) => {
    shellStatus = { ...shellStatus, step: 'download', received, total: total || r.exe.size, attempt };
    if (Date.now() - last > 400) { last = Date.now(); pushShell(sender); }
  } });
  shellStatus = { ...shellStatus, step: 'verify' }; pushShell(sender);
  const shaRes = await net.fetch(r.sha.api, { headers: shellUp.apiHeaders(tok, 'application/octet-stream') });
  if (!shaRes.ok) throw new Error(`Antwort ${shaRes.status} beim Laden der Prüfsumme`);
  const expected = shellUp.parseSha(await shaRes.text());
  const got = await shellUp.sha256File(file);
  if (got !== expected) { fs.rmSync(file, { force: true }); throw new Error('Die Prüfsumme der heruntergeladenen Datei stimmt nicht – Update abgebrochen. Bitte erneut versuchen.'); }
  fs.rmSync(marker, { force: true });
  fs.writeFileSync(okMark, r.version);
  return file;
}
const shellDir = () => { const dir = path.join(app.getPath('userData'), 'update'); fs.mkdirSync(dir, { recursive: true }); return dir; };
const shellLog = (dir) => (m) => { try { fs.appendFileSync(path.join(dir, 'update.log'), `${new Date().toISOString()} ${m}\n`); } catch { /* egal */ } };
const idleStatus = (o = {}) => ({ installing: false, step: null, received: 0, total: null, attempt: 1, error: null, ready: null, ...o });
// Im Hintergrund laden und prüfen – ohne Neustart. Danach steht „bereit“; erst ein Klick startet das Einspielen.
ipcMain.handle('shell-update-prepare', async (event) => {
  if (!fromApp(event)) return { ok: false, error: 'Ungültige Anfrage' };
  if (!exeTarget()) return { ok: false, error: 'Das Programm-Update gibt es nur in der Windows-Exe.' };
  if (shellStatus.installing) return { ok: true, busy: true };
  const sender = event.sender;
  shellStatus = idleStatus({ installing: true, step: 'check' });
  pushShell(sender);
  (async () => {
    const dir = shellDir(), log = shellLog(dir);
    try {
      const r = await shellRelease('');
      if (!shellUp.isNewer(r.version, app.getVersion())) { shellStatus = idleStatus(); pushShell(sender); return; }
      if (!r.sha) throw new Error('Zur Veröffentlichung fehlt die Prüfsumme – Update abgebrochen.');
      log(`Lade im Hintergrund: ${app.getVersion()} → ${r.version}`);
      await shellFetchVerified(r, sender, dir, log);
      shellStatus = idleStatus({ ready: r.version }); pushShell(sender);
      log(`Version ${r.version} liegt bereit`);
    } catch (e) {
      shellStatus = idleStatus({ error: shellUp.errorText(e) });
      log(`FEHLER (Hintergrund): ${e instanceof Error ? e.message : String(e)}`);
      pushShell(sender);
    }
  })();
  return { ok: true };
});
ipcMain.handle('shell-update-install', async (event, token) => {
  if (!fromApp(event)) return { ok: false, error: 'Ungültige Anfrage' };
  if (!exeTarget()) return { ok: false, error: 'Das Programm-Update gibt es nur in der Windows-Exe.' };
  if (shellStatus.installing) return { ok: false, error: 'Das Update läuft bereits.' };
  const sender = event.sender;
  shellStatus = idleStatus({ installing: true, step: 'check' });
  pushShell(sender);
  (async () => {
    const dir = shellDir(), log = shellLog(dir);
    try {
      const r = await shellRelease('');
      if (!shellUp.isNewer(r.version, app.getVersion())) throw new Error(`Es gibt keine neuere Programmversion (installiert ${app.getVersion()}).`);
      if (!r.sha) throw new Error('Zur Veröffentlichung fehlt die Prüfsumme – Update abgebrochen.');
      log(`Programm-Update von ${app.getVersion()} auf ${r.version}`);
      const file = await shellFetchVerified(r, sender, dir, log);
      shellStatus = { ...shellStatus, step: 'restart' }; pushShell(sender);
      const bat = path.join(dir, 'apply.bat');
      fs.writeFileSync(bat, shellUp.applyScript({ target: exeTarget(), source: file, log: path.join(dir, 'update.log') }));
      require('node:child_process').spawn('cmd', ['/c', bat], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      log('Hilfsskript gestartet, F.O.S wird beendet');
      setTimeout(() => app.quit(), 1500);
    } catch (e) {
      shellStatus = idleStatus({ error: shellUp.errorText(e) });
      log(`FEHLER: ${e instanceof Error ? e.message : String(e)}`);
      pushShell(sender);
    }
  })();
  return { ok: true };
});
ipcMain.handle('update-info', (event) => (fromApp(event) ? { shell: app.getVersion(), ...active(), dir: undefined } : null));
ipcMain.handle('update-check', async (event, url, token) => {
  if (!fromApp(event)) return { status: 'fehler', message: 'Ungültige Anfrage' };
  try {
    return await checkUpdate(url, token);
  } catch (e) {
    return { status: 'fehler', message: e instanceof Error ? e.message : 'Unbekannter Fehler' };
  }
});
ipcMain.handle('update-apply', (event) => {
  if (fromApp(event)) BrowserWindow.fromWebContents(event.sender)?.webContents.reloadIgnoringCache();
  return true;
});
ipcMain.handle('update-reset', (event) => {
  if (!fromApp(event)) return false;
  fs.rmSync(contentDir(), { recursive: true, force: true });
  BrowserWindow.fromWebContents(event.sender)?.webContents.reloadIgnoringCache();
  return true;
});

// Hausnetz und Internet (aus dem Schützenhaus-PMS): Prüfung der Internetverbindung mit Ausfallprotokoll, Geräte im Netz,
// FRITZ!Box über TR-064. Läuft nur im Windows-Programm; die Daten liegen in net.json im Benutzerprofil.
let netSvc = null;
const netApi = () => {
  netSvc ??= createNet({ file: path.join(app.getPath('userData'), 'net.json'), fetchFn: (u, o) => net.fetch(u, o), crypt: { ok: () => safeStorage.isEncryptionAvailable(), enc: (t) => safeStorage.encryptString(t).toString('base64'), dec: (t) => safeStorage.decryptString(Buffer.from(t, 'base64')) } });
  return netSvc;
};
const netHandle = (name, fn) => ipcMain.handle(name, async (event, ...args) => {
  if (!fromApp(event)) return { error: 'Ungültige Anfrage' };
  try { return { value: await fn(...args) }; } catch (e) { return { error: e instanceof Error ? e.message : 'Fehler' }; }
});
let flipperSvc = null;
const flipperApi = () => (flipperSvc ??= createFlipper());
netHandle('hw-flipper-detect', () => flipperApi().detect());
netHandle('hw-flipper-query', (v) => flipperApi().query({ kind: String((v && v.kind) || ''), port: String((v && v.port) || ''), dir: String((v && v.dir) || ''), other: !!(v && v.other === true) }));
netHandle('net-status', () => netApi().status());
netHandle('net-outages', () => netApi().outages());
netHandle('net-alert', () => netApi().alert());
netHandle('net-scan', () => netApi().scan());
netHandle('net-fritz-get', () => netApi().fritzGet());
netHandle('net-fritz-save', (v) => netApi().fritzSave(v && typeof v === 'object' ? v : {}));
netHandle('net-fritz-info', () => netApi().fritzInfo());
netHandle('net-fritz-usage', () => netApi().fritzUsage());
netHandle('net-fritz-log', (fresh) => (fresh ? netApi().fritzLog() : netApi().boxEvents()));
netHandle('net-fritz-line', () => netApi().fritzLine(true));
netHandle('net-fritz-block', (v) => netApi().fritzBlock(String((v && v.ip) || ''), !!(v && v.block)));
netHandle('net-fritz-action', (a) => netApi().fritzAction(a === 'reboot' ? 'reboot' : 'reconnect'));
netHandle('net-fritz-wlan', () => netApi().fritzWlan());
netHandle('net-fritz-guest', (on) => netApi().fritzGuestWlan(on === true));
netHandle('net-fritz-guest-key', () => netApi().fritzGuestKey());
netHandle('net-fritz-smart', () => netApi().fritzSmart());
netHandle('net-fritz-switch', (v) => netApi().fritzSwitch(String((v && v.ain) || ''), (v && v.on) === true));
netHandle('net-fritz-wake', (mac) => netApi().fritzWake(String(mac || '')));
netHandle('net-fritz-update', () => netApi().fritzUpdate());
netHandle('net-fritz-security', () => netApi().fritzSecurity());
netHandle('net-port-check', (ok) => netApi().portCheck(ok === true));
netHandle('net-port-cancel', () => netApi().portCancel());
netHandle('net-mobile-modem', () => netApi().mobileModem());
netHandle('net-mobile-nics', () => netApi().mobileNics());
netHandle('net-path-test', (o) => netApi().pathTest(o));
netHandle('net-watch-get', () => netApi().watchGet());
netHandle('net-watch-add', (t) => netApi().watchAdd(t));
netHandle('net-watch-remove', (id) => netApi().watchRemove(String(id || '')));
netHandle('net-wifi-raw', () => netApi().wifiRaw());
netHandle('net-diag', (v) => netApi().diag(String((v && v.kind) || ''), String((v && v.target) || '')));
netHandle('net-reach-check', (v) => netApi().reachCheck(Array.isArray(v && v.ips) ? v.ips.slice(0, 10).map(String) : [], (v && v.confirmed) === true));
netHandle('net-site-check', (host) => netApi().siteCheck(String(host || '').slice(0, 300)));

// Fernbedienung im Hausnetz: iPad/Handy öffnen eine kleine Seite dieses Rechners und starten darüber die FRITZ!Box neu –
// auch ohne Internet. Aus, bis man es einschaltet (Internet → Verbindung).
let remoteSrv = null, remoteErr = '';
const lanAddresses = () => Object.values(require('node:os').networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal && privateAddr(i.address)).map((i) => i.address);
function remoteStop() { if (remoteSrv) { try { remoteSrv.close(); } catch { /* schon zu */ } remoteSrv = null; } }
function remoteStart() {
  remoteStop(); remoteErr = '';
  const cfg = netApi().remoteGet();
  if (!cfg.enabled || !cfg.token) return Promise.resolve();
  const api = netApi();
  const srv = createRemote({ net: { fritzGet: () => api.fritzGet(), fritzInfo: () => api.fritzInfo(), fritzLast: () => api.fritzLast(), fritzAction: (a) => api.fritzAction(a === 'reboot' ? 'reboot' : 'reconnect').then((r) => { try { BrowserWindow.getAllWindows()[0]?.webContents.send('net-remote-action', a); } catch { /* Fenster zu */ } return r; }), alert: () => api.alert() }, token: cfg.token }).server();
  return new Promise((resolve) => {
    srv.once('error', (e) => { remoteErr = e && e.code === 'EADDRINUSE' ? `Der Anschluss ${cfg.port} ist schon belegt – bitte einen anderen eintragen.` : `Die Fernbedienung ließ sich nicht starten (${(e && e.code) || 'Fehler'}).`; remoteSrv = null; resolve(); });
    srv.listen(cfg.port, '0.0.0.0', () => { remoteSrv = srv; resolve(); });
  });
}
const remoteView = () => { const c = netApi().remoteGet(); return { enabled: c.enabled, port: c.port, running: !!remoteSrv, error: remoteErr, urls: c.enabled && c.token ? lanAddresses().map((ip) => `http://${ip}:${c.port}/f/${c.token}`) : [] }; };
netHandle('net-remote-get', () => remoteView());
netHandle('net-fritz-last', () => netApi().fritzLast());
netHandle('net-remote-save', async (v) => { const o = v && typeof v === 'object' ? v : {}; netApi().remoteSave({ enabled: !!o.enabled, port: o.port, newToken: !!o.newToken }); await remoteStart(); return remoteView(); });
app.on('before-quit', remoteStop);

// Sicherung in einen frei gewählten Ordner (USB-Stick, zweite Festplatte, Netzlaufwerk) – siehe backup-core.cjs
let folderBackupSvc = null;
const folderBackup = () => (folderBackupSvc ??= require('./backup-core.cjs').createFolderBackup({ file: path.join(app.getPath('userData'), 'sicherung.json') }));
netHandle('backup-folder-get', () => folderBackup().get());
ipcMain.handle('backup-folder-pick', async (event) => {
  if (!fromApp(event)) return { error: 'Ungültige Anfrage' };
  try {
    const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), { title: 'Ordner für die Sicherung wählen', properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return { value: folderBackup().get() };
    return { value: folderBackup().setDir(r.filePaths[0]) };
  } catch (e) { return { error: e instanceof Error ? `Der Ordner lässt sich nicht beschreiben: ${e.message}` : 'Fehler' }; }
});
netHandle('backup-folder-clear', () => folderBackup().setDir(''));
netHandle('backup-folder-write', (o) => folderBackup().write(String((o && o.json) || ''), Number(o && o.photos)));
netHandle('backup-folder-latest', () => folderBackup().latest());
netHandle('backup-photo-have', () => folderBackup().photoHave());
netHandle('backup-photo-put', (p) => folderBackup().photoPut(p && typeof p === 'object' ? p : {}));
netHandle('backup-photo-index', (items) => folderBackup().photoIndex(items));
netHandle('backup-photo-list', () => folderBackup().photoList());
netHandle('backup-photo-read', (id) => folderBackup().photoRead(String(id || '')));

// Erfassen mit dem Handy im Hausnetz (Mangel melden, Zähler ablesen) – siehe phone-core.cjs. Aus, bis man es einschaltet.
const phoneCore = require('./phone-core.cjs');
let phoneSrv = null, phoneErr = '', phoneCtx = { ready: false, rooms: [], meters: [], defects: [] }, phoneCfgSvc = null, phoneInboxSvc = null;
const phoneCfg = () => (phoneCfgSvc ??= phoneCore.createPhoneConfig(path.join(app.getPath('userData'), 'handy.json')));
const phoneInbox = () => (phoneInboxSvc ??= phoneCore.createInbox(path.join(app.getPath('userData'), 'handy-eingang')));
const phoneNotify = () => { for (const w of BrowserWindow.getAllWindows()) { try { w.webContents.send('phone-inbox'); } catch { /* Fenster zu */ } } };
function phoneStop() { if (phoneSrv) { try { phoneSrv.close(); } catch { /* schon zu */ } phoneSrv = null; } }
function phoneStart() {
  phoneStop(); phoneErr = '';
  const cfg = phoneCfg().get();
  if (!cfg.enabled || !cfg.token) return Promise.resolve();
  const srv = phoneCore.createPhone({ token: cfg.token, getContext: () => phoneCtx, inbox: phoneInbox(), onItem: phoneNotify }).server();
  return new Promise((resolve) => {
    srv.once('error', (e) => { phoneErr = e && e.code === 'EADDRINUSE' ? `Der Anschluss ${cfg.port} ist schon belegt – bitte einen anderen eintragen.` : `Die Handy-Erfassung ließ sich nicht starten (${(e && e.code) || 'Fehler'}).`; phoneSrv = null; resolve(); });
    srv.listen(cfg.port, '0.0.0.0', () => { phoneSrv = srv; resolve(); });
  });
}
const phoneView = () => { const c = phoneCfg().get(); return { enabled: c.enabled, port: c.port, running: !!phoneSrv, error: phoneErr, waiting: phoneInbox().count(), urls: c.enabled && c.token ? lanAddresses().map((ip) => `http://${ip}:${c.port}/h/${c.token}`) : [] }; };
netHandle('phone-get', () => phoneView());
netHandle('phone-save', async (v) => { const o = v && typeof v === 'object' ? v : {}; phoneCfg().save({ enabled: !!o.enabled, port: o.port, newToken: !!o.newToken }); await phoneStart(); return phoneView(); });
netHandle('phone-context', (c) => {
  const o = c && typeof c === 'object' ? c : {};
  const str = (v, n) => String(v ?? '').slice(0, n);
  phoneCtx = {
    ready: true,
    rooms: (Array.isArray(o.rooms) ? o.rooms : []).slice(0, 2000).map((r) => ({ id: str(r.id, 60), name: str(r.name, 80), area: str(r.area, 60), lastCheck: str(r.lastCheck, 30) })),
    defects: (Array.isArray(o.defects) ? o.defects : []).slice(0, 3000).map((d) => ({ roomId: str(d.roomId, 60), taskId: str(d.taskId, 60), title: str(d.title, 300), urgent: d.urgent === true })),
    // Geräte: nur ansehen (Name, Raum, letzte und nächste Prüfung) – keine Seriennummern, nichts Änderbares
    assets: (Array.isArray(o.assets) ? o.assets : []).slice(0, 1500).map((a) => ({ id: str(a.id, 60), code: str(a.code, 30), name: str(a.name, 100), room: str(a.room, 80), kind: str(a.kind, 30), checkType: str(a.checkType, 20), checkDate: str(a.checkDate, 10), checkBy: str(a.checkBy, 60), checkResult: str(a.checkResult, 12), checkText: str(a.checkText, 200), nextDue: str(a.nextDue, 10) })),
    meters: (Array.isArray(o.meters) ? o.meters : []).slice(0, 500).map((m) => ({ id: str(m.id, 60), name: str(m.name, 80), number: str(m.number, 40), unit: str(m.unit, 12), last: typeof m.last === 'number' && Number.isFinite(m.last) ? m.last : null, lastDate: str(m.lastDate, 10) })),
  };
  return true;
});
netHandle('phone-inbox-list', () => phoneInbox().list(10));
netHandle('phone-inbox-done', (id) => phoneInbox().remove(String(id || '')));
app.on('before-quit', phoneStop);

app.whenReady().then(() => {
  if (!process.env.WORKSHOP_PRO_SELFTEST) { void remoteStart(); void phoneStart(); netApi().init(); setInterval(() => void netApi().tick().catch(() => {}).then(() => netApi().boxTick()).catch(() => {}).then(() => netApi().watchTick()).catch(() => {}), 60_000).unref?.(); }
  protocol.handle('app', serveDist);
  createWindow();
});
app.on('window-all-closed', () => app.quit());
