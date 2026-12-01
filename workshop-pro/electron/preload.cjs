// Schmale Brücke zwischen App und Desktop-Hülle: Druckerliste, Etikettendruck und Inhalts-Update.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workshopDesktop', {
  listPrinters: () => ipcRenderer.invoke('printers'),
  updateInfo: () => ipcRenderer.invoke('update-info'),
  checkUpdate: (url, token) => ipcRenderer.invoke('update-check', String(url || ''), String(token || '')),
  applyUpdate: () => ipcRenderer.invoke('update-apply'),
  resetUpdate: () => ipcRenderer.invoke('update-reset'),
  takeUpdateSetup: () => ipcRenderer.invoke('update-setup-take'),
  shellUpdateCheck: (token) => ipcRenderer.invoke('shell-update-check', String(token || '')),
  shellUpdateInstall: (token) => ipcRenderer.invoke('shell-update-install', String(token || '')),
  shellUpdateStatus: () => ipcRenderer.invoke('shell-update-status'),
  onShellUpdateProgress: (fn) => { ipcRenderer.on('shell-update-progress', (_e, st) => fn(st)); },
  onBluetoothDevices: (fn) => { ipcRenderer.on('bt-devices', (_e, list) => fn(Array.isArray(list) ? list.map((d) => ({ id: String(d.id), name: String(d.name || ''), bosch: !!d.bosch, fresh: !!d.fresh })) : [])); },
  festoolScan: (seconds) => ipcRenderer.invoke('festool-scan', Number(seconds) || 30),
  festoolStop: () => ipcRenderer.invoke('festool-stop'),
  onFestool: (onDevice, onStatus) => {
    const d = (_e, v) => onDevice(v), st = (_e, v) => onStatus(v);
    ipcRenderer.on('festool-device', d); ipcRenderer.on('festool-status', st);
    return () => { ipcRenderer.removeListener('festool-device', d); ipcRenderer.removeListener('festool-status', st); };
  },
  serialPorts: () => ipcRenderer.invoke('serial-ports'),
  serialWant: (id) => ipcRenderer.invoke('serial-want', String(id || '')),
  btMode: (m) => ipcRenderer.invoke('bt-mode', m === 'linie' ? 'linie' : 'glm'),
  btLineResult: (ok) => ipcRenderer.invoke('bt-line-result', !!ok),
  btChoose: (id) => ipcRenderer.invoke('bt-choose', String(id || '')),
  btResult: (ok, name) => ipcRenderer.invoke('bt-result', !!ok, String(name || '')),
  btForget: () => ipcRenderer.invoke('bt-forget'),
  btRemembered: () => ipcRenderer.invoke('bt-remembered'),
  net: {
    status: () => ipcRenderer.invoke('net-status'),
    outages: () => ipcRenderer.invoke('net-outages'),
    alert: () => ipcRenderer.invoke('net-alert'),
    scan: () => ipcRenderer.invoke('net-scan'),
    fritzGet: () => ipcRenderer.invoke('net-fritz-get'),
    fritzSave: (v) => ipcRenderer.invoke('net-fritz-save', { enabled: !!v.enabled, host: String(v.host || ''), port: Number(v.port) || 49000, user: String(v.user || ''), password: String(v.password || ''), auto: !!v.auto, autoAfterMin: Number(v.autoAfterMin) || 5 }),
    fritzInfo: () => ipcRenderer.invoke('net-fritz-info'),
    fritzUsage: () => ipcRenderer.invoke('net-fritz-usage'),
    fritzLog: (fresh) => ipcRenderer.invoke('net-fritz-log', !!fresh),
    fritzLine: () => ipcRenderer.invoke('net-fritz-line'),
    fritzBlock: (ip, block) => ipcRenderer.invoke('net-fritz-block', { ip: String(ip || ''), block: !!block }),
    fritzAction: (a) => ipcRenderer.invoke('net-fritz-action', a === 'reboot' ? 'reboot' : 'reconnect'),
  },
  print: {
    html: (o) => ipcRenderer.invoke('print-html', { html: String(o.html || ''), deviceName: String(o.deviceName || ''), widthMm: Number(o.widthMm), heightMm: Number(o.heightMm), copies: Number(o.copies) || 1, landscape: !!o.landscape }),
    htmlPdf: (o) => ipcRenderer.invoke('print-html-pdf', { html: String(o.html || ''), widthMm: Number(o.widthMm), heightMm: Number(o.heightMm), fileName: String(o.fileName || ''), landscape: !!o.landscape }),
    rawTcp: (o) => ipcRenderer.invoke('print-raw-tcp', { jobId: String(o.jobId || ''), host: String(o.host || ''), port: Number(o.port) || 9100, data: String(o.data || ''), ask: o.ask === 'zpl-status' ? 'zpl-status' : '', b64: !!o.b64, listenMs: Number(o.listenMs) || 0 }),
    rawWin: (o) => ipcRenderer.invoke('print-raw-win', { deviceName: String(o.deviceName || ''), data: String(o.data || ''), b64: !!o.b64 }),
    cancel: (id) => ipcRenderer.invoke('print-cancel', String(id || '')),
    scan: () => ipcRenderer.invoke('print-scan'),
    makeid: (o) => ipcRenderer.invoke('print-makeid', { what: String(o.what || ''), jobId: String(o.jobId || ''), printer: String(o.printer || ''), hasDrive: String(o.hasDrive ?? ''), copies: Number(o.copies) || 1, labels: Array.isArray(o.labels) ? o.labels.map((l) => ({ w: Number(l.w), h: Number(l.h), png: String(l.png || '') })) : [] }),
    ask: (o) => ipcRenderer.invoke('print-ask', { host: String(o.host || ''), port: Number(o.port) || 9100, what: String(o.what || '') }),
    page: (o) => ipcRenderer.invoke('print-page', { deviceName: String(o.deviceName || ''), paper: String(o.paper || 'A4'), landscape: !!o.landscape, margins: String(o.margins || 'normal'), scale: Number(o.scale) || 100, copies: Number(o.copies) || 1 }),
    pagePdf: (o) => ipcRenderer.invoke('print-page-pdf', { paper: String(o.paper || 'A4'), landscape: !!o.landscape, margins: String(o.margins || 'normal'), scale: Number(o.scale) || 100, fileName: String(o.fileName || ''), cssPage: !!o.cssPage }),
  },
  printLabels: (opts) => ipcRenderer.invoke('print-labels', { deviceName: String(opts.deviceName || ''), widthMm: Number(opts.widthMm), heightMm: Number(opts.heightMm) }),
});
