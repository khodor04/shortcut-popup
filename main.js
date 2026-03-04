const { app, BrowserWindow, ipcMain, shell, dialog, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

const SHORTCUTS_FILE = () => path.join(app.getPath('userData'), 'shortcuts.json');
const POSITION_FILE = () => path.join(app.getPath('userData'), 'window-position.json');

let win;

function loadPosition() {
  try {
    const data = fs.readFileSync(POSITION_FILE(), 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function savePosition(x, y) {
  try {
    fs.writeFileSync(POSITION_FILE(), JSON.stringify({ x, y }));
  } catch {}
}

function createWindow() {
  const savedPos = loadPosition();

  win = new BrowserWindow({
    width: 70,
    height: 70,
    x: savedPos ? savedPos.x : undefined,
    y: savedPos ? savedPos.y : 80,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  win.loadFile('index.html');

  win.setAlwaysOnTop(true, 'screen-saver');

  // Position near top-right if no saved position
  if (!savedPos) {
    const { screen } = require('electron');
    const { width: screenWidth } = screen.getPrimaryDisplay().workAreaSize;
    win.setPosition(screenWidth - 90, 80);
  }

  win.once('ready-to-show', () => win.show());

  win.on('moved', () => {
    const [x, y] = win.getPosition();
    savePosition(x, y);
  });

  // Global hotkey: Alt+Shift+S toggles the panel from anywhere
  globalShortcut.register('Alt+Shift+S', () => {
    if (win) win.webContents.send('toggle-panel');
  });
}

// IPC: resize the browser window (expand/collapse)
ipcMain.handle('resize-window', (event, width, height) => {
  if (win) win.setSize(width, height);
});

// IPC: open a folder in Windows Explorer
ipcMain.handle('open-folder', (event, folderPath) => {
  shell.openPath(folderPath);
});

// IPC: show native folder picker dialog
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(win, {
    properties: ['openDirectory'],
    title: 'Select a folder to add as shortcut'
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

// IPC: load shortcuts from persistent JSON
ipcMain.handle('load-shortcuts', () => {
  try {
    const data = fs.readFileSync(SHORTCUTS_FILE(), 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
});

// IPC: save shortcuts to persistent JSON
ipcMain.handle('save-shortcuts', (event, shortcuts) => {
  try {
    fs.writeFileSync(SHORTCUTS_FILE(), JSON.stringify(shortcuts, null, 2));
  } catch {}
});

// IPC: get current window position (for bounds checking)
ipcMain.handle('get-position', () => {
  return win ? win.getPosition() : [0, 0];
});

// IPC: get screen work area size
ipcMain.handle('get-screen-size', () => {
  const { screen } = require('electron');
  return screen.getPrimaryDisplay().workAreaSize;
});

// IPC: check if folder paths exist (batch)
ipcMain.handle('validate-shortcuts', (event, paths) => {
  return paths.map(p => {
    try { return fs.existsSync(p); } catch { return false; }
  });
});

// IPC: get login item settings (auto-start on Windows login)
ipcMain.handle('get-login-item-settings', () => {
  return app.getLoginItemSettings();
});

// IPC: set login item settings
ipcMain.handle('set-login-item-settings', (event, enable) => {
  app.setLoginItemSettings({
    openAtLogin: enable,
    path: app.getPath('exe'),
  });
});

// IPC: quit the application
ipcMain.handle('quit-app', () => {
  app.quit();
});

app.whenReady().then(createWindow);

app.on('will-quit', () => globalShortcut.unregisterAll());

app.on('window-all-closed', () => app.quit());
