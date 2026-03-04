const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  resizeWindow: (width, height) => ipcRenderer.invoke('resize-window', width, height),
  openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  loadShortcuts: () => ipcRenderer.invoke('load-shortcuts'),
  saveShortcuts: (shortcuts) => ipcRenderer.invoke('save-shortcuts', shortcuts),
  validateShortcuts: (paths) => ipcRenderer.invoke('validate-shortcuts', paths),
  getPosition: () => ipcRenderer.invoke('get-position'),
  getScreenSize: () => ipcRenderer.invoke('get-screen-size'),
  getLoginItemSettings: () => ipcRenderer.invoke('get-login-item-settings'),
  setLoginItemSettings: (enable) => ipcRenderer.invoke('set-login-item-settings', enable),
  quitApp: () => ipcRenderer.invoke('quit-app'),
  onTogglePanel: (callback) => ipcRenderer.on('toggle-panel', () => callback()),
});
