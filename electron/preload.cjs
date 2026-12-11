const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', {
  isElectron: true,
  openImage: () => ipcRenderer.invoke('dialog:openImage'),
  readImagePath: (filePath) => ipcRenderer.invoke('fs:readImagePath', filePath),
  saveImage: (payload) => ipcRenderer.invoke('dialog:saveImage', payload),
  exportImage: (payload) => ipcRenderer.invoke('dialog:exportImage', payload),
  getRecentFiles: () => ipcRenderer.invoke('recent:get'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggleFullscreen'),
  isFullscreen: () => ipcRenderer.invoke('window:isFullscreen'),
});
