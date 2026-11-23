// Schmale Brücke zwischen App und Desktop-Hülle: ausschließlich Druckerliste und Etikettendruck.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workshopDesktop', {
  listPrinters: () => ipcRenderer.invoke('printers'),
  printLabels: (opts) => ipcRenderer.invoke('print-labels', { deviceName: String(opts.deviceName || ''), widthMm: Number(opts.widthMm), heightMm: Number(opts.heightMm) }),
});
