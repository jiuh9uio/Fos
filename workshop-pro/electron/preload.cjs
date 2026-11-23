// Schmale Brücke zwischen App und Desktop-Hülle: Druckerliste, Etikettendruck und Inhalts-Update.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workshopDesktop', {
  listPrinters: () => ipcRenderer.invoke('printers'),
  updateInfo: () => ipcRenderer.invoke('update-info'),
  checkUpdate: (url, token) => ipcRenderer.invoke('update-check', String(url || ''), String(token || '')),
  applyUpdate: () => ipcRenderer.invoke('update-apply'),
  resetUpdate: () => ipcRenderer.invoke('update-reset'),
  printLabels: (opts) => ipcRenderer.invoke('print-labels', { deviceName: String(opts.deviceName || ''), widthMm: Number(opts.widthMm), heightMm: Number(opts.heightMm) }),
});
