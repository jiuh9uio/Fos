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
  printLabels: (opts) => ipcRenderer.invoke('print-labels', { deviceName: String(opts.deviceName || ''), widthMm: Number(opts.widthMm), heightMm: Number(opts.heightMm) }),
});
