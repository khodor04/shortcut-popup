const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  resizeWindow:          (w, h)  => ipcRenderer.invoke('resize-window', w, h),
  openShortcut:          (s)     => ipcRenderer.invoke('open-shortcut', s),
  selectFolder:          ()      => ipcRenderer.invoke('select-folder'),
  selectApp:             ()      => ipcRenderer.invoke('select-app'),
  selectFile:            ()      => ipcRenderer.invoke('select-file'),
  startDrag:             (p)     => ipcRenderer.send('start-drag', p),
  loadShortcuts:         ()      => ipcRenderer.invoke('load-shortcuts'),
  saveShortcuts:         (s)     => ipcRenderer.invoke('save-shortcuts', s),
  validateShortcuts:     (p)     => ipcRenderer.invoke('validate-shortcuts', p),
  loadSettings:          ()      => ipcRenderer.invoke('load-settings'),
  saveSettings:          (s)     => ipcRenderer.invoke('save-settings', s),
  setHotkey:             (a)     => ipcRenderer.invoke('set-hotkey', a),
  exportShortcuts:       ()      => ipcRenderer.invoke('export-shortcuts'),
  importShortcuts:       ()      => ipcRenderer.invoke('import-shortcuts'),
  getPosition:           ()      => ipcRenderer.invoke('get-position'),
  getScreenSize:         ()      => ipcRenderer.invoke('get-screen-size'),
  getLoginItemSettings:  ()      => ipcRenderer.invoke('get-login-item-settings'),
  setLoginItemSettings:  (e)     => ipcRenderer.invoke('set-login-item-settings', e),
  quitApp:               ()      => ipcRenderer.invoke('quit-app'),
  onTogglePanel:         (cb)    => ipcRenderer.on('toggle-panel', () => cb()),
});
