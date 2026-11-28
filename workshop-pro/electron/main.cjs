// Desktop-Hülle für Workshop Pro: lädt die gebaute Web-App aus dem Programmordner – ohne Internet.
// Prüfmodus: WORKSHOP_PRO_SELFTEST=1 lädt die App, gibt Kennwerte auf der Konsole aus und beendet sich.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, safeStorage, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const core = require('./update-core.cjs');
const { createNet } = require('./net-core.cjs');

// Eigenes Schema statt file://: ES-Module und localStorage verhalten sich damit wie auf einem Webserver.
const BUNDLED = path.join(__dirname, '..', 'dist');
// Nachgeladene App-Stände liegen im Benutzerprofil; aktiv ist der neueste vollständige Stand.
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
    title: 'Workshop Pro',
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
  // Bluetooth (Laser-Entfernungsmesser): Bosch-Gerät (GLM/PLR) automatisch wählen, sonst nach 20 s abbrechen
  let btCallback = null, btTimer = null;
  win.webContents.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault();
    if (btCallback !== callback) {
      btCallback = callback;
      clearTimeout(btTimer);
      btTimer = setTimeout(() => { if (btCallback) { const cb = btCallback; btCallback = null; cb(''); } }, 20000);
    }
    try { win.webContents.send('bt-devices', devices.map((d) => d.deviceName || '(ohne Namen)').slice(0, 20)); } catch { /* nur Diagnose */ }
    const pick = devices.find((d) => /(GLM|PLR|Bosch)/i.test(d.deviceName || ''));
    if (pick && btCallback) { clearTimeout(btTimer); const cb = btCallback; btCallback = null; cb(pick.deviceId); }
  });
  // falls ein Gerät eine Kopplungsbestätigung verlangt: bestätigen (Bosch-Laser haben keinen PIN)
  win.webContents.session.setBluetoothPairingHandler?.((details, callback) => callback({ confirmed: details.pairingKind === 'confirm' }));
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://workshop/')) e.preventDefault();
  });
  win.loadURL('app://workshop/index.html');
  if (process.env.WORKSHOP_PRO_SELFTEST) {
    win.webContents.once('did-finish-load', async () => {
      const js = `new Promise((res) => setTimeout(async () => { localStorage.setItem('wp.selftest', 'ok'); res(JSON.stringify({ h1: document.querySelector('h1')?.textContent, nav: document.querySelectorAll('nav a').length, storage: localStorage.getItem('wp.selftest'), updateUrl: JSON.parse(localStorage.getItem('wp.settings') || '{}').updateUrl, bluetooth: typeof navigator.bluetooth?.requestDevice, laserButton: !!document.querySelector('[data-laser]'), origin: location.origin, desktopApi: typeof window.workshopDesktop?.listPrinters, printers: (await window.workshopDesktop.listPrinters()).length })); }, 1500))`;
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
ipcMain.handle('printers', async (event) => (fromApp(event) ? (await event.sender.getPrintersAsync()).map((p) => ({ name: p.name, displayName: p.displayName, isDefault: p.isDefault })) : []));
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
  await core.installContent({ base, manifest, contentDir: contentDir(), fetchBytes });
  return { status: 'bereit', version: manifest.version };
}
// Einrichtung aus „Update einrichten.bat“: Datei im Benutzerprofil (oder neben der Exe) einmalig übernehmen und löschen.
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
netHandle('net-fritz-action', (a) => netApi().fritzAction(a === 'reboot' ? 'reboot' : 'reconnect'));

app.whenReady().then(() => {
  if (!process.env.WORKSHOP_PRO_SELFTEST) { netApi().init(); setInterval(() => void netApi().tick().catch(() => {}).then(() => netApi().boxTick()).catch(() => {}), 60_000).unref?.(); }
  protocol.handle('app', serveDist);
  createWindow();
});
app.on('window-all-closed', () => app.quit());
