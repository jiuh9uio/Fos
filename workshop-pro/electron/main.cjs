// Desktop-Hülle für Workshop Pro: lädt die gebaute Web-App aus dem Programmordner – ohne Internet.
// Prüfmodus: WORKSHOP_PRO_SELFTEST=1 lädt die App, gibt Kennwerte auf der Konsole aus und beendet sich.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Eigenes Schema statt file://: ES-Module und localStorage verhalten sich damit wie auf einem Webserver.
const DIST = path.join(__dirname, '..', 'dist');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function serveDist(request) {
  const rel = decodeURIComponent(new URL(request.url).pathname);
  const file = path.normalize(path.join(DIST, rel === '/' ? 'index.html' : rel));
  // Kein Zugriff außerhalb des Programmordners
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Nicht gefunden', { status: 404 });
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
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://workshop/')) e.preventDefault();
  });
  win.loadURL('app://workshop/index.html');
  if (process.env.WORKSHOP_PRO_SELFTEST) {
    win.webContents.once('did-finish-load', async () => {
      const js = `new Promise((res) => setTimeout(async () => { localStorage.setItem('wp.selftest', 'ok'); res(JSON.stringify({ h1: document.querySelector('h1')?.textContent, nav: document.querySelectorAll('nav a').length, storage: localStorage.getItem('wp.selftest'), origin: location.origin, desktopApi: typeof window.workshopDesktop?.listPrinters, printers: (await window.workshopDesktop.listPrinters()).length })); }, 1500))`;
      console.log('SELFTEST ' + (await win.webContents.executeJavaScript(js)));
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

app.whenReady().then(() => {
  protocol.handle('app', serveDist);
  createWindow();
});
app.on('window-all-closed', () => app.quit());
